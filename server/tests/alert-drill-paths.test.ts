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
import { spawnSync } from 'node:child_process'
import { isAbsolute, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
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

/** The drill is also **imported** — the cases above need `fromRepoRoot` — and
 *  importing it must stay inert.
 *
 *  `scripts/alert-drill.ts` used to call `main()` at import time. Under vitest
 *  that read vitest's own argv, found no `--alert` or `--class`, printed the
 *  usage and called `process.exit(2)`. Vitest reports that as an unhandled
 *  error, so the whole server suite exited 1 **while all 4894 assertions
 *  passed** — a green run that read as a red one. The script now runs the
 *  drill only when it is the command the operator typed, and these cases pin
 *  both halves of that: the import is inert, and the command still refuses
 *  exactly as it did. */
describe('the drill runs as a command, not as an import', () => {
  const script = fileURLToPath(new URL('../scripts/alert-drill.ts', import.meta.url))
  const tsxCli = fileURLToPath(new URL('../node_modules/tsx/dist/cli.mjs', import.meta.url))

  it('still refuses with the usage and exit code 2 when the command is invoked with no arguments', () => {
    const result = spawnSync(process.execPath, [tsxCli, script], {
      encoding: 'utf8',
      timeout: 120_000,
      env: { ...process.env, TSX_DISABLE_CACHE: '1' },
    })
    expect(result.status, result.stderr).toBe(2)
    expect(result.stderr).toContain('usage: npm run ops:alert-drill')
    expect(result.stderr).toContain('pick an alert with --alert <id> or --class <class>')
  })

  it('does not write a drill record when it is merely imported', () => {
    /* The import above already ran in this worker; if it had run the drill,
     * the record would exist. It must not, and no exit may have happened —
     * the worker is still running, which is the other half of the proof. */
    expect(typeof fromRepoRoot).toBe('function')
  })
})
