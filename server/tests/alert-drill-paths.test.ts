/** `fromRepoRoot` in `scripts/alert-drill.ts` (MVP-26).
 *
 *  `npm run ops:alert-drill` runs with `server/` as the working directory, but
 *  the paths the drill documents — `deploy/monitoring/oncall-roster.json` and
 *  `project-control/MONITORING_ALERT_DRILL.json` — are repository-relative.
 *  Resolved against the process cwd (the old behaviour) they landed under
 *  `server/deploy/…` and `server/project-control/…`, paths the operator never
 *  created, so the documented command could not find its roster. These cases
 *  pin the repository-root resolution and leave an absolute path alone.
 *
 *  No database and no network: the drill itself is exercised separately.
 */
import { isAbsolute, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { fromRepoRoot } from '../scripts/alert-drill'

describe('the drill resolves its documented paths from the repository root', () => {
  it('turns the documented roster path into an absolute path under deploy/monitoring', () => {
    const resolved = fromRepoRoot('deploy/monitoring/oncall-roster.json')
    expect(isAbsolute(resolved)).toBe(true)
    expect(resolved.endsWith(`deploy${sep}monitoring${sep}oncall-roster.json`)).toBe(true)
    /* The regression: it must not land under the server package. */
    expect(resolved.includes(`${sep}server${sep}deploy${sep}`)).toBe(false)
  })

  it('resolves the default record path under project-control at the repository root', () => {
    const resolved = fromRepoRoot('project-control/MONITORING_ALERT_DRILL.json')
    expect(resolved.endsWith(`project-control${sep}MONITORING_ALERT_DRILL.json`)).toBe(true)
    expect(resolved.includes(`${sep}server${sep}project-control${sep}`)).toBe(false)
  })

  it('leaves an absolute path untouched', () => {
    const absolute = process.platform === 'win32' ? 'C:\\temp\\roster.json' : '/tmp/roster.json'
    expect(fromRepoRoot(absolute)).toBe(absolute)
  })
})
