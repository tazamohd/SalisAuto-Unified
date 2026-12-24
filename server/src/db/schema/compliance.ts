/** Compliance registers: obligations, nonconformities, waste, safety
 *  incidents and calibration. */
import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
  foreignKey,
} from 'drizzle-orm/pg-core'
import { money, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { jobCards } from './jobs'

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
    /** ADR-009 Tier 2 (`drizzle/0189`): whose car the defect is on.
     *  A single-column key until `0189`. */
    jobCard: foreignKey({
      name: 'quality_nonconformities_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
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
