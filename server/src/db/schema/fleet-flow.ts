import { boolean, date, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { ULID_LENGTH, money } from './_columns'
import { tenant } from './_tenant'

/* ── Fleet payer flow C5 (`drizzle/0232`–`0235`). ── */

/** A fleet's request to service one of its vehicles (F1), REQ-YYYY-NNNN.
 *  Cancellable until the vehicle is checked in. */
export const fleetServiceRequests = pgTable(
  'fleet_service_requests',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    serviceType: varchar('service_type', { length: 16 }).notNull(),
    complaint: text('complaint').notNull(),
    preferredDate: date('preferred_date').notNull(),
    poNumber: varchar('po_number', { length: 40 }),
    driverName: varchar('driver_name', { length: 120 }).notNull(),
    /** `requested` · `checked_in` · `cancelled` (CHECKed, forward only). */
    status: varchar('status', { length: 16 }).notNull().default('requested'),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    cancelReason: varchar('cancel_reason', { length: 500 }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('fleet_service_requests_org_code_idx').on(t.orgId, t.code),
    byFleet: index('fleet_service_requests_fleet_idx').on(t.orgId, t.fleetId, t.status),
  }),
)

/** The fleet facts of one job card (G1): the check-in record and, for a
 *  plate that arrived with no request, the fleet's walk-in answer. */
export const fleetJobDetails = pgTable(
  'fleet_job_details',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    serviceRequestId: varchar('service_request_id', { length: ULID_LENGTH }),
    poNumber: varchar('po_number', { length: 40 }),
    odometerKm: integer('odometer_km').notNull(),
    fuelLevel: varchar('fuel_level', { length: 16 }).notNull(),
    dropOffDriverName: varchar('drop_off_driver_name', { length: 120 }).notNull(),
    dropOffDriverIdLast4: varchar('drop_off_driver_id_last4', { length: 4 }).notNull(),
    vin: varchar('vin', { length: 17 }),
    /** `[{ slot, mediaId }]`, all six slots. */
    photos: jsonb('photos').notNull().default([]),
    /** `awaiting_fleet_confirmation` · `confirmed` · `declined`; null when the
     *  car came on a request. */
    walkInStatus: varchar('walk_in_status', { length: 32 }),
    walkInDecidedBy: varchar('walk_in_decided_by', { length: ULID_LENGTH }),
    walkInDecidedAt: timestamp('walk_in_decided_at', { withTimezone: true }),
    walkInNote: varchar('walk_in_note', { length: 1000 }),
  },
  (t) => ({
    onePerJob: uniqueIndex('fleet_job_details_job_idx').on(t.orgId, t.jobCardId),
    byFleet: index('fleet_job_details_fleet_idx').on(t.orgId, t.fleetId),
  }),
)

/** Reception asks finance to release a blocked fleet vehicle once (G4/X1),
 *  RLO-YYYY-NNNN. Status moves forward only: pending → approved | declined,
 *  approved → used (by the gate pass it unblocks). Never deleted. */
export const fleetReleaseOverrides = pgTable(
  'fleet_release_overrides',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    invoiceTotalHalalas: money('invoice_total_halalas').notNull(),
    overLimitHalalas: money('over_limit_halalas').notNull(),
    overdueDays: integer('overdue_days'),
    onHold: boolean('on_hold').notNull(),
    reason: varchar('reason', { length: 1000 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    requestedBy: varchar('requested_by', { length: ULID_LENGTH }).notNull(),
    requestedAt: timestamp('requested_at', { withTimezone: true }).notNull().defaultNow(),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decisionNote: varchar('decision_note', { length: 1000 }),
    usedAt: timestamp('used_at', { withTimezone: true }),
    gatePassId: varchar('gate_pass_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('fleet_release_overrides_org_code_idx').on(t.orgId, t.code),
    byJob: index('fleet_release_overrides_job_idx').on(t.orgId, t.jobCardId, t.status),
  }),
)

/** Every collector check at the desk (#15). Append-only. */
export const fleetPickupChecks = pgTable(
  'fleet_pickup_checks',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    collectorName: varchar('collector_name', { length: 120 }).notNull(),
    collectorIdLast4: varchar('collector_id_last4', { length: 4 }).notNull(),
    codeMatches: boolean('code_matches').notNull(),
    differentDriver: boolean('different_driver').notNull(),
  },
  (t) => ({
    byJob: index('fleet_pickup_checks_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** What the fleet was told, and when — the "fleet notified" record (a wrong
 *  pickup code, a walk-in awaiting confirmation, a supplement reminder).
 *  Append-only; the portal reads it. */
export const fleetEvents = pgTable(
  'fleet_events',
  {
    ...tenant,
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    /** `walk_in_arrived` · `pickup_code_wrong` · `supplement_reminder` ·
     *  `released` · `statement_issued` (CHECKed). */
    kind: varchar('kind', { length: 40 }).notNull(),
    messageEn: text('message_en').notNull(),
    messageAr: text('message_ar').notNull(),
  },
  (t) => ({
    byFleet: index('fleet_events_fleet_idx').on(t.orgId, t.fleetId, t.createdAt),
  }),
)

/** A fleet's monthly statement (F3), STM-YYYY-NNNN: the figures as issued.
 *  Append-only; one per fleet and month. */
export const fleetStatements = pgTable(
  'fleet_statements',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    partnerId: varchar('partner_id', { length: ULID_LENGTH }).notNull(),
    month: varchar('month', { length: 7 }).notNull(),
    periodStart: date('period_start').notNull(),
    periodEnd: date('period_end').notNull(),
    issuedAt: timestamp('issued_at', { withTimezone: true }).notNull().defaultNow(),
    dueDate: date('due_date').notNull(),
    openingHalalas: money('opening_halalas').notNull(),
    invoicedCount: integer('invoiced_count').notNull(),
    invoicedHalalas: money('invoiced_halalas').notNull(),
    creditCount: integer('credit_count').notNull(),
    creditHalalas: money('credit_halalas').notNull(),
    paymentsHalalas: money('payments_halalas').notNull(),
    balanceDueHalalas: money('balance_due_halalas').notNull(),
    /** The invoices the statement lists, as issued. */
    invoiceIds: jsonb('invoice_ids').notNull().default([]),
  },
  (t) => ({
    codePerOrg: uniqueIndex('fleet_statements_org_code_idx').on(t.orgId, t.code),
    onePerMonth: uniqueIndex('fleet_statements_fleet_month_idx').on(t.orgId, t.fleetId, t.month),
  }),
)

/** The fleet says it paid (F3); finance allocates it against the bank or
 *  rejects it (X1). Status moves forward only. */
export const fleetPaymentNotices = pgTable(
  'fleet_payment_notices',
  {
    ...tenant,
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    statementId: varchar('statement_id', { length: ULID_LENGTH }).notNull(),
    amountMode: varchar('amount_mode', { length: 16 }).notNull(),
    amountHalalas: money('amount_halalas').notNull(),
    method: varchar('method', { length: 16 }).notNull(),
    reference: varchar('reference', { length: 60 }).notNull(),
    receiptMediaId: varchar('receipt_media_id', { length: ULID_LENGTH }),
    status: varchar('status', { length: 16 }).notNull().default('submitted'),
    paymentId: varchar('payment_id', { length: ULID_LENGTH }),
    rejectionReason: varchar('rejection_reason', { length: 500 }),
    handledBy: varchar('handled_by', { length: ULID_LENGTH }),
    handledAt: timestamp('handled_at', { withTimezone: true }),
  },
  (t) => ({
    byFleet: index('fleet_payment_notices_fleet_idx').on(t.orgId, t.fleetId, t.status),
  }),
)
