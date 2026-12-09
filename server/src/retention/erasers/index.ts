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
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core'
import {
  appointmentSeries,
  appointments,
  callLogs,
  crmTasks,
  customerFeedback,
  customers,
  declinedJobs,
  employees,
  estimates,
  gatePasses,
  insuranceIncidentParties,
  insuranceIncidents,
  jobCards,
  leads,
  loanerAgreements,
  portalMessages,
  receptionQueueEntries,
  retentionErasures,
  storedItems,
  towRequests,
  userSessions,
  users,
  vehicles,
} from '../../db/schema'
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
            /* The canonical phone (drizzle/0170) is derived from the raw one,
             * so erasing the raw value erases it too — keeping it would keep
             * the number in reversible form. */
            phoneNormalized: null,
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
 *  **Cleared:** `name`, `company`, `phone` and `email`. The contact columns
 *  arrived with `drizzle/0175_lead_contact` (audit H8) after this eraser was
 *  written, and an "anonymised" lead that kept them kept the person's direct
 *  identifiers — worse than keeping the name, since the ledger entry excluded
 *  the row from every later run. Both are nullable and carry no unique index,
 *  so plain NULLs clear them (no `'anon:' || id` needed).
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
          .set({ name: 'Erased lead', company: null, phone: null, email: null })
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
          .where(and(eq(callLogs.orgId, orgId), inArray(callLogs.id, ids)))
          .then(() =>
            /* A call saved as needing a follow-up files a CRM task titled
             * `Follow up <name or phone> · <call code>` (writers.ts,
             * `syncCallFollowUpTask`). That title is a copy of the contact
             * details cleared above, so it goes with them: the task keeps
             * its date, owner and status and the code that links it back to
             * the call, and loses who the caller was. */
            tx
              .update(crmTasks)
              .set({ title: sql`'Follow up · ' || ${callLogs.code}` })
              .from(callLogs)
              .where(
                and(
                  eq(callLogs.orgId, orgId),
                  inArray(callLogs.id, ids),
                  eq(crmTasks.orgId, orgId),
                  eq(crmTasks.type, 'call_follow_up'),
                  sql`${crmTasks.title} like '% · ' || ${callLogs.code}`,
                ),
              ),
          ),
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


/* ══════════════ the person's details on an operational record ══════════════
 *
 * Anonymising `customers` does not reach the copies. A job card, an
 * appointment, an estimate and a gate pass each carry their own
 * `customer_name` so a screen can render without a join, and the portal
 * carries the account, the messages and the push tokens. Before these classes
 * existed a completed erasure left the person's name readable in ten tables
 * and their portal session still rotating.
 *
 * Every class below has the identical four-step shape the file header
 * describes, and differs only in four facts: which table, which column points
 * at the subject, which date the retention clock reads, and which columns are
 * overwritten. So the plumbing is written once in `operationalEraser` and each
 * class is a declaration of those four facts plus the header that argues for
 * them — rather than fourteen near-copies of `plan` and `apply` in which one
 * could quietly differ.
 *
 * `clear` is a function of the row's own columns rather than a constant,
 * because a column under a UNIQUE index needs `'anon:' || id` instead of a
 * literal (see `customers.phone`, and `users.email` below). */

interface OperationalEraserSpec {
  dataClass: DataClassId
  sourceTable: string
  table: PgTable
  id: PgColumn
  orgId: PgColumn
  /** Null for a table with no soft-delete column. */
  deletedAt: PgColumn | null
  /** The column that points at the `customers` row, for OC-03's selector. */
  subjectColumn: string
  subject: PgColumn
  /** The date the retention clock reads, as an expression — most of these
   *  coalesce a lifecycle date with `created_at`, because a record whose
   *  lifecycle date never arrived is still a record of a person and counting
   *  from "never" would keep it forever. */
  clock: SQL
  /** The columns this class overwrites. */
  clear: () => Record<string, unknown>
  /** Anything else `apply` must do in the same transaction: the portal login
   *  ends the sessions the erased account still holds, and a job card drops
   *  the booking note copied into its complaint. */
  alsoApply?: (tx: Tx, ids: string[], orgId: string) => Promise<unknown>
  /** Like `alsoApply`, but run before the class's own columns are cleared,
   *  for a copy elsewhere that can only be found by the value about to be
   *  cleared. Only `appointment_contact` uses it, for the booking note. */
  beforeClear?: (tx: Tx, ids: string[], orgId: string) => Promise<unknown>
  /** Overrides the subject predicate where the link is indirect — only
   *  `gate_passes`, which reaches a customer through its job card. */
  subjectPredicate?: (subjectIds: readonly string[]) => SQL
  /** Narrows the class to a subset of its table's rows, on BOTH selectors.
   *
   *  Only `portal_login` uses it, and it is load-bearing there rather than a
   *  convenience: `users` holds staff accounts and customer portal logins in
   *  one table, and without this an age-based sweep would anonymise a
   *  colleague who had not signed in for a while and revoke their sessions.
   *  `tests/retention-coverage.test.ts` fails without it. */
  restrictTo?: SQL
}

function operationalEraser(spec: OperationalEraserSpec): DataClassEraser {
  const live = (extra: SQL): SQL[] => {
    const parts: SQL[] = [sameTenant(spec.sourceTable), extra]
    if (spec.restrictTo) parts.push(spec.restrictTo)
    if (spec.deletedAt) parts.unshift(sql`${spec.deletedAt} is null`)
    return parts
  }
  /* The cast is the price of the shared builder: `spec.id` is a generic
   * `PgColumn`, so drizzle cannot infer that the projection yields a string id
   * the way it does for a concrete table reference. The column is a `varchar`
   * primary key on every table any eraser names, which
   * `tests/retention-coverage.test.ts` checks against
   * `information_schema.columns` for every entry in `SHIPPED_ERASERS` rather
   * than taking it on trust. */
  const idsWhere = (tx: Tx, extra: SQL): Promise<{ id: string }[]> =>
    tx
      .select({ id: spec.id })
      .from(spec.table)
      .where(
        and(...live(extra), notAlreadyErased(spec.dataClass, spec.sourceTable)),
      ) as unknown as Promise<{ id: string }[]>

  return {
    dataClass: spec.dataClass,
    sourceTable: spec.sourceTable,
    subjectColumn: spec.subjectColumn,

    plan(tx, selector) {
      return planIds({
        dataClass: spec.dataClass,
        sourceTable: spec.sourceTable,
        subjectColumn: spec.subjectColumn,
        selector,
        due: (cutoff) => idsWhere(tx, olderThan(spec.clock, cutoff)),
        /* No age condition: a person who asks for erasure is asking whatever
         * the age of the record. */
        forSubjects: (subjectIds) =>
          idsWhere(
            tx,
            spec.subjectPredicate
              ? spec.subjectPredicate(subjectIds)
              : /* The column reference rather than `belongsToSubject`'s string
                 * interpolation: the spec already holds the typed column, so
                 * a name that did not exist on the table would not compile. */
                sql`${spec.subject} in ${subjectIds}`,
          ),
      })
    },

    async apply(tx, plan, action, by) {
      return applyWithColumns(tx, plan, action, by, {
        snapshotSelect: () =>
          tx
            .select()
            .from(spec.table)
            .where(inArray(spec.id, [...plan.sourceIds])) as unknown as Promise<
            Record<string, unknown>[]
          >,
        anonymise: async (ids, orgId) => {
          if (spec.beforeClear) await spec.beforeClear(tx, ids, orgId)
          await tx
            .update(spec.table)
            .set(spec.clear() as never)
            .where(and(eq(spec.orgId, orgId), inArray(spec.id, ids)))
          if (spec.alsoApply) await spec.alsoApply(tx, ids, orgId)
        },
      })
    },
  }
}

/* ── portal_login ──────────────────────────────────────────────────────────── */

/** The customer's portal account, and the credentials it still holds.
 *
 *  **Cleared:** `name`, `name_ar`, `email`, `phone` and `password_hash` on the
 *  account, and in the same transaction every live session is revoked and
 *  every push token overwritten. The phone (drizzle/0167, sign-in by phone)
 *  arrived after this class was written and is both a direct identifier and a
 *  login identity; its unique index is partial on `phone IS NOT NULL`, so
 *  nulling it cannot collide.
 *
 *  **Why the sessions matter.** Clearing the password alone does not sign
 *  anyone out. `auth/service.ts`'s refresh path checks the account's status and
 *  the session row and never looks at the password hash, so an erased customer
 *  holding a refresh token keeps rotating it for its full lifetime — reading
 *  their own portal after the workshop has recorded their data as erased. So
 *  `user_sessions.revoked_at` is stamped (the table's own revocation
 *  mechanism, not a delete) and `user_agent` / `ip` are cleared with it, both
 *  being personal data about the person's device.
 *
 *  **Push tokens are NOT reached, and cannot be from here.** `device_tokens`
 *  carries an unconditional RESTRICTIVE policy — `r_user`, which admits a row
 *  only when `user_id = app_user()` or the caller presents that very token —
 *  so under RLS no principal can see another user's push tokens, and the
 *  retention engine deliberately runs on the application role precisely so
 *  that RLS applies to it. Widening that policy would open every tenant's push
 *  tokens to any org-scoped caller, which is a security decision worth more
 *  than this class's convenience, so it is not taken here. The consequence is
 *  stated rather than hidden: an erased customer's device may still receive a
 *  push until the token is pruned, and `docs/gov-access/pdpl-retention.md`
 *  carries it as an open item.
 *  `tests/retention-coverage.test.ts` pins the limitation so that it cannot
 *  quietly become untrue in either direction.
 *
 *  **Kept:** the account row, its `role` and its `status`. The row is what
 *  `audit_log.actor_user_id` points at, so deleting it would orphan the record
 *  of everything that account did — including this erasure. `status` is left
 *  alone deliberately: this codebase's user-status vocabulary is `pending` and
 *  `active`, there is no word in it for "erased", and a value no screen renders
 *  would be worse than none. Removing the credential is the effective control.
 *
 *  **Staff accounts are never in this class.** The predicate requires
 *  `customer_id IS NOT NULL`, so only portal logins are selectable — an
 *  age-based sweep that caught a quiet staff account would lock a colleague
 *  out of the product. `tests/retention-coverage.test.ts` pins it.
 *
 *  **Counted from** `last_login_at`, falling back to `created_at` for an
 *  account that was created and never used. */
export const portalLoginEraser: DataClassEraser = operationalEraser({
  dataClass: 'portal_login',
  sourceTable: 'users',
  table: users,
  id: users.id,
  orgId: users.orgId,
  deletedAt: users.deletedAt,
  subjectColumn: 'customer_id',
  subject: users.customerId,
  clock: sql`coalesce(${users.lastLoginAt}, ${users.createdAt})`,
  /* Portal logins only. A staff account has no `customer_id`, and sweeping one
   * up would lock a colleague out of the product and revoke their sessions. */
  restrictTo: sql`${users.customerId} is not null`,
  clear: () => ({
    name: 'Erased customer',
    nameAr: null,
    /* NOT NULL and UNIQUE (org_id, email), so it cannot be nulled or set to a
     * constant. `.invalid` is reserved by RFC 2606 precisely so that it can
     * never resolve or be delivered to. */
    email: sql`${ANONYMISED_PREFIX} || ${users.id} || '@invalid'`,
    /* The sign-in phone (0167). Nullable, and its unique index is partial on
     * NOT NULL, so NULL both erases and releases the number. */
    phone: null,
    passwordHash: null,
  }),
  alsoApply: async (tx, ids, orgId) => {
    await tx
      .update(userSessions)
      .set({ revokedAt: sql`now()`, userAgent: null, ip: null })
      .where(
        and(
          eq(userSessions.orgId, orgId),
          inArray(userSessions.userId, ids),
          isNull(userSessions.revokedAt),
        ),
      )
  },
})


/* ── portal_correspondence ─────────────────────────────────────────────────── */

/** What the customer and the workshop wrote to each other.
 *
 *  **Cleared:** `body` and `author_name`. The name is cleared as well as the
 *  body because `routes/portal.ts` stores the customer's own name on the
 *  messages they send, so emptying only the text would leave the person named
 *  on every line of a conversation whose contents were erased.
 *
 *  **Kept:** the thread, its timestamps and who the counterparty was. That the
 *  workshop and this customer corresponded is part of the service record; what
 *  was said is not.
 *
 *  **Counted from** `created_at` — a message has no other date. */
export const portalCorrespondenceEraser: DataClassEraser = operationalEraser({
  dataClass: 'portal_correspondence',
  sourceTable: 'portal_messages',
  table: portalMessages,
  id: portalMessages.id,
  orgId: portalMessages.orgId,
  deletedAt: portalMessages.deletedAt,
  subjectColumn: 'customer_id',
  subject: portalMessages.customerId,
  clock: sql`${portalMessages.createdAt}`,
  /* Both columns are NOT NULL, so each takes a marker rather than null. */
  clear: () => ({ body: 'Erased message', authorName: 'Erased customer' }),
})

/* ── tow_contact ───────────────────────────────────────────────────────────── */

/** The contact details given for a recovery.
 *
 *  **Cleared:** `contact_name`, `contact_phone` and `notes`. The phone is the
 *  personal datum itself rather than a copy of one. It takes a plain marker
 *  rather than `'anon:' || id`: the column is `varchar(24)` and a prefixed
 *  ULID is 31 characters, so the per-row form would abort the run — and it is
 *  not needed here, because unlike `customers.phone` this column carries no
 *  UNIQUE index (only `(org_id, code)` is unique on this table).
 *
 *  `pickup_location` goes with them. It is free text and in practice it is
 *  where the person was or lives — the fixture's "<name>'s home" is the
 *  realistic case, and the name-sweep in `tests/retention-coverage.test.ts`
 *  found it there. NOT NULL, so it takes a marker.
 *
 *  **Kept:** `drop_location` (the workshop, not the person), the pickup and
 *  drop coordinates, the provider and the timestamps — the workshop's record of
 *  a recovery it paid for. Whether a pickup *coordinate* is personal data about
 *  the person rather than about the vehicle is an open question recorded in
 *  `docs/gov-access/pdpl-retention.md`, not decided here; the free-text
 *  address is not a close question, which is why it is cleared.
 *
 *  **Counted from** the recovery finishing — `completed_at`, then
 *  `cancelled_at`, then `requested_at`. */
export const towContactEraser: DataClassEraser = operationalEraser({
  dataClass: 'tow_contact',
  sourceTable: 'tow_requests',
  table: towRequests,
  id: towRequests.id,
  orgId: towRequests.orgId,
  deletedAt: towRequests.deletedAt,
  subjectColumn: 'customer_id',
  subject: towRequests.customerId,
  clock: sql`coalesce(${towRequests.completedAt}, ${towRequests.cancelledAt}, ${towRequests.requestedAt}, ${towRequests.createdAt})`,
  clear: () => ({
    contactName: 'Erased contact',
    contactPhone: 'anon:erased',
    pickupLocation: 'Erased address',
    notes: null,
  }),
})

/* ── insurance_party ───────────────────────────────────────────────────────── */

/** A party to an insurance incident.
 *
 *  **Cleared:** `driver_name`, `claimant_name`, `driver_license` and `notes`.
 *  The licence number is the sharpest identifier anywhere in this taxonomy —
 *  a government-issued number about a named person — and it was reachable by
 *  nothing before this class existed.
 *
 *  **Kept:** the party's role, the policy reference and the vehicle it names.
 *  Those are the facts of the claim; the claim itself may still be live, and
 *  the insurer's own record of it is not the workshop's to rewrite.
 *
 *  **Counted from** `created_at` — a party row has no date of its own. */
export const insurancePartyEraser: DataClassEraser = operationalEraser({
  dataClass: 'insurance_party',
  sourceTable: 'insurance_incident_parties',
  table: insuranceIncidentParties,
  id: insuranceIncidentParties.id,
  orgId: insuranceIncidentParties.orgId,
  deletedAt: insuranceIncidentParties.deletedAt,
  subjectColumn: 'customer_id',
  subject: insuranceIncidentParties.customerId,
  clock: sql`${insuranceIncidentParties.createdAt}`,
  clear: () => ({
    driverName: null,
    claimantName: null,
    driverLicense: null,
    notes: null,
  }),
})

/* ── insurance_incident_detail ─────────────────────────────────────────────── */

/** The free-text account of an incident.
 *
 *  **Cleared:** `description` and `notes`. Both are free text and both
 *  routinely name the people present and where they were — `description` is
 *  the account of what happened and is NOT NULL, so it takes a marker rather
 *  than null. It was missed on the first pass here and the name-sweep in
 *  `tests/retention-coverage.test.ts` is what found it, which is the argument
 *  for sweeping every text column rather than listing the ones we remembered.
 *
 *  **Kept:** when and where it happened and which vehicles were involved —
 *  the claim's own facts, which the parties class handles the people of.
 *
 *  **Counted from** `occurred_at`, falling back to `created_at`. */
export const insuranceIncidentDetailEraser: DataClassEraser = operationalEraser({
  dataClass: 'insurance_incident_detail',
  sourceTable: 'insurance_incidents',
  table: insuranceIncidents,
  id: insuranceIncidents.id,
  orgId: insuranceIncidents.orgId,
  deletedAt: insuranceIncidents.deletedAt,
  subjectColumn: 'customer_id',
  subject: insuranceIncidents.customerId,
  clock: sql`coalesce(${insuranceIncidents.occurredAt}, ${insuranceIncidents.createdAt})`,
  clear: () => ({ description: 'Erased incident account', notes: null }),
})

/* ── job_card_contact ──────────────────────────────────────────────────────── */

/** The customer's name as copied onto a job.
 *
 *  **Cleared:** `customer_name`, and the customer's booking note where the
 *  card's complaint carries a copy of it (see `stripBookingNote`).
 *
 *  **Kept:** everything about the work — the vehicle, the service, the stage,
 *  the technician, the money. That is the workshop's own record of what it did,
 *  it identifies nobody once the name is gone, and a warranty claim is honoured
 *  against it. `customer_id` is kept and points at a `customers` row the
 *  `customer_contact` class anonymises on its own clock.
 *
 *  **Counted from** `created_at`. A job card carries no completion date —
 *  `expected_set_at` is when an estimate of its duration was recorded, not
 *  when the work finished — so there is nothing better to count from, and
 *  saying so is better than counting from a column that means something else. */
export const jobCardContactEraser: DataClassEraser = operationalEraser({
  dataClass: 'job_card_contact',
  sourceTable: 'job_cards',
  table: jobCards,
  id: jobCards.id,
  orgId: jobCards.orgId,
  deletedAt: jobCards.deletedAt,
  subjectColumn: 'customer_id',
  subject: jobCards.customerId,
  clock: sql`${jobCards.createdAt}`,
  clear: () => ({ customerName: 'Erased customer' }),
  alsoApply: (tx, ids, orgId) => stripBookingNote(tx, orgId, inArray(jobCards.id, ids)),
})

/** Removes a customer's booking note from the complaint of the job card the
 *  booking opened, keeping the service booked and anything the workshop wrote
 *  as the workshop's record of the work.
 *
 *  The note is free text the customer typed, so it can name a person or carry
 *  a phone number, and neither class may leave it behind: `job_card_contact`
 *  calls this for its own cards, and `appointment_contact` calls it for the
 *  cards its bookings opened, BEFORE it clears `customer_note`, because the
 *  note is how the copy is found. Whichever class comes due first removes the
 *  copy; the other then finds nothing to do.
 *
 *  Only the copy is removed, recognised by the exact shape the hand-off
 *  (`POST /appointments/:id/job-card`) writes: the service label, a line
 *  break, the note — either the whole complaint, or its opening lines with the
 *  workshop's own text after a further line break. Never a bare substring
 *  match: the customer chooses the note, and a short one ("brakes") would
 *  otherwise cut the same word out of the workshop's own wording, or out of a
 *  complaint the counter wrote in place of the copy. */
function stripBookingNote(tx: Tx, orgId: string, where: SQL) {
  const copied = sql`${appointments.serviceLabel} || chr(10) || ${appointments.customerNote}`
  return tx
    .update(jobCards)
    .set({
      complaint: sql`case
        when ${jobCards.complaint} = ${copied} then ${appointments.serviceLabel}
        else ${appointments.serviceLabel} || substr(${jobCards.complaint}, length(${copied}) + 1)
      end`,
    })
    .from(appointments)
    .where(
      and(
        eq(jobCards.orgId, orgId),
        eq(appointments.orgId, orgId),
        eq(jobCards.appointmentId, appointments.id),
        sql`${appointments.customerNote} <> ''`,
        sql`(${jobCards.complaint} = ${copied}
             or left(${jobCards.complaint}, length(${copied}) + 1) = ${copied} || chr(10))`,
        where,
      ),
    )
}

/* ── appointment_contact ───────────────────────────────────────────────────── */

/** The customer's name on a booking.
 *
 *  **Cleared:** `customer_name` and `vin`, matching what `vehicle_owner`
 *  decided for the master row — the same two facts, copied — and the
 *  customer's own note (0178), free text that can name or reach a person,
 *  together with its copy in the complaint of the job card the booking opened.
 *
 *  **Kept:** the plate, for the reason `vehicle_owner` gives at length: it
 *  identifies a car rather than a person and the workshop's history is filed
 *  under it. Keeping the two copies consistent with the master row matters more
 *  than either judgement in isolation.
 *
 *  **Counted from** `scheduled_date`, falling back to `created_at`. */
export const appointmentContactEraser: DataClassEraser = operationalEraser({
  dataClass: 'appointment_contact',
  sourceTable: 'appointments',
  table: appointments,
  id: appointments.id,
  orgId: appointments.orgId,
  deletedAt: appointments.deletedAt,
  subjectColumn: 'customer_id',
  subject: appointments.customerId,
  clock: sql`coalesce(${appointments.scheduledDate}::timestamptz, ${appointments.createdAt})`,
  clear: () => ({ customerName: 'Erased customer', vin: null, customerNote: null }),
  beforeClear: (tx, ids, orgId) => stripBookingNote(tx, orgId, inArray(appointments.id, ids)),
})

/* ── appointment_series_contact ────────────────────────────────────────────── */

/** The same copy on a repeating booking's own record.
 *
 *  A series outlives each occurrence it books, so anonymising the appointments
 *  and not the series would leave the name on the row that generates them.
 *
 *  **Counted from** `end_date` — the last date the series books — falling back
 *  to `scheduled_date` and then `created_at`, because an open-ended series has
 *  no end date and would otherwise never come due. */
export const appointmentSeriesContactEraser: DataClassEraser = operationalEraser({
  dataClass: 'appointment_series_contact',
  sourceTable: 'appointment_series',
  table: appointmentSeries,
  id: appointmentSeries.id,
  orgId: appointmentSeries.orgId,
  deletedAt: appointmentSeries.deletedAt,
  subjectColumn: 'customer_id',
  subject: appointmentSeries.customerId,
  clock: sql`coalesce(${appointmentSeries.endDate}::timestamptz, ${appointmentSeries.scheduledDate}::timestamptz, ${appointmentSeries.createdAt})`,
  clear: () => ({ customerName: 'Erased customer', vin: null }),
})

/* ── estimate_contact ──────────────────────────────────────────────────────── */

/** The customer's name and the notes on a quotation.
 *
 *  **Cleared:** `customer_name` and `notes`. Unlike an invoice an estimate
 *  carries no ZATCA hash and is not part of the statutory record, so its free
 *  text goes too — the one place this taxonomy treats a money document and its
 *  draft differently, and the reason is exactly that difference.
 *
 *  **Kept:** the lines, the totals and the approval state. An approved estimate
 *  is what authorised the work.
 *
 *  **Counted from** `approved_at`, falling back to `created_at`. */
export const estimateContactEraser: DataClassEraser = operationalEraser({
  dataClass: 'estimate_contact',
  sourceTable: 'estimates',
  table: estimates,
  id: estimates.id,
  orgId: estimates.orgId,
  deletedAt: estimates.deletedAt,
  subjectColumn: 'customer_id',
  subject: estimates.customerId,
  clock: sql`coalesce(${estimates.approvedAt}, ${estimates.createdAt})`,
  clear: () => ({ customerName: 'Erased customer', notes: null }),
})

/* ── declined_job_contact ──────────────────────────────────────────────────── */

/** Work the customer turned down, and what was said afterwards.
 *
 *  **Cleared:** `customer_name`, `reason_notes` and `follow_up_notes`. The two
 *  note columns are about the person rather than about the work — why they said
 *  no, and what was said to them when the workshop chased it.
 *
 *  **Kept:** what was declined and its value, which is the workshop's own sales
 *  record.
 *
 *  **Counted from** `resolved_at`, falling back to `declined_at`. */
export const declinedJobContactEraser: DataClassEraser = operationalEraser({
  dataClass: 'declined_job_contact',
  sourceTable: 'declined_jobs',
  table: declinedJobs,
  id: declinedJobs.id,
  orgId: declinedJobs.orgId,
  deletedAt: declinedJobs.deletedAt,
  subjectColumn: 'customer_id',
  subject: declinedJobs.customerId,
  clock: sql`coalesce(${declinedJobs.resolvedAt}, ${declinedJobs.declinedAt}, ${declinedJobs.createdAt})`,
  clear: () => ({
    customerName: 'Erased customer',
    reasonNotes: null,
    followUpNotes: null,
  }),
})

/* ── feedback_contact ──────────────────────────────────────────────────────── */

/** The name shown against a review.
 *
 *  **Cleared:** `customer_name` only.
 *
 *  **Kept:** the rating and the comment, on the view that a review detached
 *  from its author is the workshop's record of its own service quality rather
 *  than personal data. That is a judgement and not a certainty — whether an
 *  unattributed review is still the subject's personal data is recorded as open
 *  in `docs/gov-access/pdpl-retention.md`.
 *
 *  **Counted from** `created_at` — feedback has no other date. */
export const feedbackContactEraser: DataClassEraser = operationalEraser({
  dataClass: 'feedback_contact',
  sourceTable: 'customer_feedback',
  table: customerFeedback,
  id: customerFeedback.id,
  orgId: customerFeedback.orgId,
  deletedAt: customerFeedback.deletedAt,
  subjectColumn: 'customer_id',
  subject: customerFeedback.customerId,
  clock: sql`${customerFeedback.createdAt}`,
  clear: () => ({ customerName: 'Erased customer' }),
})

/* ── loaner_contact ────────────────────────────────────────────────────────── */

/** A courtesy-car agreement.
 *
 *  **Cleared:** `customer_name` and `notes`.
 *
 *  **Kept:** which car went out, when it went and when it came back, and the
 *  mileage — the workshop's record of its own asset.
 *
 *  **Counted from** `returned_at`, falling back to `due_at` then `out_at`: a
 *  car still out has no return date and must not be unerasable forever. */
export const loanerContactEraser: DataClassEraser = operationalEraser({
  dataClass: 'loaner_contact',
  sourceTable: 'loaner_agreements',
  table: loanerAgreements,
  id: loanerAgreements.id,
  orgId: loanerAgreements.orgId,
  deletedAt: loanerAgreements.deletedAt,
  subjectColumn: 'customer_id',
  subject: loanerAgreements.customerId,
  clock: sql`coalesce(${loanerAgreements.returnedAt}, ${loanerAgreements.dueAt}, ${loanerAgreements.outAt}, ${loanerAgreements.createdAt})`,
  clear: () => ({ customerName: 'Erased customer', notes: null }),
})

/* ── gate_pass_contact ─────────────────────────────────────────────────────── */

/** The customer's name on a gate pass.
 *
 *  **The one class whose link to a subject is indirect.** `gate_passes` carries
 *  `customer_name` but no `customer_id`; the pass is raised against a job card,
 *  and that is where its copy of the name came from. So the subject predicate
 *  is a subquery through `job_cards` rather than a column comparison, and
 *  `subjectColumn` names the column the eraser resolves *through*.
 *
 *  Declaring it `null` instead — "no link to a subject", as `leads` honestly
 *  is — would have been wrong: the link exists, it is just one join away, and
 *  reporting the class as unlinkable would tell a data subject their name could
 *  not be found when it could.
 *
 *  **Cleared:** `customer_name` only. The code, the expiry and whether the pass
 *  was used are the gate's own record.
 *
 *  **Counted from** `used_at`, falling back to `expires_at`. */
export const gatePassContactEraser: DataClassEraser = operationalEraser({
  dataClass: 'gate_pass_contact',
  sourceTable: 'gate_passes',
  table: gatePasses,
  id: gatePasses.id,
  orgId: gatePasses.orgId,
  deletedAt: gatePasses.deletedAt,
  subjectColumn: 'job_card_id',
  subject: gatePasses.jobCardId,
  clock: sql`coalesce(${gatePasses.usedAt}, ${gatePasses.expiresAt}, ${gatePasses.createdAt})`,
  clear: () => ({ customerName: 'Erased customer' }),
  subjectPredicate: (subjectIds) => sql`${gatePasses.jobCardId} in (
    select j.id from ${jobCards} j
     where j.org_id = ${gatePasses.orgId}
       and j.customer_id in ${subjectIds}
  )`,
})

/* ── reception_queue_contact ───────────────────────────────────────────────── */

/** What a visitor gave at the reception counter (CC-10).
 *
 *  **Cleared:** `customer_name`, `phone`, `plate` and the free-text `reason`.
 *  A queue entry is a short-lived counter record, so unlike a booking it keeps
 *  no plate: nothing in the workshop's history is filed under the queue.
 *
 *  **Kept:** the ticket number, the times and the status — the counter's own
 *  record of how long people waited, which names nobody once the fields above
 *  are gone.
 *
 *  **Subject:** `customer_id`, set when the visitor is a known customer or an
 *  arriving booking. A walk-in entered by name alone has none, and is reached
 *  only by the retention clock, the way `leads` are.
 *
 *  **Counted from** `served_at`, then `left_at`, then `arrived_at`. */
export const receptionQueueContactEraser: DataClassEraser = operationalEraser({
  dataClass: 'reception_queue_contact',
  sourceTable: 'reception_queue_entries',
  table: receptionQueueEntries,
  id: receptionQueueEntries.id,
  orgId: receptionQueueEntries.orgId,
  deletedAt: receptionQueueEntries.deletedAt,
  subjectColumn: 'customer_id',
  subject: receptionQueueEntries.customerId,
  clock: sql`coalesce(${receptionQueueEntries.servedAt}, ${receptionQueueEntries.leftAt}, ${receptionQueueEntries.arrivedAt})`,
  clear: () => ({ customerName: 'Erased customer', phone: null, plate: null, reason: null }),
})

/* ── stored_item_detail ────────────────────────────────────────────────────── */

/** Notes on an item the workshop is holding.
 *
 *  **Cleared:** `notes` only — free text about the person who left it.
 *
 *  **Kept:** what the item is and where it is, so the workshop can still give
 *  it back.
 *
 *  **Counted from** `checked_out_at`, falling back to `checked_in_at`. */
export const storedItemDetailEraser: DataClassEraser = operationalEraser({
  dataClass: 'stored_item_detail',
  sourceTable: 'stored_items',
  table: storedItems,
  id: storedItems.id,
  orgId: storedItems.orgId,
  deletedAt: storedItems.deletedAt,
  subjectColumn: 'customer_id',
  subject: storedItems.customerId,
  clock: sql`coalesce(${storedItems.checkedOutAt}, ${storedItems.checkedInAt}, ${storedItems.createdAt})`,
  clear: () => ({ notes: null }),
})

/* ── employee_record ───────────────────────────────────────────────────────── */

/** A terminated employee's personal identifiers (live-platform audit, PR #316).
 *
 *  **Only a terminated employee is ever selectable.** The plan requires
 *  `status = 'terminated'` on BOTH selectors, and it is load-bearing the way
 *  `portal_login`'s staff restriction is: `employees` holds current staff too,
 *  and an age-based sweep without it would anonymise a long-serving colleague
 *  whose row had simply not been edited for a while. Termination is final in
 *  this product (`EMPLOYMENT_STATUS_TRANSITIONS`: a rehire is a new record),
 *  so a row that qualifies once cannot come back to life under the eraser.
 *
 *  **Cleared:** `name` (NOT NULL, so it takes a marker), `name_ar`, `phone`,
 *  `nationality`, `gosi_number`, and the two OC-02 sealed columns —
 *  `national_id` and `iban`, which hold ciphertext at rest
 *  (`security/encrypted-fields.ts`); nulling the column destroys the
 *  ciphertext and with it the sealed value, with no unseal on the way.
 *  `user_id` goes too: it points at a staff login whose `users.name` no class
 *  erases (staff accounts are deliberately outside `portal_login`), so keeping
 *  the link would leave the "anonymised" employee one join away from their own
 *  name. Its unique index is partial on `user_id IS NOT NULL`, so NULL both
 *  erases and releases the login for nothing.
 *
 *  **Kept:** `employee_number` (the workshop's own key, under a unique index),
 *  `title`, `department_id`, `hire_date`, `status` and `salary_halalas` — the
 *  employment facts payroll history, GOSI reconciliation and headcount figures
 *  are built on, which identify nobody once the columns above are gone.
 *
 *  **Counted from** `updated_at`, which `bump_version` (drizzle/0001) stamps
 *  on every UPDATE, so it reliably means "the row's last change". The table
 *  carries no termination-date column,
 *  and `hire_date` means something else — counting from it would make long
 *  service itself the trigger. A terminated row's `updated_at` is approximately
 *  when the termination was recorded, and a later edit only pushes erasure
 *  further out, which is the conservative direction while the KSA labour-law
 *  retention period is an open counsel question
 *  (`docs/gov-access/employee-records-retention.md`). Saying so is better than
 *  counting from a column that means something else (see `job_card_contact`).
 *
 *  **Subject:** null. The OC-03 data subject is a `customers` row, and an
 *  employee is not one; there is no honest way to select "this customer's
 *  employee record". An employee's own request would be a different feature
 *  with a different subject — recorded in the doc file, not guessed here. */
export const employeeRecordEraser: DataClassEraser = {
  dataClass: 'employee_record',
  sourceTable: 'employees',
  subjectColumn: null,

  plan(tx, selector) {
    return planIds({
      dataClass: 'employee_record',
      sourceTable: 'employees',
      subjectColumn: null,
      selector,
      due: (cutoff) =>
        tx
          .select({ id: employees.id })
          .from(employees)
          .where(
            and(
              isNull(employees.deletedAt),
              sameTenant('employees'),
              /* Current staff are never due, whatever their age. */
              sql`${employees.status} = 'terminated'`,
              olderThan(sql`${employees.updatedAt}`, cutoff),
              notAlreadyErased('employee_record', 'employees'),
            ),
          ),
      /* Unreachable: `subjectColumn` is null, so `resolveSelector` throws
       * `SubjectSelectionUnsupported` first. Written as a throw rather than
       * left off for the reason `lead_contact` gives: the day employees gain
       * a subject of their own, the compiler points here. */
      forSubjects: () => {
        throw new SubjectSelectionUnsupported('employee_record')
      },
    })
  },

  async apply(tx, plan, action, by) {
    return applyWithColumns(tx, plan, action, by, {
      /* For `archive` the snapshot captures the row as stored — the sealed
       * columns as ciphertext, never unsealed on the way into the ledger. */
      snapshotSelect: () =>
        tx
          .select()
          .from(employees)
          .where(inArray(employees.id, [...plan.sourceIds])),
      anonymise: (ids, orgId) =>
        tx
          .update(employees)
          .set({
            name: 'Erased employee',
            nameAr: null,
            phone: null,
            nationality: null,
            nationalId: null,
            gosiNumber: null,
            iban: null,
            userId: null,
          })
          .where(and(eq(employees.orgId, orgId), inArray(employees.id, ids))),
    })
  },
}

/** Every eraser, in taxonomy order. */
export const SHIPPED_ERASERS: readonly DataClassEraser[] = [
  customerContactEraser,
  vehicleOwnerEraser,
  leadContactEraser,
  callLogContactEraser,
  portalLoginEraser,
  portalCorrespondenceEraser,
  towContactEraser,
  insurancePartyEraser,
  insuranceIncidentDetailEraser,
  jobCardContactEraser,
  appointmentContactEraser,
  appointmentSeriesContactEraser,
  estimateContactEraser,
  declinedJobContactEraser,
  feedbackContactEraser,
  loanerContactEraser,
  gatePassContactEraser,
  receptionQueueContactEraser,
  storedItemDetailEraser,
  employeeRecordEraser,
]
