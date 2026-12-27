/** The old job screen is gone, and nothing reached for it afterwards.
 *
 *  `/job-detail` answered on a screen of its own until 4.1.1 redirected the
 *  URL to the job card detail that replaced it. 4.1.3 deleted the screen and
 *  its tests, so the redirect is the only thing left on that path — and a
 *  screen that no longer exists must not be imported by anything, or the
 *  build breaks on a file nobody remembers.
 *
 *  The check is a source scan rather than a render: the screen is gone, so
 *  there is nothing to mount. What can still go wrong is a stale import, a
 *  stale screen name in the route table, or the screen reappearing in the
 *  design inventory — the three ways a retired screen comes back.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const appRoot = (() => {
  let dir = process.cwd()
  for (let depth = 0; depth < 6; depth += 1) {
    if (existsSync(path.join(dir, 'package.json'))) return dir
    dir = path.dirname(dir)
  }
  throw new Error(`could not locate the app root from ${process.cwd()}`)
})()

const repoRoot = path.resolve(appRoot, '..')

/** Every source file the app is built from, tests included. */
function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules') continue
      out.push(...sourceFiles(full))
    } else if (/\.tsx?$/.test(entry.name)) {
      out.push(full)
    }
  }
  return out
}

const appFiles = () =>
  sourceFiles(path.join(appRoot, 'src')).concat(sourceFiles(path.join(appRoot, 'tests')))

describe('the retired job screen', () => {
  it('has no screen file left', () => {
    expect(existsSync(path.join(appRoot, 'src/screens/workshop/JobDetail.tsx'))).toBe(false)
  })

  it('has no test file left', () => {
    expect(existsSync(path.join(appRoot, 'tests/component/workshop-job-detail.test.tsx'))).toBe(false)
    expect(existsSync(path.join(appRoot, 'tests/component/job-detail-dod.test.tsx'))).toBe(false)
  })

  it('is imported by nothing', () => {
    const offenders = appFiles()
      /* This file names the module it is looking for, so it does not scan
       * itself. */
      .filter((file) => !file.endsWith('job-detail-retired.test.ts'))
      .filter((file) => /['"][^'"]*workshop\/JobDetail['"]/.test(readFileSync(file, 'utf8')))
      .map((file) => file.replace(appRoot, 'app'))
    expect(offenders).toEqual([])
  })

  it('is not named in the route table as a screen', () => {
    const routes = readFileSync(path.join(appRoot, 'src/routes/index.tsx'), 'utf8')
    expect(routes).not.toContain("import('@/screens/workshop/JobDetail')")
    expect(routes).not.toContain('screen="JobDetail"')
  })

  it('is not in the design inventory any more', () => {
    const screens = readFileSync(path.join(appRoot, 'src/data/generated/screens.ts'), 'utf8')
    expect(screens).not.toContain('"name": "JobDetail"')
    /* The technician portal's own job screen is a different screen and stays. */
    expect(screens).toContain('"name": "TechnicianPortal.JobDetail"')
  })

  it('is not in the master registry', () => {
    const registry = readFileSync(path.join(repoRoot, 'project-control/MASTER_REGISTRY.json'), 'utf8')
    expect(registry).not.toContain('"screenId": "D-JobDetail"')
  })

  it('has no design boards or screen-map row left', () => {
    expect(existsSync(path.join(repoRoot, 'project/JobDetail.dc.html'))).toBe(false)
    expect(existsSync(path.join(repoRoot, 'project/JobDetail.Mobile.dc.html'))).toBe(false)
    const map = readFileSync(path.join(repoRoot, 'project/handoff/SCREEN_MAP.md'), 'utf8')
    expect(map).not.toContain('| **JobDetail** |')
    const gms = readFileSync(path.join(repoRoot, 'project/gms-data.js'), 'utf8')
    expect(gms).not.toContain('"JobDetail":"jobcards"')
  })

  it('leaves the technician portal screen alone', () => {
    const routes = readFileSync(path.join(appRoot, 'src/routes/index.tsx'), 'utf8')
    expect(routes).toContain("'TechnicianPortal.JobDetail'")
  })
})
