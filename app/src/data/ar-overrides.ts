/** The hand-authored MSA supplement — ~8,800 checked Arabic strings, no code.
 *
 *  Split into three shards (ar-overrides-1/2/3.ts) purely so the dictionary
 *  loads as three lazy chunks rather than one monolith: at ~7,900 strings the
 *  single chunk was 715.6 kB and then 781.7 kB raw against the 760 kB
 *  allowance check-bundle.mjs had given it, and the fix the allowance always
 *  named is this shard, not deleting translations. All three load in parallel
 *  — `t()` looks up arbitrary strings, so a reader who switches to Arabic
 *  needs the whole dictionary and partial loading would render mixed-language
 *  UI. Merging order with the other dictionaries (generated `ar`, then
 *  `ar-supplement`, then these) is unchanged: an override wins.
 *
 *  Adding a key: append it to whichever shard covers that surface; the three
 *  files keep the order the single file had, and each header says what it
 *  roughly covers. The orphan ratchet in `ar-coverage.test.ts` spans all
 *  three, exactly as it spanned the one file.
 *
 *  This module deliberately has NO static export of the merged record: a
 *  static re-export would fold the shards back into one chunk, which is the
 *  shape the bundle gate exists to prevent. Tests await the loader. */

/** One entry per chunk. Nothing merges until all three resolve, so a partial
 *  dictionary can never reach `t()`. */
const SHARDS: Array<() => Promise<Record<string, string>>> = [
  async () => (await import('./ar-overrides-1')).AR_OVERRIDES_1,
  async () => (await import('./ar-overrides-2')).AR_OVERRIDES_2,
  async () => (await import('./ar-overrides-3')).AR_OVERRIDES_3,
  async () => (await import('./ar-overrides-supplier')).AR_OVERRIDES_SUPPLIER,
  async () => (await import('./ar-overrides-fleet')).AR_OVERRIDES_FLEET,
  async () => (await import('./ar-overrides-insurer')).AR_OVERRIDES_INSURER,
  async () => (await import('./ar-overrides-workshop-partners')).AR_OVERRIDES_WORKSHOP_PARTNERS,
  async () => (await import('./ar-overrides-workshop-insurer')).AR_OVERRIDES_WORKSHOP_INSURER,
  async () => (await import('./ar-overrides-workshop-fleet')).AR_OVERRIDES_WORKSHOP_FLEET,
  async () => (await import('./ar-overrides-workshop-supplier')).AR_OVERRIDES_WORKSHOP_SUPPLIER,
]

let overridesCache: Record<string, string> | null = null

/** Resolve the hand-authored overrides, once per module instance.
 *
 *  Same contract as `preloadArabic()` in PreferencesProvider: callers that
 *  must show Arabic in the first paint await this; a mid-session switch
 *  awaits it so the language and its words change in the same paint. */
export async function loadArOverrides(): Promise<Record<string, string>> {
  if (overridesCache) return overridesCache
  const parts = await Promise.all(SHARDS.map((load) => load()))
  const merged: Record<string, string> = {}
  for (const part of parts) Object.assign(merged, part)
  overridesCache = merged
  return overridesCache
}

/** Drops the cache so the next load goes back through the dynamic imports.
 *  Only tests need this — the app keeps the dictionary for the session. */
export function resetArOverridesCacheForTests(): void {
  overridesCache = null
}
