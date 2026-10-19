/** The `DataClassEraser` port (V5-04, and the seam OC-03 will reuse).
 *
 *  A **port** is our own interface. What a data class is, what "due" means and
 *  what anonymising one costs are decided here, so that the two features that
 *  need erasure — retention (time-based, this task) and a data-subject erasure
 *  request (request-based, OC-03) — share one implementation per class instead
 *  of two that drift. Retention asks "which rows are older than the policy";
 *  a subject request asks "which rows belong to this person"; both then call
 *  the same `apply`.
 *
 *  Four things this port is careful about.
 *
 *  **1. Planning and applying are separate calls.** `plan` answers "what would
 *  you touch, and how many rows is that" without writing anything, and
 *  `apply` does the work. A job that could only act blind would have no way to
 *  report a dry run, and no way for a route to show an administrator what a
 *  policy is about to do to their data.
 *
 *  **2. An eraser never deletes.** `apply` overwrites identifying columns in
 *  place, and for `archive` it first snapshots the whole row into
 *  `retention_erasures`. A row that vanished could not be shown to have been
 *  handled, and every figure built on it — how many jobs, what revenue — would
 *  move when a retention policy ran. An implementation that issues a DELETE
 *  does not implement this port.
 *
 *  **3. Idempotency is the port's contract, not the caller's.** `plan` must
 *  exclude rows that already carry a `retention_erasures` entry for its class,
 *  so running the job twice is a no-op the second time. The unique index on
 *  that table is the backstop, not the mechanism: it turns a concurrent double
 *  run into an insert that does nothing rather than a second anonymisation.
 *  `tests/retention.test.ts` proves this by running the whole job twice and
 *  comparing.
 *
 *  **4. An exempt class has no eraser, and asking for one throws.** The
 *  classes the law requires us to keep carry `exempt: true` in the contract's
 *  `DATA_CLASSES`, and the registry refuses to hand one out. The refusal is an
 *  explicit `ExemptDataClass`, not an empty plan: "the law requires this
 *  record" and "nothing was due" are different answers, and a caller that
 *  cannot tell them apart would report the wrong one to an administrator.
 */
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  RETENTION_EXEMPT_MESSAGE,
  type DataClassId,
  type LocalizedMessage,
  type RetentionAction,
} from '@salis/contract'
import { retentionErasures } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** What the caller is asking to have erased.
 *
 *  Exactly one of the two selectors is set. Retention passes `olderThan`; a
 *  subject request (OC-03) will pass `subjectIds`. An eraser that is handed
 *  neither throws rather than guessing, because the guess — "everything" — is
 *  the one answer that must never be reached by accident. */
export interface ErasureSelector {
  /** Rows whose class date is strictly older than this instant are due. */
  olderThan?: Date
  /** The specific rows to erase, by the id of the class's own source table.
   *  Reserved for OC-03; no caller passes it yet. */
  subjectIds?: readonly string[]
}

/** A plan: what this eraser would touch, without touching it. */
export interface ErasurePlan {
  dataClass: DataClassId
  /** The source table and the ids within it. Resolved up front so `apply`
   *  writes the ledger and the anonymisation against the same row set, and a
   *  row that became due between the two calls is left for the next run
   *  rather than handled half-way. */
  sourceTable: string
  sourceIds: readonly string[]
}

/** What `apply` did. */
export interface ErasureOutcome {
  dataClass: DataClassId
  action: RetentionAction
  rowsAffected: number
}

/** Our own interface for "erase this class". */
export interface DataClassEraser {
  /** The class this eraser implements. */
  readonly dataClass: DataClassId
  /** The table it writes to — one of the class's own `tables`. */
  readonly sourceTable: string
  /** Which rows are due, excluding any this eraser has already handled.
   *  Writes nothing. */
  plan(tx: Tx, selector: ErasureSelector): Promise<ErasurePlan>
  /** Anonymises the planned rows and records each one in the ledger.
   *
   *  Runs inside the caller's transaction, so the anonymisation and its ledger
   *  row either both land or neither does — the same boundary `withTenant`
   *  gives every other write in this system. An eraser that committed on its
   *  own could anonymise a row and then fail to record that it had. */
  apply(tx: Tx, plan: ErasurePlan, action: RetentionAction, runId: string): Promise<ErasureOutcome>
}

/** Asked for an eraser for a class the law requires us to keep.
 *
 *  Not a failure of the job — a refusal, and the distinction is the point. The
 *  route turns it into a 422 carrying both languages, and the job records the
 *  class as skipped with reason `exempt` rather than as an error. */
export class ExemptDataClass extends Error {
  readonly dataClass: string
  readonly messageEn: string
  readonly messageAr: string

  constructor(dataClass: string, reason?: LocalizedMessage | null) {
    super(reason?.en ?? RETENTION_EXEMPT_MESSAGE.en)
    this.name = 'ExemptDataClass'
    this.dataClass = dataClass
    this.messageEn = reason?.en ?? RETENTION_EXEMPT_MESSAGE.en
    this.messageAr = reason?.ar ?? RETENTION_EXEMPT_MESSAGE.ar
  }
}

/** Asked for an eraser for a class id the taxonomy does not know, or one that
 *  has no implementation registered.
 *
 *  Distinct from `ExemptDataClass`: this one means the product is incomplete,
 *  not that the law is in the way. The job records it as a per-class failure
 *  with this message, so a class added to the taxonomy without an eraser shows
 *  up on the admin screen instead of silently never running. */
export class EraserNotRegistered extends Error {
  readonly dataClass: string

  constructor(dataClass: string) {
    super(
      `No eraser is registered for the data class "${dataClass}", so a retention policy for it cannot be honoured.`,
    )
    this.name = 'EraserNotRegistered'
    this.dataClass = dataClass
  }
}

/** The `olderThan` instant a policy's period implies, computed by the
 *  database rather than in JavaScript.
 *
 *  `now() - make_interval(months => n)` is what the erasers' predicates use,
 *  and calendar months are not a fixed number of days: computing the cutoff
 *  here in JS would disagree with the database about what "18 months ago"
 *  means on the 31st, and the disagreement would show up as rows that are due
 *  on one code path and not the other. */
export async function cutoffForMonths(tx: Tx, months: number): Promise<Date> {
  const rows = (await tx.execute(
    sql`select (now() - make_interval(months => ${months}))::timestamptz as cutoff`,
  )) as unknown as { cutoff: Date | string }[]
  const value = rows[0]?.cutoff
  if (!value) {
    /* Unreachable against PostgreSQL — the statement always returns one row —
     * and thrown rather than defaulted, because every default here is a
     * cutoff, and a wrong cutoff erases the wrong data. */
    throw new Error('the database did not return a retention cutoff')
  }
  return value instanceof Date ? value : new Date(value)
}

/** The selector's cutoff, or a throw.
 *
 *  Shared by every eraser's `plan` so none of them has to decide what an empty
 *  selector means. See `ErasureSelector`: the tempting default is "everything",
 *  which is why there is none. */
export function requireCutoff(selector: ErasureSelector): Date {
  if (selector.subjectIds) {
    /* Loud rather than ignored. `subjectIds` is the selector OC-03 will pass,
     * and no eraser implements it yet; silently falling through to the cutoff
     * branch would erase rows by AGE for a caller that asked to erase rows by
     * PERSON — the wrong rows, with no error. */
    throw new Error(
      'selecting by subject is not implemented yet: no eraser honours ErasureSelector.subjectIds (OC-03)',
    )
  }
  if (!selector.olderThan) {
    throw new Error('a retention plan needs a cutoff: an eraser will not select every row by default')
  }
  return selector.olderThan
}

/** The shape an anonymised value takes in a column under a UNIQUE index.
 *
 *  `customers.phone` and `call_logs.phone` sit under a unique index per
 *  tenant, so a constant placeholder would collide the moment a second row was
 *  anonymised — and the collision would abort the whole run. The erasers build
 *  `'anon:' || id` instead: the row's own id makes it unique by construction,
 *  a ULID is 26 characters so the result is 31 and fits the narrowest such
 *  column (`varchar(32)`), and it is recognisable on sight, which matters when
 *  someone is looking at a row and wondering what happened to it. This
 *  constant is the prefix they share, so a reader can find every one of them.
 */
export const ANONYMISED_PREFIX = 'anon:'

/** Writes one ledger row per planned source row, and returns how many landed.
 *
 *  `ON CONFLICT DO NOTHING` against `retention_erasures_once_idx` is what makes
 *  a concurrent second run harmless: the loser inserts nothing, and the count
 *  it reports is the number of rows it actually claimed. Every eraser calls
 *  this *before* it anonymises and anonymises only what it claimed, so two
 *  runs racing cannot both anonymise the same row — and a row whose ledger
 *  entry rolls back is not anonymised either, because both are in the caller's
 *  one transaction.
 *
 *  `snapshot` is the pre-anonymisation row for `archive` and null for
 *  `anonymise`; the CHECK in `0103_retention.sql` pins that correspondence. */
export async function claimRows(
  tx: Tx,
  input: {
    orgId: string
    dataClass: DataClassId
    sourceTable: string
    sourceIds: readonly string[]
    action: RetentionAction
    runId: string
    /** The rows as they are now, keyed by id. Required for `archive`, ignored
     *  for `anonymise` — see the port header. */
    snapshots?: ReadonlyMap<string, Record<string, unknown>>
  },
): Promise<string[]> {
  if (input.sourceIds.length === 0) return []

  const values = input.sourceIds.map((sourceId) => {
    let snapshot: Record<string, unknown> | null = null
    if (input.action === 'archive') {
      snapshot = input.snapshots?.get(sourceId) ?? null
      /* Thrown rather than defaulted to `{}`. An empty snapshot would satisfy
       * the CHECK in `0103_retention.sql` and read as a successful archive
       * while holding none of the row it claimed to keep — the one failure
       * that would make `archive` a lie. Throwing rolls the whole class back,
       * so the source row is not anonymised either, and the error lands on
       * the run's item row where someone will see it. */
      if (!snapshot) {
        throw new Error(
          `archive of ${input.sourceTable}:${sourceId} has no snapshot to keep; refusing to record an empty archive`,
        )
      }
    }
    return {
      id: ulid(),
      orgId: input.orgId,
      dataClass: input.dataClass,
      sourceTable: input.sourceTable,
      sourceId,
      action: input.action,
      runId: input.runId,
      snapshot,
    }
  })

  const claimed = await tx
    .insert(retentionErasures)
    .values(values)
    .onConflictDoNothing({
      target: [
        retentionErasures.orgId,
        retentionErasures.dataClass,
        retentionErasures.sourceTable,
        retentionErasures.sourceId,
      ],
    })
    .returning({ sourceId: retentionErasures.sourceId })

  return claimed.map((row) => row.sourceId)
}
