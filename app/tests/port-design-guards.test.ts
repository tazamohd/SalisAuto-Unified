/**
 * The generator's regression guards (MVP-16 follow-up, 2026-10-24).
 *
 * `port-design-data.mjs` regenerates the app's generated files from the design
 * bundle in `project/gms-data.js`. Several of those files carry content that
 * has no design source — screens added after the bundle was frozen — and a
 * plain regeneration drops it. `rbac.ts`, `screens.ts` and `tables.ts` have
 * always guarded against that. `nav.ts`, `spec-screens.ts` and
 * `spec-screen-details.ts` did not, and on 2026-10-24 the first unguarded
 * regeneration removed the Vehicle Cost Report from the sidebar and from the
 * feature map, while the screen itself stayed.
 *
 * These assertions pin the guards that were added. The generator is a script,
 * not a module, so it is run as a child process and the report it prints is
 * the assertion surface.
 *
 * It runs **in place**, in the real tree, rather than against a copy: the
 * script resolves `lucide-react` and the app's own modules relative to its
 * own location, so a staged copy cannot load them. Running it in place is
 * safe precisely because of what is under test — a guarded file is left
 * untouched, and the test asserts that afterwards by comparing against the
 * committed content.
 */
import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const repo = resolve(import.meta.dirname, '../..')
const generator = join(repo, 'app/scripts/port-design-data.mjs')
const generated = join(repo, 'app/src/data/generated')

/** The files the guards hold back. */
const GUARDED = ['nav.ts', 'spec-screens.ts', 'spec-screen-details.ts']

/** The icon registry is rebuilt by a scan of the app's own sources, so the
 *  generator always rewrites it. It is not a guarded file — there is nothing
 *  curated in it to lose — but running the generator would leave it with the
 *  generator's line endings, which reads as a spurious diff. It is restored
 *  here so running this suite leaves the working tree as it found it. */
const iconRegistry = join(repo, 'app/src/components/ui/icon-registry.ts')

/** Runs the generator and returns what it printed. */
function runGenerator(): string {
  const iconBefore = readFileSync(iconRegistry, 'utf8')
  try {
    return execFileSync('node', [generator], {
      cwd: repo,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  } catch (error) {
    /* The generator exits non-zero when it skipped a file. That is the
     * behaviour under test, not a failure of the test. */
    return `${error.stdout ?? ''}${error.stderr ?? ''}`
  } finally {
    writeFileSync(iconRegistry, iconBefore, 'utf8')
  }
}

describe('the generator refuses to drop curated navigation', () => {
  it('reports the nav entry it would lose instead of writing the file', () => {
    const stdout = runGenerator()

    /* The Vehicle Cost Report screen was added after the bundle was frozen.
     * Its nav entry has no design source, so regenerating nav.ts would drop
     * it — and the entry is the only thing making that screen reachable from
     * the sidebar. */
    expect(stdout).toMatch(/SKIPPED nav\.ts/)
    expect(stdout).toMatch(/NAV drops "Finance › Vehicle Cost Report"/)
  })

  it('reports the spec screens it would lose', () => {
    const stdout = runGenerator()

    expect(stdout).toMatch(/SKIPPED spec-screens\.ts/)
    expect(stdout).toMatch(/SPEC_SCREENS drops "Vehicle-Cost-Report"/)
  })

  it('reports the spec details it would lose', () => {
    const stdout = runGenerator()

    expect(stdout).toMatch(/SKIPPED spec-screen-details\.ts/)
    expect(stdout).toMatch(/SPEC_SCREEN_DETAILS drops "238"/)
  })

  it('leaves the guarded files exactly as they were', () => {
    const before = GUARDED.map((f) => readFileSync(join(generated, f), 'utf8'))

    const stdout = runGenerator()

    /* The committed files are the truth for a guarded file: the generator
     * must not have rewritten them. */
    const after = GUARDED.map((f) => readFileSync(join(generated, f), 'utf8'))
    for (const [i, file] of GUARDED.entries()) {
      expect(after[i], `${file} was rewritten by a skipped regeneration`).toBe(before[i])
    }

    /* And the run must say so, rather than exiting quietly. */
    expect(stdout).toMatch(/left as it is/)
  })

  it('names the missing design source, so the fix is actionable', () => {
    const stdout = runGenerator()

    /* The report tells the reader where to fix it — the bundle — rather than
     * only that something was lost. */
    expect(stdout).toMatch(/project\/gms-data\.js/)
  })
})
