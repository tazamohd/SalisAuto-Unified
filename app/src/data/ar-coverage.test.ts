import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { AR } from './generated/ar'
import { AR_OVERRIDES } from './ar-overrides'

const here = dirname(fileURLToPath(import.meta.url))
/* Overrides exist for strings used by shared components (States, ImportCenter,
 * ExportCenter…) as well as screens — scanning screens alone made those read
 * as "unused" and the file rot. */
const scannedDirs = [resolve(here, '../screens'), resolve(here, '../components')]

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = resolve(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(full)
    return /\.tsx$/.test(entry.name) ? [full] : []
  })
}

/** `t()` falls back to the English source when a key is missing, so an
 *  untranslated string is invisible in tests and shows up as mixed-language UI
 *  for an Arabic user. This measures the gap instead of leaving it unseen. */
describe('Arabic coverage', () => {
  const used = new Set<string>()
  /* Both quote styles. A string containing an apostrophe — "Couldn't load this
   * approval" — has to be written with double quotes, and a single-quote-only
   * matcher reads its override as rot even though a `t()` call renders it. */
  const CALL = /\bt\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")\s*\)/g
  for (const file of scannedDirs.flatMap(sourceFiles)) {
    for (const [, single, double] of readFileSync(file, 'utf8').matchAll(CALL)) {
      const key = single ?? double
      if (key !== undefined) used.add(key.replace(/\\(['"])/g, '$1'))
    }
  }
  const untranslated = [...used].filter((key) => !AR_OVERRIDES[key] && !AR[key])

  it('collects the strings the screens translate', () => {
    expect(used.size).toBeGreaterThan(500)
  })

  it('override rot is reported and cannot grow', () => {
    const unused = Object.keys(AR_OVERRIDES).filter((key) => !used.has(key))
    /* This file was outside the suite's include for its whole life, and the
     *  backlog reached 1533 before this test first ran: overrides for strings
     *  the rebuild removed, plus overrides that ARE rendered but through
     *  forms this scan cannot see (ternaries inside t(), template literals).
     *  Burning the backlog down is entry-by-entry work — a bulk delete would
     *  drop translations that are live — so the count is a ratchet, not zero:
     *  it may only shrink. Adding a new override nothing reads fails here. */
    // eslint-disable-next-line no-console
    console.info(`Override rot: ${unused.length} overrides no direct t() call reaches`)
    expect(unused.length).toBeLessThanOrEqual(1482)
  })

  it('reports the outstanding gap without failing the build', () => {
    const covered = used.size - untranslated.length
    const pct = Math.round((covered / used.size) * 100)
    // Not an assertion on the number: this is a content task for a native
    // reviewer, and failing CI on it would only invite deleting the test.
    // eslint-disable-next-line no-console
    console.info(`Arabic coverage: ${covered}/${used.size} (${pct}%) — ${untranslated.length} strings still English`)
    expect(untranslated.length).toBeLessThan(used.size)
  })
})
