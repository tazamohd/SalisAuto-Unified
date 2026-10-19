/** The erasers this build ships with, one per non-exempt data class (V5-04).
 *
 *  Every one of them has the same four-step shape, and the order is the whole
 *  of the correctness argument:
 *
 *    1. `plan` selects rows whose class date is older than the cutoff AND that
 *       carry no `retention_erasures` entry for this class. The second half is
 *       what makes a second run a no-op.
 *    2. `apply` reads the planned rows in full, so an `archive` has something
 *       to snapshot. Skipped for `anonymise`, which keeps no copy.
 *    3. `claimRows` inserts the ledger entries with `ON CONFLICT DO NOTHING`
 *       and returns only the ids it actually claimed.
 *    4. The anonymising UPDATE runs against *those* ids, never against the
 *       plan. A concurrent run that claimed a row first therefore anonymises
 *       it exactly once, and the loser updates nothing.
 *
 *  All four steps are in the caller's transaction (`withTenant`), so a failure
 *  anywhere rolls back the ledger and the anonymisation together. There is no
 *  state in which a row is anonymised but unrecorded, or recorded but intact.
 *
 *  **Which columns each eraser clears is a judgement, and it is written down.**
 *  Anonymising too much breaks the workshop's own history (a job filed under a
 *  plate nobody can find is a job nobody can honour a warranty on); too little
 *  leaves the person identifiable and the policy pointless. Each eraser's
 *  header says what it clears, what it keeps and why.
 */
import { and, eq, inArray, isNull, lt, or, sql, type SQL } from 'drizzle-orm'
import type { DataClassId, RetentionAction } from '@salis/contract'
import { callLogs, customers, leads, retentionErasures, vehicles } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import {
  ANONYMISED_PREFIX,
  claimRows,
  resolveSelector,
  SubjectSelectionUnsupported,
  type DataClassEraser,
  type ErasedBy,
  type ErasurePlan,
  type ErasureOutcome,
  type ErasureSelector,
} from '../ports/eraser'

/** `NOT EXISTS (… retention_erasures …)` for one class and table — the clause
 *  that makes every eraser idempotent.
 *
 *  Written once here rather than four times: an eraser that forgot it would
 *  re-anonymise rows it had already handled on every run, which is both a
 *  pointless write and, for `archive`, a second snapshot of a row that no
 *  longer holds what the first one captured.
 *
 *  `sourceTable` names both the ledger's `source_table` value and the table
 *  the correlated subquery joins against, so the two cannot drift apart. It is
 *  interpolated as an identifier, and it is never caller-supplied: each eraser
 *  passes its own `sourceTable` constant. */
function notAlreadyErased(dataClass: DataClassId, sourceTable: string): SQL {
  const table = sql.raw(sourceTable)
  return sql`not exists (
    select 1 from ${retentionErasures} re
     where re.org_id = ${table}.org_id
       and re.data_class = ${dataClass}
       and re.source_table = ${sourceTable}
       and re.source_id = ${table}.id
  )`
}

/** `org_id = app_org()` — the tenant predicate, written explicitly.
 *
 *  RLS already confines every query to the caller's tenant, and `db/tenant.ts`
 *  says plainly that a handler adding its own `WHERE org_id = …` is "writing a
 *  second, redundant defence rather than the only one". This is the place that
 *  redundancy is worth paying for, and the reason is asymmetry: every other
 *  handler's worst case under a missing policy is showing a row it should not
 *  have shown, which is bad and reversible. This job's worst case is
 *  anonymising another tenant's data, which is unrecoverable. So the predicate
 *  is written, and it is the wrapped `(select app_org())` form the migrations
 *  use so PostgreSQL evaluates it once per statement.
 *
 *  It also keeps the ledger honest. `claimRows` stamps each ledger row with
 *  the running tenant's `org_id`, and the idempotency clause below matches on
 *  `re.org_id = <table>.org_id`; a plan that could reach a row belonging to
 *  another org would write a ledger entry that never matches it again, so the
 *  row would look due on every run and be claimed on none. That is exactly
 *  what this predicate's absence produced on a superuser connection, where
 *  RLS is bypassed, and it is how the bug was found.
 *
 *  `tests/retention.test.ts` pins both halves. Most of its cases run the
 *  engine on the application role, because that is what the job and the route
 *  actually use; the one cross-tenant case runs it on the owner connection on
 *  purpose, so RLS is out of the picture and this predicate is the only thing
 *  left to test. Remove the line below and that case fails. */
function sameTenant(table: string): SQL {
  return sql`${sql.raw(table)}.org_id = (select app_org())`
}

/** `<expression> < <cutoff>` with the cutoff bound as the driver needs it.
 *
 *  A `Date` handed to a raw `sql` template has no column behind it, so drizzle
 *  passes it to `postgres` unmapped and the driver refuses it ("the string
 *  argument must be of type string"). Comparing against a column
 *  (`lt(callLogs.startedAt, cutoff)`) works because the column carries the
 *  mapper; a `coalesce(...)` expression does not. So the instant is bound as
 *  ISO text with an explicit cast, which is also what makes the comparison
 *  unambiguous when the left side is a `date` widened to `timestamptz`. */
function olderThan(expression: SQL, cutoff: Date): SQL {
  return sql`${expression} < ${cutoff.toISOString()}::timestamptz`
}

/** `<subjectColumn> IN (…)` — the OC-03 predicate.
 *
 *  The subject is a `customers` row, and each class names the column of its
 *  own that points at one. Written here rather than per eraser for the reason
 *  `notAlreadyErased` is: three classes link through `customer_id` and one
 *  through its own `id`, and the difference is a column name, not logic. */
function belongsToSubject(table: string, subjectColumn: string, subjectIds: readonly string[]): SQL {
  const column = sql.raw(`${table}.${subjectColumn}`)
  return sql`${column} in ${subjectIds}`
}

/** The id list a plan carries, after the caller's selector is resolved.
 *
 *  Both features funnel through here, so neither can forget the idempotency
 *  clause or the tenant predicate: the eraser supplies only the two queries
 *  and this picks which one the selector asked for. */
async function planIds(
  input: {
    dataClass: DataClassId
    sourceTable: string
    subjectColumn: string | null
    selector: ErasureSelector
    /** Rows older than the cutoff (retention). */
    due: (cutoff: Date) => Promise<{ id: string }[]>
    /** Rows belonging to these subjects (an erasure request). */
    forSubjects: (subjectIds: readonly string[]) => Promise<{ id: string }[]>
  },
): Promise<ErasurePlan> {
  const resolved = resolveSelector(input.selector, {
    dataClass: input.dataClass,
    subjectColumn: input.subjectColumn,
  })

  let rows: { id: string }[]
  if (resolved.kind === 'older_than') {
    rows = await input.due(resolved.cutoff)
  } else if (resolved.subjectIds.length === 0) {
    /* No subjects resolved is an empty plan, not a query with an empty IN
     * list — which PostgreSQL would reject, and which would read as a bug
     * rather than as "nobody was named". */
    rows = []
  } else {
    rows = await input.forSubjects(resolved.subjectIds)
  }

  return {
    dataClass: input.dataClass,
    sourceTable: input.sourceTable,
    sourceIds: rows.map((row) => row.id),
  }
}

/* ── customer_contact ──────────────────────────────────────────────────────── */

/** Customer contact details.
 *
 *  **Cleared:** `name`, `phone`, `email`, `notes` — the four columns that
 *  identify the person. The phone carries `'anon:' || id` rather than a
 *  constant, because `customers_org_phone_idx` is UNIQUE per tenant and a
 *  constant would abort the run on the second row.
 *
 *  **Kept:** the row itself, `vehicle_count`, `total_spent_halalas`,
 *  `last_visit_at` and the branch. They are the workshop's own operating
 *  history — what it earned and how often the car came in — and they identify
 *  nobody once the four columns above are gone. Erasing them would move every
 *  revenue figure in the product the night a retention policy first ran.
 *
 *  **Counted from** `last_visit_at`, falling back to `created_at` for a
 *  customer who never came in: a record with no visit is still a record of a
 *  person, and counting from "never" would keep it forever. */
export const customerContactEraser: DataClassEraser = {
  dataClass: 'customer_contact',
  sourceTable: 'customers',
  subjectColumn: 'id',

  plan(tx, selector) {
    return planIds({
      dataClass: 'customer_contact',
      sourceTable: 'customers',
      subjectColumn: 'id',
      selector,
      due: (cutoff) =>
        tx
          .select({ id: customers.id })
          .from(customers)
          .where(
            and(
              isNull(customers.deletedAt),
              sameTenant('customers'),
              olderThan(sql`coalesce(${customers.lastVisitAt}, ${customers.createdAt})`, cutoff),
              notAlreadyErased('customer_contact', 'customers'),
            ),
          ),
      /* The subject's own row. No age condition: a person who asks for
       * erasure is asking regardless of how recently they visited. */
      forSubjects: (subjectIds) =>
        tx
          .select({ id: customers.id })
          .from(customers)
          .where(
            and(
              isNull(customers.deletedAt),
              sameTenant('customers'),
              belongsToSubject('customers', 'id', subjectIds),
              notAlreadyErased('customer_contact', 'customers'),
            ),
          ),
    })
  },

  async apply(tx, plan, action, by) {
    return applyWithColumns(tx, plan, action, by, {
      snapshotSelect: () =>
        tx
          .select()
          .from(customers)
          .where(inArray(customers.id, [...plan.sourceIds])),
      anonymise: (ids, orgId) =>
        tx
          .update(customers)
          .set({
            name: 'Erased customer',
            phone: sql`${ANONYMISED_PREFIX} || ${customers.id}`,
            email: null,
            notes: null,
          })
          .where(and(eq(customers.orgId, orgId), inArray(customers.id, ids))),
    })
  },
}

/* ── vehicle_owner ─────────────────────────────────────────────────────────── */

/** Vehicle owner details.
 *
 *  **Cleared:** `owner_name` and `vin`. Both are nullable, so neither needs a
 *  placeholder; `vehicles_org_vin_idx` is UNIQUE but PostgreSQL admits many
 *  NULLs under a unique index, so nulling the VIN cannot collide.
 *
 *  **Kept:** the plate, deliberately, and this is the one judgement in this
 *  file most worth arguing with. A plate identifies a car rather than a
 *  person, it is visible on the street, and it is the key the workshop's own
 *  job history, warranties and parts fitments are filed under — a plate
 *  cleared here would orphan every job card that names it. `customer_id` is
 *  kept for the same reason, and it points at a `customers` row the
 *  `customer_contact` class anonymises on its own clock. The open question
 *  (whether a plate is personal data under PDPL when it is linked to a named
 *  owner) is recorded in `docs/gov-access/pdpl-retention.md`, not decided
 *  here.
 *
 *  **Counted from** `last_service_at`, falling back to `created_at`. */
export const vehicleOwnerEraser: DataClassEraser = {
  dataClass: 'vehicle_owner',
  sourceTable: 'vehicles',
  subjectColumn: 'customer_id',

  plan(tx, selector) {
    return planIds({
      dataClass: 'vehicle_owner',
      sourceTable: 'vehicles',
      subjectColumn: 'customer_id',
      selector,
      due: (cutoff) =>
        tx
          .select({ id: vehicles.id })
          .from(vehicles)
          .where(
            and(
              isNull(vehicles.deletedAt),
              sameTenant('vehicles'),
              olderThan(sql`coalesce(${vehicles.lastServiceAt}, ${vehicles.createdAt})`, cutoff),
              /* A vehicle that already carries neither an owner name nor a VIN
               * has nothing to erase. Excluded from the plan so a tenant whose
               * records never held an owner name does not accumulate ledger
               * rows for work that was never needed. */
              or(sql`${vehicles.ownerName} is not null`, sql`${vehicles.vin} is not null`),
              notAlreadyErased('vehicle_owner', 'vehicles'),
            ),
          ),
      /* Every vehicle filed against this customer. The `owner_name is not
       * null or vin is not null` condition is kept: a vehicle that already
       * carries neither has nothing to erase, and a request should not
       * accumulate ledger rows for work that was never needed. */
      forSubjects: (subjectIds) =>
        tx
          .select({ id: vehicles.id })
          .from(vehicles)
          .where(
            and(
              isNull(vehicles.deletedAt),
              sameTenant('vehicles'),
              belongsToSubject('vehicles', 'customer_id', subjectIds),
              or(sql`${vehicles.ownerName} is not null`, sql`${vehicles.vin} is not null`),
              notAlreadyErased('vehicle_owner', 'vehicles'),
            ),
          ),
    })
  },

  async apply(tx, plan, action, by) {
    return applyWithColumns(tx, plan, action, by, {
      snapshotSelect: () =>
        tx
          .select()
          .from(vehicles)
          .where(inArray(vehicles.id, [...plan.sourceIds])),
      anonymise: (ids, orgId) =>
        tx
          .update(vehicles)
          .set({ ownerName: null, vin: null })
          .where(and(eq(vehicles.orgId, orgId), inArray(vehicles.id, ids))),
    })
  },
}

/* ── lead_contact ──────────────────────────────────────────────────────────── */

/** Marketing lead details.
 *
 *  **Cleared:** `name` and `company`.
 *
 *  **Kept:** `source`, `stage`, `value_halalas` and `lead_date` — the
 *  marketing figures, which identify nobody. A lead that was converted keeps
 *  its `converted_opportunity_id`: the opportunity is a customer relationship
 *  with its own retention clock, and breaking the link would leave an
 *  opportunity nobody could trace back.
 *
 *  **Counted from** `lead_date`, falling back to `created_at`. */
export const leadContactEraser: DataClassEraser = {
  dataClass: 'lead_contact',
  sourceTable: 'leads',
  subjectColumn: null,

  plan(tx, selector) {
    return planIds({
      dataClass: 'lead_contact',
      sourceTable: 'leads',
      subjectColumn: null,
      selector,
      due: (cutoff) =>
        tx
          .select({ id: leads.id })
          .from(leads)
          .where(
            and(
              isNull(leads.deletedAt),
              sameTenant('leads'),
              olderThan(sql`coalesce(${leads.leadDate}::timestamptz, ${leads.createdAt})`, cutoff),
              notAlreadyErased('lead_contact', 'leads'),
            ),
          ),
      /* Unreachable: `subjectColumn` is null for this class, so
       * `resolveSelector` throws `SubjectSelectionUnsupported` before
       * `planIds` ever calls this. It is written as a throw rather than left
       * off the object so that the day `leads` gains a customer link, the
       * compiler points here instead of this class silently erasing nothing
       * for every request. */
      forSubjects: () => {
        throw new SubjectSelectionUnsupported('lead_contact')
      },
    })
  },

  async apply(tx, plan, action, by) {
    return applyWithColumns(tx, plan, action, by, {
      snapshotSelect: () =>
        tx
          .select()
          .from(leads)
          .where(inArray(leads.id, [...plan.sourceIds])),
      anonymise: (ids, orgId) =>
        tx
          .update(leads)
          .set({ name: 'Erased lead', company: null })
          .where(and(eq(leads.orgId, orgId), inArray(leads.id, ids))),
    })
  },
}

/* ── call_log_contact ──────────────────────────────────────────────────────── */

/** Call log details.
 *
 *  **Cleared:** `phone`, `customer_name` and `notes`. The phone carries
 *  `'anon:' || id` because `call_logs_org_code_idx` is on the code, not the
 *  phone — but the phone is NOT NULL, so it needs a value, and a unique-safe
 *  one costs nothing.
 *
 *  **Kept:** `direction`, `disposition`, `duration_seconds`, `agent_id` and
 *  `started_at` — the call-centre's own performance record, about its staff
 *  rather than about the caller. `customer_id` is kept and points at a row the
 *  `customer_contact` class handles on its own clock.
 *
 *  **Counted from** `started_at`, which a call always has. */
export const callLogContactEraser: DataClassEraser = {
  dataClass: 'call_log_contact',
  sourceTable: 'call_logs',
  subjectColumn: 'customer_id',

  plan(tx, selector) {
    return planIds({
      dataClass: 'call_log_contact',
      sourceTable: 'call_logs',
      subjectColumn: 'customer_id',
      selector,
      due: (cutoff) =>
        tx
          .select({ id: callLogs.id })
          .from(callLogs)
          .where(
            and(
              isNull(callLogs.deletedAt),
              sameTenant('call_logs'),
              lt(callLogs.startedAt, cutoff),
              notAlreadyErased('call_log_contact', 'call_logs'),
            ),
          ),
      /* Every logged call filed against this customer. A call whose
       * `customer_id` was never set is not reachable this way and is left to
       * the retention clock — recorded in the request's response rather than
       * guessed at from the phone number, which may belong to someone else by
       * now. */
      forSubjects: (subjectIds) =>
        tx
          .select({ id: callLogs.id })
          .from(callLogs)
          .where(
            and(
              isNull(callLogs.deletedAt),
              sameTenant('call_logs'),
              belongsToSubject('call_logs', 'customer_id', subjectIds),
              notAlreadyErased('call_log_contact', 'call_logs'),
            ),
          ),
    })
  },

  async apply(tx, plan, action, by) {
    return applyWithColumns(tx, plan, action, by, {
      snapshotSelect: () =>
        tx
          .select()
          .from(callLogs)
          .where(inArray(callLogs.id, [...plan.sourceIds])),
      anonymise: (ids, orgId) =>
        tx
          .update(callLogs)
          .set({
            phone: sql`${ANONYMISED_PREFIX} || ${callLogs.id}`,
            customerName: null,
            notes: null,
          })
          .where(and(eq(callLogs.orgId, orgId), inArray(callLogs.id, ids))),
    })
  },
}

/* ── the shared apply ──────────────────────────────────────────────────────── */

/** Steps 2–4 of the shape described in the file header, written once.
 *
 *  Each eraser supplies only what differs: how to read its rows for a snapshot
 *  and which columns to overwrite. The claim-then-update order, the
 *  `archive`-only snapshot and the "update only what we claimed" rule are the
 *  same for every class, and they are the part that must not be re-derived per
 *  eraser. */
async function applyWithColumns(
  tx: Tx,
  plan: ErasurePlan,
  action: RetentionAction,
  by: ErasedBy,
  io: {
    snapshotSelect: () => Promise<Record<string, unknown>[]>
    anonymise: (ids: string[], orgId: string) => Promise<unknown>
  },
): Promise<ErasureOutcome> {
  if (plan.sourceIds.length === 0) {
    return { dataClass: plan.dataClass, action, rowsAffected: 0 }
  }

  const orgId = await currentOrgId(tx)

  /* The snapshot is read BEFORE the ledger is written and the row is changed,
   * because after the UPDATE there is nothing left to capture. Only `archive`
   * pays for the read. */
  let snapshots: Map<string, Record<string, unknown>> | undefined
  if (action === 'archive') {
    const rows = await io.snapshotSelect()
    snapshots = new Map(rows.map((row) => [String(row.id), row]))
  }

  const claimed = await claimRows(tx, {
    orgId,
    dataClass: plan.dataClass,
    sourceTable: plan.sourceTable,
    sourceIds: plan.sourceIds,
    action,
    by,
    snapshots,
  })

  if (claimed.length === 0) {
    /* Everything in the plan was claimed by a concurrent run between `plan`
     * and here. Nothing to do, and nothing wrong. */
    return { dataClass: plan.dataClass, action, rowsAffected: 0 }
  }

  await io.anonymise(claimed, orgId)
  return { dataClass: plan.dataClass, action, rowsAffected: claimed.length }
}

/** The tenant the transaction is scoped to, read from the context RLS already
 *  anchors on, so the ledger's `org_id` cannot disagree with the row's. */
async function currentOrgId(tx: Tx): Promise<string> {
  const rows = (await tx.execute(sql`select app_org() as org_id`)) as unknown as {
    org_id: string | null
  }[]
  const orgId = rows[0]?.org_id
  if (!orgId) throw new Error('no tenant context: an eraser cannot run outside withTenant')
  return orgId
}

/** Every eraser, in taxonomy order. */
export const SHIPPED_ERASERS: readonly DataClassEraser[] = [
  customerContactEraser,
  vehicleOwnerEraser,
  leadContactEraser,
  callLogContactEraser,
]
