/** Types for `check-schema-compat.mjs`, which is plain JavaScript so it stays
 *  runnable as `node scripts/check-schema-compat.mjs` exactly like
 *  `check-migrations.mjs` (no tsx, no build) — the trade-off being that
 *  TypeScript cannot infer types for its importers. Declared here instead of
 *  hand-copied at every import site so the shapes cannot drift. */
export type FindingKind = 'breaking' | 'noted' | 'dynamic'

export interface Finding {
  kind: FindingKind
  file: string
  line: number
  statement: string
  why: string
}

export interface RangeVerdict {
  prevTip: string
  range: string[]
  diverged: false
  findings: Finding[]
  verdict: 'additive' | 'incompatible'
}

export interface Diverged {
  diverged: true
  reason: string
}

export interface JournalFile {
  entries: { idx: number; tag: string }[]
}

export declare function scanSql(file: string, text: string): Finding[]
export declare function compareJournals(
  prev: JournalFile,
  neu: JournalFile,
): { prevTip: string; range: string[]; diverged: false } | Diverged
export declare function verdictOf(range: string[], findings: Finding[]): RangeVerdict
