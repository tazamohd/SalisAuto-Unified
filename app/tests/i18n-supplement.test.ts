import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadArOverrides } from '@/data/ar-overrides'
import { AR_SUPPLEMENT } from '@/data/ar-supplement'
import { SCREENS } from '@/data/generated/screens'
import { deriveGroupLabel } from '@/screens/reference'

/** `ar-supplement.ts` holds keys that reach `t()` by variable, so the literal
 *  scan in `check-i18n` cannot vouch for them; `scripts/audit-arabic.mjs` does,
 *  at runtime. What a unit test can check is that the file stays honest: every
 *  key still comes from somewhere, none is silently shadowed, and the digits
 *  follow the numerals rule. */

const AR_OVERRIDES = await loadArOverrides()
const srcDir = resolve(__dirname, '../src')

/** Every source file under src except the dictionaries themselves. The
 *  overrides were sharded into ar-overrides-{1,2,3}.ts, so the family is
 *  excluded by prefix. */
function codeFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = resolve(dir, entry.name)
    if (entry.isDirectory()) return codeFiles(full)
    if (!/\.tsx?$/.test(entry.name) || /\.test\.tsx?$/.test(entry.name)) return []
    return /(generated\/ar|ar-overrides(-[123])?|ar-supplement)\.ts$/.test(full) ? [] : [full]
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

  /* Its own timeout, raised from the suite's 20s default for this test alone.
   * The work is O(keys x source): every supplement key is searched for across
   * the whole of `src` concatenated, which is megabytes, and both sides keep
   * growing. Four tasks measured it independently at ~18-19s on an idle
   * machine, so it sat inside the default by a hair and tripped whenever the
   * rest of the suite competed for the CPU — failing as a timeout rather than
   * on an orphan key, which is a far more misleading red. The budget is what
   * moved: the assertion is untouched and no key is exempted, because an
   * orphan key is a real defect and slowness is not. */
  it('every entry still has an English source somewhere in src', () => {
    const orphans = Object.keys(AR_SUPPLEMENT).filter(
      (key) => !derivedGroups.has(key) && !variants(key).some((variant) => source.includes(variant))
    )
    expect(orphans, 'supplement keys whose English no longer appears in src').toEqual([])
  }, 120_000)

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
