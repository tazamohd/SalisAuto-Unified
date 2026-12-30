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
import { sql, type SQL } from 'drizzle-orm'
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
 *  Exactly one of the two selectors is set, and the two are the two features
 *  that share this port:
 *
 *  - **Retention** (V5-04) passes `olderThan` — "everything older than the
 *    policy's period".
 *  - **A data-subject erasure request** (OC-03) passes `subjectIds` — "this
 *    person's rows, whatever their age".
 *
 *  An eraser handed neither throws rather than guessing, because the guess —
 *  "everything" — is the one answer that must never be reached by accident.
 *  An eraser handed both throws too: the two mean different things, and
 *  picking one silently would erase a different set than the caller asked
 *  for. */
export interface ErasureSelector {
  /** Rows whose class date is strictly older than this instant are due. */
  olderThan?: Date
  /** The data subjects whose rows are to be erased — `customers` ids, not ids
   *  of the eraser's own source table. Each eraser knows which of its columns
   *  points at a customer (`subjectColumn`), and a class that has no such
   *  column cannot honour this selector at all. */
  subjectIds?: readonly string[]
}

/** A selector after the port has worked out which of the two it is.
 *
 *  A discriminated union rather than two optional fields, so an eraser cannot
 *  read the one the caller did not set. `resolveSelector` is the only way to
 *  make one. */
export type ResolvedSelector =
  | { kind: 'older_than'; cutoff: Date }
  | { kind: 'subjects'; subjectIds: readonly string[] }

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
  /** The column on `sourceTable` that points at the `customers` row a data
   *  subject *is*, or null when the class holds no such link.
   *
   *  This is what decides whether OC-03 can act on the class at all, and it
   *  is a fact about the schema rather than a policy choice:
   *
   *  - `customers` → `id` (the subject's own row)
   *  - `vehicles`, `call_logs` → `customer_id`
   *  - `leads` → **null**. A lead that was never converted carries no link to
   *    a customer record; `leads` has no `customer_id` and no path to one.
   *    Matching on a name instead would erase the wrong people's rows, so the
   *    eraser refuses and the request records the class as unlinkable. See
   *    `docs/gov-access/identity-verification.md`.
   *
   *  Retention never reads it: an age-based sweep needs no subject. */
  readonly subjectColumn: string | null
  /** The rows belonging to these customers, where `subjectColumn` does not hold
   *  the customer's id itself (it is a job card's). Without it a row already
   *  erased for the person would be reported as never held. */
  readonly subjectPredicate?: (subjectIds: readonly string[]) => SQL
  /** A file a retention policy archived for these customers. The ledger already
   *  lists the row, so `plan` leaves it out; a person's own request must still
   *  reach it. Returns how many there are, and with `apply` queues them for
   *  deletion. */
  readonly archivedFiles?: (tx: Tx, subjectIds: readonly string[], apply: boolean) => Promise<number>
  /** Which rows are due, excluding any this eraser has already handled.
   *  Writes nothing. */
  plan(tx: Tx, selector: ErasureSelector): Promise<ErasurePlan>
  /** Anonymises the planned rows and records each one in the ledger.
   *
   *  Runs inside the caller's transaction, so the anonymisation and its ledger
   *  row either both land or neither does — the same boundary `withTenant`
   *  gives every other write in this system. An eraser that committed on its
   *  own could anonymise a row and then fail to record that it had. */
  apply(tx: Tx, plan: ErasurePlan, action: RetentionAction, by: ErasedBy): Promise<ErasureOutcome>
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
export function resolveSelector(
  selector: ErasureSelector,
  eraser: Pick<DataClassEraser, 'dataClass' | 'subjectColumn'>,
): ResolvedSelector {
  const hasCutoff = selector.olderThan !== undefined
  const hasSubjects = selector.subjectIds !== undefined

  if (hasCutoff && hasSubjects) {
    /* "Older than X" and "belonging to this person" are different row sets.
     * Honouring one and dropping the other would erase a set the caller never
     * asked for, so neither is honoured. */
    throw new Error('an erasure selector carries both a cutoff and subjects: give one, not both')
  }
  if (hasSubjects) {
    if (!eraser.subjectColumn) {
      throw new SubjectSelectionUnsupported(eraser.dataClass)
    }
    /* An empty list is not "everyone". It is a caller that resolved no
     * subjects, and the honest plan for it is an empty one — which
     * `plan` returns without a query. */
    return { kind: 'subjects', subjectIds: selector.subjectIds ?? [] }
  }
  if (!selector.olderThan) {
    /* The tempting default is "every row", which is why there is none. */
    throw new Error('an erasure plan needs a cutoff or a subject: an eraser will not select every row by default')
  }
  return { kind: 'older_than', cutoff: selector.olderThan }
}

/** Where a ledger row came from: the retention run, or the erasure request.
 *
 *  `retention_erasures` records both features' work, which is what makes them
 *  idempotent *with respect to each other* — a row retention already
 *  anonymised is not erased a second time by a subject request, and the
 *  request's response can honestly say it was already gone. The discriminator
 *  and the CHECK in `0105_erasure_requests.sql` keep the two ids from being
 *  confused for one another. */
export type ErasedBy =
  | { kind: 'retention_run'; runId: string }
  | { kind: 'erasure_request'; requestId: string }

/** Asked to select by subject on a class that holds no link to one.
 *
 *  A refusal about the schema, not a failure: `leads` has no `customer_id`, so
 *  there is no honest way to find "this person's leads". The request records
 *  the class as unlinkable and says so in the response, rather than matching
 *  on a name and erasing a stranger's row. */
export class SubjectSelectionUnsupported extends Error {
  readonly dataClass: string

  constructor(dataClass: string) {
    super(
      `The data class "${dataClass}" holds no link to a data subject, so rows belonging to one person cannot be selected from it.`,
    )
    this.name = 'SubjectSelectionUnsupported'
    this.dataClass = dataClass
  }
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
 *  `anonymise`; the CHECK in `0104_retention.sql` pins that correspondence. */
export async function claimRows(
  tx: Tx,
  input: {
    orgId: string
    dataClass: DataClassId
    sourceTable: string
    sourceIds: readonly string[]
    action: RetentionAction
    by: ErasedBy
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
       * the CHECK in `0104_retention.sql` and read as a successful archive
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
      erasedBy: input.by.kind,
      runId: input.by.kind === 'retention_run' ? input.by.runId : null,
      requestId: input.by.kind === 'erasure_request' ? input.by.requestId : null,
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
