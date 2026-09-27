/** The database, derived from `project/handoff/DATA_MODEL.md` and the 35 mock
 *  tables in `app/src/data/generated/tables.ts`.
 *
 *  Three rules hold everywhere in this file:
 *
 *  1. **Universal fields** (`DATA_MODEL.md` §1) — `id` (ULID), `org_id`,
 *     `branch_id`, `created_at`, `updated_at`, `created_by`, `updated_by`,
 *     `deleted_at` and an optimistic-concurrency `version`.
 *  2. **Money is an integer count of halalas.** Any column holding money is
 *     `bigint` and named `*_halalas`, so a `numeric` rounding surprise cannot
 *     reach a ledger. A quantity that multiplies money (estimate, invoice and
 *     canned-job lines) is `numeric(12,3)` via `quantity`, never a float.
 *  3. **`org_id` on every tenant-owned table**, because row-level security
 *     anchors on it. Isolation must not depend on a `WHERE` clause someone
 *     remembers to write.
 *
 *  Columns suffixed `_label` hold a presentation string the design bundle
 *  carried where it had no machine value at all (`"2 weeks ago"`, `"9:00 AM"`).
 *  They are seeded verbatim so a rebuilt screen renders exactly what the
 *  prototype rendered; where a machine value exists it sits beside them.
 */
import { relations, sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'

/** A ULID is 26 characters. The columns are `varchar`, not `char`: `char`
 *  blank-pads to its declared width, so an identifier that is not exactly 26
 *  characters would compare unequal to the value that was written — a class of
 *  bug that shows up as an authorization check silently failing. */
const ULID_LENGTH = 26

/** Organizations sit above tenancy — a row *is* the tenant. */
export const organizations = pgTable('organizations', {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  name: varchar('name', { length: 200 }).notNull(),
  nameAr: varchar('name_ar', { length: 200 }),
  slug: varchar('slug', { length: 80 }).notNull(),
  crNumber: varchar('cr_number', { length: 20 }),
  vatNumber: varchar('vat_number', { length: 20 }),
  plan: varchar('plan', { length: 40 }).notNull().default('starter'),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  version: integer('version').notNull().default(1),
  /* ── BLK-013 pack Q: platform admin ── */
  /* `status` above is `active | suspended` only (0036's CHECK) and moves by
   * `LIFECYCLES.organization`; 0036's trigger refuses any change to it or to
   * these three outside the platform scope, so a tenant cannot un-suspend
   * itself through `p_self`. */
  statusReason: text('status_reason'),
  statusChangedAt: timestamp('status_changed_at', { withTimezone: true }),
  statusChangedBy: varchar('status_changed_by', { length: ULID_LENGTH }),
  /* ── end pack Q ── */
})

/** The universal columns, spread into every tenant-owned table. */
const tenant = {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  orgId: varchar('org_id', { length: ULID_LENGTH })
    .notNull()
    .references(() => organizations.id, { onDelete: 'restrict' }),
  /** Null for rows owned by the organization rather than one branch. */
  branchId: varchar('branch_id', { length: ULID_LENGTH }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: varchar('created_by', { length: ULID_LENGTH }),
  updatedBy: varchar('updated_by', { length: ULID_LENGTH }),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  version: integer('version').notNull().default(1),
}

const money = (name: string) => bigint(name, { mode: 'number' })

/** A line quantity that multiplies money: exact decimal to three places,
 *  never a binary float (`drizzle/0030`). `mode: 'number'` makes drizzle map
 *  the driver's numeric string (`'0.700'`) back to a JS number, so the API
 *  keeps returning a JSON number and no route changes. A raw `db.execute` read
 *  bypasses that mapping and sees the string. The money arithmetic itself is
 *  done on thousandths in `@salis/contract/rules` `computeInvoiceTotals`. */
const quantity = (name: string) => numeric(name, { precision: 12, scale: 3, mode: 'number' })

/* ------------------------------------------------------------------ tenancy */

export const branches = pgTable(
  'branches',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    city: varchar('city', { length: 120 }),
    isMain: boolean('is_main').notNull().default(false),
  },
  (t) => ({ byOrg: index('branches_org_idx').on(t.orgId) }),
)

export const users = pgTable(
  'users',
  {
    ...tenant,
    email: varchar('email', { length: 254 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    /** One of the `RBAC.md` roles. */
    role: varchar('role', { length: 32 }).notNull(),
    /** The role this account is *currently acting as*, or null for its own.
     *
     *  Only the all-access `test` account may set it (`POST /auth/switch-role`),
     *  and the effective role every check reads is `actingRole ?? role`. It is a
     *  column rather than a token claim on purpose: the role is re-read from
     *  this row on every refresh and on `/auth/me`, so a switch takes effect —
     *  and can be taken away — within the access token's lifetime rather than
     *  the refresh token's. */
    actingRole: varchar('acting_role', { length: 32 }),
    /** The `customers` row this account *is*, for portal logins.
     *
     *  An account and a person the workshop bills were never joined, so the
     *  `self` scope had no identity to narrow by and `drizzle/0014` had nothing
     *  to write a policy against. Null for staff, whose scope is decided by
     *  branch or by assignment instead. */
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    /** The `suppliers` row this account *is*, for a supplier-portal login —
     *  the `external` scope's counterpart of `customerId`.
     *  `drizzle/0045_portal_scopes.sql`'s `app_supplier()` resolves it from the
     *  caller's own row and every `r_external` policy narrows by it. Null for
     *  everyone else, and null for an unlinked supplier, who then sees nothing. */
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    passwordHash: text('password_hash'),
    status: varchar('status', { length: 20 }).notNull().default('active'),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  },
  (t) => ({
    emailPerOrg: uniqueIndex('users_org_email_idx').on(t.orgId, t.email),
    byCustomer: index('users_customer_idx').on(t.orgId, t.customerId),
    bySupplier: index('users_supplier_idx').on(t.orgId, t.supplierId),
    /* BLK-013 pack U: a legal composite FK target for `employees.user_id`
     * (`drizzle/0040`); `id` is the primary key, so it adds no uniqueness. */
    orgScopedId: uniqueIndex('users_org_id_key').on(t.orgId, t.id),
  }),
)

export const userSessions = pgTable(
  'user_sessions',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    refreshTokenHash: text('refresh_token_hash').notNull(),
    /** Rotating refresh tokens share a family; reuse of a retired token in the
     *  family is the signal that one was stolen. */
    familyId: varchar('family_id', { length: ULID_LENGTH }).notNull(),
    userAgent: text('user_agent'),
    ip: varchar('ip', { length: 64 }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    replacedBy: varchar('replaced_by', { length: ULID_LENGTH }),
  },
  (t) => ({ byUser: index('user_sessions_user_idx').on(t.orgId, t.userId) }),
)

/* ---------------------------------------------------- customers & vehicles */

export const fleets = pgTable(
  'fleets',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    vehicleCount: integer('vehicle_count').notNull().default(0),
    activeCount: integer('active_count').notNull().default(0),
    contractStatus: varchar('contract_status', { length: 32 }).notNull().default('active'),
    /* Contract terms (F-027). Money is integer halalas like everywhere else. */
    contractType: varchar('contract_type', { length: 32 }),
    contractValueHalalas: money('contract_value_halalas'),
    contractStartDate: date('contract_start_date'),
    contractEndDate: date('contract_end_date'),
    renewalDate: date('renewal_date'),
    contactName: varchar('contact_name', { length: 200 }),
    contactPhone: varchar('contact_phone', { length: 32 }),
    contactEmail: varchar('contact_email', { length: 254 }),
  },
  (t) => ({ byOrg: index('fleets_org_idx').on(t.orgId) }),
)

export const customers = pgTable(
  'customers',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    phone: varchar('phone', { length: 32 }).notNull(),
    email: varchar('email', { length: 254 }),
    type: varchar('type', { length: 16 }).notNull().default('individual'),
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }),
    /** Derived from `vehicles`; never accepted from a client. */
    vehicleCount: integer('vehicle_count').notNull().default(0),
    /** Derived from paid invoices; never accepted from a client. */
    totalSpentHalalas: money('total_spent_halalas').notNull().default(0),
    lastVisitAt: timestamp('last_visit_at', { withTimezone: true }),
    lastVisitLabel: varchar('last_visit_label', { length: 64 }),
    notes: text('notes'),
  },
  (t) => ({
    byOrg: index('customers_org_idx').on(t.orgId, t.branchId),
    phonePerOrg: uniqueIndex('customers_org_phone_idx').on(t.orgId, t.phone),
  }),
)

export const vehicles = pgTable(
  'vehicles',
  {
    ...tenant,
    plate: varchar('plate', { length: 16 }).notNull(),
    makeModel: varchar('make_model', { length: 160 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    ownerName: varchar('owner_name', { length: 200 }),
    vin: varchar('vin', { length: 17 }),
    mileageKm: integer('mileage_km').notNull().default(0),
    lastServiceAt: timestamp('last_service_at', { withTimezone: true }),
    lastServiceLabel: varchar('last_service_label', { length: 64 }),
    status: varchar('status', { length: 16 }).notNull().default('active'),
  },
  (t) => ({
    byOrg: index('vehicles_org_idx').on(t.orgId, t.branchId),
    platePerOrg: uniqueIndex('vehicles_org_plate_idx').on(t.orgId, t.plate),
    /** `DATA_MODEL.md`: VIN unique per tenant. */
    vinPerOrg: uniqueIndex('vehicles_org_vin_idx').on(t.orgId, t.vin),
  }),
)

export const services = pgTable('services', {
  ...tenant,
  icon: varchar('icon', { length: 64 }).notNull(),
  label: varchar('label', { length: 120 }).notNull(),
})

/* ------------------------------------------------------------ workshop core */

export const jobCards = pgTable(
  'job_cards',
  {
    ...tenant,
    /** The human code the board shows, e.g. `A3F8B2C1`. */
    code: varchar('code', { length: 32 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    service: varchar('service', { length: 32 }).notNull(),
    status: varchar('status', { length: 24 }).notNull().default('pending'),
    stage: varchar('stage', { length: 24 }).notNull().default('checkin'),
    priority: varchar('priority', { length: 16 }).notNull().default('medium'),
    /** The `own`/`assigned` data scope keys off this column. */
    assignedTechId: varchar('assigned_tech_id', { length: ULID_LENGTH }),
    complaint: text('complaint'),
    qcPassedBy: varchar('qc_passed_by', { length: ULID_LENGTH }),
    /** The appointment this job card was opened from, when it came from one
     *  (DF-007). A partial unique index makes one appointment produce at most
     *  one live job card. Null for a car that arrived at the counter. */
    appointmentId: varchar('appointment_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('job_cards_org_code_idx').on(t.orgId, t.code),
    byOrg: index('job_cards_org_idx').on(t.orgId, t.branchId, t.status),
    byTech: index('job_cards_tech_idx').on(t.orgId, t.assignedTechId),
    byAppointment: index('job_cards_appointment_idx').on(t.orgId, t.appointmentId),
  }),
)

export const appointments = pgTable(
  'appointments',
  {
    ...tenant,
    scheduledDate: date('scheduled_date').notNull(),
    timeLabel: varchar('time_label', { length: 16 }).notNull(),
    /** Minutes past midnight — the machine value the bay-overlap check uses. */
    startMinute: integer('start_minute').notNull(),
    durationMins: integer('duration_mins').notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    plate: varchar('plate', { length: 16 }).notNull(),
    serviceLabel: varchar('service_label', { length: 80 }).notNull(),
    bay: varchar('bay', { length: 32 }).notNull(),
    technicianId: varchar('technician_id', { length: ULID_LENGTH }),
    technicianName: varchar('technician_name', { length: 200 }),
    status: varchar('status', { length: 16 }).notNull().default('awaiting'),
  },
  (t) => ({
    byDate: index('appointments_date_idx').on(t.orgId, t.branchId, t.scheduledDate),
    byBay: index('appointments_bay_idx').on(t.orgId, t.scheduledDate, t.bay),
  }),
)

export const estimates = pgTable(
  'estimates',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    subtotalHalalas: money('subtotal_halalas').notNull().default(0),
    taxHalalas: money('tax_halalas').notNull().default(0),
    discountHalalas: money('discount_halalas').notNull().default(0),
    totalHalalas: money('total_halalas').notNull().default(0),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    validUntil: timestamp('valid_until', { withTimezone: true }),
    /** Segregation of duties: the submitter may not also approve. */
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    /** The customer's OTP e-signature, persisted on the record rather than only
     *  in the audit trail (DF-007). This is the customer saying yes; the shop's
     *  own authorisation against the approval ceiling stays in `status` /
     *  `approvedBy`, so a code from a phone can never stand in for it. */
    customerSignedAt: timestamp('customer_signed_at', { withTimezone: true }),
    customerSignatureChannel: varchar('customer_signature_channel', { length: 16 }),
    customerSignatureChallengeId: varchar('customer_signature_challenge_id', {
      length: ULID_LENGTH,
    }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('estimates_org_code_idx').on(t.orgId, t.code),
    byOrg: index('estimates_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

export const estimateLines = pgTable(
  'estimate_lines',
  {
    ...tenant,
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }).notNull(),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    kind: varchar('kind', { length: 16 }).notNull(),
    qty: quantity('qty').notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    sort: integer('sort').notNull().default(0),
  },
  (t) => ({ byEstimate: index('estimate_lines_estimate_idx').on(t.orgId, t.estimateId) }),
)

/** Declined Job Tracking & Follow-Up (Sprint 1, P0). A row per estimate line —
 *  or per whole estimate when the customer declines the job outright — a
 *  customer said no to. Deliberately its own table rather than a status on
 *  `estimate_lines`: a decline starts a sales follow-up lifecycle (contacted,
 *  reconsidering, expired…) that has nothing to do with the estimate's own
 *  document lifecycle, and recording it separately means an estimate's money
 *  totals are never at risk of a follow-up-workflow bug. `estimateLineId` is
 *  null when the whole estimate was declined rather than one line of it. */
export const declinedJobs = pgTable(
  'declined_jobs',
  {
    ...tenant,
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }).notNull(),
    estimateLineId: varchar('estimate_line_id', { length: ULID_LENGTH }),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    advisorId: varchar('advisor_id', { length: ULID_LENGTH }),
    description: varchar('description', { length: 300 }).notNull(),
    reasonCategory: varchar('reason_category', { length: 32 }).notNull().default('other'),
    reasonNotes: text('reason_notes'),
    /** OK is never stored here — a declined job is by definition not OK; the
     *  scale mirrors the DVHC severity ladder so a report can line the two up. */
    safetySeverity: varchar('safety_severity', { length: 16 }).notNull().default('monitor'),
    valueHalalas: money('value_halalas').notNull().default(0),
    status: varchar('status', { length: 24 }).notNull().default('declined'),
    followUpDate: date('follow_up_date'),
    followUpNotes: text('follow_up_notes'),
    declinedAt: timestamp('declined_at', { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (t) => ({
    byOrg: index('declined_jobs_org_idx').on(t.orgId, t.branchId, t.status),
    byEstimate: index('declined_jobs_estimate_idx').on(t.orgId, t.estimateId),
    /* One active tracking row per line — re-declining an already-tracked line
     * is a follow-up update, not a second record. Partial so a resolved line
     * can be declined again on a future visit, and a whole-estimate decline
     * (`estimate_line_id` null) is never constrained by this index. */
    oncePerLine: uniqueIndex('declined_jobs_line_once_idx')
      .on(t.orgId, t.estimateLineId)
      .where(sql`${t.estimateLineId} is not null and ${t.status} = 'declined' and ${t.deletedAt} is null`),
  }),
)

/** Digital Vehicle Health Check — inspection findings (Sprint 2, P0). One row
 *  per checklist point on one job card; see `packages/contract/src/entities/inspection.ts`
 *  for why `internalNote` and `customerNote` are kept apart. */
export const inspectionFindings = pgTable(
  'inspection_findings',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    category: varchar('category', { length: 64 }).notNull(),
    categoryAr: varchar('category_ar', { length: 64 }),
    item: varchar('item', { length: 120 }).notNull(),
    itemAr: varchar('item_ar', { length: 120 }),
    /** The DVHC ladder: ok, monitor, attention, urgent, unsafe. */
    severity: varchar('severity', { length: 16 }).notNull().default('ok'),
    internalNote: text('internal_note'),
    customerNote: text('customer_note'),
    /** The estimate line this finding was priced onto, once one exists. */
    estimateLineId: varchar('estimate_line_id', { length: ULID_LENGTH }),
    recordedBy: varchar('recorded_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    byJob: index('inspection_findings_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** Photo/video evidence attached to an inspection finding. The bytes live on
 *  disk (`server/src/storage/media.ts`); `storageKey` is the only pointer to
 *  them a row carries — it is never returned to a client, which instead reads
 *  `GET /inspection-media/:id/file`. */
export const inspectionMedia = pgTable(
  'inspection_media',
  {
    ...tenant,
    findingId: varchar('finding_id', { length: ULID_LENGTH }).notNull(),
    /** Denormalised from the finding so RLS and queries never need the join
     *  just to know which job card a piece of evidence belongs to. */
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    kind: varchar('kind', { length: 8 }).notNull(),
    stage: varchar('stage', { length: 8 }).notNull().default('before'),
    storageKey: varchar('storage_key', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    /** Arrow/box/text overlays, in the media's own 0–1 fractional coordinates. */
    annotations: jsonb('annotations').notNull().default(sql`'[]'::jsonb`),
    uploadedBy: varchar('uploaded_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    byFinding: index('inspection_media_finding_idx').on(t.orgId, t.findingId),
    byJob: index('inspection_media_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** Customer sign-off at delivery (Sprint 2, P0). One row per job card — the
 *  signature image lives on disk (`server/src/storage/media.ts`), `storageKey`
 *  is the only pointer to it a row carries, and it is served only through
 *  `GET /delivery-signoffs/:id/signature`. */
export const deliverySignoffs = pgTable(
  'delivery_signoffs',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    /** Denormalised from the job card at creation time, not trusted from the
     *  request — the person signing on the shared device is a customer, not
     *  the staff principal making the call. */
    signedByName: varchar('signed_by_name', { length: 200 }).notNull(),
    agreedAt: timestamp('agreed_at', { withTimezone: true }).notNull(),
    /** `customerNotified`/`keysReturned`/`documentsReady`/`invoiceAttached`/
     *  `cleaned`/`qualityCheck` — filled in once the advisor has walked it. */
    checklist: jsonb('checklist').notNull().default(sql`'{}'::jsonb`),
    odometerOut: integer('odometer_out'),
    storageKey: varchar('storage_key', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
  },
  (t) => ({
    byJob: index('delivery_signoffs_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** Canned Jobs — predefined, priced service packages (build-order item 5).
 *  `priceHalalas`/`lineCount` are stored, computed at write time from `lines`
 *  the same way `estimates.subtotalHalalas` is computed from `estimate_lines`
 *  — never derived from a join at read time. */
export const cannedJobs = pgTable(
  'canned_jobs',
  {
    ...tenant,
    name: varchar('name', { length: 160 }).notNull(),
    nameAr: varchar('name_ar', { length: 160 }),
    category: varchar('category', { length: 64 }),
    description: text('description'),
    active: boolean('active').notNull().default(true),
    priceHalalas: money('price_halalas').notNull().default(0),
    lineCount: integer('line_count').notNull().default(0),
    /** The workshop has chosen to offer this package in the customer app's
     *  marketplace (`drizzle/0036`). Default false: an unpublished package
     *  stays invisible to a customer under `r_self`. */
    customerVisible: boolean('customer_visible').notNull().default(false),
  },
  (t) => ({
    byOrg: index('canned_jobs_org_idx').on(t.orgId, t.branchId, t.active),
  }),
)

/** One line of a canned job's bundle — the same shape `estimate_lines`
 *  carries, copied verbatim into an estimate when the package is applied
 *  (never referenced live, so a later catalog price change cannot silently
 *  move an estimate someone already priced from it). */
export const cannedJobLines = pgTable(
  'canned_job_lines',
  {
    ...tenant,
    cannedJobId: varchar('canned_job_id', { length: ULID_LENGTH }).notNull(),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    kind: varchar('kind', { length: 16 }).notNull(),
    qty: quantity('qty').notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    sort: integer('sort').notNull().default(0),
  },
  (t) => ({
    byCannedJob: index('canned_job_lines_job_idx').on(t.orgId, t.cannedJobId),
  }),
)

export const invoices = pgTable(
  'invoices',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    /** The approved estimate this invoice was raised from (DF-007). A partial
     *  unique index makes one estimate produce at most one live invoice. Null
     *  for an invoice with no estimate behind it — a parts sale, a fee. */
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    dueDate: date('due_date').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    subtotalHalalas: money('subtotal_halalas').notNull().default(0),
    taxHalalas: money('tax_halalas').notNull().default(0),
    discountHalalas: money('discount_halalas').notNull().default(0),
    totalHalalas: money('total_halalas').notNull().default(0),
    /** Sum of cleared payments — maintained by the payment route, never by a
     *  client-supplied figure. */
    paidHalalas: money('paid_halalas').notNull().default(0),
    /** Σ issued credit-note totals (`drizzle/0032`), and the part of that
     *  which reduced the receivable rather than becoming refundable. Both are
     *  maintained by `POST /credit-notes/:id/issue` only. The balance is
     *  `total − paid − creditApplied`; the database holds
     *  `paid + creditApplied ≤ total` and `creditApplied ≤ credited ≤ total`. */
    creditedHalalas: money('credited_halalas').notNull().default(0),
    creditAppliedHalalas: money('credit_applied_halalas').notNull().default(0),
    /* ZATCA phase-2 fields (`DATA_MODEL.md` §INVOICES). */
    sellerVatNumber: varchar('seller_vat_number', { length: 20 }),
    buyerVatNumber: varchar('buyer_vat_number', { length: 20 }),
    qrCode: text('qr_code'),
    hashPrev: varchar('hash_prev', { length: 64 }),
    hashSelf: varchar('hash_self', { length: 64 }),
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('invoices_org_code_idx').on(t.orgId, t.code),
    byOrg: index('invoices_org_idx').on(t.orgId, t.branchId, t.status),
    byEstimate: index('invoices_estimate_idx').on(t.orgId, t.estimateId),
  }),
)

export const invoiceLines = pgTable(
  'invoice_lines',
  {
    ...tenant,
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }).notNull(),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    kind: varchar('kind', { length: 16 }).notNull(),
    qty: quantity('qty').notNull(),
    /** Net unit price. VAT is computed at the invoice level, never per line. */
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    sort: integer('sort').notNull().default(0),
  },
  (t) => ({ byInvoice: index('invoice_lines_invoice_idx').on(t.orgId, t.invoiceId) }),
)

export const payments = pgTable(
  'payments',
  {
    ...tenant,
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }),
    paidOn: date('paid_on').notNull(),
    method: varchar('method', { length: 40 }).notNull(),
    methodAr: varchar('method_ar', { length: 60 }),
    reference: varchar('reference', { length: 64 }),
    amountHalalas: money('amount_halalas').notNull(),
    note: text('note'),
  },
  (t) => ({ byInvoice: index('payments_invoice_idx').on(t.orgId, t.invoiceId) }),
)

export const receipts = pgTable(
  'receipts',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    receiptDate: date('receipt_date').notNull(),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    invoiceCode: varchar('invoice_code', { length: 32 }),
    method: varchar('method', { length: 40 }).notNull(),
    amountHalalas: money('amount_halalas').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('pending'),
  },
  (t) => ({ codePerOrg: uniqueIndex('receipts_org_code_idx').on(t.orgId, t.code) }),
)

/** Credit notes (`drizzle/0032`, S3-T4): the only way an issued invoice is
 *  reduced. Served by `routes/invoices.ts`, not the generic registry. The
 *  amounts are computed by the server from the original invoice's lines and
 *  header (`computeCreditNoteTotals`) and re-computed under the invoice lock
 *  at issue. `appliedToReceivableHalalas + refundableHalalas = totalHalalas`
 *  once issued. The ZATCA fields (type 381, billing reference, reason code and
 *  text) are stored for Batch 6; `hashPrev`/`hashSelf` are reserved, NULL. */
export const creditNotes = pgTable(
  'credit_notes',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => invoices.id, { onDelete: 'restrict' }),
    /** ZATCA BG-3: the original invoice's number and issue date. */
    invoiceCode: varchar('invoice_code', { length: 32 }).notNull(),
    invoiceIssuedAt: timestamp('invoice_issued_at', { withTimezone: true }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    /** ZATCA KSA-10, as a code and as mandatory text. */
    reasonCode: varchar('reason_code', { length: 32 }).notNull(),
    reason: text('reason').notNull(),
    zatcaTypeCode: smallint('zatca_type_code').notNull().default(381),
    subtotalHalalas: money('subtotal_halalas').notNull().default(0),
    discountHalalas: money('discount_halalas').notNull().default(0),
    taxHalalas: money('tax_halalas').notNull().default(0),
    totalHalalas: money('total_halalas').notNull().default(0),
    appliedToReceivableHalalas: money('applied_to_receivable_halalas').notNull().default(0),
    refundableHalalas: money('refundable_halalas').notNull().default(0),
    refundedHalalas: money('refunded_halalas').notNull().default(0),
    sellerVatNumber: varchar('seller_vat_number', { length: 20 }),
    buyerVatNumber: varchar('buyer_vat_number', { length: 20 }),
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    issuedBy: varchar('issued_by', { length: ULID_LENGTH }),
    hashPrev: varchar('hash_prev', { length: 64 }),
    hashSelf: varchar('hash_self', { length: 64 }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('credit_notes_org_code_idx').on(t.orgId, t.code),
    byInvoice: index('credit_notes_invoice_idx').on(t.orgId, t.invoiceId),
  }),
)

export const creditNoteLines = pgTable(
  'credit_note_lines',
  {
    ...tenant,
    creditNoteId: varchar('credit_note_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => creditNotes.id, { onDelete: 'restrict' }),
    invoiceLineId: varchar('invoice_line_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => invoiceLines.id, { onDelete: 'restrict' }),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    kind: varchar('kind', { length: 16 }).notNull(),
    qty: quantity('qty').notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    sort: integer('sort').notNull().default(0),
  },
  (t) => ({
    byNote: index('credit_note_lines_note_idx').on(t.orgId, t.creditNoteId),
    byInvoiceLine: index('credit_note_lines_invoice_line_idx').on(t.orgId, t.invoiceLineId),
    oncePerNote: uniqueIndex('credit_note_lines_once_per_note_idx')
      .on(t.creditNoteId, t.invoiceLineId)
      .where(sql`${t.deletedAt} is null`),
  }),
)

export const creditNoteRefunds = pgTable(
  'credit_note_refunds',
  {
    ...tenant,
    creditNoteId: varchar('credit_note_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => creditNotes.id, { onDelete: 'restrict' }),
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }).notNull(),
    paidOn: date('paid_on').notNull(),
    method: varchar('method', { length: 40 }).notNull(),
    reference: varchar('reference', { length: 64 }),
    amountHalalas: money('amount_halalas').notNull(),
    note: text('note'),
  },
  (t) => ({ byNote: index('credit_note_refunds_note_idx').on(t.orgId, t.creditNoteId) }),
)

/* --------------------------------------------------------- parts & purchase */

export const parts = pgTable(
  'parts',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    sku: varchar('sku', { length: 64 }).notNull(),
    priceHalalas: money('price_halalas').notNull().default(0),
    /** Redacted from roles that may not see margin (`FIELD_RULES`). */
    costHalalas: money('cost_halalas'),
    onHand: integer('on_hand').notNull().default(0),
    reserved: integer('reserved').notNull().default(0),
    reorderLevel: integer('reorder_level').notNull().default(0),
    backorderable: boolean('backorderable').notNull().default(false),
    /** Which `warehouse_zones` bay this part is put away in (BLK-004), by
     *  zone code rather than id — the code is what is painted on the floor and
     *  what a screen joins on, and a composite FK `(org_id, zone_code)` →
     *  `warehouse_zones (org_id, code)` keeps the reference honest without a
     *  join through a surrogate key (`drizzle/0025_warehouse_zones.sql`).
     *  Null means "not put away yet", which `InternalWarehouse.tsx` reports as
     *  unassigned stock rather than hiding it. This column is what makes a
     *  zone's item count and utilisation *derived* rather than a number
     *  someone typed onto the zone. */
    zoneCode: varchar('zone_code', { length: 16 }),
  },
  (t) => ({
    skuPerOrg: uniqueIndex('parts_org_sku_idx').on(t.orgId, t.sku),
    byOrg: index('parts_org_idx').on(t.orgId, t.branchId),
    byZone: index('parts_org_zone_idx').on(t.orgId, t.zoneCode),
  }),
)

export const inventoryMovements = pgTable(
  'inventory_movements',
  {
    ...tenant,
    partId: varchar('part_id', { length: ULID_LENGTH }).notNull(),
    type: varchar('type', { length: 16 }).notNull(),
    qty: integer('qty').notNull(),
    /** Signed effect on hand, so the ledger reconstructs on-hand by summation. */
    delta: integer('delta').notNull(),
    ref: varchar('ref', { length: 64 }),
    reason: text('reason'),
    toBranchId: varchar('to_branch_id', { length: ULID_LENGTH }),
    /** Shared by the debit and credit rows of one transfer, so the pairing is
     *  provable from the ledger (F-017). Null on every other movement. */
    transferId: varchar('transfer_id', { length: ULID_LENGTH }),
  },
  (t) => ({ byPart: index('inventory_movements_part_idx').on(t.orgId, t.partId) }),
)

/** A tenant-owned vendor directory. The parts network carried only free-text
 *  supplier names; a purchase order references a supplier row by id (F-022). */
export const suppliers = pgTable(
  'suppliers',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    contactName: varchar('contact_name', { length: 200 }),
    contactPhone: varchar('contact_phone', { length: 32 }),
    contactEmail: varchar('contact_email', { length: 254 }),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('suppliers_org_code_idx').on(t.orgId, t.code),
    byOrg: index('suppliers_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** A request to buy, raised into a purchase order once approved (F-022). The
 *  estimated total is summed from the lines by the server, never sent. */
export const requisitions = pgTable(
  'requisitions',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    requesterName: varchar('requester_name', { length: 200 }).notNull(),
    department: varchar('department', { length: 160 }),
    priority: varchar('priority', { length: 16 }).notNull().default('normal'),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    neededBy: date('needed_by'),
    estimatedTotalHalalas: money('estimated_total_halalas').notNull().default(0),
    notes: text('notes'),
    /** Segregation of duties: the submitter may not also approve. */
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('requisitions_org_code_idx').on(t.orgId, t.code),
    byOrg: index('requisitions_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

export const requisitionLines = pgTable(
  'requisition_lines',
  {
    ...tenant,
    requisitionId: varchar('requisition_id', { length: ULID_LENGTH }).notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    qty: integer('qty').notNull(),
    estUnitPriceHalalas: money('est_unit_price_halalas').notNull(),
    sort: integer('sort').notNull().default(0),
  },
  (t) => ({ byReq: index('requisition_lines_req_idx').on(t.orgId, t.requisitionId) }),
)

export const purchaseOrders = pgTable(
  'purchase_orders',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    /** Points at a `suppliers` row when one is chosen; the name is always
     *  carried for display, denormalised like `estimates.customerName`. */
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    supplierName: varchar('supplier_name', { length: 200 }).notNull(),
    /** The approved requisition this order was raised from, when any. */
    requisitionId: varchar('requisition_id', { length: ULID_LENGTH }),
    status: varchar('status', { length: 24 }).notNull().default('draft'),
    subtotalHalalas: money('subtotal_halalas').notNull().default(0),
    taxHalalas: money('tax_halalas').notNull().default(0),
    totalHalalas: money('total_halalas').notNull().default(0),
    notes: text('notes'),
    orderedAt: timestamp('ordered_at', { withTimezone: true }),
    expectedAt: timestamp('expected_at', { withTimezone: true }),
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    /** When the last outstanding line was met (BLK-013 wave 2, pack AB).
     *  Written by the receiving route from that transition, never accepted as
     *  input; null until the order has fully arrived. The lead-time report
     *  reads `ordered_at → received_at`. */
    receivedAt: timestamp('received_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('purchase_orders_org_code_idx').on(t.orgId, t.code),
    byOrg: index('purchase_orders_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

export const purchaseOrderLines = pgTable(
  'purchase_order_lines',
  {
    ...tenant,
    purchaseOrderId: varchar('purchase_order_id', { length: ULID_LENGTH }).notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    qty: integer('qty').notNull(),
    /** Running total of quantity received, updated by the receiving route under
     *  the invariant `received ≤ ordered` (§5b). */
    receivedQty: integer('received_qty').notNull().default(0),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    sort: integer('sort').notNull().default(0),
  },
  (t) => ({ byPo: index('po_lines_po_idx').on(t.orgId, t.purchaseOrderId) }),
)

/** Auto-reorder rules (BLK-013 wave 2, pack AB). One live rule per part: the
 *  recorded point at which available stock is low enough to reorder, the
 *  quantity to ask for, and an optional preferred supplier. The evaluation
 *  turns a due rule into a **draft** row in `requisitions` — never a parallel
 *  requisition model, never submitted, approved or ordered. `pausedAt` is
 *  derived from the `active` ⇄ `paused` transition; the two `last*` columns
 *  are written by the evaluation only. See `drizzle/0044_reorder_rules.sql`. */
export const reorderRules = pgTable(
  'reorder_rules',
  {
    ...tenant,
    partId: varchar('part_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => parts.id, { onDelete: 'restrict' }),
    reorderPoint: integer('reorder_point').notNull(),
    reorderQty: integer('reorder_qty').notNull(),
    preferredSupplierId: varchar('preferred_supplier_id', { length: ULID_LENGTH }).references(
      () => suppliers.id,
      { onDelete: 'set null' },
    ),
    /** `active` · `paused`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    pausedAt: timestamp('paused_at', { withTimezone: true }),
    lastTriggeredAt: timestamp('last_triggered_at', { withTimezone: true }),
    lastRequisitionId: varchar('last_requisition_id', { length: ULID_LENGTH }).references(
      () => requisitions.id,
      { onDelete: 'set null' },
    ),
    notes: text('notes'),
  },
  (t) => ({
    livePerPart: uniqueIndex('reorder_rules_org_part_live_idx')
      .on(t.orgId, t.partId)
      .where(sql`${t.deletedAt} is null`),
    byOrg: index('reorder_rules_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/* ------------------------------------------------------------------- people */

export const technicians = pgTable(
  'technicians',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    specialty: varchar('specialty', { length: 160 }),
    activeJobs: integer('active_jobs').notNull().default(0),
    rating: doublePrecision('rating'),
    userId: varchar('user_id', { length: ULID_LENGTH }),
  },
  (t) => ({ byOrg: index('technicians_org_idx').on(t.orgId, t.branchId) }),
)

export const departments = pgTable('departments', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  head: varchar('head', { length: 200 }),
  headcount: integer('headcount').notNull().default(0),
  costCenter: varchar('cost_center', { length: 40 }),
  branchLabel: varchar('branch_label', { length: 160 }),
  icon: varchar('icon', { length: 64 }),
})

/* ---------------------------------------------------------------------- CRM */

export const leads = pgTable(
  'leads',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    company: varchar('company', { length: 200 }),
    valueHalalas: money('value_halalas').notNull().default(0),
    source: varchar('source', { length: 64 }),
    stage: varchar('stage', { length: 32 }).notNull().default('new'),
    leadDate: date('lead_date'),
    score: integer('score'),
    /** Set once the lead is converted (F-027). Its presence makes the convert
     *  action idempotent: a replay returns this opportunity rather than
     *  creating a second one. */
    convertedOpportunityId: varchar('converted_opportunity_id', { length: ULID_LENGTH }),
  },
  (t) => ({ byStage: index('leads_stage_idx').on(t.orgId, t.stage) }),
)

export const opportunities = pgTable('opportunities', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  company: varchar('company', { length: 200 }),
  valueHalalas: money('value_halalas').notNull().default(0),
  stage: varchar('stage', { length: 32 }).notNull(),
  probabilityPct: integer('probability_pct'),
  closeDate: date('close_date'),
  ownerName: varchar('owner_name', { length: 200 }),
})

export const campaigns = pgTable('campaigns', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  type: varchar('type', { length: 24 }).notNull(),
  status: varchar('status', { length: 24 }).notNull(),
  startDate: date('start_date'),
  endDate: date('end_date'),
  reach: integer('reach').notNull().default(0),
  opens: integer('opens').notNull().default(0),
  clicks: integer('clicks').notNull().default(0),
  conversions: integer('conversions').notNull().default(0),
  budgetHalalas: money('budget_halalas').notNull().default(0),
  spentHalalas: money('spent_halalas').notNull().default(0),
  /** When `POST /crm/campaigns/:id/send` last dispatched this campaign to its
   *  provider, and whether that dispatch came from the mock transport. Neither
   *  column claims a recipient was reached — this deployment resolves no
   *  audience for a campaign, so a dispatch confirms the provider accepted the
   *  request, nothing about delivery. */
  lastDispatchedAt: timestamp('last_dispatched_at', { withTimezone: true }),
  lastDispatchMock: boolean('last_dispatch_mock'),
})

export const segments = pgTable('segments', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  memberCount: integer('member_count').notNull().default(0),
  rules: text('rules'),
  lastUpdatedLabel: varchar('last_updated_label', { length: 64 }),
})

export const crmTasks = pgTable('crm_tasks', {
  ...tenant,
  title: varchar('title', { length: 300 }).notNull(),
  assignedTo: varchar('assigned_to', { length: 200 }),
  dueDate: date('due_date'),
  priority: varchar('priority', { length: 16 }).notNull().default('medium'),
  status: varchar('status', { length: 16 }).notNull().default('todo'),
  type: varchar('type', { length: 24 }),
})

/** Public marketing intake (F-025). A raw, unauthenticated web submission —
 *  it carries a contact channel and a message and has earned no score or
 *  pipeline stage, which is why it is its own table rather than a row in the
 *  qualified `leads` pipeline. Every submission lands in one configured org
 *  (`PUBLIC_LEAD_ORG_ID`); the caller never chooses tenancy. */
export const publicLeads = pgTable(
  'public_leads',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    email: varchar('email', { length: 254 }),
    phone: varchar('phone', { length: 32 }),
    company: varchar('company', { length: 200 }),
    message: text('message'),
    source: varchar('source', { length: 64 }),
    /** Intake triage status; a later tranche promotes an accepted one into the
     *  CRM `leads` pipeline. */
    status: varchar('status', { length: 16 }).notNull().default('new'),
  },
  (t) => ({ byOrg: index('public_leads_org_idx').on(t.orgId, t.status) }),
)

/** Customer feedback (F-027). A rating and optional comment against a job card
 *  / customer, tenant-scoped like everything else. */
export const customerFeedback = pgTable(
  'customer_feedback',
  {
    ...tenant,
    rating: integer('rating').notNull(),
    comment: text('comment'),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }),
  },
  (t) => ({ byOrg: index('customer_feedback_org_idx').on(t.orgId, t.branchId) }),
)

/* --------------------------------------------------------------- accounting */

export const chartOfAccounts = pgTable(
  'chart_of_accounts',
  {
    ...tenant,
    code: varchar('code', { length: 24 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    type: varchar('type', { length: 40 }).notNull(),
    balanceHalalas: money('balance_halalas').notNull().default(0),
    childrenCount: integer('children_count').notNull().default(0),
    parentId: varchar('parent_id', { length: ULID_LENGTH }),
  },
  (t) => ({ codePerOrg: uniqueIndex('coa_org_code_idx').on(t.orgId, t.code) }),
)

export const journalEntries = pgTable(
  'journal_entries',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    entryDate: date('entry_date').notNull(),
    ref: varchar('ref', { length: 64 }),
    narration: text('narration'),
    debitHalalas: money('debit_halalas').notNull().default(0),
    creditHalalas: money('credit_halalas').notNull().default(0),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    /** What produced this entry — `invoice`, `payment`, `goods_receipt` — and
     *  the id of that document. Together they make a posting traceable back to
     *  the business event, and make a double-post detectable. */
    source: varchar('source', { length: 32 }),
    sourceId: varchar('source_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('journal_org_code_idx').on(t.orgId, t.code),
    bySource: index('journal_entries_source_idx').on(t.orgId, t.source, t.sourceId),
  }),
)

/** The lines that make a journal entry double-entry (DF-001, DF-003).
 *
 *  `journal_entries` carries only a header total, so before this table an
 *  "entry" could not name the accounts it moved and `checkJournalBalanced` —
 *  which takes lines and requires at least two — had nothing to be called
 *  with. Every posting route writes a header and its lines together, in one
 *  transaction, after the rule has passed.
 *
 *  `accountCode` sits beside `accountId` on purpose: the code is what a person
 *  reads on a trial balance and what the posting rules are written against, and
 *  it stays legible on the row if the account is later renamed.
 */
export const journalLines = pgTable(
  'journal_lines',
  {
    ...tenant,
    journalEntryId: varchar('journal_entry_id', { length: ULID_LENGTH }).notNull(),
    accountId: varchar('account_id', { length: ULID_LENGTH }).notNull(),
    accountCode: varchar('account_code', { length: 24 }).notNull(),
    debitHalalas: money('debit_halalas').notNull().default(0),
    creditHalalas: money('credit_halalas').notNull().default(0),
    narration: text('narration'),
    sort: integer('sort').notNull().default(0),
  },
  (t) => ({
    byEntry: index('journal_lines_entry_idx').on(t.orgId, t.journalEntryId),
    byAccount: index('journal_lines_account_idx').on(t.orgId, t.accountId),
  }),
)

/** A planned amount for one account over one period (BLK-013 wave 2, pack AA,
 *  `drizzle/0043_budgets.sql`). Only the plan is stored: the actual it is
 *  compared against is derived from posted `journal_lines` on the same account
 *  and period, every time it is read.
 *
 *  `status` walks `BUDGET_TRANSITIONS` in `@salis/contract` (draft → submitted
 *  → approved → closed, with submitted → draft to return one), enforced by
 *  `routes/budgets.ts`. `submittedAt`/`approvedAt`/`closedAt` and the matching
 *  `*By` columns are written by the transition, never accepted from a client.
 *  Organization-owned, so `branch_id` is null. */
export const budgets = pgTable(
  'budgets',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    accountId: varchar('account_id', { length: ULID_LENGTH }).notNull(),
    accountCode: varchar('account_code', { length: 24 }).notNull(),
    periodStart: date('period_start').notNull(),
    periodEnd: date('period_end').notNull(),
    amountHalalas: money('amount_halalas').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    notes: text('notes'),
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    closedBy: varchar('closed_by', { length: ULID_LENGTH }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('budgets_org_code_idx').on(t.orgId, t.code),
    accountPeriod: uniqueIndex('budgets_org_account_period_idx').on(
      t.orgId,
      t.accountCode,
      t.periodStart,
      t.periodEnd,
    ),
  }),
)

export const expenses = pgTable(
  'expenses',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    expenseDate: date('expense_date').notNull(),
    category: varchar('category', { length: 120 }),
    vendor: varchar('vendor', { length: 200 }),
    amountHalalas: money('amount_halalas').notNull().default(0),
    status: varchar('status', { length: 16 }).notNull().default('pending'),
  },
  (t) => ({ codePerOrg: uniqueIndex('expenses_org_code_idx').on(t.orgId, t.code) }),
)

/** Bank statement lines (F-028). The *bank* side of a reconciliation — one row
 *  per line on an imported statement — so BankReconciliation has something to
 *  match the recorded receipts against. `direction` is 'credit' (money into the
 *  account) or 'debit' (money out); `matched` and the match columns record a
 *  line reconciled to a book entry. Money is integer halalas like everything
 *  else. Read-only through the generic router; the `match` action is the only
 *  write. */
export const bankStatements = pgTable(
  'bank_statements',
  {
    ...tenant,
    statementDate: date('statement_date').notNull(),
    description: varchar('description', { length: 300 }).notNull(),
    reference: varchar('reference', { length: 64 }),
    bankAccount: varchar('bank_account', { length: 120 }),
    amountHalalas: money('amount_halalas').notNull().default(0),
    /** 'credit' = deposit into the account, 'debit' = withdrawal. */
    direction: varchar('direction', { length: 8 }).notNull(),
    matched: boolean('matched').notNull().default(false),
    /** The book entry (receipt) this line was reconciled to, once matched. */
    matchedReceiptId: varchar('matched_receipt_id', { length: ULID_LENGTH }),
    matchedAt: timestamp('matched_at', { withTimezone: true }),
  },
  (t) => ({ byOrg: index('bank_statements_org_idx').on(t.orgId, t.matched) }),
)

/** Saved report definitions (F-028). Lets CustomReports persist a report — its
 *  name, the source it runs over, and the filter/column selection as JSON — so
 *  a user can rebuild it later. Scoped to the tenant by RLS; `ownerName` records
 *  who saved it. Writable through the generic router. */
export const savedReports = pgTable(
  'saved_reports',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    /** Which ledger source the report runs over (e.g. `invoices`, `journal`). */
    source: varchar('source', { length: 64 }),
    ownerName: varchar('owner_name', { length: 200 }),
    /** The filter/column selection the builder produced. */
    definition: jsonb('definition').notNull().default({}),
  },
  (t) => ({ byOrg: index('saved_reports_org_idx').on(t.orgId, t.createdBy) }),
)

/* ------------------------------------------------------- financial products */

/** Insurance policies — the cover a customer holds on a vehicle. Money is
 *  integer halalas (premium, coverage). Read-only through the generic router;
 *  gated on `accounting` (there is no dedicated `insurance` module in the RBAC
 *  matrix — see registry.ts). */
export const insurancePolicies = pgTable(
  'insurance_policies',
  {
    ...tenant,
    policyNumber: varchar('policy_number', { length: 40 }).notNull(),
    insurer: varchar('insurer', { length: 160 }).notNull(),
    /** The policyholder. */
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    holderName: varchar('holder_name', { length: 200 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    /** `comprehensive` · `third_party` · `own_damage`. */
    type: varchar('type', { length: 24 }).notNull().default('comprehensive'),
    premiumHalalas: money('premium_halalas').notNull().default(0),
    coverageHalalas: money('coverage_halalas').notNull().default(0),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('active'),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('insurance_policies_org_number_idx').on(t.orgId, t.policyNumber),
    byOrg: index('insurance_policies_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Insurance claims — a request against a policy, which may relate to a repair.
 *  Read-only through the generic router; the lifecycle (submit, approve, reject,
 *  pay) is the bespoke router in `routes/insurance-claims.ts`, with approval
 *  gated on the ceiling and segregation of duties like the estimate. */
export const insuranceClaims = pgTable(
  'insurance_claims',
  {
    ...tenant,
    claimNumber: varchar('claim_number', { length: 40 }).notNull(),
    policyId: varchar('policy_id', { length: ULID_LENGTH }),
    policyNumber: varchar('policy_number', { length: 40 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    /** Null when the claim relates to no workshop job. */
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    amountClaimedHalalas: money('amount_claimed_halalas').notNull().default(0),
    /** Null until the claim is approved. */
    amountApprovedHalalas: money('amount_approved_halalas'),
    status: varchar('status', { length: 16 }).notNull().default('submitted'),
    incidentDate: date('incident_date').notNull(),
    description: text('description').notNull(),
    /** Segregation of duties: the submitter may not also approve. */
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    paidAt: timestamp('paid_at', { withTimezone: true }),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('insurance_claims_org_number_idx').on(t.orgId, t.claimNumber),
    byPolicy: index('insurance_claims_policy_idx').on(t.orgId, t.policyId),
    byOrg: index('insurance_claims_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Auto-loan contracts — a financed principal at a rate over a term. The
 *  monthly instalment is a real amortised figure the server computes at
 *  origination (`rules/loans.ts`), stored as integer halalas. Read-only through
 *  the generic router; gated on `accounting`. */
export const loanContracts = pgTable(
  'loan_contracts',
  {
    ...tenant,
    contractNumber: varchar('contract_number', { length: 40 }).notNull(),
    /** The borrower. */
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    borrowerName: varchar('borrower_name', { length: 200 }).notNull(),
    principalHalalas: money('principal_halalas').notNull().default(0),
    /** Annual interest rate in basis points (600 = 6.00%). */
    rateBps: integer('rate_bps').notNull().default(0),
    termMonths: integer('term_months').notNull(),
    startDate: date('start_date').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    /** Amortised at origination — never a placeholder. */
    monthlyInstalmentHalalas: money('monthly_instalment_halalas').notNull().default(0),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('loan_contracts_org_number_idx').on(t.orgId, t.contractNumber),
    byOrg: index('loan_contracts_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Loan repayments — the month-by-month schedule a contract's instalment
 *  implies. Money is integer halalas; the amounts sum to principal + interest
 *  across the schedule. Read-only through the generic router. */
export const loanRepayments = pgTable(
  'loan_repayments',
  {
    ...tenant,
    loanContractId: varchar('loan_contract_id', { length: ULID_LENGTH }).notNull(),
    contractNumber: varchar('contract_number', { length: 40 }).notNull(),
    /** 1-based instalment number within the contract. */
    sequence: integer('sequence').notNull(),
    dueDate: date('due_date').notNull(),
    amountDueHalalas: money('amount_due_halalas').notNull().default(0),
    amountPaidHalalas: money('amount_paid_halalas').notNull().default(0),
    paidDate: date('paid_date'),
    status: varchar('status', { length: 16 }).notNull().default('due'),
  },
  (t) => ({
    byContract: index('loan_repayments_contract_idx').on(t.orgId, t.loanContractId, t.sequence),
  }),
)

/** Equipment warranties — cover on the shop's own tools and fixed assets
 *  (a lift, a scanner, a paint booth), not a customer's vehicle. Writable
 *  through the generic router — `accounting:c/e/d` — same as `suppliers`:
 *  a flat directory with one lifecycle move (`active` → `claimed`), not a
 *  document with lines. `claimedAt` is server-derived from the status
 *  transition (`writers.ts`), the same discipline `declined_jobs.resolvedAt`
 *  uses, so a claim date can never be typed in rather than recorded when it
 *  actually happened. */
export const equipmentWarranties = pgTable(
  'equipment_warranties',
  {
    ...tenant,
    warrantyNumber: varchar('warranty_number', { length: 32 }).notNull(),
    itemName: varchar('item_name', { length: 200 }).notNull(),
    provider: varchar('provider', { length: 200 }).notNull(),
    /** `full` · `limited` · `extended`. */
    coverage: varchar('coverage', { length: 24 }).notNull().default('full'),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    /** `active` · `claimed` · `expired`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    claimedAt: timestamp('claimed_at', { withTimezone: true }),
    claimNotes: text('claim_notes'),
    notes: text('notes'),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('equipment_warranties_org_number_idx').on(t.orgId, t.warrantyNumber),
    byOrg: index('equipment_warranties_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Warehouse zones (BLK-004) — the physical bays stock is put away in, and
 *  the collection `InternalWarehouse.tsx` reads instead of the hardcoded
 *  `ZONES` array whose capacity, utilisation and item counts were all
 *  invented.
 *
 *  What this table records is only what is a property of the *zone*: its
 *  code, name, what it is for and how much it can hold. It deliberately
 *  carries **no** item count and **no** utilisation percentage — those are
 *  facts about stock, derived by counting the `parts` rows whose `zone_code`
 *  points here, so they cannot drift from the inventory they describe.
 *  `capacity_units` is the one recorded number, and correctly so: nothing in
 *  the stock ledger knows how big a bay is.
 *
 *  Writable through the generic router — `inventory:c/e/d`, the same module
 *  the parts it holds are under. `maintenance_since` is server-derived from
 *  the status transition (`writers.ts`), the discipline
 *  `equipment_warranties.claimed_at` uses, so it records when a bay actually
 *  went out of service rather than a date someone typed. */
export const warehouseZones = pgTable(
  'warehouse_zones',
  {
    ...tenant,
    /** `A1` — the code painted on the floor, and what `parts.zone_code`
     *  references. */
    code: varchar('code', { length: 16 }).notNull(),
    name: varchar('name', { length: 120 }).notNull(),
    nameAr: varchar('name_ar', { length: 120 }),
    /** `storage` · `receiving` · `shipping` · `cold` · `hazmat`. */
    kind: varchar('kind', { length: 16 }).notNull().default('storage'),
    /** How many stock units the bay holds. Recorded, not derived — and zero
     *  means "not measured", which the screen renders as no percentage rather
     *  than dividing by it. */
    capacityUnits: integer('capacity_units').notNull().default(0),
    /** `active` · `maintenance` · `closed`. Never `full`: fullness is derived
     *  from the stock actually in the zone against `capacity_units`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    maintenanceSince: timestamp('maintenance_since', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('warehouse_zones_org_code_idx').on(t.orgId, t.code),
    byOrg: index('warehouse_zones_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Organization configuration (BLK-013 wave 2, `drizzle/0042_org_decisions.sql`).
 *  One row per configured key; a key with no row is *unconfigured* and the
 *  screens that need it say so rather than applying a default. The keys, their
 *  types and the open decision each one records are declared once, in
 *  `@salis/contract`'s `ORG_DECISIONS`; `value` is validated against that on
 *  every write by `routes/org-decisions.ts`. */
export const orgDecisions = pgTable(
  'org_decisions',
  {
    ...tenant,
    key: varchar('key', { length: 64 }).notNull(),
    value: jsonb('value').notNull(),
  },
  (t) => ({
    keyPerOrg: uniqueIndex('org_decisions_org_key_idx').on(t.orgId, t.key),
  }),
)

/** Notifications (BLK-004) — a per-tenant feed of job, appointment, invoice
 *  and stock alerts a staff member can view, mark read and dismiss.
 *  `NotificationCenter.tsx` rendered an honest GAP state because this
 *  collection did not exist; this is it. Writable through the generic
 *  router — same shape as `equipment_warranties`: a flat directory with no
 *  lines, no derived money and one lifecycle move (unread -> read).
 *  `readAt` is never accepted as raw input, only derived server-side from a
 *  `read` boolean on the write (`writers.ts`), the same discipline
 *  `equipment_warranties.claimedAt` uses — so a read timestamp always
 *  reflects when the row was actually marked read, and clears if it is ever
 *  marked unread again. */
export const notifications = pgTable(
  'notifications',
  {
    ...tenant,
    /** `job` · `appointment` · `invoice` · `stock` · `system`. */
    category: varchar('category', { length: 16 }).notNull().default('system'),
    /** `info` · `warning` · `critical`. */
    severity: varchar('severity', { length: 16 }).notNull().default('info'),
    title: varchar('title', { length: 200 }).notNull(),
    message: text('message').notNull(),
    /** A loose reference to the source record (a job code, an invoice
     *  number, a part SKU) — not a foreign key, since a notification can
     *  point at any table in the system. Null when there is nothing to
     *  link to. */
    link: varchar('link', { length: 300 }),
    readAt: timestamp('read_at', { withTimezone: true }),
  },
  (t) => ({
    byOrg: index('notifications_org_idx').on(t.orgId, t.branchId, t.readAt),
    byCreated: index('notifications_org_created_idx').on(t.orgId, t.createdAt),
  }),
)

/** Dashboard Widgets (BLK-004). `DashboardWidgets.tsx` showed nine
 *  hand-picked widgets with a hardcoded `enabled` flag and `position` —
 *  neither read from anywhere, so every org saw the same fabricated layout.
 *  The widget catalog itself (name, description, icon, size, category) is
 *  static product content, the same way the workshop service picker's
 *  categories are — there is no per-org invention to make there. What was
 *  actually missing was a place to record which widgets *this* org has
 *  turned off and in what order, so this is that: one row per
 *  (org, widget key) an org has customized, `enabled`/`position` writable
 *  through the generic router. A widget with no row here shows the
 *  catalog's own default (enabled, catalog order) — an honest "not
 *  customized yet" default, not a fabricated stored value. */
export const dashboardWidgetPrefs = pgTable(
  'dashboard_widget_prefs',
  {
    ...tenant,
    /** The catalog key (`revenue-overview`, `active-jobs`, …), not a
     *  foreign key — the catalog itself lives in the app, not the database. */
    widgetKey: varchar('widget_key', { length: 64 }).notNull(),
    enabled: boolean('enabled').notNull().default(true),
    position: integer('position').notNull().default(0),
  },
  (t) => ({
    orgWidgetUnique: uniqueIndex('dashboard_widget_prefs_org_widget_idx').on(t.orgId, t.widgetKey),
  }),
)

/* ---------------------------------------------------- parts supply network */

/** Parts Network (BLK-004) — a garage-to-garage / garage-to-dealer parts
 *  supply network: who this workshop trades parts with, what it asked the
 *  network for, what came back, and what an accepted quotation became.
 *
 *  **Nothing here crosses the tenant boundary.** Every row below carries
 *  `org_id` and is visible only to that organization, under the same policy
 *  set `declined_jobs` / `equipment_warranties` / `notifications` carry. What
 *  is modelled is each tenant's *own record of its network activity* — the
 *  counterparty is a row in this tenant's own member directory, never a
 *  foreign `org_id`. `drizzle/0024_parts_network.sql` states at length why
 *  real cross-org sharing is out of scope rather than faked by widening
 *  `p_tenant`.
 *
 *  Gated on the `network` module, which already expresses parts-network
 *  authority: `procurement`/`owner` hold the full set, `parts` holds `vced`,
 *  `supplier` holds `vce`, and `technician` holds nothing — so a technician
 *  can neither request nor order through the network. No grant was widened
 *  for this feature. */
export const partsNetworkMembers = pgTable(
  'parts_network_members',
  {
    ...tenant,
    /** `NWM-0001`, assigned sequentially per tenant by `writers.ts`. */
    code: varchar('code', { length: 32 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    /** `garage` · `dealer` · `store` · `supplier`. */
    kind: varchar('kind', { length: 16 }).notNull().default('garage'),
    city: varchar('city', { length: 120 }),
    contactName: varchar('contact_name', { length: 200 }),
    contactPhone: varchar('contact_phone', { length: 32 }),
    contactEmail: varchar('contact_email', { length: 254 }),
    /** Reuse over invention: when a network member is also one of this
     *  workshop's own vendors it points at that `suppliers` row rather than
     *  duplicating the vendor concept. Null for a member that is only a
     *  trading peer (another garage) and not a vendor of record. */
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }).references(() => suppliers.id, {
      onDelete: 'set null',
    }),
    /** `active` · `pending` · `suspended`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    /** Tenths, so a 4.6 rating is 46 — integer arithmetic, the same reason
     *  money is halalas. Null when this workshop has not rated the member. */
    ratingTenths: integer('rating_tenths'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('parts_network_members_org_code_idx').on(t.orgId, t.code),
    byOrg: index('parts_network_members_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** A part request. `direction` is what makes the single-tenant model honest:
 *  `outgoing` is one this workshop broadcast to the network, `incoming` is one
 *  it recorded as having been sent to it by a member. Both are this tenant's
 *  own rows. */
export const partsNetworkRequests = pgTable(
  'parts_network_requests',
  {
    ...tenant,
    /** `NRQ-0001`, assigned sequentially per tenant by `writers.ts`. */
    code: varchar('code', { length: 32 }).notNull(),
    /** `outgoing` (we asked the network) · `incoming` (a member asked us). */
    direction: varchar('direction', { length: 16 }).notNull().default('outgoing'),
    /** The counterparty, when there is one: who sent an `incoming` request, or
     *  the single member an `outgoing` one was aimed at. Null for a broadcast. */
    memberId: varchar('member_id', { length: ULID_LENGTH }),
    /** Carried for display alongside `memberId`, denormalised the same way
     *  `purchase_orders.supplier_name` is. */
    memberName: varchar('member_name', { length: 200 }),
    /** This workshop's own `parts.sku` when the request is sourcing a part it
     *  stocks — a loose reference, not an FK, because the network trades parts
     *  this workshop may never have carried. */
    partSku: varchar('part_sku', { length: 64 }),
    partName: varchar('part_name', { length: 200 }).notNull(),
    /** The manufacturer's part number, which is what the network matches on. */
    partNumber: varchar('part_number', { length: 64 }),
    qty: integer('qty').notNull().default(1),
    /** `low` · `normal` · `high` · `urgent`. */
    urgency: varchar('urgency', { length: 16 }).notNull().default('normal'),
    /** The vehicle the part is for, as the request form shows it. */
    vehicleInfo: varchar('vehicle_info', { length: 200 }),
    /** The job card this request is sourcing for, by its code. */
    jobCode: varchar('job_code', { length: 32 }),
    neededBy: date('needed_by'),
    /** `open` → `quoted` → `ordered` → `closed`, or `cancelled`. */
    status: varchar('status', { length: 16 }).notNull().default('open'),
    /** Maintained by the server as quotations arrive, never posted. */
    quotationCount: integer('quotation_count').notNull().default(0),
    quotedAt: timestamp('quoted_at', { withTimezone: true }),
    orderedAt: timestamp('ordered_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('parts_network_requests_org_code_idx').on(t.orgId, t.code),
    byOrg: index('parts_network_requests_org_idx').on(t.orgId, t.branchId, t.direction, t.status),
  }),
)

/** An offer against a request. Accepting one is the domain's single real
 *  invariant — the accepted quotation's siblings must be rejected, the request
 *  must move to `ordered`, and the order must be created, all atomically — so
 *  that transition has a bespoke router
 *  (`POST /parts-network/quotations/:id/accept`) rather than riding a generic
 *  `PATCH`. Everything else here is an ordinary column write. */
export const partsNetworkQuotations = pgTable(
  'parts_network_quotations',
  {
    ...tenant,
    /** `NQT-0001`, assigned sequentially per tenant by `writers.ts`. */
    code: varchar('code', { length: 32 }).notNull(),
    requestId: varchar('request_id', { length: ULID_LENGTH }).notNull(),
    memberId: varchar('member_id', { length: ULID_LENGTH }),
    memberName: varchar('member_name', { length: 200 }).notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull().default(0),
    qtyAvailable: integer('qty_available').notNull().default(0),
    leadTimeDays: integer('lead_time_days'),
    /** `new` · `used` · `oem` · `aftermarket`. */
    condition: varchar('condition', { length: 16 }).notNull().default('new'),
    warrantyMonths: integer('warranty_months'),
    /** `pending` → `accepted` | `rejected` | `withdrawn`. */
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    rejectedAt: timestamp('rejected_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('parts_network_quotations_org_code_idx').on(t.orgId, t.code),
    byRequest: index('parts_network_quotations_request_idx').on(t.orgId, t.requestId, t.status),
  }),
)

/** An accepted quotation, become an order. `direction` mirrors the request's:
 *  `outbound` is one this workshop placed with a member, `inbound` is one it is
 *  fulfilling for a member. "Incoming" on the screen is a *filtered read* over
 *  this table (outbound and in transit), not a table of its own — there is no
 *  fact an extra table would carry that `direction` plus `status` does not. */
export const partsNetworkOrders = pgTable(
  'parts_network_orders',
  {
    ...tenant,
    /** `NOR-0001`, assigned sequentially per tenant by `writers.ts`. */
    code: varchar('code', { length: 32 }).notNull(),
    requestId: varchar('request_id', { length: ULID_LENGTH }),
    quotationId: varchar('quotation_id', { length: ULID_LENGTH }),
    memberId: varchar('member_id', { length: ULID_LENGTH }),
    memberName: varchar('member_name', { length: 200 }).notNull(),
    /** `outbound` (we buy) · `inbound` (we fulfil). */
    direction: varchar('direction', { length: 16 }).notNull().default('outbound'),
    partName: varchar('part_name', { length: 200 }).notNull(),
    qty: integer('qty').notNull().default(1),
    unitPriceHalalas: money('unit_price_halalas').notNull().default(0),
    /** `qty × unitPriceHalalas`, computed by the server, never posted. */
    totalHalalas: money('total_halalas').notNull().default(0),
    /** `placed` → `shipped` → `received`, or `cancelled`. */
    status: varchar('status', { length: 24 }).notNull().default('placed'),
    trackingRef: varchar('tracking_ref', { length: 64 }),
    expectedAt: date('expected_at'),
    shippedAt: timestamp('shipped_at', { withTimezone: true }),
    receivedAt: timestamp('received_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('parts_network_orders_org_code_idx').on(t.orgId, t.code),
    byOrg: index('parts_network_orders_org_idx').on(t.orgId, t.branchId, t.direction, t.status),
  }),
)

/* ------------------------------------------------------------------- HR */

/** Employees — a member of staff who belongs to a department (the existing
 *  `departments` collection) and a branch. **Salary is sensitive**: the
 *  `Employee salary` field rule hides `salaryHalalas` from the roles it names,
 *  and the server nulls it on the way out (`GLOBAL_REDACTIONS`). Money is integer
 *  halalas. Gated on `hr`. */
export const employees = pgTable(
  'employees',
  {
    ...tenant,
    employeeNumber: varchar('employee_number', { length: 40 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    title: varchar('title', { length: 160 }),
    departmentId: varchar('department_id', { length: ULID_LENGTH }),
    hireDate: date('hire_date'),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    salaryHalalas: money('salary_halalas').notNull().default(0),
    /** The login this employee signs in with, if any (BLK-013 pack U,
     *  `drizzle/0040`). What lets a performance review refuse self-review and
     *  lets an employee read their own reviews. Nullable — most employees have
     *  no login — unique per org when set, and a composite FK to
     *  `users (org_id, id)` so a link is same-tenant by construction. */
    userId: varchar('user_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('employees_org_number_idx').on(t.orgId, t.employeeNumber),
    /* BLK-013 pack U: one employee per login per org (`drizzle/0040`). */
    oneEmployeePerUser: uniqueIndex('employees_org_user_idx')
      .on(t.orgId, t.userId)
      .where(sql`${t.userId} is not null and ${t.deletedAt} is null`),
    /* `id` is already the primary key, so this adds no uniqueness. It exists to
     * be a legal foreign-key *target*: `training_enrolments` references
     * `(org_id, id)` rather than `(id)` alone (BLK-004,
     * `drizzle/0026_training_lms.sql`), which makes that reference same-tenant
     * by construction — `org_id` is part of the key, so no row can point at
     * another organization's employee whatever a writer does. Postgres accepts
     * only a constraint as an FK target, which is why this is declared here and
     * created as `ALTER TABLE ... ADD CONSTRAINT` in the migration. */
    orgScopedId: uniqueIndex('employees_org_id_key').on(t.orgId, t.id),
    byOrg: index('employees_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Payroll runs — one calendar month. The totals (gross, allowances,
 *  deductions, net) are the column sums of the run's lines, computed by the
 *  server and **frozen when the run is posted**. A posted run cannot be reopened
 *  or edited (§5b invariant); the transition is the bespoke `/payroll/runs/:id/
 *  post` route. Money is integer halalas. Gated on `hr`. */
export const payrollRuns = pgTable(
  'payroll_runs',
  {
    ...tenant,
    /** `YYYY-MM`. */
    period: varchar('period', { length: 7 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    grossHalalas: money('gross_halalas').notNull().default(0),
    allowancesHalalas: money('allowances_halalas').notNull().default(0),
    deductionsHalalas: money('deductions_halalas').notNull().default(0),
    netHalalas: money('net_halalas').notNull().default(0),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    postedBy: varchar('posted_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    periodPerOrg: uniqueIndex('payroll_runs_org_period_idx').on(t.orgId, t.period),
    byOrg: index('payroll_runs_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Payroll lines — one employee's pay within a run. The net is computed by the
 *  server as `gross + allowances − deductions`, never sent by the client. Money
 *  is integer halalas; the run's totals are these summed. Gated on `hr`. */
export const payrollLines = pgTable(
  'payroll_lines',
  {
    ...tenant,
    payrollRunId: varchar('payroll_run_id', { length: ULID_LENGTH }).notNull(),
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    grossHalalas: money('gross_halalas').notNull().default(0),
    allowancesHalalas: money('allowances_halalas').notNull().default(0),
    deductionsHalalas: money('deductions_halalas').notNull().default(0),
    netHalalas: money('net_halalas').notNull().default(0),
  },
  (t) => ({
    byRun: index('payroll_lines_run_idx').on(t.orgId, t.payrollRunId),
  }),
)

/** Timesheets — a day's clock-in/out or worked minutes for one employee. Worked
 *  minutes are stored as an integer, so no fractional-hour float. Gated on
 *  `hr`. */
export const timesheets = pgTable(
  'timesheets',
  {
    ...tenant,
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    workDate: date('work_date').notNull(),
    clockIn: varchar('clock_in', { length: 5 }),
    clockOut: varchar('clock_out', { length: 5 }),
    minutes: integer('minutes').notNull().default(0),
    status: varchar('status', { length: 16 }).notNull().default('submitted'),
  },
  (t) => ({
    byEmployee: index('timesheets_employee_idx').on(t.orgId, t.employeeId, t.workDate),
  }),
)

/** Each portal person's self-editable contact preferences (0032): the one
 *  row a customer, technician or supplier login may change about how the
 *  workshop reaches them. Narrowed to `user_id = app_user()` under every
 *  portal scope by `r_self` / `r_own` / `r_external`. A customer's phone is not
 *  here — it lives on their `customers` row, which is the number the workshop
 *  actually calls — so `phone` is used by the other portal personas, whose
 *  records carry no phone of their own. */
export const portalContactPrefs = pgTable(
  'portal_contact_prefs',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    phone: varchar('phone', { length: 32 }),
    /** `ar` · `en`, or null for "not stated". */
    preferredLanguage: varchar('preferred_language', { length: 2 }),
    notifySms: boolean('notify_sms').notNull().default(false),
    notifyEmail: boolean('notify_email').notNull().default(false),
    notifyWhatsapp: boolean('notify_whatsapp').notNull().default(false),
  },
  (t) => ({
    userPerOrg: uniqueIndex('portal_contact_prefs_org_user_idx').on(t.orgId, t.userId),
  }),
)

/** A customer <-> workshop message thread (0032), optionally about one of the
 *  customer's reviews (`customer_feedback`) or job cards. `customer_id` is
 *  stamped from the principal on a customer's message and from the review or
 *  job on a staff reply — never read from a request body — and `r_self`
 *  narrows every read and write to `customer_id = app_customer()`. */
export const portalMessages = pgTable(
  'portal_messages',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    feedbackId: varchar('feedback_id', { length: ULID_LENGTH }),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    /** `customer` · `staff`. */
    authorKind: varchar('author_kind', { length: 16 }).notNull(),
    authorUserId: varchar('author_user_id', { length: ULID_LENGTH }).notNull(),
    authorName: varchar('author_name', { length: 200 }).notNull(),
    body: text('body').notNull(),
  },
  (t) => ({
    byCustomer: index('portal_messages_customer_idx').on(t.orgId, t.customerId, t.createdAt),
    byFeedback: index('portal_messages_feedback_idx').on(t.orgId, t.feedbackId),
  }),
)

/** Leave requests — a range of days an employee asks off. The approval (approve
 *  / reject) is the bespoke router, gated on the `hr` `a` grant and audited; the
 *  approver is recorded for segregation of duties. Gated on `hr`. */
export const leaveRequests = pgTable(
  'leave_requests',
  {
    ...tenant,
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    type: varchar('type', { length: 24 }).notNull().default('annual'),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    days: integer('days').notNull().default(1),
    status: varchar('status', { length: 16 }).notNull().default('submitted'),
    reason: text('reason'),
    approverId: varchar('approver_id', { length: ULID_LENGTH }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (t) => ({
    byEmployee: index('leave_requests_employee_idx').on(t.orgId, t.employeeId, t.status),
  }),
)

/** Training courses (BLK-004) — the staff course catalogue `TrainingLMS.tsx`
 *  rendered as a hardcoded eight-row array in which every `enrolled` head count
 *  and every `completion` percentage was invented, and from which it then
 *  computed its KPIs.
 *
 *  This table records only what is a property of the *course*: code, title,
 *  subject, how long it takes to sit, and where it is in its publish/archive
 *  lifecycle. It carries **no head count and no completion percentage** — both
 *  are aggregates over `training_enrolments`, so a column here would be a
 *  second, drifting answer to a question the roster already answers, and would
 *  be wrong the moment anyone enrolled or finished.
 *
 *  `duration_minutes` is the one recorded number, and correctly so: nothing in
 *  the roster knows how long a course takes. Zero means "not stated", which the
 *  screen renders as a dash rather than `0 hrs`. `published_at`/`archived_at`
 *  are derived from the status transition in `writers.ts`, never posted.
 *  Gated on `hr`. */
export const trainingCourses = pgTable(
  'training_courses',
  {
    ...tenant,
    /** `TRN-0001` — the catalogue code, and what `training_enrolments`
     *  references. */
    code: varchar('code', { length: 16 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    titleAr: varchar('title_ar', { length: 200 }),
    /** `safety` · `technical` · `customer_service` · `compliance`. */
    category: varchar('category', { length: 24 }).notNull().default('safety'),
    durationMinutes: integer('duration_minutes').notNull().default(0),
    /** `draft` · `active` · `archived` — the course's own lifecycle, and
     *  nothing about how full or how complete it is. */
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('training_courses_org_code_idx').on(t.orgId, t.code),
    byOrg: index('training_courses_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Training enrolments (BLK-004) — one row per (employee, course). This is the
 *  table that makes a course's head count and completion rate *derived*: the
 *  count is the enrolments naming a course, and the completion is how many of
 *  them reached `completed`. Neither number is stored anywhere, so neither can
 *  drift from the roster it describes.
 *
 *  Both references are composite in `drizzle/0026_training_lms.sql` —
 *  `(org_id, course_code)` → `training_courses (org_id, code)` and
 *  `(org_id, employee_id)` → `employees (org_id, id)` — so each is same-tenant
 *  by construction rather than by a writer remembering to check.
 *  `employee_name` is read from the referenced employee at enrolment, the
 *  denormalised shape `timesheets`/`leave_requests` already carry.
 *  `completed_at` is derived from the status transition and cleared when the
 *  enrolment moves back out of `completed`. `withdrawn` is a state rather than
 *  a deletion, and is excluded from both the head count and the completion
 *  denominator. Gated on `hr`. */
export const trainingEnrolments = pgTable(
  'training_enrolments',
  {
    ...tenant,
    courseCode: varchar('course_code', { length: 16 }).notNull(),
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    /** `enrolled` · `in_progress` · `completed` · `withdrawn`. */
    status: varchar('status', { length: 16 }).notNull().default('enrolled'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    /* One live enrolment per employee per course: a head count derived from the
     * roster is only trustworthy if the roster cannot hold the same person
     * twice. Partial, so a soft-deleted enrolment does not block a new one. */
    oncePerEmployee: uniqueIndex('training_enrolments_org_course_employee_idx')
      .on(t.orgId, t.courseCode, t.employeeId)
      .where(sql`${t.deletedAt} is null`),
    byOrg: index('training_enrolments_org_idx').on(t.orgId, t.branchId, t.status),
    byEmployee: index('training_enrolments_employee_idx').on(t.orgId, t.employeeId),
  }),
)

/* ---------------------------------------- compliance registers (pack AF) */

/** Compliance obligations (BLK-013 wave 2) — the register behind Compliance
 *  Management: a duty, who imposes it, who owns it, and when it falls due.
 *  `overdue` is not a column and not a status: it is derived on read from
 *  `due_date`, so it cannot be set or go stale. `met_at` comes from the
 *  transition into `met` (`COMPLIANCE_OBLIGATION_TRANSITIONS`), never from the
 *  request. Gated on `compliance`. */
export const complianceObligations = pgTable(
  'compliance_obligations',
  {
    ...tenant,
    /** `CMP-0001`, counted within the tenant. */
    code: varchar('code', { length: 16 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    regulator: varchar('regulator', { length: 120 }).notNull(),
    reference: varchar('reference', { length: 120 }),
    category: varchar('category', { length: 24 }).notNull().default('other'),
    ownerName: varchar('owner_name', { length: 200 }),
    dueDate: date('due_date'),
    /** `open` · `in_progress` · `met` · `waived`. */
    status: varchar('status', { length: 16 }).notNull().default('open'),
    metAt: timestamp('met_at', { withTimezone: true }),
    evidenceNote: text('evidence_note'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('compliance_obligations_org_code_idx').on(t.orgId, t.code),
    byOrg: index('compliance_obligations_org_idx').on(t.orgId, t.branchId, t.status, t.dueDate),
  }),
)

/** Nonconformities and their corrective actions (CAPA) — ISO Quality
 *  Management's register. `raised_by_name` is the signed-in user's, and
 *  `verified_at`/`verified_by`/`closed_at` come from the transitions in
 *  `NONCONFORMITY_TRANSITIONS`, never from the request. `job_card_id` is
 *  resolved server-side from the job code a person types, so a link always
 *  names one of this tenant's job cards. Gated on `quality`. */
export const qualityNonconformities = pgTable(
  'quality_nonconformities',
  {
    ...tenant,
    /** `NCR-0001`. */
    code: varchar('code', { length: 16 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    description: text('description'),
    severity: varchar('severity', { length: 16 }).notNull().default('minor'),
    source: varchar('source', { length: 24 }).notNull().default('other'),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    jobCardCode: varchar('job_card_code', { length: 32 }),
    rootCause: text('root_cause'),
    correctiveAction: text('corrective_action'),
    actionDueDate: date('action_due_date'),
    /** `raised` · `investigating` · `action` · `verified` · `closed`. */
    status: varchar('status', { length: 16 }).notNull().default('raised'),
    raisedByName: varchar('raised_by_name', { length: 200 }),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    verifiedBy: varchar('verified_by', { length: ULID_LENGTH }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('quality_nonconformities_org_code_idx').on(t.orgId, t.code),
    byOrg: index('quality_nonconformities_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Waste consignments — Environmental Compliance's register: what went, how
 *  much of it in which unit, who took it and under which manifest. Quantities
 *  are whole numbers of a named unit and are only ever summed within the same
 *  unit. `cost_halalas` is money. `confirmed_at` comes from the transition into
 *  `confirmed`, which the writer only allows once a manifest reference is
 *  recorded. Gated on `compliance`. */
export const wasteDisposals = pgTable(
  'waste_disposals',
  {
    ...tenant,
    /** `WST-0001`. */
    code: varchar('code', { length: 16 }).notNull(),
    wasteType: varchar('waste_type', { length: 24 }).notNull(),
    quantity: integer('quantity').notNull(),
    /** `litre` · `kg` · `piece`. */
    unit: varchar('unit', { length: 8 }).notNull(),
    method: varchar('method', { length: 16 }).notNull(),
    carrierName: varchar('carrier_name', { length: 200 }).notNull(),
    carrierLicence: varchar('carrier_licence', { length: 120 }),
    manifestRef: varchar('manifest_ref', { length: 120 }),
    collectedOn: date('collected_on'),
    costHalalas: money('cost_halalas').notNull().default(0),
    /** `pending_collection` · `collected` · `confirmed` · `cancelled`. */
    status: varchar('status', { length: 24 }).notNull().default('pending_collection'),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('waste_disposals_org_code_idx').on(t.orgId, t.code),
    byOrg: index('waste_disposals_org_idx').on(t.orgId, t.branchId, t.status, t.collectedOn),
  }),
)

/** Workplace safety incidents — Safety Incidents' log. Branch-scoped by
 *  `r_branch`: a row takes the reporter's branch from the access token, and a
 *  branch manager sees only their own branch's incidents. `occurred_at` is
 *  recorded (a report is often filed after the fact); `reported_by_name` and
 *  `closed_at` are derived. Gated on `safety`. */
export const safetyIncidents = pgTable(
  'safety_incidents',
  {
    ...tenant,
    /** `INC-0001`. */
    code: varchar('code', { length: 16 }).notNull(),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
    location: varchar('location', { length: 200 }),
    /** `near_miss` · `minor` · `serious` · `critical`. */
    severity: varchar('severity', { length: 16 }).notNull(),
    injury: boolean('injury').notNull().default(false),
    description: text('description').notNull(),
    immediateAction: text('immediate_action'),
    rootCause: text('root_cause'),
    correctiveActions: text('corrective_actions'),
    /** `reported` · `investigating` · `actions` · `closed`. */
    status: varchar('status', { length: 16 }).notNull().default('reported'),
    reportedByName: varchar('reported_by_name', { length: 200 }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('safety_incidents_org_code_idx').on(t.orgId, t.code),
    byOrg: index('safety_incidents_org_idx').on(t.orgId, t.branchId, t.status, t.occurredAt),
  }),
)

/** Equipment that must be calibrated — Equipment Calibration's register.
 *  `interval_days` is a recorded property of the tool, entered by a person;
 *  null means nobody has recorded one, and the tool's next due date is then
 *  reported as unknown rather than assumed. There is no next-due, last-
 *  calibrated or overdue column: all three are derived from
 *  `calibration_records` on read. Gated on `quality`. */
export const calibrationEquipment = pgTable(
  'calibration_equipment',
  {
    ...tenant,
    /** The asset tag, or `EQP-0001` when none is given. */
    code: varchar('code', { length: 32 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    category: varchar('category', { length: 32 }).notNull().default('other'),
    serialNumber: varchar('serial_number', { length: 120 }),
    manufacturer: varchar('manufacturer', { length: 120 }),
    location: varchar('location', { length: 200 }),
    intervalDays: integer('interval_days'),
    /** `active` · `out_of_service` · `retired`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('calibration_equipment_org_code_idx').on(t.orgId, t.code),
    byOrg: index('calibration_equipment_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** One calibration of one tool on one day. The tool reference is composite in
 *  `drizzle/0033` — `(org_id, equipment_id)` → `calibration_equipment
 *  (org_id, id)` — so it is same-tenant by construction. `equipment_code` is
 *  read from the tool, never posted. Gated on `quality`. */
export const calibrationRecords = pgTable(
  'calibration_records',
  {
    ...tenant,
    equipmentId: varchar('equipment_id', { length: ULID_LENGTH }).notNull(),
    equipmentCode: varchar('equipment_code', { length: 32 }).notNull(),
    calibratedOn: date('calibrated_on').notNull(),
    performedBy: varchar('performed_by', { length: 200 }).notNull(),
    certificateRef: varchar('certificate_ref', { length: 120 }),
    /** `pass` · `adjusted` · `fail`. */
    result: varchar('result', { length: 16 }).notNull(),
    notes: text('notes'),
  },
  (t) => ({
    byEquipment: index('calibration_records_equipment_idx').on(t.orgId, t.equipmentId, t.calibratedOn),
  }),
)

/** Contracts — Contract Management's register, for every agreement that is not
 *  already an entity of its own (fleet service contracts live on `fleets`,
 *  loans on `loan_contracts`, insurance on `insurance_policies`).
 *  `value_halalas` is money. The counterparty is a real customer or supplier
 *  row when it is one, and its name is read from that row. `expiring` and
 *  `lapsed` are derived on read from `end_date` and the contract's own
 *  `notice_days`; `activated_at`/`ended_at` from the transitions. Gated on
 *  `accounting`. */
export const contracts = pgTable(
  'contracts',
  {
    ...tenant,
    /** `CTR-0001`. */
    code: varchar('code', { length: 16 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    /** `customer` · `supplier` · `other`. */
    counterpartyType: varchar('counterparty_type', { length: 16 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    counterpartyName: varchar('counterparty_name', { length: 200 }).notNull(),
    contractType: varchar('contract_type', { length: 24 }).notNull(),
    startDate: date('start_date').notNull(),
    endDate: date('end_date'),
    valueHalalas: money('value_halalas').notNull().default(0),
    autoRenew: boolean('auto_renew').notNull().default(false),
    noticeDays: integer('notice_days'),
    renewalTerms: text('renewal_terms'),
    /** `draft` · `active` · `expired` · `terminated`. */
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    activatedAt: timestamp('activated_at', { withTimezone: true }),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('contracts_org_code_idx').on(t.orgId, t.code),
    byOrg: index('contracts_org_idx').on(t.orgId, t.branchId, t.status, t.endDate),
  }),
)

/* ------------------------------------- vehicle & mobility services (pack AD) */

/** The workshop's own courtesy cars (BLK-013 wave 2, `drizzle/0035`). Whether
 *  one is available, reserved or on loan is derived from `loaner_loans`, never
 *  stored, so it cannot disagree with the loans. Gated on `vehicles`. */
export const loanerVehicles = pgTable(
  'loaner_vehicles',
  {
    ...tenant,
    /** `LNR-7K3QX9`. */
    code: varchar('code', { length: 16 }).notNull(),
    plate: varchar('plate', { length: 16 }).notNull(),
    makeModel: varchar('make_model', { length: 160 }).notNull(),
    vin: varchar('vin', { length: 17 }),
    color: varchar('color', { length: 40 }),
    /** `active` · `out_of_service` · `retired`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('loaner_vehicles_org_code_idx').on(t.orgId, t.code),
    platePerOrg: uniqueIndex('loaner_vehicles_org_plate_idx').on(t.orgId, t.plate),
    byOrg: index('loaner_vehicles_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** A loan agreement: one loaner to one customer, usually while their own car
 *  is on a job card. `reserved → out → returned` (or `cancelled` before it
 *  leaves). The odometer and fuel readings at each hand-over are recorded by a
 *  person and required by the move; the hand-over times and who recorded them
 *  are the server's. One active loan per loaner is a partial unique index in
 *  `drizzle/0035`. Gated on `vehicles`. */
export const loanerLoans = pgTable(
  'loaner_loans',
  {
    ...tenant,
    /** `LNL-7K3QX9`. */
    code: varchar('code', { length: 16 }).notNull(),
    loanerVehicleId: varchar('loaner_vehicle_id', { length: ULID_LENGTH }).notNull(),
    loanerPlate: varchar('loaner_plate', { length: 16 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    jobCardCode: varchar('job_card_code', { length: 32 }),
    /** `reserved` · `out` · `returned` · `cancelled`. */
    status: varchar('status', { length: 16 }).notNull().default('reserved'),
    dueBackOn: date('due_back_on'),
    outAt: timestamp('out_at', { withTimezone: true }),
    outOdometerKm: integer('out_odometer_km'),
    outFuelEighths: integer('out_fuel_eighths'),
    outRecordedBy: varchar('out_recorded_by', { length: ULID_LENGTH }),
    outRecordedByName: varchar('out_recorded_by_name', { length: 200 }),
    returnedAt: timestamp('returned_at', { withTimezone: true }),
    returnOdometerKm: integer('return_odometer_km'),
    returnFuelEighths: integer('return_fuel_eighths'),
    returnRecordedBy: varchar('return_recorded_by', { length: ULID_LENGTH }),
    returnRecordedByName: varchar('return_recorded_by_name', { length: 200 }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('loaner_loans_org_code_idx').on(t.orgId, t.code),
    oneActivePerLoaner: uniqueIndex('loaner_loans_org_loaner_vehicle_id_idx')
      .on(t.orgId, t.loanerVehicleId)
      .where(sql`status IN ('reserved','out') AND deleted_at IS NULL`),
    byOrg: index('loaner_loans_org_idx').on(t.orgId, t.branchId, t.status, t.dueBackOn),
    byLoaner: index('loaner_loans_loaner_idx').on(t.orgId, t.loanerVehicleId),
  }),
)

/** The tow operators the workshop calls — a directory. No rate, no response
 *  time: nothing records one. Gated on `appointments`. */
export const towProviders = pgTable(
  'tow_providers',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    phone: varchar('phone', { length: 32 }),
    serviceArea: varchar('service_area', { length: 200 }),
    active: boolean('active').notNull().default(true),
    notes: text('notes'),
  },
  (t) => ({
    namePerOrg: uniqueIndex('tow_providers_org_name_idx').on(t.orgId, t.name),
    byOrg: index('tow_providers_org_idx').on(t.orgId, t.active),
  }),
)

/** A tow request, shared by Towing Assistance and Towing Services. The pickup
 *  location is the caller's description (no GPS is recorded); the destination
 *  is one of the organization's branches; the operator is a directory row.
 *  `requested → dispatched → en_route → delivered`, cancellable before
 *  delivery, each transition dated by the server. No ETA and no price are
 *  recorded. Gated on `appointments`. */
export const towRequests = pgTable(
  'tow_requests',
  {
    ...tenant,
    /** `TOW-7K3QX9`. */
    code: varchar('code', { length: 16 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    contactPhone: varchar('contact_phone', { length: 32 }),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    plate: varchar('plate', { length: 16 }),
    pickupLocation: varchar('pickup_location', { length: 500 }).notNull(),
    destinationBranchId: varchar('destination_branch_id', { length: ULID_LENGTH }).notNull(),
    destinationBranchName: varchar('destination_branch_name', { length: 200 }).notNull(),
    providerId: varchar('provider_id', { length: ULID_LENGTH }),
    providerName: varchar('provider_name', { length: 200 }),
    providerRef: varchar('provider_ref', { length: 120 }),
    /** `requested` · `dispatched` · `en_route` · `delivered` · `cancelled`. */
    status: varchar('status', { length: 16 }).notNull().default('requested'),
    dispatchedAt: timestamp('dispatched_at', { withTimezone: true }),
    enRouteAt: timestamp('en_route_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('tow_requests_org_code_idx').on(t.orgId, t.code),
    byOrg: index('tow_requests_org_idx').on(t.orgId, t.branchId, t.status, t.createdAt),
  }),
)

/** A vehicle held on site: when it went in (recorded), where it is parked,
 *  why, and when it was released (the transition's date). Days stored,
 *  chargeable days and the accrued fee are derived on read from these dates
 *  and D-120/D-121. Gated on `vehicles`. */
export const vehicleStorageRecords = pgTable(
  'vehicle_storage_records',
  {
    ...tenant,
    /** `STG-7K3QX9`. */
    code: varchar('code', { length: 16 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    plate: varchar('plate', { length: 16 }).notNull(),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    ownerName: varchar('owner_name', { length: 200 }),
    slotCode: varchar('slot_code', { length: 32 }),
    reason: varchar('reason', { length: 24 }).notNull(),
    /** `stored` · `released`. */
    status: varchar('status', { length: 16 }).notNull().default('stored'),
    storedOn: date('stored_on').notNull(),
    releasedOn: date('released_on'),
    releasedAt: timestamp('released_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('vehicle_storage_records_org_code_idx').on(t.orgId, t.code),
    oneOpenPerVehicle: uniqueIndex('vehicle_storage_records_org_vehicle_id_idx')
      .on(t.orgId, t.vehicleId)
      .where(sql`status = 'stored' AND deleted_at IS NULL`),
    onePerSlot: uniqueIndex('vehicle_storage_records_org_slot_code_idx')
      .on(t.orgId, t.branchId, t.slotCode)
      .where(sql`status = 'stored' AND slot_code IS NOT NULL AND deleted_at IS NULL`),
    byOrg: index('vehicle_storage_records_org_idx').on(t.orgId, t.branchId, t.status, t.storedOn),
  }),
)

/** One tire on one vehicle: position, brand and size, its DOT week-year, when
 *  it was fitted, and whether it is on the car, in storage or removed. Age is
 *  derived from the DOT week-year; tread state from the latest reading and
 *  D-122/D-123. Gated on `vehicles`. */
export const tireRecords = pgTable(
  'tire_records',
  {
    ...tenant,
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    plate: varchar('plate', { length: 16 }).notNull(),
    position: varchar('position', { length: 16 }).notNull(),
    brand: varchar('brand', { length: 80 }).notNull(),
    size: varchar('size', { length: 32 }).notNull(),
    dotCode: varchar('dot_code', { length: 24 }),
    dotWeekYear: varchar('dot_week_year', { length: 4 }),
    fittedOn: date('fitted_on').notNull(),
    fittedOdometerKm: integer('fitted_odometer_km'),
    /** `fitted` · `stored` · `removed`. */
    status: varchar('status', { length: 16 }).notNull().default('fitted'),
    removedOn: date('removed_on'),
    removalReason: varchar('removal_reason', { length: 200 }),
    notes: text('notes'),
  },
  (t) => ({
    oneFittedPerPosition: uniqueIndex('tire_records_org_position_idx')
      .on(t.orgId, t.vehicleId, t.position)
      .where(sql`status = 'fitted' AND position <> 'other' AND deleted_at IS NULL`),
    byVehicle: index('tire_records_vehicle_idx').on(t.orgId, t.vehicleId, t.status),
  }),
)

/** A tread depth read off a gauge on a day, in tenths of a millimetre. The
 *  tire reference is composite in `drizzle/0035` — same-tenant by
 *  construction. Gated on `vehicles`. */
export const tireTreadReadings = pgTable(
  'tire_tread_readings',
  {
    ...tenant,
    tireId: varchar('tire_id', { length: ULID_LENGTH }).notNull(),
    measuredOn: date('measured_on').notNull(),
    depthTenthsMm: integer('depth_tenths_mm').notNull(),
    odometerKm: integer('odometer_km'),
    measuredByName: varchar('measured_by_name', { length: 200 }),
    notes: text('notes'),
  },
  (t) => ({
    byTire: index('tire_tread_readings_tire_idx').on(t.orgId, t.tireId, t.measuredOn),
  }),
)

/* ------------------------------------ administration & platform (pack AH) */

/** An organization's own SMS, email and print templates (BLK-013 wave 2, pack
 *  AH, `drizzle/0050_admin_platform.sql`). Placeholders are checked against
 *  `TEMPLATE_PLACEHOLDERS` by the writer; one active template per purpose,
 *  channel and language by a partial unique index. Org-owned (`branch_id`
 *  null). Gated on `admin`. */
export const messageTemplates = pgTable(
  'message_templates',
  {
    ...tenant,
    /** `TPL-7K3QX9`. */
    code: varchar('code', { length: 16 }).notNull(),
    name: varchar('name', { length: 160 }).notNull(),
    /** `sms` · `email` · `print`. */
    channel: varchar('channel', { length: 8 }).notNull(),
    purpose: varchar('purpose', { length: 24 }).notNull(),
    /** `en` · `ar`. */
    locale: varchar('locale', { length: 4 }).notNull(),
    subject: varchar('subject', { length: 300 }),
    body: text('body').notNull(),
    /** `draft` · `active` · `archived`. */
    status: varchar('status', { length: 12 }).notNull().default('draft'),
    activatedAt: timestamp('activated_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('message_templates_org_code_idx').on(t.orgId, t.code),
    byOrg: index('message_templates_org_idx').on(t.orgId, t.status, t.purpose),
  }),
)

/** Document metadata; the bytes live in the media store under
 *  `<org>/<ulid>.<ext>` and `storage_key` never leaves the server. Gated on
 *  `admin`. */
export const documents = pgTable(
  'documents',
  {
    ...tenant,
    /** `DOC-7K3QX9`. */
    code: varchar('code', { length: 16 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    category: varchar('category', { length: 16 }).notNull().default('other'),
    storageKey: varchar('storage_key', { length: 200 }).notNull(),
    mimeType: varchar('mime_type', { length: 80 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    sha256: varchar('sha256', { length: 64 }).notNull(),
    originalName: varchar('original_name', { length: 255 }),
    expiresOn: date('expires_on'),
    notes: text('notes'),
    uploadedBy: varchar('uploaded_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('documents_org_code_idx').on(t.orgId, t.code),
    byOrg: index('documents_org_idx').on(t.orgId, t.branchId, t.category, t.expiresOn),
  }),
)

/** The log ops tooling writes for each backup and restore drill. Platform-owned
 *  — no `org_id`, because a dump is of every tenant at once. Readable in any
 *  staff context, writable only in the platform scope; no API route writes it
 *  (`server/scripts/record-backup-run.ts` does). */
export const backupRuns = pgTable(
  'backup_runs',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    /** `backup` · `restore_drill`. */
    kind: varchar('kind', { length: 16 }).notNull(),
    /** `succeeded` · `failed`. */
    outcome: varchar('outcome', { length: 12 }).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }).notNull(),
    dumpIdentifier: varchar('dump_identifier', { length: 300 }).notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'number' }),
    operator: varchar('operator', { length: 200 }).notNull(),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    version: integer('version').notNull().default(1),
  },
  (t) => ({
    byKind: index('backup_runs_kind_idx').on(t.kind, t.completedAt),
  }),
)

/* ------------------------------------ CRM, loyalty and customer channels */
/* BLK-013 wave 2, pack AG — `drizzle/0049_crm_loyalty_channels.sql`. */

/** The loyalty points ledger. Append-only (a trigger refuses UPDATE, DELETE
 *  and TRUNCATE); a balance is the SUM of a customer's `points`, derived on
 *  read and never stored. Organization-wide rows (`branch_id` NULL), because a
 *  balance summed under a branch-narrowed view would be a different balance. */
export const loyaltyEntries = pgTable(
  'loyalty_entries',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    /** `earn` · `redeem` · `adjust` · `expire`. */
    kind: varchar('kind', { length: 8 }).notNull(),
    /** Signed by kind (CHECK): earn > 0, redeem/expire < 0, adjust ≠ 0. */
    points: integer('points').notNull(),
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }),
    /** A redemption's worth at the configured point value when it happened. */
    valueHalalas: money('value_halalas'),
    reason: text('reason'),
    actorName: varchar('actor_name', { length: 200 }),
  },
  (t) => ({
    byCustomer: index('loyalty_entries_customer_idx').on(t.orgId, t.customerId, t.createdAt),
  }),
)

export const referrals = pgTable(
  'referrals',
  {
    ...tenant,
    code: varchar('code', { length: 16 }).notNull(),
    referrerCustomerId: varchar('referrer_customer_id', { length: ULID_LENGTH }).notNull(),
    referredCustomerId: varchar('referred_customer_id', { length: ULID_LENGTH }),
    referredName: varchar('referred_name', { length: 200 }).notNull(),
    referredPhone: varchar('referred_phone', { length: 32 }),
    /** `invited` · `converted` · `rewarded` · `cancelled`. */
    status: varchar('status', { length: 16 }).notNull().default('invited'),
    convertedAt: timestamp('converted_at', { withTimezone: true }),
    rewardedAt: timestamp('rewarded_at', { withTimezone: true }),
    rewardedBy: varchar('rewarded_by', { length: ULID_LENGTH }),
    /** The configured reward (`crm.referralRewardHalalas`) when it was given. */
    rewardHalalas: money('reward_halalas'),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('referrals_org_code_idx').on(t.orgId, t.code),
    byOrg: index('referrals_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

export const marketingAutomationRules = pgTable(
  'marketing_automation_rules',
  {
    ...tenant,
    code: varchar('code', { length: 16 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    /** `service_due` · `lapsed`. */
    trigger: varchar('trigger', { length: 24 }).notNull(),
    /** `in_app` · `sms` · `whatsapp`. */
    channel: varchar('channel', { length: 16 }).notNull(),
    campaignId: varchar('campaign_id', { length: ULID_LENGTH }),
    message: text('message').notNull(),
    /** `draft` · `active` · `paused` · `archived`. */
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    lastRunAt: timestamp('last_run_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('marketing_automation_rules_org_code_idx').on(t.orgId, t.code),
  }),
)

/** A message a rule addressed to one customer, with the state the transport
 *  actually reported: `delivered` only for the in-app channel (the message is
 *  in the customer's own feed), at most `dispatched` for SMS/WhatsApp. */
export const customerMessages = pgTable(
  'customer_messages',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    ruleId: varchar('rule_id', { length: ULID_LENGTH }),
    campaignId: varchar('campaign_id', { length: ULID_LENGTH }),
    /** Which occurrence of the trigger this answers (a due date, a lapse
     *  date), so a rule reaches a customer once per occurrence. */
    triggerKey: varchar('trigger_key', { length: 64 }),
    channel: varchar('channel', { length: 16 }).notNull(),
    body: text('body').notNull(),
    /** `delivered` (in_app) · `queued` · `dispatched` · `failed`. */
    status: varchar('status', { length: 16 }).notNull(),
    dispatchedAt: timestamp('dispatched_at', { withTimezone: true }),
    transportMock: boolean('transport_mock'),
    failureReason: text('failure_reason'),
  },
  (t) => ({
    byCustomer: index('customer_messages_customer_idx').on(t.orgId, t.customerId, t.createdAt),
  }),
)

/* -------------------------------------------------- diagnostics & knowledge */

export const obdDevices = pgTable('obd_devices', {
  ...tenant,
  code: varchar('code', { length: 32 }).notNull(),
  bay: varchar('bay', { length: 32 }),
  vehicleLabel: varchar('vehicle_label', { length: 160 }),
  plate: varchar('plate', { length: 16 }),
  status: varchar('status', { length: 24 }).notNull(),
  vin: varchar('vin', { length: 40 }),
  rpm: integer('rpm'),
  coolant: integer('coolant'),
  voltage: doublePrecision('voltage'),
  load: integer('load'),
  dtcCount: integer('dtc_count').notNull().default(0),
})

/** Per-device DTC readings (F-029). The device↔dtc link a re-scan or a
 *  clear-codes command records: which trouble codes a specific OBD device read,
 *  when, and whether the reading was a mock rather than a live scan. Real
 *  persisted data — the *command* is the external part, but the reading it
 *  produced is booked here so a diagnostic report can show a device's history
 *  even while the live bridge is an EXTERNAL_DEPENDENCY. */
export const obdDtcReadings = pgTable(
  'obd_dtc_readings',
  {
    ...tenant,
    deviceId: varchar('device_id', { length: ULID_LENGTH }).notNull(),
    deviceCode: varchar('device_code', { length: 32 }),
    dtcCode: varchar('dtc_code', { length: 16 }).notNull(),
    description: varchar('description', { length: 300 }),
    severity: varchar('severity', { length: 16 }),
    /** `rescan` · `clear` · `manual` — how the reading arrived. */
    source: varchar('source', { length: 16 }).notNull(),
    cleared: boolean('cleared').notNull().default(false),
    readAt: timestamp('read_at', { withTimezone: true }).notNull().defaultNow(),
    /** True when the reading came from the mock bridge, never a live device. */
    mock: boolean('mock').notNull().default(false),
  },
  (t) => ({ byDevice: index('obd_dtc_readings_device_idx').on(t.orgId, t.deviceId) }),
)

export const dtcCodes = pgTable('dtc_codes', {
  ...tenant,
  code: varchar('code', { length: 16 }).notNull(),
  description: varchar('description', { length: 300 }).notNull(),
  descriptionAr: varchar('description_ar', { length: 300 }),
  severity: varchar('severity', { length: 16 }).notNull(),
  system: varchar('system', { length: 64 }),
  freezeFrame: boolean('freeze_frame').notNull().default(false),
})

export const oemTools = pgTable('oem_tools', {
  ...tenant,
  brand: varchar('brand', { length: 120 }).notNull(),
  tool: varchar('tool', { length: 120 }).notNull(),
  status: varchar('status', { length: 24 }).notNull(),
  vehicleCount: integer('vehicle_count').notNull().default(0),
  protocol: varchar('protocol', { length: 120 }),
  licence: varchar('licence', { length: 64 }),
  expiresOn: date('expires_on'),
  /** The design shows an em-dash where a tool has no licence expiry. Keeping
   *  the label beside the date means "no expiry" renders as the product wrote
   *  it rather than as an empty cell. */
  expiresLabel: varchar('expires_label', { length: 32 }),
  /* BLK-013 wave 2, pack AC (drizzle/0034): the licence facts OEM Software
   * Subscriptions shows, read off the subscription by a person. Null means not
   * recorded — never zero seats or a free licence. */
  seats: integer('seats'),
  seatsInUse: integer('seats_in_use'),
  annualCostHalalas: money('annual_cost_halalas'),
})

export const integrations = pgTable('integrations', {
  ...tenant,
  name: varchar('name', { length: 160 }).notNull(),
  nameAr: varchar('name_ar', { length: 160 }),
  category: varchar('category', { length: 64 }),
  icon: varchar('icon', { length: 64 }),
  status: varchar('status', { length: 24 }).notNull(),
  detail: text('detail'),
  detailAr: text('detail_ar'),
})

export const kbProcedures = pgTable('kb_procedures', {
  ...tenant,
  code: varchar('code', { length: 32 }).notNull(),
  title: varchar('title', { length: 300 }).notNull(),
  titleAr: varchar('title_ar', { length: 300 }),
  category: varchar('category', { length: 64 }),
  make: varchar('make', { length: 160 }),
  mins: integer('mins'),
  torque: text('torque'),
  torqueAr: text('torque_ar'),
  steps: integer('steps'),
  views: integer('views'),
  tsb: boolean('tsb').notNull().default(false),
  media: varchar('media', { length: 64 }),
})

export const approvalLines = pgTable('approval_lines', {
  ...tenant,
  seq: integer('seq').notNull(),
  item: varchar('item', { length: 300 }).notNull(),
  itemAr: varchar('item_ar', { length: 300 }),
  qty: doublePrecision('qty').notNull().default(1),
  unitPriceHalalas: money('unit_price_halalas').notNull().default(0),
  kind: varchar('kind', { length: 16 }),
  urgency: varchar('urgency', { length: 16 }),
  note: text('note'),
  noteAr: text('note_ar'),
})

export const diagStages = pgTable('diag_stages', {
  ...tenant,
  stageKey: varchar('stage_key', { length: 40 }).notNull(),
  role: varchar('role', { length: 32 }),
  label: varchar('label', { length: 160 }).notNull(),
  labelAr: varchar('label_ar', { length: 160 }),
  ownerName: varchar('owner_name', { length: 200 }),
  ownerNameAr: varchar('owner_name_ar', { length: 200 }),
  atLabel: varchar('at_label', { length: 64 }),
  action: varchar('action', { length: 160 }),
  actionAr: varchar('action_ar', { length: 160 }),
  adds: text('adds'),
  addsAr: text('adds_ar'),
})

export const diagFindings = pgTable('diag_findings', {
  ...tenant,
  dtc: varchar('dtc', { length: 16 }),
  finding: varchar('finding', { length: 300 }).notNull(),
  findingAr: varchar('finding_ar', { length: 300 }),
  system: varchar('system', { length: 64 }),
  systemAr: varchar('system_ar', { length: 64 }),
  severity: varchar('severity', { length: 16 }),
  evidence: varchar('evidence', { length: 32 }),
})

export const diagParts = pgTable('diag_parts', {
  ...tenant,
  partSku: varchar('part_sku', { length: 64 }).notNull(),
  description: varchar('description', { length: 300 }).notNull(),
  descriptionAr: varchar('description_ar', { length: 300 }),
  qty: doublePrecision('qty').notNull().default(1),
  priceHalalas: money('price_halalas').notNull().default(0),
  stock: varchar('stock', { length: 16 }),
  eta: varchar('eta', { length: 32 }),
})

export const diagLabour = pgTable('diag_labour', {
  ...tenant,
  task: varchar('task', { length: 300 }).notNull(),
  taskAr: varchar('task_ar', { length: 300 }),
  hours: doublePrecision('hours').notNull().default(0),
  rateHalalas: money('rate_halalas').notNull().default(0),
})

export const diagCopies = pgTable('diag_copies', {
  ...tenant,
  recipient: varchar('recipient', { length: 120 }).notNull(),
  recipientAr: varchar('recipient_ar', { length: 120 }),
  icon: varchar('icon', { length: 64 }),
  atLabel: varchar('at_label', { length: 64 }),
  state: varchar('state', { length: 24 }),
})

/* ---------------------------------------------------------------- AI tables */

export const aiAgents = pgTable('ai_agents', {
  ...tenant,
  name: varchar('name', { length: 160 }).notNull(),
  role: varchar('role', { length: 120 }),
  model: varchar('model', { length: 120 }),
  status: varchar('status', { length: 24 }).notNull(),
  tasks: integer('tasks').notNull().default(0),
  successRateLabel: varchar('success_rate_label', { length: 16 }),
  icon: varchar('icon', { length: 64 }),
})

export const conversations = pgTable('conversations', {
  ...tenant,
  title: varchar('title', { length: 300 }).notNull(),
  userName: varchar('user_name', { length: 200 }),
  messageCount: integer('message_count').notNull().default(0),
  conversationDate: date('conversation_date'),
  tokensLabel: varchar('tokens_label', { length: 24 }),
})

/* ------------------------------------------ AI platform (batch 8, 0041) ----
 *
 * `drizzle/0041_ai_platform.sql` is the source of truth for the policies;
 * these definitions only type the columns. See `docs/AI_GOVERNANCE.md`. */

/** Per-org AI switch. Default OFF; enabling requires the PDPL consent columns
 *  (a CHECK refuses `enabled` without them). */
export const aiOrgSettings = pgTable('ai_org_settings', {
  ...tenant,
  enabled: boolean('enabled').notNull().default(false),
  pdplOptIn: boolean('pdpl_opt_in').notNull().default(false),
  consentBy: varchar('consent_by', { length: ULID_LENGTH }),
  consentAt: timestamp('consent_at', { withTimezone: true }),
  subProcessor: varchar('sub_processor', { length: 120 }),
  subProcessorRegion: varchar('sub_processor_region', { length: 64 }),
  model: varchar('model', { length: 64 }).notNull(),
  monthlyTokenBudget: integer('monthly_token_budget').notNull().default(200000),
  /** The automation engine's org kill switch. Default OFF. */
  automationEnabled: boolean('automation_enabled').notNull().default(false),
  /** Org-wide model usage for the Riyadh month named by `tokensPeriod`
   *  (`YYYY-MM`). Counted on this branch-less row, not summed from
   *  branch-narrowed `ai_outputs`, so every branch sees the org's spend. */
  tokensPeriod: varchar('tokens_period', { length: 7 }),
  tokensUsed: bigint('tokens_used', { mode: 'number' }).notNull().default(0),
}, (t) => ({
  orgUnique: uniqueIndex('ai_org_settings_org_idx').on(t.orgId),
}))

/** Org-authored prompt templates. Immutable: an edit is a new version row. */
export const aiPromptTemplates = pgTable('ai_prompt_templates', {
  ...tenant,
  templateKey: varchar('template_key', { length: 64 }).notNull(),
  locale: varchar('locale', { length: 2 }).notNull(),
  templateVersion: integer('template_version').notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  body: text('body').notNull(),
}, (t) => ({
  versionUnique: uniqueIndex('ai_prompt_templates_org_key_locale_version_idx').on(t.orgId, t.templateKey, t.locale, t.templateVersion),
}))

export const aiThreads = pgTable('ai_threads', {
  ...tenant,
  userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  locale: varchar('locale', { length: 2 }).notNull().default('en'),
}, (t) => ({
  byUser: index('ai_threads_user_idx').on(t.orgId, t.userId, t.updatedAt),
}))

export const aiMessages = pgTable('ai_messages', {
  ...tenant,
  threadId: varchar('thread_id', { length: ULID_LENGTH }).notNull(),
  userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
  role: varchar('role', { length: 16 }).notNull(),
  content: text('content').notNull(),
  outputId: varchar('output_id', { length: ULID_LENGTH }),
}, (t) => ({
  byThread: index('ai_messages_thread_idx').on(t.orgId, t.threadId, t.createdAt),
}))

/** Every model output. Append-only at the policy level. */
export const aiOutputs = pgTable('ai_outputs', {
  ...tenant,
  userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
  surface: varchar('surface', { length: 24 }).notNull(),
  subjectRef: varchar('subject_ref', { length: 64 }),
  templateId: varchar('template_id', { length: 96 }).notNull(),
  model: varchar('model', { length: 64 }).notNull(),
  locale: varchar('locale', { length: 2 }).notNull(),
  content: text('content').notNull(),
  stopReason: varchar('stop_reason', { length: 24 }),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  aiGenerated: boolean('ai_generated').notNull().default(true),
}, (t) => ({
  byCreated: index('ai_outputs_org_created_idx').on(t.orgId, t.createdAt),
}))

/** A write the assistant drafted and a human has not yet decided on. */
export const aiPendingActions = pgTable('ai_pending_actions', {
  ...tenant,
  userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
  threadId: varchar('thread_id', { length: ULID_LENGTH }).notNull(),
  tool: varchar('tool', { length: 64 }).notNull(),
  method: varchar('method', { length: 8 }).notNull(),
  path: varchar('path', { length: 300 }).notNull(),
  body: jsonb('body').notNull(),
  summary: text('summary').notNull(),
  status: varchar('status', { length: 16 }).notNull().default('pending'),
  resultStatus: integer('result_status'),
  resultRef: varchar('result_ref', { length: 64 }),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
}, (t) => ({
  byThread: index('ai_pending_actions_thread_idx').on(t.orgId, t.threadId),
}))

export const automationRules = pgTable('automation_rules', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  event: varchar('event', { length: 48 }).notNull(),
  conditions: jsonb('conditions').notNull().default(sql`'[]'::jsonb`),
  action: varchar('action', { length: 16 }).notNull(),
  actionParams: jsonb('action_params').notNull().default(sql`'{}'::jsonb`),
  enabled: boolean('enabled').notNull().default(false),
}, (t) => ({
  byEvent: index('automation_rules_event_idx').on(t.orgId, t.event, t.enabled),
}))

export const automationRuns = pgTable('automation_runs', {
  ...tenant,
  ruleId: varchar('rule_id', { length: ULID_LENGTH }).notNull(),
  event: varchar('event', { length: 48 }).notNull(),
  subjectRef: varchar('subject_ref', { length: 64 }),
  action: varchar('action', { length: 16 }).notNull(),
  outcome: varchar('outcome', { length: 16 }).notNull(),
  detail: text('detail'),
}, (t) => ({
  byCreated: index('automation_runs_org_created_idx').on(t.orgId, t.createdAt),
}))

/** An advisory damage draft. Never an estimate; never money totals. */
export const damageAssessments = pgTable('damage_assessments', {
  ...tenant,
  jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
  vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
  observations: jsonb('observations').notNull(),
  draft: jsonb('draft').notNull(),
  labourMinutes: integer('labour_minutes').notNull().default(0),
  status: varchar('status', { length: 16 }).notNull().default('advisory'),
}, (t) => ({
  byJob: index('damage_assessments_job_idx').on(t.orgId, t.jobCardId),
}))

/* --------------------------------------------- platform control plane (new) */

export const garageApplications = pgTable('garage_applications', {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  legalName: varchar('legal_name', { length: 200 }).notNull(),
  crNumber: varchar('cr_number', { length: 20 }),
  vatNumber: varchar('vat_number', { length: 20 }),
  contactName: varchar('contact_name', { length: 200 }).notNull(),
  phone: varchar('phone', { length: 32 }).notNull(),
  email: varchar('email', { length: 254 }).notNull(),
  city: varchar('city', { length: 120 }),
  planRequested: varchar('plan_requested', { length: 40 }),
  notes: text('notes'),
  status: varchar('status', { length: 16 }).notNull().default('pending'),
  reviewedBy: varchar('reviewed_by', { length: ULID_LENGTH }),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  rejectionReason: text('rejection_reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const supplierApplications = pgTable('supplier_applications', {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  company: varchar('company', { length: 200 }).notNull(),
  crNumber: varchar('cr_number', { length: 20 }),
  vatNumber: varchar('vat_number', { length: 20 }),
  contactName: varchar('contact_name', { length: 200 }).notNull(),
  phone: varchar('phone', { length: 32 }).notNull(),
  email: varchar('email', { length: 254 }).notNull(),
  categories: jsonb('categories').$type<string[]>().notNull().default([]),
  regions: jsonb('regions').$type<string[]>().notNull().default([]),
  status: varchar('status', { length: 16 }).notNull().default('pending'),
  reviewedBy: varchar('reviewed_by', { length: ULID_LENGTH }),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const subscriptionRequests = pgTable('subscription_requests', {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  orgId: varchar('org_id', { length: ULID_LENGTH })
    .notNull()
    .references(() => organizations.id),
  fromPlan: varchar('from_plan', { length: 40 }).notNull(),
  toPlan: varchar('to_plan', { length: 40 }).notNull(),
  direction: varchar('direction', { length: 16 }).notNull(),
  reason: text('reason'),
  status: varchar('status', { length: 16 }).notNull().default('pending'),
  requestedBy: varchar('requested_by', { length: ULID_LENGTH }),
  reviewedBy: varchar('reviewed_by', { length: ULID_LENGTH }),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  effectiveAt: timestamp('effective_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const supportTickets = pgTable('support_tickets', {
  ...tenant,
  subject: varchar('subject', { length: 300 }).notNull(),
  body: text('body'),
  priority: varchar('priority', { length: 16 }).notNull().default('low'),
  status: varchar('status', { length: 16 }).notNull().default('open'),
  assignedTo: varchar('assigned_to', { length: ULID_LENGTH }),
  thread: jsonb('thread').$type<unknown[]>().notNull().default([]),
})

export const systemHealth = pgTable('system_health', {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  ts: timestamp('ts', { withTimezone: true }).notNull().defaultNow(),
  uptimePct: doublePrecision('uptime_pct'),
  queueDepth: integer('queue_depth'),
  errorRatePct: doublePrecision('error_rate_pct'),
  dbSizeGb: doublePrecision('db_size_gb'),
  activeSessions: integer('active_sessions'),
  notes: text('notes'),
})

export const otpChallenges = pgTable(
  'otp_challenges',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    channel: varchar('channel', { length: 8 }).notNull(),
    destination: varchar('destination', { length: 254 }).notNull(),
    /** Hashed. A plaintext OTP column is a credential at rest. */
    codeHash: text('code_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    attempts: integer('attempts').notNull().default(0),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    /** What a bound challenge proves, and about which record (0034, DEF-004).
     *  Both NULL for login, reset and invite rows; both set, and only set, on
     *  `channel = 'approval'` rows — two CHECKs hold that. Not in the
     *  application role's column UPDATE grant, so a binding cannot be moved. */
    purpose: varchar('purpose', { length: 32 }),
    subjectId: varchar('subject_id', { length: ULID_LENGTH }),
  },
  (t) => ({ byDestination: index('otp_destination_idx').on(t.destination, t.createdAt) }),
)

/** Failed sign-in counters shared by every API instance (migration 0033).
 *
 *  Pre-tenant by nature, so no `org_id`; FORCE RLS with a platform-scope-only
 *  policy confines every read and write to the auth plane
 *  (`src/auth/context.ts`). `kind` is
 *  `account` (keyed on the normalised email string, never the user id, so a
 *  lockout does not enumerate accounts) or `ip`. `subject_hash` is
 *  `sha256(kind:value)` — no raw address at rest. See `LoginThrottle` in
 *  `src/auth/service.ts`. */
export const loginThrottle = pgTable(
  'login_throttle',
  {
    kind: varchar('kind', { length: 8 }).notNull(),
    subjectHash: varchar('subject_hash', { length: 64 }).notNull(),
    failures: integer('failures').notNull().default(0),
    windowStartedAt: timestamp('window_started_at', { withTimezone: true }).notNull().defaultNow(),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.kind, t.subjectHash] }),
    byUpdated: index('login_throttle_updated_idx').on(t.updatedAt),
  }),
)

/* ------------------------------------------------------- audit & idempotency */

/** Append-only. A trigger refuses UPDATE and DELETE, so an application user
 *  cannot edit history even holding the application role. */
export const auditLog = pgTable(
  'audit_log',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    orgId: varchar('org_id', { length: ULID_LENGTH }),
    branchId: varchar('branch_id', { length: ULID_LENGTH }),
    actorId: varchar('actor_id', { length: ULID_LENGTH }),
    actorRole: varchar('actor_role', { length: 32 }),
    action: varchar('action', { length: 40 }).notNull(),
    entity: varchar('entity', { length: 64 }).notNull(),
    entityId: varchar('entity_id', { length: 64 }),
    before: jsonb('before'),
    after: jsonb('after'),
    reason: text('reason'),
    /** `api` · `seed` · `job` · `import` — how the change arrived. */
    source: varchar('source', { length: 24 }).notNull().default('api'),
    requestId: varchar('request_id', { length: 64 }),
    ip: varchar('ip', { length: 64 }),
    userAgent: text('user_agent'),
    ts: timestamp('ts', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byEntity: index('audit_entity_idx').on(t.orgId, t.entity, t.entityId),
    byTs: index('audit_ts_idx').on(t.orgId, t.ts),
  }),
)

/** A replayed `Idempotency-Key` returns the stored response and creates no
 *  second business effect. */
export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    orgId: varchar('org_id', { length: ULID_LENGTH }).notNull(),
    key: varchar('key', { length: 128 }).notNull(),
    endpoint: varchar('endpoint', { length: 160 }).notNull(),
    /** Digest of the request body: the same key with a different body is a bug
     *  on the caller's side, and is refused rather than silently replayed. */
    requestHash: varchar('request_hash', { length: 64 }).notNull(),
    responseStatus: integer('response_status').notNull(),
    responseBody: jsonb('response_body'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    unique: uniqueIndex('idempotency_org_key_idx').on(t.orgId, t.key, t.endpoint),
  }),
)

/** Per-organization document numbering and the invoice hash-chain head
 *  (`drizzle/0029_document_sequences.sql`, `src/db/document-sequences.ts`).
 *
 *  One row per (org, document type, period): `last_value` is the last number
 *  handed out, advanced by an upsert in the same transaction as the document
 *  insert so the row lock serializes concurrent allocators. `period` is the
 *  UTC year for the yearly formats (INV/RCP/JE) and 0 for the ones that never
 *  reset. The `INV-CHAIN` row carries `chain_hash`, the org's last issued
 *  invoice hash.
 *
 *  Deliberately not a universal-column tenant table — no id, no `branch_id`,
 *  no version, no soft delete, not in `TENANT_TABLES`, not in the registry. It
 *  is a counter, and it is org-wide on purpose: RLS here is org isolation plus
 *  the self-scope deny, with no branch narrowing, because a branch-narrowed
 *  count was what made two branches issue the same code. Triggers refuse a
 *  decrement, a cleared chain head, and any delete. Not money: a plain
 *  `bigint`, not the halala helper. */
export const documentSequences = pgTable(
  'document_sequences',
  {
    orgId: varchar('org_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    docType: varchar('doc_type', { length: 16 }).notNull(),
    period: integer('period').notNull(),
    lastValue: bigint('last_value', { mode: 'number' }).notNull(),
    chainHash: varchar('chain_hash', { length: 64 }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ name: 'document_sequences_pk', columns: [t.orgId, t.docType, t.period] }),
  }),
)

/* ------------------------------------------------------------------ relations */

export const organizationRelations = relations(organizations, ({ many }) => ({
  branches: many(branches),
  users: many(users),
}))

export const invoiceRelations = relations(invoices, ({ many }) => ({
  lines: many(invoiceLines),
  payments: many(payments),
}))

export const estimateRelations = relations(estimates, ({ many }) => ({
  lines: many(estimateLines),
}))

export const requisitionRelations = relations(requisitions, ({ many }) => ({
  lines: many(requisitionLines),
}))

export const purchaseOrderRelations = relations(purchaseOrders, ({ many }) => ({
  lines: many(purchaseOrderLines),
}))

export const customerRelations = relations(customers, ({ many }) => ({
  vehicles: many(vehicles),
}))

/* ------------------------------------- workshop service operations (AC) */

/** The workshop's own register of service bays (BLK-013 wave 2, pack AC,
 *  drizzle/0034). `code` is the label appointments book the bay by
 *  (`appointments.bay`), matched exactly; a bay only appointments name still
 *  shows on the board, marked unregistered. Gated on `appointments`. */
export const serviceBays = pgTable(
  'service_bays',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    name: varchar('name', { length: 120 }),
    /** `active` · `out_of_service` · `retired`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    notes: text('notes'),
  },
  (t) => ({
    byOrg: index('service_bays_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** One reminder the messaging transport accepted for one appointment. Nothing
 *  is written when the transport refuses, so a row here is never a message
 *  that did not go out; `mock` marks one the development transport accepted
 *  without calling any provider. The recipient is stored masked. Gated on
 *  `appointments`. */
export const appointmentReminders = pgTable(
  'appointment_reminders',
  {
    ...tenant,
    appointmentId: varchar('appointment_id', { length: ULID_LENGTH }).notNull(),
    /** `sms` · `whatsapp`. */
    channel: varchar('channel', { length: 16 }).notNull(),
    recipientMasked: varchar('recipient_masked', { length: 32 }).notNull(),
    dispatchedAt: timestamp('dispatched_at', { withTimezone: true }).notNull(),
    dispatchedBy: varchar('dispatched_by', { length: ULID_LENGTH }),
    mock: boolean('mock').notNull().default(false),
  },
  (t) => ({
    byAppointment: index('appointment_reminders_appointment_idx').on(t.orgId, t.appointmentId),
  }),
)

/** Every tenant-owned table, in the order RLS is applied to them. Kept beside
 *  the definitions so a new table cannot be added without deciding whether it
 *  is tenant-owned — the migration that applies RLS reads this list. */
export const TENANT_TABLES = [
  'branches',
  'users',
  'user_sessions',
  'fleets',
  'customers',
  'vehicles',
  'services',
  'job_cards',
  'appointments',
  'estimates',
  'estimate_lines',
  'invoices',
  'invoice_lines',
  'payments',
  'receipts',
  'credit_notes',
  'credit_note_lines',
  'credit_note_refunds',
  'parts',
  'inventory_movements',
  'suppliers',
  'requisitions',
  'requisition_lines',
  'purchase_orders',
  'purchase_order_lines',
  'technicians',
  'departments',
  'leads',
  'opportunities',
  'campaigns',
  'segments',
  'crm_tasks',
  'public_leads',
  'customer_feedback',
  'chart_of_accounts',
  'journal_entries',
  'expenses',
  'bank_statements',
  'saved_reports',
  'insurance_policies',
  'insurance_claims',
  'loan_contracts',
  'loan_repayments',
  'obd_devices',
  'obd_dtc_readings',
  'dtc_codes',
  'oem_tools',
  'integrations',
  'kb_procedures',
  'approval_lines',
  'diag_stages',
  'diag_findings',
  'diag_parts',
  'diag_labour',
  'diag_copies',
  'ai_agents',
  'conversations',
  'support_tickets',
  /* ── BLK-013 pack S: accounts payable & refunds ── */
  'supplier_bills',
  'supplier_bill_payments',
  /* ── end pack S ── */
  'ai_org_settings',
  'ai_prompt_templates',
  'ai_threads',
  'ai_messages',
  'ai_outputs',
  'ai_pending_actions',
  'automation_rules',
  'automation_runs',
  'damage_assessments',
] as const

/** Tables whose rows narrow further under the `own` / `assigned` / `self`
 *  scopes, and the column that decides ownership. */
export const OWNED_TABLES: Readonly<Record<string, string>> = {
  job_cards: 'assigned_tech_id',
  appointments: 'technician_id',
  crm_tasks: 'created_by',
  user_sessions: 'user_id',
}

/* ── BLK-013 pack P: settings ── */
/** Organization and branch settings (drizzle/0035_org_settings.sql). One
 *  org-level row (`branchId` null) and at most one live override per branch —
 *  both enforced by partial unique indexes declared in the SQL only, because
 *  they are partial on `deleted_at`. Every value column is nullable: null on
 *  the org row is "not configured", null on a branch row is "inherit". The
 *  legal-entity fields (invoice text, locale, display prefixes) are org-only,
 *  held to that by `org_settings_org_only_fields_chk`. No VAT rate (deployment
 *  configuration, `routes/organization.ts`) and no status column (no
 *  lifecycle). Written only by `routes/org-settings.ts`, never the generic
 *  router — see that file's header for why. */
export const orgSettings = pgTable('org_settings', {
  ...tenant,
  contactPhone: varchar('contact_phone', { length: 24 }),
  businessHours: jsonb('business_hours').$type<
    { day: number; closed: boolean; opensAt: string | null; closesAt: string | null }[] | null
  >(),
  notifyEmail: boolean('notify_email'),
  notifySms: boolean('notify_sms'),
  invoiceTerms: text('invoice_terms'),
  invoiceTermsAr: text('invoice_terms_ar'),
  invoiceFooter: text('invoice_footer'),
  invoiceFooterAr: text('invoice_footer_ar'),
  defaultLanguage: varchar('default_language', { length: 2 }),
  timezone: varchar('timezone', { length: 64 }),
  calendar: varchar('calendar', { length: 20 }),
  /** Display labels only — never read by `document_sequences` or any code. */
  displayPrefixes: jsonb('display_prefixes').$type<Record<string, string> | null>(),
})
/* ── end pack P ── */
/* ── BLK-013 pack R: call center ── */

/** Call logs (BLK-013 pack R) — the calls a call-center agent has handled, as
 *  the agent records them. Read and written by the Agent Console
 *  (`CallCenter.tsx`) and listed by `CallCenterLogs.tsx`; `drizzle/0037` is the
 *  migration, and its header is the long form of this comment.
 *
 *  A record an agent logs, not a telephony feed: there is no queue, no active
 *  call, no recording and no wait/handle time here, because nothing in this
 *  system is connected to a PBX that could measure them, and a column somebody
 *  typed them into would be a fabricated KPI.
 *
 *  Server-owned, never input: `code` (CALL-YYYY-NNNN from
 *  `nextDocumentCode`), `agentId`/`agentName` (the principal),
 *  `durationSeconds` (ended − started), every `*Name`/`*Label`/`jobCode`
 *  snapshot (read from the linked row), and `resolvedAt`/`resolvedBy` (from the
 *  transition). Fixed at creation: `direction`, `phone`, `startedAt`, the agent.
 *
 *  `status` is the lifecycle (`logged` → `follow_up_required` → `resolved`,
 *  guarded by `checkTransition('callLog', …)`); `disposition` is the telephony
 *  result (answered, voicemail, …) and has no lifecycle. The link columns are
 *  same-org by the writer's RLS-scoped lookup — see the migration for why not
 *  by composite foreign key. Gated on `callcenter`. */
export const callLogs = pgTable(
  'call_logs',
  {
    ...tenant,
    code: varchar('code', { length: 24 }).notNull(),
    /** `inbound` · `outbound`. */
    direction: varchar('direction', { length: 8 }).notNull(),
    phone: varchar('phone', { length: 32 }).notNull(),
    /** `answered` · `no_answer` · `voicemail` · `busy` · `wrong_number` · `other`. */
    disposition: varchar('disposition', { length: 16 }).notNull().default('answered'),
    /** `logged` · `follow_up_required` · `resolved`. */
    status: varchar('status', { length: 24 }).notNull().default('logged'),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 200 }),
    appointmentId: varchar('appointment_id', { length: ULID_LENGTH }),
    appointmentLabel: varchar('appointment_label', { length: 64 }),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    jobCode: varchar('job_code', { length: 32 }),
    agentId: varchar('agent_id', { length: ULID_LENGTH }).notNull(),
    agentName: varchar('agent_name', { length: 200 }).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    /** Null when no end time was logged — an unknown duration, not zero. */
    durationSeconds: integer('duration_seconds'),
    notes: text('notes'),
    /** A calendar date, not an instant: "call them back on Tuesday". */
    followUpDue: date('follow_up_due'),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    resolvedBy: varchar('resolved_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('call_logs_org_code_idx').on(t.orgId, t.code),
    byOrg: index('call_logs_org_idx').on(t.orgId, t.branchId, t.status),
    followUps: index('call_logs_follow_up_idx')
      .on(t.orgId, t.status, t.followUpDue)
      .where(sql`${t.deletedAt} is null`),
    byStarted: index('call_logs_started_idx').on(t.orgId, t.startedAt),
    byCustomer: index('call_logs_customer_idx').on(t.orgId, t.customerId),
    byAgent: index('call_logs_agent_idx').on(t.orgId, t.agentId),
  }),
)

/* ── end pack R ── */
/* ── BLK-013 pack S: accounts payable & refunds ── */

/** A supplier's tax invoice, recorded as a payable (`drizzle/0038`).
 *
 *  Draft, then posted (the ledger hears about it), then paid in one or more
 *  payments — or voided, with a reason, while nothing has been paid. Every
 *  move is a named action in `routes/payables.ts`; the collection is read-only
 *  on the generic router, because a generic PATCH or DELETE would move the
 *  status (or remove the row) without the posting that goes with it.
 *
 *  `accrualClearedHalalas` is the part of the net that the linked purchase
 *  order's goods receipts had already credited to 2000 Accounts Payable: the
 *  posting credits payables only for VAT + (net − cleared), so a PO-linked
 *  bill never books the same goods into payables twice. The duplicate-bill
 *  control is the expression index in the migration (`lower(supplier_bill_
 *  number)` per supplier among live non-void bills); drizzle cannot declare an
 *  expression column in `.on(...)` portably, so it lives in SQL only. */
export const supplierBills = pgTable(
  'supplier_bills',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => suppliers.id, { onDelete: 'restrict' }),
    supplierName: varchar('supplier_name', { length: 200 }).notNull(),
    supplierVatNumber: varchar('supplier_vat_number', { length: 20 }),
    supplierBillNumber: varchar('supplier_bill_number', { length: 64 }).notNull(),
    /** The supplier tax invoice's date: the input-VAT tax point. */
    billDate: date('bill_date').notNull(),
    dueDate: date('due_date').notNull(),
    purchaseOrderId: varchar('purchase_order_id', { length: ULID_LENGTH }).references(
      () => purchaseOrders.id,
      { onDelete: 'restrict' },
    ),
    purchaseOrderCode: varchar('purchase_order_code', { length: 32 }),
    expenseAccountCode: varchar('expense_account_code', { length: 16 }).notNull().default('6000'),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    netHalalas: money('net_halalas').notNull().default(0),
    vatHalalas: money('vat_halalas').notNull().default(0),
    grossHalalas: money('gross_halalas').notNull().default(0),
    paidHalalas: money('paid_halalas').notNull().default(0),
    accrualClearedHalalas: money('accrual_cleared_halalas').notNull().default(0),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    postedBy: varchar('posted_by', { length: ULID_LENGTH }),
    voidedAt: timestamp('voided_at', { withTimezone: true }),
    voidedBy: varchar('voided_by', { length: ULID_LENGTH }),
    voidReason: text('void_reason'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('supplier_bills_org_code_idx').on(t.orgId, t.code),
    byOrg: index('supplier_bills_org_idx').on(t.orgId, t.branchId, t.status),
    openByDue: index('supplier_bills_open_due_idx')
      .on(t.orgId, t.dueDate)
      .where(sql`${t.status} in ('posted', 'partially_paid') and ${t.deletedAt} is null`),
    byPurchaseOrder: index('supplier_bills_po_idx').on(t.orgId, t.purchaseOrderId),
  }),
)

/** Money out against one supplier bill. Posted Dr 2000 / Cr 1000 with this
 *  row's id as the journal source. */
export const supplierBillPayments = pgTable(
  'supplier_bill_payments',
  {
    ...tenant,
    supplierBillId: varchar('supplier_bill_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => supplierBills.id, { onDelete: 'restrict' }),
    paidOn: date('paid_on').notNull(),
    method: varchar('method', { length: 40 }).notNull(),
    reference: varchar('reference', { length: 64 }),
    amountHalalas: money('amount_halalas').notNull(),
    note: text('note'),
  },
  (t) => ({ byBill: index('supplier_bill_payments_bill_idx').on(t.orgId, t.supplierBillId) }),
)
/* ── end pack S ── */
/* ── BLK-013 pack T: time & attendance ── */

/** The raw punch ledger behind the technician Time Clock / Attendance screens
 *  (`drizzle/0039_time_clock.sql`, which carries the long-form reasoning).
 *
 *  Deliberately NOT `timesheets`: that table is HR's approved, per-day record —
 *  `employee_id` (no link from employees to technicians or users exists),
 *  'HH:MM' strings on a `work_date`, a PATCH-editable approval lifecycle, and
 *  an `hr` gate with no own-scope policy. A punch needs a server timestamp, an
 *  open state, breaks, shifts across midnight and an own-scope read.
 *
 *  Every time here comes from the database's `now()` (`routes/time-clock.ts`),
 *  never from a request body; only an audited manager correction writes
 *  another value, and it keeps the first-recorded times in `original*`.
 *
 *  `(org_id, technician_id)` references `technicians (org_id, id)` through the
 *  `technicians_org_id_key` unique constraint that lives in the migration only
 *  — the existing `technicians` pgTable above is not edited for it. `userId`
 *  is the punching principal and the own-scope anchor (`r_own`); it carries no
 *  foreign key because it is the verified token's subject. */
export const timeClockEntries = pgTable(
  'time_clock_entries',
  {
    ...tenant,
    technicianId: varchar('technician_id', { length: ULID_LENGTH }).notNull(),
    /** Read from the technician row at clock-in, never posted. */
    technicianName: varchar('technician_name', { length: 200 }).notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    /** The clock-in's local date in the policy time zone; a shift crossing
     *  midnight counts on the day it started. Recomputed on correction. */
    workDate: date('work_date').notNull(),
    clockInAt: timestamp('clock_in_at', { withTimezone: true }).notNull(),
    clockOutAt: timestamp('clock_out_at', { withTimezone: true }),
    /** Non-null exactly while `status = 'on_break'` (a CHECK pins it). */
    breakStartedAt: timestamp('break_started_at', { withTimezone: true }),
    breakMinutes: integer('break_minutes').notNull().default(0),
    /** Null while the shift is open; computed at clock-out and on correction. */
    workedMinutes: integer('worked_minutes'),
    status: varchar('status', { length: 16 }).notNull().default('open'),
    note: text('note'),
    correctedAt: timestamp('corrected_at', { withTimezone: true }),
    correctedBy: varchar('corrected_by', { length: ULID_LENGTH }),
    correctionReason: text('correction_reason'),
    correctionCount: integer('correction_count').notNull().default(0),
    /** Captured on the FIRST correction only, so the punch as originally
     *  recorded survives any number of later corrections. */
    originalClockInAt: timestamp('original_clock_in_at', { withTimezone: true }),
    originalClockOutAt: timestamp('original_clock_out_at', { withTimezone: true }),
  },
  (t) => ({
    /* The "one open shift per technician" rule, enforced by the index so two
     * simultaneous clock-ins cannot both win. */
    oneOpen: uniqueIndex('time_clock_entries_one_open_idx')
      .on(t.orgId, t.technicianId)
      .where(sql`${t.status} in ('open','on_break') and ${t.deletedAt} is null`),
    byOrg: index('time_clock_entries_org_idx').on(t.orgId, t.branchId, t.workDate),
    byTech: index('time_clock_entries_tech_idx').on(t.orgId, t.technicianId, t.clockInAt),
    byUser: index('time_clock_entries_user_idx').on(t.orgId, t.userId),
  }),
)

/** The org's attendance policy: every business number the attendance summary
 *  uses. No row means `TIME_CLOCK_POLICY_DEFAULTS` (packages/contract) apply
 *  and the API reports `configured: false`. Lateness and overtime stay
 *  uncomputed until `shiftStartMinute` / `standardDayMinutes` are set — no
 *  labour-law figure is hardcoded. Org-level only (`branch_id IS NULL` CHECK). */
export const timeClockPolicies = pgTable(
  'time_clock_policies',
  {
    ...tenant,
    timeZone: varchar('time_zone', { length: 64 }).notNull().default('Asia/Riyadh'),
    /** 0 = Sunday … 6 = Saturday. */
    weekStartsOn: smallint('week_starts_on').notNull().default(0),
    shiftStartMinute: integer('shift_start_minute'),
    lateGraceMinutes: integer('late_grace_minutes').notNull().default(0),
    standardDayMinutes: integer('standard_day_minutes'),
    paidBreaks: boolean('paid_breaks').notNull().default(false),
    /** An open shift older than this is flagged "needs correction" — never
     *  auto-closed, which would invent a clock-out time. */
    maxShiftMinutes: integer('max_shift_minutes').notNull().default(960),
  },
  (t) => ({
    perOrg: uniqueIndex('time_clock_policies_org_idx').on(t.orgId).where(sql`${t.deletedAt} is null`),
  }),
)

/** The fields a technician maintains about themselves — a phone and an
 *  emergency contact, nothing else. The whitelist in
 *  `technicianProfileSelfUpdate` is the security boundary; name, specialty and
 *  rating stay on `technicians`. Same migration-only FK to technicians. */
export const technicianProfiles = pgTable(
  'technician_profiles',
  {
    ...tenant,
    technicianId: varchar('technician_id', { length: ULID_LENGTH }).notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    phone: varchar('phone', { length: 32 }),
    emergencyContactName: varchar('emergency_contact_name', { length: 200 }),
    emergencyContactPhone: varchar('emergency_contact_phone', { length: 32 }),
  },
  (t) => ({
    perTech: uniqueIndex('technician_profiles_org_technician_idx')
      .on(t.orgId, t.technicianId)
      .where(sql`${t.deletedAt} is null`),
    byUser: index('technician_profiles_user_idx').on(t.orgId, t.userId),
  }),
)

/* ── end pack T ── */
/* ── BLK-013 pack U: staff scheduling & reviews ── */

/** One shift on the roster (`drizzle/0040_staff_scheduling_reviews.sql`).
 *
 *  `workDate` plus `startMinute`/`endMinute`, minutes from that day's midnight;
 *  an overnight shift carries `endMinute` past 1440 (at most 24 hours after its
 *  start). Two shifts for one employee may touch but never overlap — the writer
 *  checks it under the caller's RLS and names the clash, and the migration's
 *  `EXCLUDE USING gist` constraint (`staff_schedules_no_overlap`) holds it across
 *  branches the caller cannot see.
 *
 *  Lives only in SQL, deliberately: the exclusion constraint, the CHECKs
 *  (`branch_required`, `start_in_day`, `end_after_start`, `published_at`), the
 *  two generated `starts_at`/`ends_at` columns the exclusion ranges over (never
 *  written, so never declared here — an insert through Drizzle leaves them to
 *  the database), and the `r_published` policy that hides draft shifts from the
 *  `own`/`assigned` scopes. `branchId` is required and set by the writer from
 *  the employee's branch. Gated on `technicians`. */
export const staffSchedules = pgTable(
  'staff_schedules',
  {
    ...tenant,
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    workDate: date('work_date').notNull(),
    startMinute: integer('start_minute').notNull(),
    endMinute: integer('end_minute').notNull(),
    roleLabel: varchar('role_label', { length: 80 }),
    bay: varchar('bay', { length: 32 }),
    published: boolean('published').notNull().default(false),
    /** Derived from `published` by the writer; the CHECK keeps them in step. */
    publishedAt: timestamp('published_at', { withTimezone: true }),
    publishedBy: varchar('published_by', { length: ULID_LENGTH }),
    notes: text('notes'),
  },
  (t) => ({
    byDay: index('staff_schedules_org_day_idx').on(t.orgId, t.branchId, t.workDate),
    byEmployee: index('staff_schedules_employee_idx').on(t.orgId, t.employeeId, t.workDate),
  }),
)

/** What a performance review rates — organisation configuration, not a list in
 *  the source. `code` is the jsonb key a rating is stored under
 *  (`^[A-Z][A-Z0-9_]{0,23}$`, a CHECK in SQL). Retired with `active = false`
 *  rather than deleted, which is why the code index is not partial. Org-wide:
 *  the writer stores `branchId` NULL. Gated on `hr`. */
export const performanceCriteria = pgTable(
  'performance_criteria',
  {
    ...tenant,
    code: varchar('code', { length: 24 }).notNull(),
    label: varchar('label', { length: 120 }).notNull(),
    labelAr: varchar('label_ar', { length: 120 }),
    description: text('description'),
    sort: integer('sort').notNull().default(0),
    active: boolean('active').notNull().default(true),
  },
  (t) => ({
    codePerOrg: uniqueIndex('performance_criteria_org_code_idx').on(t.orgId, t.code),
  }),
)

/** One review of one employee for one period.
 *
 *  `ratings` is `{criterionCode: 1..5}`; the SQL function
 *  `performance_ratings_valid` backs a CHECK that every value is an integer from
 *  1 to 5. `status` is draft → submitted → acknowledged, moved only by the two
 *  actions in `routes/performance-reviews.ts`. `employeeUserId` copies the
 *  employee's login and is what the self-review CHECK and the
 *  `r_subject_draft` policy (nobody reads a draft about themselves) compare;
 *  the `employees_user_link_to_reviews` trigger (drizzle/0040) re-copies it
 *  onto open reviews whenever `employees.user_id` changes.
 *  Both the CHECKs and that policy live only in SQL. Gated on `performance`. */
export const performanceReviews = pgTable(
  'performance_reviews',
  {
    ...tenant,
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    employeeUserId: varchar('employee_user_id', { length: ULID_LENGTH }),
    reviewerId: varchar('reviewer_id', { length: ULID_LENGTH }).notNull(),
    reviewerName: varchar('reviewer_name', { length: 200 }).notNull(),
    periodStart: date('period_start').notNull(),
    periodEnd: date('period_end').notNull(),
    ratings: jsonb('ratings').$type<Record<string, number>>().notNull().default({}),
    comments: text('comments'),
    employeeComment: text('employee_comment'),
    /** `draft` · `submitted` · `acknowledged`. */
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }),
  },
  (t) => ({
    oncePerPeriod: uniqueIndex('performance_reviews_once_per_period_idx')
      .on(t.orgId, t.employeeId, t.periodStart, t.periodEnd)
      .where(sql`${t.deletedAt} is null`),
    byOrg: index('performance_reviews_org_idx').on(t.orgId, t.branchId, t.status),
    bySubject: index('performance_reviews_subject_idx').on(t.orgId, t.employeeUserId),
  }),
)

/* ── end pack U ── */
