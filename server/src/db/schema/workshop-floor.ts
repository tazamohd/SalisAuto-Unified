/** Workshop floor: reception queue, waiting-room displays, service bays,
 *  photos, checklists and walkarounds, tools, job timers and pauses, storage
 *  and loaner vehicles. */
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
  foreignKey,
} from 'drizzle-orm/pg-core'
import { money, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { customers, vehicles, tyreSets} from './customers-vehicles'
import { jobCards } from './jobs'
import { appointments } from './appointments'
import { customerPartWarranties } from './inventory'

/** The reception counter's waiting order (CC-10): a walk-in, or an arrival for
 *  a booking. `ticketNumber` counts per branch per Riyadh day and is what the
 *  counter calls out and the waiting-room board shows — never the name. A
 *  booking arrives once (`reception_queue_entries_appointment_idx`). */
export const receptionQueueEntries = pgTable(
  'reception_queue_entries',
  {
    ...tenant,
    /** Not null here: a queue is one counter's. */
    branchId: varchar('branch_id', { length: ULID_LENGTH }).notNull(),
    serviceDate: date('service_date').notNull(),
    ticketNumber: integer('ticket_number').notNull(),
    /** `walk_in` · `appointment`. */
    source: varchar('source', { length: 16 }).notNull(),
    /* The reference is the composite key in the table config below: a
     *  single-column `.references()` cannot carry the tenant column, and
     *  declaring both would re-assert the shape `0190` removed. */
    appointmentId: varchar('appointment_id', { length: ULID_LENGTH }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    phone: varchar('phone', { length: 32 }),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }),
    plate: varchar('plate', { length: 16 }),
    reason: varchar('reason', { length: 500 }),
    /** `waiting` · `called` · `served` · `left` — `RECEPTION_QUEUE_TRANSITIONS`. */
    status: varchar('status', { length: 16 }).notNull().default('waiting'),
    arrivedAt: timestamp('arrived_at', { withTimezone: true }).notNull().defaultNow(),
    calledAt: timestamp('called_at', { withTimezone: true }),
    servedAt: timestamp('served_at', { withTimezone: true }),
    leftAt: timestamp('left_at', { withTimezone: true }),
    /* The reference itself is the composite `(org_id, job_card_id)` key below,
     *  declared in the table config because a single-column `.references()`
     *  cannot carry the tenant column. */
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `appointment_id`. */
    appointment: foreignKey({
      name: 'reception_queue_entries_appointment_fk',
      columns: [t.orgId, t.appointmentId],
      foreignColumns: [appointments.orgId, appointments.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose car is in the queue.
     *  A single-column key until `0189`. */
    jobCard: foreignKey({
      name: 'reception_queue_entries_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    ticketPerDay: uniqueIndex('reception_queue_entries_ticket_idx').on(
      t.orgId,
      t.branchId,
      t.serviceDate,
      t.ticketNumber,
    ),
    onePerAppointment: uniqueIndex('reception_queue_entries_appointment_idx')
      .on(t.orgId, t.appointmentId)
      .where(sql`${t.appointmentId} is not null and ${t.deletedAt} is null`),
    byDay: index('reception_queue_entries_day_idx').on(t.orgId, t.branchId, t.serviceDate, t.status),
  }),
)

/** A waiting-room board link for one branch (CC-10). Only the SHA-256 of the
 *  token is stored, like `approvalLinks.tokenHash`; `revokedAt` is the control
 *  (a board has no expiry — one that goes dark at midnight is the failure a
 *  waiting room notices first). */
export const waitingRoomDisplays = pgTable(
  'waiting_room_displays',
  {
    ...tenant,
    branchId: varchar('branch_id', { length: ULID_LENGTH }).notNull(),
    label: varchar('label', { length: 80 }).notNull(),
    tokenHash: varchar('token_hash', { length: 64 }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    revokedBy: varchar('revoked_by', { length: ULID_LENGTH }),
    revokeReason: varchar('revoke_reason', { length: 500 }),
  },
  (t) => ({
    byToken: uniqueIndex('waiting_room_displays_token_idx').on(t.tokenHash),
    byOrg: index('waiting_room_displays_org_idx').on(t.orgId, t.branchId),
  }),
)

/** Workshop tools & equipment (Tools). Warranty cover is a link to
 *  `equipment_warranties`, not a copy of it. `checked_out` is reached only
 *  through the checkout route, which also appends to the log below. */
export const workshopTools = pgTable(
  'workshop_tools',
  {
    ...tenant,
    /** `TL-0001`, assigned per tenant by `writers.ts`. */
    code: varchar('code', { length: 16 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    category: varchar('category', { length: 16 }).notNull().default('other'),
    serialNumber: varchar('serial_number', { length: 80 }),
    /** Bay or cabinet, as painted on the floor. */
    location: varchar('location', { length: 80 }),
    /** The technician the tool is issued to permanently (their own box), if
     *  any — distinct from who has it checked out right now. */
    assignedTechnicianId: varchar('assigned_technician_id', { length: ULID_LENGTH }),
    assignedTechnicianName: varchar('assigned_technician_name', { length: 200 }),
    /** Null when the tool is not a calibrated instrument. */
    calibrationDue: date('calibration_due'),
    /** How often the tool is serviced, in days. Null means it is not on a
     *  service schedule — a different fact from "due in the future"
     *  (GL-10, `drizzle/0117`). */
    maintenanceIntervalDays: integer('maintenance_interval_days'),
    /** The last service recorded by `POST /workshop-tools/:id/service`. */
    lastServicedOn: date('last_serviced_on'),
    /** When the next service is due. Written by the service route from the
     *  interval, or set outright when a calibration house books the visit, so
     *  it is stored rather than always derived. */
    maintenanceDue: date('maintenance_due'),
    /** The date the current holder promised the tool back. Null while the tool
     *  is in, and null for an open-ended loan — which is never late
     *  (`rules/tools.ts`). Set and cleared only by checkout / return. */
    expectedReturnOn: date('expected_return_on'),
    warrantyId: varchar('warranty_id', { length: ULID_LENGTH }),
    /** `available` · `checked_out` · `maintenance` · `retired`. */
    status: varchar('status', { length: 16 }).notNull().default('available'),
    /** Who holds it now; set and cleared only by checkout / return. */
    holderTechnicianId: varchar('holder_technician_id', { length: ULID_LENGTH }),
    holderTechnicianName: varchar('holder_technician_name', { length: 200 }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('workshop_tools_org_code_idx').on(t.orgId, t.code),
    byOrg: index('workshop_tools_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** The checkout log — append-only. A trigger refuses UPDATE, DELETE and
 *  TRUNCATE, the same footing `audit_log` stands on: who had a tool when is a
 *  history, and a history that can be edited is not one. */
export const workshopToolCheckouts = pgTable(
  'workshop_tool_checkouts',
  {
    ...tenant,
    toolId: varchar('tool_id', { length: ULID_LENGTH }).notNull(),
    toolCode: varchar('tool_code', { length: 16 }).notNull(),
    /** `checkout` · `return`. */
    action: varchar('action', { length: 16 }).notNull(),
    technicianId: varchar('technician_id', { length: ULID_LENGTH }),
    technicianName: varchar('technician_name', { length: 200 }),
    /** On a `checkout` row: the date promised back, as it was promised at the
     *  time. On a `return` row: the date that had been promised, so the log
     *  says on its own whether the return was late (GL-10). */
    expectedReturnOn: date('expected_return_on'),
    /** The approved request this checkout fulfilled, when there was one. */
    requestId: varchar('request_id', { length: ULID_LENGTH }),
    note: varchar('note', { length: 500 }),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byTool: index('workshop_tool_checkouts_tool_idx').on(t.orgId, t.toolId, t.recordedAt),
  }),
)

/** The request-and-approve step before a checkout (GL-10).
 *
 *  A technician who cannot be handed a tool at the counter asks for it; whoever
 *  runs the crib approves or refuses. The row is the decision's record: who
 *  asked, for what, until when, who decided and what they said.
 *
 *  `status` moves `pending → approved → fulfilled`, or `pending → rejected`,
 *  or `pending → cancelled`, and only through the request routes — the
 *  collection is read-only for a generic write, the same footing the checkout
 *  log stands on. A checkout that fulfils the request stamps `checkoutId`, so
 *  the request and the log row point at each other. */
export const workshopToolRequests = pgTable(
  'workshop_tool_requests',
  {
    ...tenant,
    toolId: varchar('tool_id', { length: ULID_LENGTH }).notNull(),
    toolCode: varchar('tool_code', { length: 16 }).notNull(),
    toolName: varchar('tool_name', { length: 200 }).notNull(),
    technicianId: varchar('technician_id', { length: ULID_LENGTH }).notNull(),
    technicianName: varchar('technician_name', { length: 200 }).notNull(),
    /** When the technician needs it from; null means "as soon as possible". */
    neededFrom: date('needed_from'),
    /** Required: asking for a tool is promising a date it comes back, and that
     *  promise is what the late-return list is built on. */
    expectedReturnOn: date('expected_return_on').notNull(),
    reason: varchar('reason', { length: 500 }),
    /** `pending` · `approved` · `rejected` · `cancelled` · `fulfilled`. */
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    decisionNote: varchar('decision_note', { length: 500 }),
    /** The `workshop_tool_checkouts` row that fulfilled it. */
    checkoutId: varchar('checkout_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byTool: index('workshop_tool_requests_tool_idx').on(t.orgId, t.toolId, t.status),
    queue: index('workshop_tool_requests_queue_idx').on(t.orgId, t.status, t.expectedReturnOn),
  }),
)

// ── BLK-013 wave 2 · pack AC ──
/* Workshop operations A — bays, workshop photos, checklists, walkarounds,
 * tyres, storage and loaner cars. Migration: `drizzle/0042_workshop_ops_a.sql`,
 * which carries the CHECK constraints, partial unique indexes and RLS policies
 * these definitions cannot express. Money is `bigint` halalas; every timestamp
 * is `timestamptz`. */

/** A service bay. Records only what is a property of the bay — its code, what
 *  it is for, and whether it is in service. Occupancy is derived from the live
 *  job card whose `bay_id` names it (`job_cards_live_bay_idx` makes that at
 *  most one), so there is no `occupied` column to drift. */
export const serviceBays = pgTable(
  'service_bays',
  {
    ...tenant,
    code: varchar('code', { length: 16 }).notNull(),
    name: varchar('name', { length: 120 }).notNull(),
    nameAr: varchar('name_ar', { length: 120 }),
    kind: varchar('kind', { length: 16 }).notNull().default('general'),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    blockedReason: varchar('blocked_reason', { length: 300 }),
    /** Written from the status transition in `writers.ts`, never accepted. */
    blockedSince: timestamp('blocked_since', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('service_bays_org_id_key').on(t.orgId, t.id),
    codePerOrg: uniqueIndex('service_bays_org_code_idx').on(t.orgId, t.code),
    byOrg: index('service_bays_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Walkaround, QC and part photos (`part_new` / `part_old`, GL-07). The bytes live in the A1 media store
 *  (`storage/media.ts`); `storageKey` is never sent to a client, which reads
 *  `GET /workshop-photos/:id/file` instead. */
export const workshopPhotos = pgTable(
  'workshop_photos',
  {
    ...tenant,
    purpose: varchar('purpose', { length: 16 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    walkaroundId: varchar('walkaround_id', { length: ULID_LENGTH }),
    /** The part line a `part_new` / `part_old` photo evidences (GL-07,
     *  `drizzle/0136`). Such a photo also carries `jobCardId`, so it stays
     *  with the job card in the vehicle's history. Null for QC and walkaround
     *  photos; 0136's parent CHECK holds the pairing. */
    partWarrantyId: varchar('part_warranty_id', { length: ULID_LENGTH }),
    /** The checklist and the point of it a `checklist` photo evidences
     *  (`drizzle/0209`). Null for every other purpose. */
    vehicleChecklistId: varchar('vehicle_checklist_id', { length: ULID_LENGTH }),
    checklistItemKey: varchar('checklist_item_key', { length: 40 }),
    caption: varchar('caption', { length: 200 }),
    storageKey: varchar('storage_key', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    uploadedBy: varchar('uploaded_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `part_warranty_id`. */
    partWarranty: foreignKey({
      name: 'workshop_photos_part_warranty_fk',
      columns: [t.orgId, t.partWarrantyId],
      foreignColumns: [customerPartWarranties.orgId, customerPartWarranties.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `walkaround_id`. */
    walkaround: foreignKey({
      name: 'workshop_photos_walkaround_fk',
      columns: [t.orgId, t.walkaroundId],
      foreignColumns: [vehicleWalkarounds.orgId, vehicleWalkarounds.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose car is photographed.
     *  A single-column key until `0189`. */
    jobCard: foreignKey({
      name: 'workshop_photos_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    byJob: index('workshop_photos_job_idx').on(t.orgId, t.jobCardId),
    byWalkaround: index('workshop_photos_walkaround_idx').on(t.orgId, t.walkaroundId),
    byPartWarranty: index('workshop_photos_part_warranty_idx').on(t.orgId, t.partWarrantyId),
    vehicleChecklist: foreignKey({
      name: 'workshop_photos_vehicle_checklist_fk',
      columns: [t.orgId, t.vehicleChecklistId],
      foreignColumns: [vehicleChecklists.orgId, vehicleChecklists.id],
    }).onDelete('restrict'),
    byChecklist: index('workshop_photos_checklist_idx').on(t.orgId, t.vehicleChecklistId),
  }),
)

/** A reusable checklist: its points, in order. `itemCount` is stored at write
 *  time from `items`, the way `canned_jobs.line_count` is. */
export const checklistTemplates = pgTable(
  'checklist_templates',
  {
    ...tenant,
    name: varchar('name', { length: 160 }).notNull(),
    nameAr: varchar('name_ar', { length: 160 }),
    items: jsonb('items').notNull().default(sql`'[]'::jsonb`),
    itemCount: integer('item_count').notNull().default(0),
    active: boolean('active').notNull().default(true),
  },
  (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('checklist_templates_org_id_key').on(t.orgId, t.id), byOrg: index('checklist_templates_org_idx').on(t.orgId, t.branchId, t.active) }),
)

/** One checklist walked on one vehicle or job card. The template's points are
 *  copied in (`items`) so a later template edit never rewrites a checklist
 *  already walked; the tallies are stored at write time from the answers. */
export const vehicleChecklists = pgTable(
  'vehicle_checklists',
  {
    ...tenant,
    templateId: varchar('template_id', { length: ULID_LENGTH }).notNull(),
    templateName: varchar('template_name', { length: 160 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    items: jsonb('items').notNull().default(sql`'[]'::jsonb`),
    answers: jsonb('answers').notNull().default(sql`'[]'::jsonb`),
    status: varchar('status', { length: 16 }).notNull().default('in_progress'),
    passCount: integer('pass_count').notNull().default(0),
    attentionCount: integer('attention_count').notNull().default(0),
    failCount: integer('fail_count').notNull().default(0),
    naCount: integer('na_count').notNull().default(0),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    completedBy: varchar('completed_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `template_id`. */
    template: foreignKey({
      name: 'vehicle_checklists_template_fk',
      columns: [t.orgId, t.templateId],
      foreignColumns: [checklistTemplates.orgId, checklistTemplates.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose car's checklist.
     *  A single-column key until `0189`. */
    jobCard: foreignKey({
      name: 'vehicle_checklists_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose vehicle was checked.
     *  A single-column key until `0189`. */
    vehicle: foreignKey({
      name: 'vehicle_checklists_vehicle_fk',
      columns: [t.orgId, t.vehicleId],
      foreignColumns: [vehicles.orgId, vehicles.id],
    }).onDelete('restrict'),
    /** ADR-009: the target `workshop_photos` points at (`drizzle/0209`). */
    orgScopedId: uniqueIndex('vehicle_checklists_org_id_key').on(t.orgId, t.id),
    byOrg: index('vehicle_checklists_org_idx').on(t.orgId, t.branchId, t.status),
    byJob: index('vehicle_checklists_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** A walkaround: the car's condition at handover, with damage marks and — in
 *  `workshop_photos` — the photos that evidence them. */
export const vehicleWalkarounds = pgTable(
  'vehicle_walkarounds',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    kind: varchar('kind', { length: 16 }).notNull().default('checkin'),
    odometerKm: integer('odometer_km'),
    fuelEighths: integer('fuel_eighths'),
    damage: jsonb('damage').notNull().default(sql`'[]'::jsonb`),
    damageCount: integer('damage_count').notNull().default(0),
    notes: text('notes'),
    recordedBy: varchar('recorded_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('vehicle_walkarounds_org_id_key').on(t.orgId, t.id),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose car was walked around.
     *  A single-column key until `0189`. */
    jobCard: foreignKey({
      name: 'vehicle_walkarounds_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose vehicle was walked around.
     *  A single-column key until `0189`. */
    vehicle: foreignKey({
      name: 'vehicle_walkarounds_vehicle_fk',
      columns: [t.orgId, t.vehicleId],
      foreignColumns: [vehicles.orgId, vehicles.id],
    }).onDelete('restrict'),
    byOrg: index('vehicle_walkarounds_org_idx').on(t.orgId, t.branchId, t.createdAt),
    byJob: index('vehicle_walkarounds_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** A storage place — a parking slot or a tyre rack. Occupancy is derived from
 *  the un-released `stored_items` row naming it. */
export const storageSlots = pgTable(
  'storage_slots',
  {
    ...tenant,
    code: varchar('code', { length: 16 }).notNull(),
    name: varchar('name', { length: 120 }).notNull(),
    kind: varchar('kind', { length: 16 }).notNull().default('mixed'),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    dailyRateHalalas: money('daily_rate_halalas').notNull().default(0),
    notes: text('notes'),
  },
  (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('storage_slots_org_id_key').on(t.orgId, t.id),
    codePerOrg: uniqueIndex('storage_slots_org_code_idx').on(t.orgId, t.code),
    byOrg: index('storage_slots_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** One stay in storage. `feeHalalas` is computed at release from the days and
 *  the rate copied at check-in (`storageFeeHalalas`) — it is a recorded
 *  charge, not an invoice. */
export const storedItems = pgTable(
  'stored_items',
  {
    ...tenant,
    slotId: varchar('slot_id', { length: ULID_LENGTH }).notNull(),
    kind: varchar('kind', { length: 16 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    tyreSetId: varchar('tyre_set_id', { length: ULID_LENGTH }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    label: varchar('label', { length: 200 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('stored'),
    checkedInAt: timestamp('checked_in_at', { withTimezone: true }).notNull().defaultNow(),
    checkedOutAt: timestamp('checked_out_at', { withTimezone: true }),
    dailyRateHalalas: money('daily_rate_halalas').notNull().default(0),
    feeHalalas: money('fee_halalas'),
    notes: text('notes'),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `slot_id`. */
    slot: foreignKey({
      name: 'stored_items_slot_fk',
      columns: [t.orgId, t.slotId],
      foreignColumns: [storageSlots.orgId, storageSlots.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `tyre_set_id`. */
    tyreSet: foreignKey({
      name: 'stored_items_tyre_set_fk',
      columns: [t.orgId, t.tyreSetId],
      foreignColumns: [tyreSets.orgId, tyreSets.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose property is stored.
     *  A single-column key until `0189`. */
    customer: foreignKey({
      name: 'stored_items_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): which vehicle the stored item belongs to.
     *  A single-column key until `0189`. */
    vehicle: foreignKey({
      name: 'stored_items_vehicle_fk',
      columns: [t.orgId, t.vehicleId],
      foreignColumns: [vehicles.orgId, vehicles.id],
    }).onDelete('restrict'),
    bySlot: index('stored_items_slot_idx').on(t.orgId, t.slotId, t.status),
  }),
)

/** A courtesy car. `status` is the car's own state; whether it is on loan is
 *  derived from its open agreement. Mileage and fuel are what the last return
 *  recorded. */
export const loanerVehicles = pgTable(
  'loaner_vehicles',
  {
    ...tenant,
    plate: varchar('plate', { length: 16 }).notNull(),
    makeModel: varchar('make_model', { length: 160 }).notNull(),
    vin: varchar('vin', { length: 17 }),
    status: varchar('status', { length: 16 }).notNull().default('available'),
    mileageKm: integer('mileage_km').notNull().default(0),
    fuelEighths: integer('fuel_eighths').notNull().default(8),
    notes: text('notes'),
  },
  (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('loaner_vehicles_org_id_key').on(t.orgId, t.id),
    platePerOrg: uniqueIndex('loaner_vehicles_org_plate_idx').on(t.orgId, t.plate),
  }),
)

/** A loan: one car, one customer, out and back. `loaner_agreements_one_out_idx`
 *  (partial unique, in the migration) is what makes a car impossible to hand
 *  out twice at once, whatever two counters do concurrently. */
export const loanerAgreements = pgTable(
  'loaner_agreements',
  {
    ...tenant,
    loanerId: varchar('loaner_id', { length: ULID_LENGTH }).notNull(),
    loanerLabel: varchar('loaner_label', { length: 200 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    status: varchar('status', { length: 16 }).notNull().default('out'),
    outAt: timestamp('out_at', { withTimezone: true }).notNull().defaultNow(),
    dueAt: timestamp('due_at', { withTimezone: true }).notNull(),
    returnedAt: timestamp('returned_at', { withTimezone: true }),
    outMileageKm: integer('out_mileage_km').notNull(),
    inMileageKm: integer('in_mileage_km'),
    outFuelEighths: integer('out_fuel_eighths').notNull(),
    inFuelEighths: integer('in_fuel_eighths'),
    notes: text('notes'),
    issuedBy: varchar('issued_by', { length: ULID_LENGTH }),
    returnedBy: varchar('returned_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `loaner_id`. */
    loaner: foreignKey({
      name: 'loaner_agreements_loaner_fk',
      columns: [t.orgId, t.loanerId],
      foreignColumns: [loanerVehicles.orgId, loanerVehicles.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): who signed for the loaner.
     *  A single-column key until `0189`. */
    customer: foreignKey({
      name: 'loaner_agreements_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): which job the loaner stands in for.
     *  A single-column key until `0189`. */
    jobCard: foreignKey({
      name: 'loaner_agreements_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    byLoaner: index('loaner_agreements_loaner_idx').on(t.orgId, t.loanerId, t.status),
  }),
)

/* ── CC-01: per-job timer with pause reasons ── */

/** One technician's timer on one assigned job card. `running` and `paused` are
 *  the live states (the partial unique index allows one live timer per
 *  technician); `stopped` has an `ended_at`. `net_minutes` is clocked minus
 *  approved/automatic pauses, computed at stop and recomputed when a pending
 *  pause is later approved or rejected. `user_id` is the punching principal
 *  and the own-scope anchor, same discipline as `time_clock_entries`. */
export const jobTimeEntries = pgTable(
  'job_time_entries',
  {
    ...tenant,
    technicianId: varchar('technician_id', { length: ULID_LENGTH }).notNull(),
    technicianName: varchar('technician_name', { length: 200 }).notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    /** Denormalised from the job card at start, never posted. */
    jobCode: varchar('job_code', { length: 32 }).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    status: varchar('status', { length: 16 }).notNull().default('running'),
    pausedMinutes: integer('paused_minutes').notNull().default(0),
    netMinutes: integer('net_minutes'),
  },
  (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('job_time_entries_org_id_key').on(t.orgId, t.id),
    oneLive: uniqueIndex('job_time_entries_one_live_idx')
      .on(t.orgId, t.technicianId)
      .where(sql`${t.status} in ('running','paused') and ${t.deletedAt} is null`),
    byOrg: index('job_time_entries_org_idx').on(t.orgId, t.branchId, t.startedAt),
    byTech: index('job_time_entries_tech_idx').on(t.orgId, t.technicianId, t.startedAt),
    byJob: index('job_time_entries_job_idx').on(t.orgId, t.jobCardId),
    byUser: index('job_time_entries_user_idx').on(t.orgId, t.userId),
  }),
)

/** One pause of a job timer. `auto`/`approved` count as pause time; `pending`
 *  awaits a supervisor; `rejected` counts as working time. The reason's code
 *  and both labels are echoed at pause time so a decision and a report read
 *  without a join even if the catalog row is later edited or retired. */
export const jobPauses = pgTable(
  'job_pauses',
  {
    ...tenant,
    jobTimeEntryId: varchar('job_time_entry_id', { length: ULID_LENGTH }).notNull(),
    technicianId: varchar('technician_id', { length: ULID_LENGTH }).notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    reasonId: varchar('reason_id', { length: ULID_LENGTH }),
    reasonCode: varchar('reason_code', { length: 64 }).notNull(),
    reasonLabelEn: varchar('reason_label_en', { length: 200 }).notNull(),
    reasonLabelAr: varchar('reason_label_ar', { length: 200 }).notNull(),
    note: text('note'),
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    minutes: integer('minutes'),
    approvalRequestedAt: timestamp('approval_requested_at', { withTimezone: true }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    rejectedBy: varchar('rejected_by', { length: ULID_LENGTH }),
    rejectedAt: timestamp('rejected_at', { withTimezone: true }),
    rejectionNote: text('rejection_note'),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `job_time_entry_id`. */
    jobTimeEntry: foreignKey({
      name: 'job_pauses_job_time_entry_fk',
      columns: [t.orgId, t.jobTimeEntryId],
      foreignColumns: [jobTimeEntries.orgId, jobTimeEntries.id],
    }).onDelete('restrict'),
    byEntry: index('job_pauses_entry_idx').on(t.orgId, t.jobTimeEntryId),
    pending: index('job_pauses_pending_idx')
      .on(t.orgId, t.status)
      .where(sql`${t.status} = 'pending' and ${t.deletedAt} is null`),
    byUser: index('job_pauses_user_idx').on(t.orgId, t.userId),
  }),
)

/** The org's pause-reason catalog. No rows means
 *  `JOB_PAUSE_REASON_DEFAULTS` (packages/contract) apply. Org-level only
 *  (`branch_id IS NULL`), like `time_clock_policies`. */
export const jobPauseReasons = pgTable(
  'job_pause_reasons',
  {
    ...tenant,
    code: varchar('code', { length: 64 }).notNull(),
    labelEn: varchar('label_en', { length: 200 }).notNull(),
    labelAr: varchar('label_ar', { length: 200 }).notNull(),
    needsApproval: boolean('needs_approval').notNull().default(false),
    requiresNote: boolean('requires_note').notNull().default(false),
    sort: integer('sort').notNull().default(0),
    active: boolean('active').notNull().default(true),
  },
  (t) => ({
    perOrg: uniqueIndex('job_pause_reasons_org_code_idx')
      .on(t.orgId, t.code)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** Per-garage job-timer settings. No row means the defaults apply
 *  (`require_open_shift = true`). Org-level only (`branch_id IS NULL`). */
export const jobTimerSettings = pgTable(
  'job_timer_settings',
  {
    ...tenant,
    requireOpenShift: boolean('require_open_shift').notNull().default(true),
  },
  (t) => ({
    perOrg: uniqueIndex('job_timer_settings_org_idx').on(t.orgId).where(sql`${t.deletedAt} is null`),
  }),
)
/* ── end CC-01 ── */
