/** Workshop jobs: services, job cards, holds and line progress, canned and
 *  declined jobs, inspections, quality control, delivery and gate passes, job
 *  moves, part requests and assignment offers. */
import type { ArrivalCondition } from '@salis/contract'
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { money, quantity, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { customers, vehicles } from './customers-vehicles'
import { estimateLines, estimates } from './estimates-approvals'
import { parts } from './inventory'
import { partners } from './accounting'
import { serviceBays } from './workshop-floor'

export const services = pgTable('services', {
  ...tenant,
  icon: varchar('icon', { length: 64 }).notNull(),
  label: varchar('label', { length: 120 }).notNull(),
  labelAr: varchar('label_ar', { length: 120 }),
  /** How long it takes and what it costs before VAT (0204). Null: not said,
   *  which the booking page shows as unknown, never as zero. */
  durationMins: integer('duration_mins'),
  priceHalalas: money('price_halalas'),
}, (t) => ({
  orgScopedId: uniqueIndex('services_org_id_key').on(t.orgId, t.id),
  durationRange: check('services_duration_range', sql`${t.durationMins} between 5 and 1440`),
  priceNonNegative: check('services_price_non_negative', sql`${t.priceHalalas} >= 0`),
}))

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
    /** The label's parts (0052): brand, series, model and model year, so a
     *  report groups by brand or year without parsing `vehicle_label`. Null on
     *  a card opened before they were recorded, or by a caller that only had
     *  the label (the appointment hand-off). Year and odometer are bounded by
     *  CHECKs in 0052. */
    vehicleBrand: varchar('vehicle_brand', { length: 60 }),
    vehicleSeries: varchar('vehicle_series', { length: 80 }),
    vehicleModel: varchar('vehicle_model', { length: 60 }),
    vehicleYear: integer('vehicle_year'),
    /** The odometer at check-in, whole kilometres. Distinct from the vehicle
     *  record's `mileage_km`, which is the car's latest known reading. */
    odometerKm: integer('odometer_km'),
    service: varchar('service', { length: 32 }).notNull(),
    status: varchar('status', { length: 24 }).notNull().default('pending'),
    stage: varchar('stage', { length: 24 }).notNull().default('checkin'),
    priority: varchar('priority', { length: 16 }).notNull().default('medium'),
    /** The `own`/`assigned` data scope keys off this column. */
    assignedTechId: varchar('assigned_tech_id', { length: ULID_LENGTH }),
    complaint: text('complaint'),
    /* ── Check-in intake (0173) ─────────────────────────────────────────────
     * The structured half of completing a check-in (`checkin → inspection`),
     * which until now travelled only as the transition's free-text reason.
     * Each is null until a check-in records it: a blank is never stored as a
     * zero or an empty list, so "not read" and "read as empty" stay apart.
     * Written by `POST /jobs/:id/transition` alone, in the same transaction
     * as the stage move and the odometer reading (`odometer.ts`). */
    /** The fuel level on arrival, in eighths of a tank — the unit
     *  `vehicles.fuel_eighths` and the loaner register use (CHECK 0..8). */
    fuelEighths: integer('fuel_eighths'),
    /** The personal belongings left in the car, by the contract's stable keys
     *  (`CHECK_IN_BELONGINGS`; a CHECK holds the set). */
    belongings: text('belongings').array(),
    /** The service packages the customer accepted at the counter, by name. */
    addOnsAccepted: text('addons_accepted').array(),
    /** The customer's own words about the problem, as typed at the counter.
     *  Beside `complaint` (what the booking said), never over it. */
    reportedIssues: text('reported_issues'),
    /** When the customer was told the car will be ready (0198). A person's
     *  promise, first given at check-in and changed through the generic PATCH;
     *  never `etaAt`, which the job timer computes. Null: nothing promised. */
    promisedAt: timestamp('promised_at', { withTimezone: true }),
    /* ── end check-in intake ── */
    qcPassedBy: varchar('qc_passed_by', { length: ULID_LENGTH }),
    /** The appointment this job card was opened from, when it came from one
     *  (DF-007). A partial unique index makes one appointment produce at most
     *  one live job card. Null for a car that arrived at the counter. */
    appointmentId: varchar('appointment_id', { length: ULID_LENGTH }),
    /** The instant the booking behind this card was due to start, applied in
     *  the organization's own time zone when the card was opened from it
     *  (0120). Null for a car that arrived at the counter.
     *
     *  It lives on the card, rather than being read back from `appointments`,
     *  because the late-arrival rule must not depend on whether the reader's
     *  row scope can see the booking — `appointments` carries `r_own`, so a
     *  technician sees the card and not the slot. See 0120. */
    bookedStartAt: timestamp('booked_start_at', { withTimezone: true }),
    /** The service bay the car is in (BLK-013 wave 2 · pack AC). Set through
     *  `PUT /jobs/:id/bay`, never the generic PATCH. A bay's occupancy is read
     *  from this column on a job in a live stage — see `service_bays`. */
    bayId: varchar('bay_id', { length: ULID_LENGTH }),
    /* ── CC-02: expected duration, and the comeback link ──────────────────
     *
     * `expectedMinutes` is how long the work was expected to take, set by
     * whoever assigned the job (`POST /jobs/:id/assign`). It is the numerator
     * of the efficiency KPI, whose denominator is CC-01's net timer minutes —
     * which is why the figure could not exist before 0094. Null on a card
     * assigned before the garage started setting durations, and the KPI is
     * withheld for that technician rather than reported as 0.
     *
     * `expectedSource` records where the number came from (`manual`,
     * `standard` from a canned job's standard time, `suggested` from the
     * garage's own median net time). Two identical integers mean different
     * things, and only this column tells them apart when the efficiency
     * figure is later disputed. CHECKs in 0118 keep the three expected_*
     * columns from disagreeing: a minute count with no source, or a source
     * with no minute count, is refused by the database.
     *
     * `redoesJobCardId` is the comeback link — this job card redoes that one.
     * It is what the rework and quality KPIs count, and it points at
     * `job_cards` itself (FK in 0118, never itself per a CHECK). A comeback
     * counts against the technician of the *original* job, which is the only
     * attribution that answers "did the work hold?". */
    expectedMinutes: integer('expected_minutes'),
    expectedSource: varchar('expected_source', { length: 16 }),
    expectedSetBy: varchar('expected_set_by', { length: ULID_LENGTH }),
    expectedSetAt: timestamp('expected_set_at', { withTimezone: true }),
    redoesJobCardId: varchar('redoes_job_card_id', { length: ULID_LENGTH }),
    /** CC-08: the live finish estimate, kept by the job-timer routes
     *  (`notifications/service-moves.ts`). Null when it cannot be stated. */
    etaAt: timestamp('eta_at', { withTimezone: true }),
    /** CC-08: true while every live timer on the job is paused. */
    etaPaused: boolean('eta_paused').notNull().default(false),
    /** When the card entered its current stage (0186). Written by
     *  `moveJobStage` alone, in the statement that moves the stage; a new card
     *  takes the default, the moment it opened at check-in. */
    stageEnteredAt: timestamp('stage_entered_at', { withTimezone: true }).notNull().defaultNow(),
    /** When managers were told this stay at this stage is stuck (0186). Null
     *  until then, and cleared by every stage move, so each stay is escalated
     *  at most once. Written by the stuck-job worker (`jobs/stuck-jobs.ts`). */
    stageEscalatedAt: timestamp('stage_escalated_at', { withTimezone: true }),
    /* ── Job core C1 (`drizzle/0228`): who pays for this job ──────────────
     * `retail` is the customer at the counter; `fleet` and `insurance` name
     * the partner who pays (a CHECK keeps the two in step). Set through
     * `PUT /jobs/:id/payer`. `awaitingFleetConfirmation` is true while a fleet
     * payer has a sent version it has not decided. */
    payerType: varchar('payer_type', { length: 16 }).notNull().default('retail'),
    payerPartnerId: varchar('payer_partner_id', { length: ULID_LENGTH }),
    awaitingFleetConfirmation: boolean('awaiting_fleet_confirmation').notNull().default(false),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `bay_id`. */
    bay: foreignKey({
      name: 'job_cards_bay_fk',
      columns: [t.orgId, t.bayId],
      foreignColumns: [serviceBays.orgId, serviceBays.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `redoes_job_card_id`. */
    redoesJobCard: foreignKey({
      name: 'job_cards_redoes_job_card_fk',
      columns: [t.orgId, t.redoesJobCardId],
      foreignColumns: [t.orgId, t.id],
    }).onDelete('restrict'),
    /* A legal composite FK target for the diagnostic rows that name a card
     * (0174), the same `(org_id, id)` key users, vehicles and customers carry.
     * `id` is already the primary key, so this enforces nothing new. */
    orgScopedId: uniqueIndex('job_cards_org_id_key').on(t.orgId, t.id),
    codePerOrg: uniqueIndex('job_cards_org_code_idx').on(t.orgId, t.code),
    payerPartner: foreignKey({
      name: 'job_cards_payer_partner_fk',
      columns: [t.orgId, t.payerPartnerId],
      foreignColumns: [partners.orgId, partners.id],
    }).onDelete('restrict'),
    byOrg: index('job_cards_org_idx').on(t.orgId, t.branchId, t.status),
    byTech: index('job_cards_tech_idx').on(t.orgId, t.assignedTechId),
    byAppointment: index('job_cards_appointment_idx').on(t.orgId, t.appointmentId),
    /** A customer's latest live card, read by 0221's triggers while they hold
     *  the customer's row. */
    byCustomerVisit: index('job_cards_customer_visit_idx')
      .on(t.orgId, t.customerId, t.createdAt)
      .where(sql`${t.deletedAt} is null and ${t.customerId} is not null`),
    /** The stuck-job worker's read (0186): live cards still waiting for an
     *  escalation, by how long they have been at their stage. */
    byStageClock: index('job_cards_stage_clock_idx')
      .on(t.orgId, t.stageEnteredAt)
      .where(sql`${t.deletedAt} is null and ${t.stage} <> 'closed' and ${t.stageEscalatedAt} is null`),
    /** The rework KPI reads comebacks by the job they redo, so the lookup is
     *  by the target and not by the comeback. Partial: almost no job card is a
     *  comeback. */
    byRedoes: index('job_cards_redoes_idx')
      .on(t.orgId, t.redoesJobCardId)
      .where(sql`${t.redoesJobCardId} is not null`),
    /* ADR-009 Tier 2 (`drizzle/0138`): whose car is on the ramp — both links
     *  same-tenant by construction. */
    customer: foreignKey({
      name: 'job_cards_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    vehicle: foreignKey({
      name: 'job_cards_vehicle_fk',
      columns: [t.orgId, t.vehicleId],
      foreignColumns: [vehicles.orgId, vehicles.id],
    }).onDelete('restrict'),
  }),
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
    /* ADR-009 Tier 1 (`drizzle/0137`): the declined value is taken from the
     *  estimate the customer said no to. */
    estimate: foreignKey({
      name: 'declined_jobs_estimate_fk',
      columns: [t.orgId, t.estimateId],
      foreignColumns: [estimates.orgId, estimates.id],
    }).onDelete('restrict'),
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
    /** The DVHC ladder: ok, monitor, attention, urgent, unsafe. Or `na`: the
     *  point does not apply to this vehicle, and then the row carries no
     *  reading, price or review (CHECK in `drizzle/0202`). */
    severity: varchar('severity', { length: 16 }).notNull().default('ok'),
    internalNote: text('internal_note'),
    customerNote: text('customer_note'),
    /** The estimate line this finding was priced onto, once one exists. */
    estimateLineId: varchar('estimate_line_id', { length: ULID_LENGTH }),
    recordedBy: varchar('recorded_by', { length: ULID_LENGTH }),
    /** GL-06 review flow — `INSPECTION_FINDING_REVIEW_TRANSITIONS` in the
     *  contract. Each stage stamps its own actor and time; the CHECKs in
     *  `drizzle/0137_inspection_finding_review.sql` refuse a state whose
     *  earlier stamps are missing, and RLS shows a customer only the
     *  advisor-released states. */
    reviewStatus: varchar('review_status', { length: 24 }).notNull().default('recorded'),
    checkRequestedBy: varchar('check_requested_by', { length: ULID_LENGTH }),
    checkRequestedAt: timestamp('check_requested_at', { withTimezone: true }),
    checkRequestNote: text('check_request_note'),
    supervisorDecidedBy: varchar('supervisor_decided_by', { length: ULID_LENGTH }),
    supervisorDecidedAt: timestamp('supervisor_decided_at', { withTimezone: true }),
    supervisorNote: text('supervisor_note'),
    advisorReleasedBy: varchar('advisor_released_by', { length: ULID_LENGTH }),
    advisorReleasedAt: timestamp('advisor_released_at', { withTimezone: true }),
    /** The advisor's price for the work, as put on the estimate line. */
    customerPriceHalalas: money('customer_price_halalas'),
    /** Null when the answer came through the public approval link, which has
     *  no signed-in user; `customerDecisionSource` says which path it was. */
    customerDecidedBy: varchar('customer_decided_by', { length: ULID_LENGTH }),
    customerDecidedAt: timestamp('customer_decided_at', { withTimezone: true }),
    customerDecisionSource: varchar('customer_decision_source', { length: 16 }),
    /** FIX-008 · what was measured at this point, as `{ key, hundredths }`
     *  (`inspectionMeasurements` in the contract). Empty is "not measured". */
    measurements: jsonb('measurements').notNull().default(sql`'[]'::jsonb`),
  },
  (t) => ({
    byJob: index('inspection_findings_job_idx').on(t.orgId, t.jobCardId),
    /* The supervisor and advisor queues filter on the stage. */
    byReview: index('inspection_findings_review_idx').on(t.orgId, t.reviewStatus),
    byEstimateLine: index('inspection_findings_estimate_line_idx').on(t.orgId, t.estimateLineId),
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

/** The customer's signature on the car's condition at arrival (0199). One live
 *  row per job card, written with the check-in transition and never changed:
 *  `condition` is what the card said when it was signed. `signatureSvgPath` is
 *  null only once the customer's personal data has been erased. */
export const arrivalSignoffs = pgTable(
  'arrival_signoffs',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    signedByName: varchar('signed_by_name', { length: 200 }).notNull(),
    signatureSvgPath: text('signature_svg_path'),
    agreedAt: timestamp('agreed_at', { withTimezone: true }).notNull(),
    condition: jsonb('condition').$type<ArrivalCondition>().notNull(),
  },
  (t) => ({
    onePerJob: uniqueIndex('arrival_signoffs_job_idx').on(t.orgId, t.jobCardId).where(sql`${t.deletedAt} is null`),
    jobCard: foreignKey({
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
      name: 'arrival_signoffs_job_card_fk',
    }).onDelete('restrict'),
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
    /** The handover checks by key (the contract's `deliverySignoffChecklist`),
     *  filled in once the advisor has walked them. Older rows also carry
     *  `documentsReady`/`invoiceAttached`/`cleaned`/`qualityCheck`. */
    checklist: jsonb('checklist').notNull().default(sql`'{}'::jsonb`),
    odometerOut: integer('odometer_out'),
    /** Null once the signature is erased (0200). */
    storageKey: varchar('storage_key', { length: 255 }),
    /** An erased image still to be deleted from storage; cleared when it is
     *  gone (`retention/erased-files.ts`). */
    signaturePurgeKey: varchar('signature_purge_key', { length: 255 }),
    /** An image a retention policy archived: kept, no longer served. */
    signatureArchiveKey: varchar('signature_archive_key', { length: 255 }),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
  },
  (t) => ({
    byJob: index('delivery_signoffs_job_idx').on(t.orgId, t.jobCardId),
    purge: index('delivery_signoffs_purge_idx').on(t.orgId).where(sql`${t.signaturePurgeKey} is not null`),
    oneKeyCheck: check(
      'delivery_signoffs_one_key_check',
      sql`num_nonnulls(${t.storageKey}, ${t.signaturePurgeKey}, ${t.signatureArchiveKey}) <= 1`,
    ),
  }),
)

/** A gate pass — the one-time permission for a vehicle to leave the yard
 *  (MM-09).
 *
 *  The delivery sign-off says the customer took the keys; this says when the
 *  car actually crossed the gate. The advisor issues a pass at the delivery
 *  desk, the customer shows the code, and the guard's scan marks the vehicle
 *  out — which spends the pass. `status` therefore only ever moves
 *  `issued → used`, and the route that moves it is the only route that can.
 *
 *  `code` is stored in the clear, unlike `approval_links.token_hash`: a pass
 *  has to be re-readable at the desk (the customer lost their phone, the
 *  printer jammed), and the code is not a secret the customer must not have —
 *  it is the thing they show the guard. The single-use guarantee comes from
 *  the status transition, not from the code's secrecy. */
export const gatePasses = pgTable(
  'gate_passes',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    /** What the customer shows and the guard scans. */
    code: varchar('code', { length: 64 }).notNull(),
    /** `issued` — printed, not yet spent. `used` — the vehicle has left. */
    status: varchar('status', { length: 16 }).notNull().default('issued'),
    /** When the pass stops being spendable. */
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    /** When the vehicle left the yard — null until the pass is spent. */
    usedAt: timestamp('used_at', { withTimezone: true }),
    /** The guard who let the vehicle out. */
    usedBy: varchar('used_by', { length: ULID_LENGTH }),
    /** Denormalised from the job card at issue time, so the guard's list names
     *  the vehicle and its customer without a join per row. */
    vehicleLabel: varchar('vehicle_label', { length: 200 }),
    customerName: varchar('customer_name', { length: 200 }),
    jobCardCode: varchar('job_card_code', { length: 64 }),
  },
  (t) => ({
    byJob: index('gate_passes_job_idx').on(t.orgId, t.jobCardId),
    byCode: uniqueIndex('gate_passes_code_idx').on(t.orgId, t.code),
  }),
)

/** A job waiting on parts, or on an approval no other row holds (CC-10).
 *
 *  Recorded, not derived: no table ties a job card to the parts it needs — a
 *  purchase order names a supplier, not a job — so the supervisor says so, with
 *  the person chasing it. A job waiting on its own `sent` estimate is derived by
 *  `GET /workshop/blocked-work` and never stored here. One open hold per job
 *  per reason (`job_holds_open_idx`); releasing one stamps `releasedAt`. */
export const jobHolds = pgTable(
  'job_holds',
  {
    ...tenant,
    /* The reference is the composite `(org_id, job_card_id)` key in the table
     *  config below: a single-column `.references()` cannot carry the tenant
     *  column, and declaring both would re-assert the shape `0189` removed. */
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    /** `parts` · `approval`. */
    reason: varchar('reason', { length: 16 }).notNull(),
    note: varchar('note', { length: 500 }),
    /** The staff user chasing it. */
    ownerUserId: varchar('owner_user_id', { length: ULID_LENGTH }),
    raisedAt: timestamp('raised_at', { withTimezone: true }).notNull().defaultNow(),
    releasedAt: timestamp('released_at', { withTimezone: true }),
    releasedBy: varchar('released_by', { length: ULID_LENGTH }),
    releaseNote: varchar('release_note', { length: 500 }),
  },
  (t) => ({
    /** ADR-009 Tier 2 (`drizzle/0189`): whose car is held.
     *  A single-column key until `0189`. */
    jobCard: foreignKey({
      name: 'job_holds_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    openPerReason: uniqueIndex('job_holds_open_idx')
      .on(t.orgId, t.jobCardId, t.reason)
      .where(sql`${t.releasedAt} is null and ${t.deletedAt} is null`),
    byJob: index('job_holds_job_idx').on(t.orgId, t.jobCardId),
    byOrg: index('job_holds_org_idx').on(t.orgId, t.branchId),
  }),
)

/** Which approved lines of work are done (workshop flow phase 4,
 *  `drizzle/0143`). One live row per estimate line; undo soft-deletes it, so
 *  who marked it done and when survives. The repair → qc gate (D-216) counts
 *  the approved lines with no live row here. */
export const jobLineProgress = pgTable(
  'job_line_progress',
  {
    ...tenant,
    /* The reference is the composite `(org_id, job_card_id)` key in the table
     *  config below: a single-column `.references()` cannot carry the tenant
     *  column, and declaring both would re-assert the shape `0189` removed. */
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    /* The reference is the composite key in the table config below: a
     *  single-column `.references()` cannot carry the tenant column, and
     *  declaring both would re-assert the shape `0190` removed. */
    estimateLineId: varchar('estimate_line_id', { length: ULID_LENGTH })
      .notNull()
      ,
    doneAt: timestamp('done_at', { withTimezone: true }).notNull().defaultNow(),
    doneBy: varchar('done_by', { length: ULID_LENGTH }).notNull(),
    note: varchar('note', { length: 500 }),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `estimate_line_id`. */
    estimateLine: foreignKey({
      name: 'job_line_progress_estimate_line_fk',
      columns: [t.orgId, t.estimateLineId],
      foreignColumns: [estimateLines.orgId, estimateLines.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose car's work is progressing.
     *  A single-column key until `0189`. */
    jobCard: foreignKey({
      name: 'job_line_progress_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    livePerLine: uniqueIndex('job_line_progress_live_idx')
      .on(t.orgId, t.estimateLineId)
      .where(sql`${t.deletedAt} is null`),
    byJob: index('job_line_progress_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** Notes staff write on a job card, at any stage (0201). Add-only, and never
 *  shown to a customer: RLS gives `self` and `external` no row. */
export const jobCardNotes = pgTable(
  'job_card_notes',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    authorId: varchar('author_id', { length: ULID_LENGTH }).notNull(),
    body: text('body').notNull(),
  },
  (t) => ({
    jobCard: foreignKey({
      name: 'job_card_notes_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    byJob: index('job_card_notes_job_idx').on(t.orgId, t.jobCardId, t.createdAt),
    bodyLength: check('job_card_notes_body_length', sql`char_length(btrim(${t.body})) between 1 and 2000`),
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
    /** Shown in the customer app's marketplace (BLK-013, `drizzle/0045`).
     *  Defaults to hidden; `r_self` lets a customer read only visible, active
     *  packages. */
    customerVisible: boolean('customer_visible').notNull().default(false),
    /* ── CC-02: the standard job time ─────────────────────────────────────
     *
     * `service` is which job-card service this package is the garage's
     * standard bundle for, and `standardMinutes` is the standard job time a
     * job card's expected duration prefills from. Both null on a package that
     * makes no such claim, which is most of them — this catalog is a priced
     * bundle first.
     *
     * The service is needed because `canned_jobs` carries no link to a job
     * card: `category` is free text an advisor types, and a prefill cannot be
     * resolved from it. 0118 adds a partial unique index so at most one
     * canned job per organization states the standard time for a given
     * service, which is what lets `GET /jobs/:id/expected-duration` return one
     * number instead of choosing between two. */
    service: varchar('service', { length: 32 }),
    standardMinutes: integer('standard_minutes'),
  },
  (t) => ({
    byOrg: index('canned_jobs_org_idx').on(t.orgId, t.branchId, t.active),
    /** One standard job time per service per organization. Partial on both
     *  columns: a package may tag a service without claiming to be the
     *  standard for it. */
    standardPerService: uniqueIndex('canned_jobs_standard_service_idx')
      .on(t.orgId, t.service)
      .where(sql`${t.service} is not null and ${t.standardMinutes} is not null and ${t.deletedAt} is null`),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `canned_job_lines`. */
    orgScopedId: uniqueIndex('canned_jobs_org_id_key').on(t.orgId, t.id),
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
    /* ADR-009 Tier 1 (`drizzle/0137`): a template's lines price every job
     *  opened from it. */
    cannedJob: foreignKey({
      name: 'canned_job_lines_canned_job_fk',
      columns: [t.orgId, t.cannedJobId],
      foreignColumns: [cannedJobs.orgId, cannedJobs.id],
    }).onDelete('restrict'),
  }),
)

/** Quality Control — final inspection process before vehicle delivery.
 *  One row per job card at QC stage, recording pass/fail and inspector. */
export const qualityControl = pgTable('quality_control', {
  ...tenant,
  jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
  status: varchar('status', { length: 32 }).notNull().default('pending'),
  passed: boolean('passed').notNull().default(false),
  inspectedBy: varchar('inspected_by', { length: ULID_LENGTH }),
  inspectedAt: timestamp('inspected_at', { withTimezone: true }),
  notes: text('notes'),
  /** What this attempt checked, as recorded: `[{ key, label, passed, note }]`
   *  (workshop flow phase 5, `drizzle/0144`). */
  checklist: jsonb('checklist').notNull().default(sql`'[]'::jsonb`),
  /** `pass` · `return`; null on rows from before 0144. */
  result: varchar('result', { length: 16 }),
  /** The road test (`drizzle/0205`): metres driven, and the odometer after.
   *  Null when none was recorded. */
  roadTestM: integer('road_test_m'),
  odometerAfterKm: integer('odometer_after_km'),
}, (t) => ({ byOrg: index('quality_control_org_idx').on(t.orgId, t.branchId) }))

/* ── CC-08: customer notification on every job move ── */

/** One customer-visible move on one job, recorded once (CC-08).
 *
 *  **The unique index is the "one notification per event" guarantee.**
 *  `(org_id, job_card_id, event, source_ref)` is unique, and `source_ref` names
 *  what caused the move (a pause id, the job itself for "started"), so a
 *  retried request or a second server cannot file the same move twice and a
 *  customer is never told a move twice. The inbox row (the in-app/push
 *  boundary) is filed in the same transaction as this row.
 *
 *  `external_outcome` is the honest result of the one SMS/WhatsApp attempt:
 *  `sent_mock` / `accepted` (a transport accepted it — never a delivery),
 *  `unavailable` (provider not configured), `opted_out`, `no_channel`
 *  (customer chose neither), `no_phone`, `failed`. Null until attempted. */
export const jobServiceMoves = pgTable(
  'job_service_moves',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    event: varchar('event', { length: 24 }).notNull(),
    sourceRef: varchar('source_ref', { length: 64 }).notNull(),
    notificationId: varchar('notification_id', { length: ULID_LENGTH }),
    externalChannel: varchar('external_channel', { length: 16 }),
    externalOutcome: varchar('external_outcome', { length: 16 }),
  },
  (t) => ({
    oncePerMove: uniqueIndex('job_service_moves_once_idx').on(t.orgId, t.jobCardId, t.event, t.sourceRef),
    byJob: index('job_service_moves_job_idx').on(t.orgId, t.jobCardId),
  }),
)
/* ── end CC-08 ── */

/* ── GL-05 · Technician part requests ── */

/** A technician's request for more parts on a job (`drizzle/0135`).
 *
 *  `requested → approved | declined`, then `approved → issued`. The approver
 *  holds a role the organization lists under D-096 and is never the
 *  requester (`job_part_requests_independent_chk`); the storekeeper issues the
 *  part through the inventory ledger, and `movement_id` is the
 *  `inventory_movements` row that issue wrote. No price column: a technician
 *  reads this table, and what a part costs is not theirs to see. */
export const jobPartRequests = pgTable(
  'job_part_requests',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    /** Denormalised from the job card at request time, never from the body. */
    jobCode: varchar('job_code', { length: 32 }).notNull(),
    vehicleLabel: varchar('vehicle_label', { length: 200 }),
    technicianName: varchar('technician_name', { length: 200 }).notNull(),
    requestedBy: varchar('requested_by', { length: ULID_LENGTH }).notNull(),
    description: varchar('description', { length: 200 }).notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    /** The catalogue part the technician picked (`drizzle/0218`). Null when
     *  they picked none, and on requests older than the column. */
    partId: varchar('part_id', { length: ULID_LENGTH }),
    qty: integer('qty').notNull(),
    reason: varchar('reason', { length: 500 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('requested'),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decisionNote: varchar('decision_note', { length: 500 }),
    issuedBy: varchar('issued_by', { length: ULID_LENGTH }),
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    issuedPartId: varchar('issued_part_id', { length: ULID_LENGTH }),
    issuedPartSku: varchar('issued_part_sku', { length: 64 }),
    movementId: varchar('movement_id', { length: ULID_LENGTH }),
    /* ── C4 spare parts flow (`drizzle/0229`). Set exactly when the line
     *  belongs to a `parts_requests` row; still no price column — the sale
     *  price and the pick live in `parts_line_prices`. ── */
    partsRequestId: varchar('parts_request_id', { length: ULID_LENGTH }),
    onHandAtRequest: integer('on_hand_at_request'),
    flowState: varchar('flow_state', { length: 24 }),
    /** Units held on the shelf for this line (`parts.reserved`). */
    reservedQty: integer('reserved_qty').notNull().default(0),
    purchaseOrderLineId: varchar('purchase_order_line_id', { length: ULID_LENGTH }),
    issueSource: varchar('issue_source', { length: 24 }),
    issuedToTechnicianId: varchar('issued_to_technician_id', { length: ULID_LENGTH }),
    /** The estimate line the approved part was written to (`drizzle/0231`):
     *  purchase and issue wait for that line's payer decision. */
    estimateLineId: varchar('estimate_line_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    /** ADR-009 Tier 2 (`drizzle/0189`): whose car's parts are requested.
     *  A single-column key until `0189`. */
    jobCard: foreignKey({
      name: 'job_part_requests_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    part: foreignKey({
      name: 'job_part_requests_part_fk',
      columns: [t.orgId, t.partId],
      foreignColumns: [parts.orgId, parts.id],
    }).onDelete('restrict'),
    byPart: index('job_part_requests_part_idx').on(t.orgId, t.partId).where(sql`${t.partId} is not null`),
    orgScopedId: uniqueIndex('job_part_requests_org_id_key').on(t.orgId, t.id),
    byEstimateLine: index('job_part_requests_estimate_line_idx').on(t.orgId, t.estimateLineId),
    byPartsRequest: index('job_part_requests_parts_request_idx').on(t.orgId, t.partsRequestId),
    byCode: uniqueIndex('job_part_requests_org_code_idx').on(t.orgId, t.code),
    byJob: index('job_part_requests_job_idx').on(t.orgId, t.jobCardId),
    byRequester: index('job_part_requests_requester_idx').on(t.orgId, t.requestedBy),
    open: index('job_part_requests_open_idx')
      .on(t.orgId, t.status)
      .where(sql`${t.status} in ('requested','approved') and ${t.deletedAt} is null`),
  }),
)
/* ── end GL-05 ── */

/* ── CC-03: the technician accepts, rejects or asks for a change (W9 · N20) ── */

/** One offer of one job card to one technician (`drizzle/0116`).
 *
 *  **Assigning is an offer, not a fact.** `POST /jobs/:id/assign` still writes
 *  `job_cards.assigned_tech_id` — the board, the `assigned` data scope and the
 *  technician's own job list all key off that column and none of them change —
 *  and it now also files a row here in `offered`. The technician answers it:
 *  `accepted`, `rejected`, or `change_requested` with what needs to change.
 *
 *  **Why a table and not two columns on `job_cards`.** The answer carries a
 *  reason, the assigner carries a reply, and both are the history of the job:
 *  "offered to Khalid, who could not take it because the lift was down, then
 *  offered to Omar" is three facts about three different moments. Columns on
 *  the card would hold only the latest, and the one before it is exactly what
 *  a supervisor asking "why is this car still here" needs.
 *
 *  **The live offer.** A partial unique index over `(org_id, job_card_id)`
 *  where `superseded_at IS NULL` makes exactly one offer current per job, so a
 *  reassignment cannot leave two offers racing to be answered. Reassigning
 *  stamps `superseded_at` on the outgoing offer rather than deleting it.
 *
 *  **A rejected job returns to the unassigned pool.** The respond route clears
 *  `job_cards.assigned_tech_id` in the same transaction as the rejection, so
 *  the pool is never a derived view that can disagree with the offer.
 *
 *  `user_id` is the technician's linked login, copied at offer time, and is
 *  what `r_own` in 0116 narrows the own/assigned scopes by — a technician sees
 *  the offers made to them and no one else's. It is nullable because
 *  `technicians.user_id` is: a technician with no login cannot be the one to
 *  answer, and the route says so instead of inventing an answer. */
export const jobAssignmentOffers = pgTable(
  'job_assignment_offers',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    /** The job's human code, copied so a notification and a list read without
     *  a join — the same snapshot `job_time_entries` keeps. */
    jobCode: varchar('job_code', { length: 32 }).notNull(),
    technicianId: varchar('technician_id', { length: ULID_LENGTH }).notNull(),
    technicianName: varchar('technician_name', { length: 200 }).notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }),
    /** `offered` · `accepted` · `rejected` · `change_requested`, moved only
     *  through `JOB_ASSIGNMENT_STATUS_TRANSITIONS`. */
    status: varchar('status', { length: 24 }).notNull().default('offered'),
    /** The technician's reason. Required by a CHECK for `rejected` and
     *  `change_requested`; null while the offer is unanswered. */
    reason: text('reason'),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
    /** The assigner's reply to a change request. Writing it re-offers the job,
     *  so `status` goes back to `offered` with the reply kept here. */
    answer: text('answer'),
    answeredAt: timestamp('answered_at', { withTimezone: true }),
    /** The user who made the offer — the one notified of the answer. */
    offeredBy: varchar('offered_by', { length: ULID_LENGTH }).notNull(),
    /** Set when a later offer replaces this one. Null is the live offer. */
    supersededAt: timestamp('superseded_at', { withTimezone: true }),
  },
  (t) => ({
    live: uniqueIndex('job_assignment_offers_live_idx')
      .on(t.orgId, t.jobCardId)
      .where(sql`${t.supersededAt} is null and ${t.deletedAt} is null`),
    byJob: index('job_assignment_offers_job_idx').on(t.orgId, t.jobCardId),
    byTech: index('job_assignment_offers_tech_idx').on(t.orgId, t.technicianId, t.status),
    byUser: index('job_assignment_offers_user_idx').on(t.orgId, t.userId),
    byOrg: index('job_assignment_offers_org_idx').on(t.orgId, t.branchId),
  }),
)
/* ── end CC-03 ── */
