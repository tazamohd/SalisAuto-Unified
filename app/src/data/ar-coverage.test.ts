import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { AR } from './generated/ar'
import { loadArOverrides } from './ar-overrides'
import { AR_SUPPLEMENT } from './ar-supplement'
import { SCREENS } from './generated/screens'
import { deriveGroupLabel } from '@/screens/reference'

const AR_OVERRIDES = await loadArOverrides()
const here = dirname(fileURLToPath(import.meta.url))
const screensDir = resolve(here, '../screens')
const srcDir = resolve(here, '..')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = resolve(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(full)
    return /\.tsx$/.test(entry.name) ? [full] : []
  })
}

/** Every non-dictionary, non-test source file under src/, concatenated once.
 *  The dictionaries themselves are skipped — a key always "appears" in the
 *  file that defines it. The overrides were sharded into ar-overrides-{1,2,3,4}.ts
 *  (one lazy chunk each; see ar-overrides.ts), so the whole family is excluded
 *  by prefix rather than by exact path. */
const DICTIONARIES = new Set(
  [
    'data/ar-overrides.ts',
    'data/ar-supplement.ts',
    'data/generated/ar.ts',
    'data/ar-overrides-1.ts',
    'data/ar-overrides-2.ts',
    'data/ar-overrides-3.ts',
    'data/ar-overrides-4.ts',
    'data/ar-overrides-6.ts',
    'data/ar-overrides-certs.ts',
    'data/ar-overrides-fleet.ts',
    'data/ar-overrides-insurance.ts',
  ].map((f) => resolve(srcDir, f)),
)
function allSource(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = resolve(dir, entry.name)
    if (entry.isDirectory()) return allSource(full)
    if (!/\.tsx?$/.test(entry.name) || /\.test\.tsx?$/.test(entry.name)) return []
    return DICTIONARIES.has(full) ? [] : [full]
  })
}
let corpus: string | undefined
let wordAt: Map<string, number[]> | undefined
/** Exact substring search, indexed because the corpus is ~4 MB and ~8,000
 *  keys times three spellings of plain `includes` costs several seconds. Each
 *  alphanumeric word of the corpus maps to its offsets; a spelling is looked up
 *  through the rarest word it contains that is bounded on both sides inside
 *  the spelling (a word touching either end may be a fragment of a longer
 *  one), and confirmed with `startsWith`. Same answers as `includes` — the
 *  ratchet count is identical either way — at a fraction of the time. */
function contains(text: string): boolean {
  const index = wordAt!
  let best: { offsets: number[]; at: number } | undefined
  for (const m of text.matchAll(/[A-Za-z0-9]+/g)) {
    if (m.index === 0 || m.index + m[0].length === text.length) continue
    const offsets = index.get(m[0])
    if (!offsets) return false
    if (!best || offsets.length < best.offsets.length) best = { offsets, at: m.index }
  }
  if (best) {
    const { offsets, at } = best
    return offsets.some((o) => o >= at && corpus!.startsWith(text, o - at))
  }
  // No bounded word. A text that opens with a word may open mid-word, so that
  // word is a suffix of some corpus word — found by walking the distinct words
  // (tens of thousands) rather than the whole corpus (millions of characters).
  const first = /^[A-Za-z0-9]+/.exec(text)?.[0]
  if (first === undefined) return corpus!.includes(text)
  if (first.length === text.length) {
    for (const word of index.keys()) if (word.includes(text)) return true
    return false
  }
  for (const [word, offsets] of index) {
    if (!word.endsWith(first)) continue
    const lead = word.length - first.length
    if (offsets.some((o) => corpus!.startsWith(text, o + lead))) return true
  }
  return false
}
/** ScreenIndex's group labels never appear as literals: the component derives
 *  them from route prefixes at runtime, so a grep of source cannot see them.
 *  Recomputing the derivation (from the screen itself, so the two cannot
 *  drift) vouches for their translations the same way
 *  tests/i18n-supplement.test.ts does. A route that vanishes, or a derivation
 *  that changes, leaves its label an orphan again and fails here. */
const derivedGroups = new Set(SCREENS.map((s) => deriveGroupLabel(s.route, s.name)))

/** A key counts as asked for when its text is anywhere in source: as written,
 *  JSON-escaped (double-quoted literal) or single-quote-escaped. This is fair
 *  to keys that reach `t()` by variable, as a JSX prop, from components/ or a
 *  data table, or through a multi-line call — none of which the screen regex
 *  below can see. */
function appearsInSource(key: string): boolean {
  if (derivedGroups.has(key)) return true
  if (corpus === undefined || wordAt === undefined) {
    corpus = allSource(srcDir).map((f) => readFileSync(f, 'utf8')).join('\n')
    wordAt = new Map()
    for (const m of corpus.matchAll(/[A-Za-z0-9]+/g)) {
      const list = wordAt.get(m[0])
      if (list) list.push(m.index)
      else wordAt.set(m[0], [m.index])
    }
  }
  const variants = new Set([key, JSON.stringify(key).slice(1, -1), key.replace(/'/g, "\\'")])
  for (const variant of variants) if (contains(variant)) return true
  return false
}

/** Overrides whose English source is nowhere in src/. A ratchet — it may fall,
 *  never rise (the convention of scripts/check-a11y.mjs BASELINE and
 *  check-bundle). The orphans are NOT bulk-pruned: some translate values the
 *  server supplies at runtime (bay names such as "Bay 2", statuses passed as
 *  `t(row.status)`), and deleting those would silently regress Arabic in live
 *  mode with nothing in the fixture build to notice. Prune one only after
 *  confirming no API value can carry it. */
const ORPHANED_OVERRIDES_BASELINE = 1550

/** `t()` falls back to the English source when a key is missing, so an
 *  untranslated string is invisible in tests and shows up as mixed-language UI
 *  for an Arabic user. This measures the gap instead of leaving it unseen. */
describe('Arabic coverage', () => {
  const used = new Set<string>()
  for (const file of sourceFiles(screensDir)) {
    for (const [, key] of readFileSync(file, 'utf8').matchAll(/\bt\('((?:[^'\\]|\\.)*)'\)/g)) {
      used.add(key)
    }
  }
  const untranslated = [...used].filter((key) => !AR_OVERRIDES[key] && !AR[key])

  it('collects the strings the screens translate', () => {
    expect(used.size).toBeGreaterThan(500)
  })

  // Both tests walk the whole source corpus; that is fast alone (around 2 s)
  // but a full run starts one worker per file, and CPU contention has pushed
  // the first one past the default 20 s timeout. Give them room to finish.
  it('no new override lands without a source that asks for it (ratchet)', () => {
    const orphaned = Object.keys(AR_OVERRIDES).filter((key) => !appearsInSource(key))
    expect(orphaned.length, 'overrides no source asks for').toBeLessThanOrEqual(ORPHANED_OVERRIDES_BASELINE)
  }, 60_000)

  it('every supplement key still appears in source (the ar-supplement.ts header rule)', () => {
    expect(Object.keys(AR_SUPPLEMENT).filter((key) => !appearsInSource(key))).toEqual([])
  }, 60_000)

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
