/** Privacy and data protection: retention policies and runs, erasure
 *  requests, consent records and data-subject requests (PDPL). */
import { sql } from 'drizzle-orm'
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'

/* ── V5-04: data retention ─────────────────────────────────────────────────── */

/** One retention policy per (tenant, data class) — V5-04.
 *
 *  The class vocabulary is the contract's `DATA_CLASSES`, and the classes the
 *  law requires us to keep carry `exempt: true` there. A policy on an exempt
 *  class is refused by the route and skipped by the job, and the CHECK below
 *  refuses it in the database too, naming the four classes in the one place
 *  SQL can see them. Three layers for one rule, because the failure this
 *  prevents — a tenant quietly erasing a statutory record — is not one anybody
 *  can put back.
 *
 *  **No period ships.** `retention_months` is nullable with no default, and a
 *  policy acts only when it is set, `enabled` is true, *and* someone has
 *  recorded that counsel confirmed it. The three are independent on purpose:
 *  the cost of this job running when it should not is data nobody can get
 *  back. `RETENTION_COUNSEL_NOTICE` is the wording both the API and the screen
 *  put beside every period. */
export const retentionPolicies = pgTable(
  'retention_policies',
  {
    ...tenant,
    /** A `DataClassId`. Not an enum column: the taxonomy is the contract's,
     *  and a class added there must not need a migration to be usable. The
     *  CHECK below pins only the exempt ones, which is the half that matters. */
    dataClass: varchar('data_class', { length: 48 }).notNull(),
    /** Months, counted from the class's own date. Null = no period set. */
    retentionMonths: integer('retention_months'),
    /** `anonymise` · `archive`. */
    action: varchar('action', { length: 16 }).notNull().default('anonymise'),
    enabled: boolean('enabled').notNull().default(false),
    /** When someone recorded that counsel confirmed this period, and who. Null
     *  until they do, and the job does not act while it is null. */
    counselConfirmedAt: timestamp('counsel_confirmed_at', { withTimezone: true }),
    counselConfirmedBy: varchar('counsel_confirmed_by', { length: ULID_LENGTH }),
    /** What counsel said. Required by the contract when confirming: a
     *  confirmation with no reference cannot be relied on later. */
    counselNote: text('counsel_note'),
  },
  (t) => ({
    /** One policy per class per tenant, so a class cannot carry two periods. */
    classPerOrg: uniqueIndex('retention_policies_org_class_idx').on(t.orgId, t.dataClass),
  }),
)

/** One row per retention run per tenant — what the job did, and when.
 *
 *  The admin screen's "last run" reads the newest of these. A run is recorded
 *  whether or not it changed anything: "the job ran last night and nothing was
 *  due" and "the job has not run" are different facts, and an administrator
 *  deciding whether retention is working needs to tell them apart. */
export const retentionRuns = pgTable(
  'retention_runs',
  {
    ...tenant,
    /** `schedule` · `manual`. */
    trigger: varchar('trigger', { length: 16 }).notNull(),
    /** `completed` · `failed`. `completed` with a non-zero `classes_failed` is
     *  the normal partial case: one class's failure does not stop the others,
     *  and the per-class error is on the item row. */
    status: varchar('status', { length: 16 }).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    rowsAnonymised: integer('rows_anonymised').notNull().default(0),
    rowsArchived: integer('rows_archived').notNull().default(0),
    classesActed: integer('classes_acted').notNull().default(0),
    classesSkipped: integer('classes_skipped').notNull().default(0),
    classesFailed: integer('classes_failed').notNull().default(0),
  },
  (t) => ({
    /** The screen reads the newest run for the tenant. */
    recent: index('retention_runs_org_started_idx').on(t.orgId, t.startedAt),
  }),
)

/** What a run decided about one class. One row per class per run, including
 *  the classes it passed over — with the reason, because a run that reported
 *  "0 rows" without saying why is indistinguishable from a job that is
 *  quietly broken. */
export const retentionRunItems = pgTable(
  'retention_run_items',
  {
    ...tenant,
    runId: varchar('run_id', { length: ULID_LENGTH }).notNull(),
    dataClass: varchar('data_class', { length: 48 }).notNull(),
    /** Null when the class was skipped — there was no action to take. */
    action: varchar('action', { length: 16 }),
    rowsAffected: integer('rows_affected').notNull().default(0),
    /** A `RetentionSkipReason`, or null when the class was acted on. Exactly
     *  one of `skip_reason` and "acted" is true, which the CHECK pins. */
    skipReason: varchar('skip_reason', { length: 32 }),
    /** The driver's message when this class failed. */
    error: text('error'),
  },
  (t) => ({
    byRun: index('retention_run_items_run_idx').on(t.orgId, t.runId),
    /** One item per class per run: a replayed write cannot double-report. */
    classPerRun: uniqueIndex('retention_run_items_run_class_idx').on(t.orgId, t.runId, t.dataClass),
  }),
)

/** Every row the job has already handled — the ledger that makes the job
 *  idempotent, and the archive, in one table.
 *
 *  **Idempotency lives here, not in the job's control flow.** Each eraser's
 *  candidate query excludes rows that already have an entry, and the unique
 *  index below means a concurrent or replayed run inserts nothing rather than
 *  anonymising twice. A second pass over the same data is therefore a no-op
 *  in the database's own terms, which is what `tests/retention.test.ts` proves
 *  by running the job twice and comparing.
 *
 *  **It is also the archive.** For `archive`, `snapshot` holds the whole
 *  source row as it was before anonymisation — that is what makes `archive`
 *  honestly different from `anonymise` rather than a second word for it. For
 *  `anonymise`, the snapshot is null by design: the point of anonymising is
 *  that the details are gone, so keeping a copy beside it would undo the act.
 *  The CHECK pins that correspondence, so the table cannot drift into holding
 *  a copy of data a tenant believes was anonymised.
 *
 *  Append-only, like `audit_log` and `marketing_consent_records`: the grants
 *  in `scripts/migrate.ts` withhold UPDATE and DELETE from the application
 *  role, because a ledger that can be edited is not evidence that anything
 *  was erased. */
export const retentionErasures = pgTable(
  'retention_erasures',
  {
    ...tenant,
    dataClass: varchar('data_class', { length: 48 }).notNull(),
    /** The table the handled row lives in — one of the class's own `tables`. */
    sourceTable: varchar('source_table', { length: 64 }).notNull(),
    sourceId: varchar('source_id', { length: ULID_LENGTH }).notNull(),
    /** `anonymise` · `archive`. */
    action: varchar('action', { length: 16 }).notNull(),
    /** Which feature did it — `retention_run` or `erasure_request` (0105).
     *
     *  Both write here, and that is the point: the ledger is what makes the
     *  two **idempotent with respect to each other**. A row the retention job
     *  already anonymised is not erased a second time by a data-subject
     *  request, and the request's response can honestly say it was already
     *  gone rather than claiming to have just erased it. */
    erasedBy: varchar('erased_by', { length: 16 }).notNull().default('retention_run'),
    /** The retention run that did it. Null when `erased_by` is
     *  `erasure_request`. Kept so the admin screen can show a run's work, and
     *  so a row's handling can be traced to the policy in force then. */
    runId: varchar('run_id', { length: ULID_LENGTH }),
    /** The erasure request that did it (OC-03). Null for a retention run. */
    requestId: varchar('request_id', { length: ULID_LENGTH }),
    erasedAt: timestamp('erased_at', { withTimezone: true }).notNull().defaultNow(),
    /** The pre-anonymisation row, for `archive` only. Null for `anonymise`. */
    snapshot: jsonb('snapshot'),
  },
  (t) => ({
    /** The idempotency guarantee. See the header. */
    oncePerRow: uniqueIndex('retention_erasures_once_idx').on(
      t.orgId,
      t.dataClass,
      t.sourceTable,
      t.sourceId,
    ),
    byRun: index('retention_erasures_run_idx').on(t.orgId, t.runId),
    byRequest: index('retention_erasures_request_idx').on(t.orgId, t.requestId),
  }),
)
/* ── end V5-04 ── */

/* ── OC-03: consent and data-subject erasure ───────────────────────────────── */

/** A data subject's erasure request — OC-03.
 *
 *  The request-based half of the same erasure retention does on a clock. Both
 *  act through the `DataClassEraser` port over the same `DATA_CLASSES`
 *  taxonomy, and both record what they did in `retention_erasures`; what
 *  differs is the trigger (a person, not a date) and the two things a person
 *  brings with them that a schedule does not:
 *
 *  **1. An identity to establish.** Erasing on an unverified request is how a
 *  system is talked into deleting someone else's data, so a request cannot be
 *  executed until `identity_verified_at` is set. The check runs through the
 *  `IdentityVerifier` port (`gov/ports/identity-verifier.ts`, register row
 *  G-01). Only the `manual` adapter exists — a staff member looks at the
 *  person's document and records what they saw — and asking for the official
 *  one answers 503 `GovAccessNotConfigured`, because no government access is
 *  configured. No code path here marks an identity verified without a source
 *  behind it.
 *
 *  **2. A response to give.** A request over an exempt class cannot simply be
 *  skipped the way the nightly job skips it: the person is owed an answer
 *  naming the obligation. Each class's outcome is recorded on
 *  `erasure_request_items`, including the classes that were refused and why,
 *  so the response is assembled from what actually happened rather than
 *  written by hand afterwards.
 *
 *  **Nothing here decides a legal question.** Whether retaining a record
 *  under a statutory obligation is a sufficient answer to a data subject, and
 *  what must be said when it is, is for counsel —
 *  `docs/gov-access/identity-verification.md` records it as open. */
export const erasureRequests = pgTable(
  'erasure_requests',
  {
    ...tenant,
    /** The `customers` row the request is about. Resolved by staff when the
     *  request is logged: a request names a person, and a person is a customer
     *  record here. Null until they resolve it, so a request can be logged the
     *  moment it arrives rather than held until someone finds the record. */
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    /** The name and contact the requester gave, as they gave them — what was
     *  received, not what was matched. Kept distinct from the customer row on
     *  purpose: "the person who wrote in" and "the record we think they are"
     *  are different facts, and conflating them is how the wrong record gets
     *  erased. */
    requesterName: varchar('requester_name', { length: 200 }).notNull(),
    requesterContact: varchar('requester_contact', { length: 254 }).notNull(),
    /** How it arrived: `portal` · `email` · `phone` · `in_person` · `letter`. */
    channel: varchar('channel', { length: 16 }).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
    /** `received` · `identity_pending` · `identity_verified` · `completed` ·
     *  `refused`. The lifecycle is in the contract
     *  (`ERASURE_REQUEST_STATUS_TRANSITIONS`); the CHECK pins the vocabulary. */
    status: varchar('status', { length: 24 }).notNull().default('received'),
    /** What the requester asked for, in their words. */
    requestNote: text('request_note'),
    /** The identity check. `verification_source` is an `IdentityVerifier` id —
     *  `manual` today; `gov_api` is reserved and no code path writes it. */
    identityVerifiedAt: timestamp('identity_verified_at', { withTimezone: true }),
    identityVerifiedBy: varchar('identity_verified_by', { length: ULID_LENGTH }),
    identityVerificationSource: varchar('identity_verification_source', { length: 16 }),
    /** How the identity was established. Required by the contract and by the
     *  CHECK: an unexplained "verified" on a request that then erases somebody's
     *  data is the one audit trail that must never be empty. */
    identityVerificationNote: text('identity_verification_note'),
    /** When the erasure ran, and who pressed it. */
    completedAt: timestamp('completed_at', { withTimezone: true }),
    completedBy: varchar('completed_by', { length: ULID_LENGTH }),
    /** Why the request was refused, when it was. Required with the status. */
    refusedAt: timestamp('refused_at', { withTimezone: true }),
    refusedBy: varchar('refused_by', { length: ULID_LENGTH }),
    refusalReason: text('refusal_reason'),
  },
  (t) => ({
    byOrg: index('erasure_requests_org_idx').on(t.orgId, t.status, t.receivedAt),
    bySubject: index('erasure_requests_customer_idx').on(t.orgId, t.customerId),
  }),
)

/** What the request did about one data class, and why — OC-03.
 *
 *  One row per class per request, including the classes nothing happened to,
 *  for the reason `retention_run_items` carries its skips: a response that
 *  listed only what was erased would leave the person unable to tell "we hold
 *  nothing of this kind about you" from "we are keeping it and not saying so".
 *
 *  `outcome` is the honest vocabulary:
 *
 *  - `erased` — rows were anonymised or archived; `rows_affected` says how many.
 *  - `nothing_held` — the class holds no row for this subject.
 *  - `already_erased` — the rows were already in `retention_erasures`, from the
 *    retention job or an earlier request. Not the same as `erased`: this
 *    request did not do it, and the response should not claim it did.
 *  - `retained_by_law` — the class is exempt. `reason` carries the obligation
 *    from the taxonomy, which is what the person is owed.
 *  - `not_linkable` — the class holds no link to a data subject, so its rows
 *    cannot be attributed to this person. `leads` is the case: see
 *    `DataClassEraser.subjectColumn`.
 *  - `failed` — the eraser raised; `reason` carries the message. */
export const erasureRequestItems = pgTable(
  'erasure_request_items',
  {
    ...tenant,
    requestId: varchar('request_id', { length: ULID_LENGTH }).notNull(),
    dataClass: varchar('data_class', { length: 48 }).notNull(),
    outcome: varchar('outcome', { length: 24 }).notNull(),
    rowsAffected: integer('rows_affected').notNull().default(0),
    /** Required for `retained_by_law`, `not_linkable` and `failed` — the three
     *  outcomes that owe the person or the reviewer an explanation. */
    reason: text('reason'),
  },
  (t) => ({
    byRequest: index('erasure_request_items_request_idx').on(t.orgId, t.requestId),
    /** One item per class per request: a replayed write cannot double-report. */
    classPerRequest: uniqueIndex('erasure_request_items_request_class_idx').on(
      t.orgId,
      t.requestId,
      t.dataClass,
    ),
  }),
)
/* ── end OC-03: the erasure-request half, from V5-04/#152 ── */

/* ───────────────────────────────── OC-03 (N50): PDPL consent and requests ──
 *
 * `drizzle/0103_pdpl_consent_and_requests.sql` is the source of truth for the
 * policies, the CHECKs and the append-only triggers; these definitions only
 * type the columns. The field-by-field erasure plan is
 * `docs/pdpl-erasure-plan.md`. */

/** The consent register's own store — for purposes that have no other one.
 *
 *  **Two purposes are deliberately absent.** `ai_processing` lives in
 *  `aiOrgSettings.pdplOptIn` / `consentAt` / `consentBy` (0041) and `marketing`
 *  lives in `marketingConsentRecords` (0091); the register endpoint reads both
 *  from there, and a CHECK on this table refuses either purpose so the product
 *  cannot end up with two answers to "did they consent". What this table holds
 *  is `attendance_location`: 0093 captures a coordinate on a punch and shows
 *  the branch's PDPL notice, and nothing until now recorded the employee's
 *  answer to it.
 *
 *  Append-only, like `marketingConsentRecords`: a withdrawal is a new row
 *  carrying `withdrawnAt`, never an edit of the grant, so the newest row for a
 *  subject × purpose × channel is the whole answer. `subjectId` points at
 *  `organizations`, `customers` or `users` by `subjectKind`, so it carries no
 *  foreign key — the writer resolves the subject under RLS first. */
export const consentRecords = pgTable(
  'consent_records',
  {
    ...tenant,
    /** `organization` · `customer` · `employee`. */
    subjectKind: varchar('subject_kind', { length: 16 }).notNull(),
    subjectId: varchar('subject_id', { length: ULID_LENGTH }).notNull(),
    /** `attendance_location` — the purposes stored here. */
    purpose: varchar('purpose', { length: 32 }).notNull(),
    /** `platform` · `email` · `sms` · `whatsapp`. */
    channel: varchar('channel', { length: 16 }).notNull().default('platform'),
    /** The notice wording the decision was taken against. */
    textVersion: varchar('text_version', { length: 16 }).notNull(),
    /** Exactly one of these two is set (`consent_records_decision_check`). */
    grantedAt: timestamp('granted_at', { withTimezone: true }),
    withdrawnAt: timestamp('withdrawn_at', { withTimezone: true }),
    /** `ai_settings` · `portal_toggle` · `attendance_notice` · `staff_recorded`. */
    source: varchar('source', { length: 24 }).notNull(),
    /** Where an off-system decision came from. Required for `staff_recorded`,
     *  which has no other evidence. */
    note: text('note'),
  },
  (t) => ({
    latest: index('consent_records_latest_idx').on(
      t.orgId,
      t.subjectKind,
      t.subjectId,
      t.purpose,
      t.channel,
      t.createdAt,
    ),
    byOrg: index('consent_records_org_idx').on(t.orgId, t.purpose, t.createdAt),
  }),
)

/** The per-tenant response period, and nothing else.
 *
 *  `responseDays` is **nullable with no default on purpose**: a PDPL response
 *  period is a question for counsel in the tenant's jurisdiction, and a default
 *  here would be this product asserting a deadline it has no authority to
 *  assert. Unset means no request of this tenant's carries a due date at all. */
export const pdplRequestSettings = pgTable(
  'pdpl_request_settings',
  {
    ...tenant,
    responseDays: integer('response_days'),
  },
  (t) => ({
    orgUnique: uniqueIndex('pdpl_request_settings_org_idx').on(t.orgId),
  }),
)

/** A data subject's access, correction or erasure request.
 *
 *  `dueOn` and `responseDaysApplied` are both set or both null
 *  (`data_subject_requests_due_on_requires_period_check`), so a reader can
 *  always reconstruct how a due date was arrived at and can never be shown one
 *  the product invented.
 *
 *  `type` is `access | correction`. Erasure is V5-04 / #152's
 *  `erasure_requests`, and is deliberately not a second record here. */
export const dataSubjectRequests = pgTable(
  'data_subject_requests',
  {
    ...tenant,
    /** `organization` · `customer` · `employee`. */
    subjectKind: varchar('subject_kind', { length: 16 }).notNull(),
    subjectId: varchar('subject_id', { length: ULID_LENGTH }).notNull(),
    /** `access` · `correction`. Erasure lives in `erasureRequests`. */
    type: varchar('type', { length: 16 }).notNull(),
    /** `received` · `verifying` · `in_progress` · `completed` · `refused`
     *  · `withdrawn` (`DATA_SUBJECT_REQUEST_STATUS_TRANSITIONS`). */
    status: varchar('status', { length: 16 }).notNull().default('received'),
    detail: text('detail').notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
    dueOn: date('due_on'),
    responseDaysApplied: integer('response_days_applied'),
    handledBy: varchar('handled_by', { length: ULID_LENGTH }),
    outcomeNote: text('outcome_note'),
  },
  (t) => ({
    queue: index('data_subject_requests_queue_idx').on(t.orgId, t.status, t.dueOn),
    bySubject: index('data_subject_requests_subject_idx').on(
      t.orgId,
      t.subjectKind,
      t.subjectId,
      t.createdAt,
    ),
    /** One open request of a kind per subject: a double click is not two asks,
     *  and two open erasures would race each other through the anonymiser. */
    oneOpen: uniqueIndex('data_subject_requests_one_open_idx')
      .on(t.orgId, t.subjectKind, t.subjectId, t.type)
      .where(sql`${t.status} in ('received','verifying','in_progress') and ${t.deletedAt} is null`),
  }),
)
/* ── end OC-03 ── */
