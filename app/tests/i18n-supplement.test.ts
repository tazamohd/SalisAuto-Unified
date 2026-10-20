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
 *  ("Todo" from `'todo'`), or a rule name lowercased mid-sentence. */
const variants = (key: string) => [
  key,
  key.toLowerCase(),
  key.charAt(0).toLowerCase() + key.slice(1),
  key.charAt(0).toUpperCase() + key.slice(1),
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

  /** The scan is O(keys x variants x source): ~2,900 keys, four case variants
   *  each, against every `.ts`/`.tsx` file under `src/` joined into one ~6 MB
   *  string. Measured at ~4 s alone and ~19 s when the whole suite's workers are
   *  competing for the machine, which sat just under the 20 s default and
   *  tipped over it as keys were added — a timeout on scheduling latency, not a
   *  finding. The assertion is untouched: the orphan list must still be empty.
   *  Only the clock it is given is bigger. */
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
