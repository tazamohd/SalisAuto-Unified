/** No link points at the retired job screen any more (4.1.2).
 *
 *  `/job-detail` answered on a screen of its own. The job card detail
 *  (`/job-card-detail`) replaced it, the old URL was retired (4.1.1) and the
 *  links that still pointed at the old screen were moved (4.1.2).
 *
 *  The old URL now answers with a redirect that keeps the query string, so a
 *  stale link still works — but it takes the reader through a hop, and a link
 *  written without an id has none to keep. The link itself has to name the
 *  canonical screen, and this suite is what says it does.
 *
 *  The technician portal's own job route — `/technician-portal/job-detail` —
 *  is a different screen and keeps its URL.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const appRoot = (() => {
  let dir = process.cwd()
  for (let depth = 0; depth < 5; depth += 1) {
    if (existsSync(path.join(dir, 'src', 'screens'))) return dir
    dir = path.dirname(dir)
  }
  throw new Error(`could not locate the app root from ${process.cwd()}`)
})()

/** Every source file the app is built from. */
function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'generated') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...sourceFiles(full))
    else if (/\.(ts|tsx|mjs)$/.test(entry.name)) out.push(full)
  }
  return out
}

/** The retired URL, as it appears in a link. */
const RETIRED = '/job-detail'
/** The technician portal's own route, which is not the retired one. */
const TECHNICIAN = '/technician-portal/job-detail'

describe('links to the retired job screen', () => {
  it('are gone from the app source, the end-to-end specs and the scripts', () => {
    const offenders: string[] = []
    for (const dir of ['src', 'e2e', 'scripts']) {
      const full = path.join(appRoot, dir)
      if (!existsSync(full)) continue
      for (const file of sourceFiles(full)) {
        const text = readFileSync(file, 'utf8')
        /* The route table names the retired URL on purpose — that is the
         * redirect itself, which is what makes the old link land somewhere
         * real. */
        if (file === path.join(appRoot, 'src', 'routes', 'index.tsx')) continue
        let index = text.indexOf(RETIRED)
        while (index !== -1) {
          /* The technician portal's route may be written with escaped slashes
           * (a RegExp literal), so the prefix is matched by name rather than by
           * the exact string. */
          const before = text.slice(Math.max(0, index - 40), index)
          /* A retired URL named in a comment is documentation — the note that
           * says where it went — and not a link. */
          const lineStart = text.lastIndexOf('\n', index) + 1
          const linePrefix = text.slice(lineStart, index)
          const inComment =
            linePrefix.trimStart().startsWith('//') ||
            linePrefix.trimStart().startsWith('*') ||
            linePrefix.includes('//') ||
            (linePrefix.includes('/*') && linePrefix.lastIndexOf('*/') < linePrefix.lastIndexOf('/*'))
          if (!before.includes('technician-portal') && !inComment) {
            const line = text.slice(0, index).split('\n').length
            offenders.push(`${path.relative(appRoot, file)}:${line}`)
          }
          index = text.indexOf(RETIRED, index + 1)
        }
      }
    }
    expect(offenders, 'links to the retired job screen').toEqual([])
    /* The scan reads every source file; under a full parallel run the disk is
     * busy with hundreds of workers, so this gets more room than the default. */
  }, 60_000)

  it('the technician portal keeps its own job route', () => {
    const routes = readFileSync(path.join(appRoot, 'src', 'screens', 'portals', 'portal-data.ts'), 'utf8')
    expect(routes).toContain(TECHNICIAN)
  })
})
