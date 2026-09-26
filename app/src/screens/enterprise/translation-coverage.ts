/** Translation coverage, measured from what the app actually ships (BLK-013,
 *  Globalization Layer).
 *
 *  Two measurements, both computed from real data rather than asserted:
 *
 *  1. **The dictionary.** The Arabic the app renders comes from three maps,
 *     merged in this order by `PreferencesProvider`: the generated `AR`
 *     (from the design bundle), `AR_SUPPLEMENT`, and `AR_OVERRIDES` (which
 *     wins on a clash). This counts the English source strings that have an
 *     Arabic entry, how many the hand-kept maps add or correct, and how many
 *     are deliberately left in Latin script (brand names, units, codes — an
 *     entry whose Arabic is identical to its English).
 *  2. **The screens.** `master-registry.ts` flags every rendered screen the CI
 *     Arabic audit has not certified (`ARABIC_MISSING`). The share of rendered
 *     screens *without* that flag is a measured figure, not a target.
 *
 *  What this cannot measure, and does not pretend to: a string that reaches
 *  `t()` only at runtime (a status read from a row) has no static key to count.
 */
import type { RegistryEntry } from '@/data/registry-types'

export interface DictionaryCoverage {
  /** Distinct English source strings with an Arabic entry after the merge. */
  translated: number
  generated: number
  /** Keys the two hand-kept maps add that the generated map lacks. */
  addedByHand: number
  /** Generated entries a hand-kept map replaces with a different Arabic. */
  corrected: number
  /** Entries whose Arabic is identical to the English — kept in Latin on
   *  purpose (brand names, units, codes). */
  keptLatin: number
}

export function measureDictionaries(
  generated: Readonly<Record<string, string>>,
  supplement: Readonly<Record<string, string>>,
  overrides: Readonly<Record<string, string>>,
): DictionaryCoverage {
  const merged: Record<string, string> = { ...generated, ...supplement, ...overrides }
  let translated = 0
  let keptLatin = 0
  for (const [english, arabic] of Object.entries(merged)) {
    if (!arabic || !arabic.trim()) continue
    translated += 1
    if (arabic.trim() === english.trim()) keptLatin += 1
  }
  let addedByHand = 0
  let corrected = 0
  for (const key of new Set([...Object.keys(supplement), ...Object.keys(overrides)])) {
    if (!(key in generated)) addedByHand += 1
    else if (merged[key] !== generated[key]) corrected += 1
  }
  return { translated, generated: Object.keys(generated).length, addedByHand, corrected, keptLatin }
}

export interface ScreenCoverage {
  /** Rendered screens in the registry. */
  screens: number
  /** Of those, the ones the CI Arabic audit has certified. */
  certified: number
}

/** The statuses of a screen that is built and renders. Planned, blocked,
 *  reference-only, deprecated and redirect entries have no page of their own
 *  to certify, so they are outside both numbers. */
const RENDERED: ReadonlySet<string> = new Set([
  'IMPLEMENTED',
  'DATA_BACKED',
  'TESTED',
  'VISUAL_VERIFIED',
  'PRODUCTION_READY',
])

/** Counts rendered screens and how many are free of the `ARABIC_MISSING`
 *  flag. */
export function measureScreens(registry: readonly Pick<RegistryEntry, 'status' | 'flags'>[]): ScreenCoverage {
  const rendered = registry.filter((entry) => RENDERED.has(entry.status))
  const certified = rendered.filter((entry) => !entry.flags.includes('ARABIC_MISSING')).length
  return { screens: rendered.length, certified }
}

/** A whole-number percentage, or null when there is nothing to divide by. */
export function share(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null
}
