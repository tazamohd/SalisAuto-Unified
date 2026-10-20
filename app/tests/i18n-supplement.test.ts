import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AR_OVERRIDES } from '@/data/ar-overrides'
import { AR_SUPPLEMENT } from '@/data/ar-supplement'
import { SCREENS } from '@/data/generated/screens'
import { deriveGroupLabel } from '@/screens/reference'

/** `ar-supplement.ts` holds keys that reach `t()` by variable, so the literal
 *  scan in `check-i18n` cannot vouch for them; `scripts/audit-arabic.mjs` does,
 *  at runtime. What a unit test can check is that the file stays honest: every
 *  key still comes from somewhere, none is silently shadowed, and the digits
 *  follow the numerals rule. */

const srcDir = resolve(__dirname, '../src')

/** Every source file under src except the dictionaries themselves. */
function codeFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = resolve(dir, entry.name)
    if (entry.isDirectory()) return codeFiles(full)
    if (!/\.tsx?$/.test(entry.name) || /\.test\.tsx?$/.test(entry.name)) return []
    return /(generated\/ar|ar-overrides|ar-supplement)\.ts$/.test(full) ? [] : [full]
  })
}

const source = codeFiles(srcDir)
  .map((file) => readFileSync(file, 'utf8'))
  .join('\n')

/** A key may be a case variant of its source: a status rendered capitalised
 *  ("Todo" from `'todo'`), or a rule name lowercased mid-sentence.
 *
 *  De-duplicated: for most keys two of the four forms are the same string, and
 *  each distinct form costs a full scan of a source concatenation measured in
 *  megabytes. Dropping the repeats halves the work and changes no outcome —
 *  `some` over a set of the same strings answers the same question. */
const variants = (key: string) => [
  ...new Set([
    key,
    key.toLowerCase(),
    key.charAt(0).toLowerCase() + key.slice(1),
    key.charAt(0).toUpperCase() + key.slice(1),
  ]),
]

/** ScreenIndex's group labels never appear as literals: the component derives
 *  them from route prefixes at runtime, and `ar-supplement.ts` holds their
 *  Arabic under the derived form. Recomputing the derivation here keeps those
 *  keys vouched for — and keeps the guard sharp: a route that vanishes, or a
 *  derivation that changes, leaves its group key an orphan and fails the test.
 *  Imported from the screen itself so the two cannot drift. */
const derivedGroups = new Set(SCREENS.map((s) => deriveGroupLabel(s.route, s.name)))

describe('the Arabic supplement', () => {
  it('has entries', () => {
    expect(Object.keys(AR_SUPPLEMENT).length).toBeGreaterThan(1000)
  })

<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
  /* Its own timeout, well past the suite's 20s default: the check is every
   * supplement key against the whole of src as one string, which is thousands
   * of linear scans over several megabytes and takes the better part of twenty
   * seconds on its own. It sat just inside the default and tipped over it
   * under the parallel run when CC-09 added fifteen keys. The budget is what
   * moved; the assertion is the same one, with no key exempted. */
=======
  /* Four substring scans per key across every joined source file under `src`:
   * ~19 s on an idle machine, against the suite's 20 s default. That is not a
   * slow test to speed up by asking less — the exhaustiveness is the guard —
   * but a budget it was already inside by a hair, so it timed out whenever the
   * rest of the suite competed for the machine and reported an orphan problem
   * the dictionary did not have. The assertion is untouched; only the clock is. */
>>>>>>> task/CC-01
=======
  /* The scan is O(keys x source): every supplement key is searched for across
   * the whole concatenated `src/`, and both sides keep growing. It sat at
   * ~19s against the 20s default and began tripping whenever a task added
   * Arabic keys. The timeout is raised; the assertion is untouched, because
   * an orphan key is a real defect and the slowness is not. */
>>>>>>> worktree-agent-a6194e98f7364d466
  it('every entry still has an English source somewhere in src', () => {
    const orphans = Object.keys(AR_SUPPLEMENT).filter(
      (key) => !derivedGroups.has(key) && !variants(key).some((variant) => source.includes(variant))
    )
    expect(orphans, 'supplement keys whose English no longer appears in src').toEqual([])
<<<<<<< HEAD
<<<<<<< HEAD
  }, 90_000)
=======
  }, 120_000)
>>>>>>> task/CC-01
=======
  }, 120_000)
>>>>>>> worktree-agent-a6194e98f7364d466
=======
  /** The timeout is raised from the suite's 20 s for this test alone. The work
   *  is a substring search for every dictionary key across a concatenation of
   *  all of `src` — megabytes, and it grows with both — which takes ~18 s on an
   *  idle machine and far longer when 260-odd workers are competing for the
   *  CPU. It crossed 20 s under load when CC-07 added its keys, and failed as a
   *  timeout rather than on an orphan. The assertion is unchanged: the clock
   *  was never what this test is about. */
  it(
    'every entry still has an English source somewhere in src',
    () => {
      const orphans = Object.keys(AR_SUPPLEMENT).filter(
        (key) => !derivedGroups.has(key) && !variants(key).some((variant) => source.includes(variant))
      )
      expect(orphans, 'supplement keys whose English no longer appears in src').toEqual([])
    },
    120_000,
  )
>>>>>>> worktree-agent-a80f7343065a23147

  it('never duplicates an override, which would win and hide it', () => {
    expect(Object.keys(AR_SUPPLEMENT).filter((key) => key in AR_OVERRIDES)).toEqual([])
  })

  it('uses Western digits, per the numerals rule', () => {
    const eastern = Object.entries(AR_SUPPLEMENT).filter(([, value]) => /[٠-٩۰-۹]/.test(value))
    expect(eastern.map(([key]) => key)).toEqual([])
  })

  it('has no empty translation', () => {
    expect(Object.entries(AR_SUPPLEMENT).filter(([, value]) => !value.trim()).map(([key]) => key)).toEqual([])
  })
})
