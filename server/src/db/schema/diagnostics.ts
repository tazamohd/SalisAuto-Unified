/** Diagnostics and knowledge: OBD devices and readings, DTC codes, OEM
 *  tools, knowledge-base procedures and the diagnosis workspace. */
import { sql } from 'drizzle-orm'
import type { RepairGuideStep, RepairGuideValue } from '@salis/contract'
import {
  boolean,
  check,
  date,
  doublePrecision,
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
import { money, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { jobCards } from './jobs'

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
  /* ── BLK-013 wave 2 · pack AD ── OEM Software Subscriptions: the tool's
   * commercial terms (drizzle/0043). All nullable — null is "not recorded",
   * never zero. `expiresOn` above doubles as the renewal date. */
  seats: integer('seats'),
  seatsInUse: integer('seats_in_use'),
  annualCostHalalas: money('annual_cost_halalas'),
  subscriptionStatus: varchar('subscription_status', { length: 16 }),
})

export const kbProcedures = pgTable(
  'kb_procedures',
  {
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
    /** Its steps in order (0213). `steps` is the count, and the only fact a
     *  guide imported without step text has. */
    stepItems: jsonb('step_items').$type<RepairGuideStep[]>().notNull().default([]),
    warning: text('warning'),
    warningAr: text('warning_ar'),
    valueRows: jsonb('value_rows').$type<RepairGuideValue[]>().notNull().default([]),
    tools: text('tools'),
    toolsAr: text('tools_ar'),
    partNumber: varchar('part_number', { length: 64 }),
  },
  (t) => ({
    orgId: uniqueIndex('kb_procedures_org_id_id_idx').on(t.orgId, t.id),
    listsAreArrays: check(
      'kb_procedures_lists_are_arrays',
      sql`jsonb_typeof(${t.stepItems}) = 'array' and jsonb_typeof(${t.valueRows}) = 'array'`,
    ),
  }),
)

/** A step of a repair guide ticked on a job card (0213), in the words it had.
 *  `created_by` ticked it; taking it back sets `deleted_at`. */
export const jobGuideSteps = pgTable(
  'job_guide_steps',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    procedureId: varchar('procedure_id', { length: ULID_LENGTH }).notNull(),
    stepKey: varchar('step_key', { length: 26 }).notNull(),
    stepText: text('step_text').notNull(),
    stepTextAr: text('step_text_ar'),
  },
  (t) => ({
    jobCard: foreignKey({
      name: 'job_guide_steps_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    procedure: foreignKey({
      name: 'job_guide_steps_procedure_fk',
      columns: [t.orgId, t.procedureId],
      foreignColumns: [kbProcedures.orgId, kbProcedures.id],
    }).onDelete('restrict'),
    live: uniqueIndex('job_guide_steps_live_idx')
      .on(t.orgId, t.jobCardId, t.procedureId, t.stepKey)
      .where(sql`${t.deletedAt} is null`),
    byProcedure: index('job_guide_steps_procedure_idx').on(t.orgId, t.procedureId, t.createdAt),
  }),
)

/* ── Diagnostic report rows (0174) ───────────────────────────────────────────
 * Each of the five tables carries the job card it is a record of. Null on a
 * row from before the link existed: those rows are never back-filled, because
 * a diagnostic row's job cannot be recovered from a date, a description or a
 * name without guessing, and a guessed link would put one car's faults on
 * another's report. The composite foreign key is ADR-009 Tier 2 (the form
 * 0138/0142 gave the card's own links): the database refuses a row naming
 * another tenant's card whatever scope the writer runs under. */
const DIAG_JOB_CARD = {
  jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
}

export const diagStages = pgTable(
  'diag_stages',
  {
    ...tenant,
    ...DIAG_JOB_CARD,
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
  },
  (t) => ({
    jobCard: foreignKey({
      name: 'diag_stages_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    byJobCard: index('diag_stages_job_card_idx').on(t.orgId, t.jobCardId),
  }),
)

export const diagFindings = pgTable(
  'diag_findings',
  {
    ...tenant,
    ...DIAG_JOB_CARD,
    dtc: varchar('dtc', { length: 16 }),
    finding: varchar('finding', { length: 300 }).notNull(),
    findingAr: varchar('finding_ar', { length: 300 }),
    system: varchar('system', { length: 64 }),
    systemAr: varchar('system_ar', { length: 64 }),
    severity: varchar('severity', { length: 16 }),
    evidence: varchar('evidence', { length: 32 }),
  },
  (t) => ({
    jobCard: foreignKey({
      name: 'diag_findings_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    byJobCard: index('diag_findings_job_card_idx').on(t.orgId, t.jobCardId),
  }),
)

export const diagParts = pgTable(
  'diag_parts',
  {
    ...tenant,
    ...DIAG_JOB_CARD,
    partSku: varchar('part_sku', { length: 64 }).notNull(),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    qty: doublePrecision('qty').notNull().default(1),
    priceHalalas: money('price_halalas').notNull().default(0),
    stock: varchar('stock', { length: 16 }),
    eta: varchar('eta', { length: 32 }),
  },
  (t) => ({
    jobCard: foreignKey({
      name: 'diag_parts_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    byJobCard: index('diag_parts_job_card_idx').on(t.orgId, t.jobCardId),
  }),
)

export const diagLabour = pgTable(
  'diag_labour',
  {
    ...tenant,
    ...DIAG_JOB_CARD,
    task: varchar('task', { length: 300 }).notNull(),
    taskAr: varchar('task_ar', { length: 300 }),
    hours: doublePrecision('hours').notNull().default(0),
    rateHalalas: money('rate_halalas').notNull().default(0),
  },
  (t) => ({
    jobCard: foreignKey({
      name: 'diag_labour_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    byJobCard: index('diag_labour_job_card_idx').on(t.orgId, t.jobCardId),
  }),
)

export const diagCopies = pgTable(
  'diag_copies',
  {
    ...tenant,
    ...DIAG_JOB_CARD,
    recipient: varchar('recipient', { length: 120 }).notNull(),
    recipientAr: varchar('recipient_ar', { length: 120 }),
    icon: varchar('icon', { length: 64 }),
    atLabel: varchar('at_label', { length: 64 }),
    state: varchar('state', { length: 24 }),
  },
  (t) => ({
    jobCard: foreignKey({
      name: 'diag_copies_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    byJobCard: index('diag_copies_job_card_idx').on(t.orgId, t.jobCardId),
  }),
)
