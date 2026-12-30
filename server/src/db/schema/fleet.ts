/** Fleet: fleets, contract versions and SLAs, fleet estimate decisions,
 *  drivers and their documents, maintenance schedules and fuel logs. */
import { sql } from 'drizzle-orm'
import {
  boolean,
  date,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { money, quantity, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { vehicles } from './customers-vehicles'
import { estimates } from './estimates-approvals'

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
    /* Fleet portal terms (`drizzle/0162`). Integer halalas, null = not set. */
    monthlyBudgetHalalas: money('monthly_budget_halalas'),
    autoApprovalLimitHalalas: money('auto_approval_limit_halalas'),
    /* Fleet payer flow (`drizzle/0231`). The partner the fleet is billed as,
     * linked on first use; auto-approval is off until the fleet manager turns
     * it on (owner #06); the pickup code is stored hashed (owner #15). */
    partnerId: varchar('partner_id', { length: ULID_LENGTH }),
    autoApprovalEnabled: boolean('auto_approval_enabled').notNull().default(false),
    autoApprovalSetBy: varchar('auto_approval_set_by', { length: ULID_LENGTH }),
    poRequired: boolean('po_required').notNull().default(false),
    /** `on_account` · `pay_at_release` (CHECKed). */
    releaseMode: varchar('release_mode', { length: 16 }).notNull().default('on_account'),
    pickupCodeHash: text('pickup_code_hash'),
    pickupCodeRotatedAt: timestamp('pickup_code_rotated_at', { withTimezone: true }),
    termsUpdatedBy: varchar('terms_updated_by', { length: ULID_LENGTH }),
    termsUpdatedAt: timestamp('terms_updated_at', { withTimezone: true }),
  },
  (t) => ({
    byOrg: index('fleets_org_idx').on(t.orgId),
    /* ADR-009 (`drizzle/0138`): legal composite FK target for
     *  `customers.fleet_id`; adds no uniqueness. */
    orgScopedId: uniqueIndex('fleets_org_id_key').on(t.orgId, t.id),
  }),
)

/** One proposed revision of a fleet contract, and the history of them.
 *
 *  Append-only in the strict sense (0160 installs statement-level UPDATE,
 *  DELETE and TRUNCATE refusals on this table and the three below): a version
 *  is written once and never edited. Re-pricing a contract, moving its end date
 *  or changing a downtime target is a **new version**, so the record of what was
 *  offered, when, and who approved it cannot be rewritten after the fact —
 *  the same rule `audit_log` follows, for the same reason.
 *
 *  There is no `status` column. A version's state is derived from the decision
 *  beside it: no decision row is a draft, one decision is approved or rejected.
 *  Storing the verdict in the version row would mean updating it, and an
 *  immutable row cannot carry the one field that is expected to arrive later. */
export const fleetContractVersions = pgTable(
  'fleet_contract_versions',
  {
    ...tenant,
    /* The reference is the composite `(org_id, fleet_id)` key in the table
     *  config below: a single-column `.references()` cannot carry the tenant
     *  column, and declaring both would re-assert the shape `0189` removed. */
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    /** 1 for the first revision of a fleet's history, then 2, 3 … */
    versionNo: integer('version_no').notNull(),
    contractType: varchar('contract_type', { length: 32 }),
    contractValueHalalas: money('contract_value_halalas'),
    contractStartDate: date('contract_start_date'),
    contractEndDate: date('contract_end_date'),
    renewalDate: date('renewal_date'),
    /** What this revision changes, in one line, for the history list. */
    summary: text('summary'),
    proposedBy: varchar('proposed_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    /** ADR-009 Tier 2 (`drizzle/0189`): whose fleet the contract covers.
     *  A single-column key until `0189`. */
    fleet: foreignKey({
      name: 'fleet_contract_versions_fleet_fk',
      columns: [t.orgId, t.fleetId],
      foreignColumns: [fleets.orgId, fleets.id],
    }).onDelete('restrict'),
    noPerFleet: uniqueIndex('fleet_contract_versions_fleet_no_idx').on(t.orgId, t.fleetId, t.versionNo),
    byFleet: index('fleet_contract_versions_fleet_idx').on(t.orgId, t.fleetId, t.versionNo),
    /* ADR-009 (`drizzle/0188`): a legal target for the tiers that price this version. */
    orgScopedId: uniqueIndex('fleet_contract_versions_org_id_key').on(t.orgId, t.id),
  }),
)

/** One band of a version's price list. Bands are half-open (`from_units`
 *  inclusive, `to_units` exclusive) so a volume list tiles without
 *  double-charging the boundary; a null `to_units` is the open-ended top band. */
export const fleetContractVersionTiers = pgTable(
  'fleet_contract_version_tiers',
  {
    ...tenant,
    /* The reference is the composite key in the table config below. This
     *  column also carried a single-column `.references()` that no migration
     *  ever created, so the schema asserted a key the database never had
     *  (ADR-009 follow-up 8, `drizzle/0191`). */
    versionId: varchar('version_id', { length: ULID_LENGTH })
      .notNull()
      ,
    code: varchar('code', { length: 40 }).notNull(),
    label: varchar('label', { length: 120 }).notNull(),
    /** `per_visit` · `per_vehicle` · `per_vehicle_month` · `per_hour` · `per_km` */
    basis: varchar('basis', { length: 24 }).notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    fromUnits: integer('from_units'),
    toUnits: integer('to_units'),
    notes: text('notes'),
    position: integer('position').notNull().default(0),
  },
  (t) => ({
    byVersion: index('fleet_contract_version_tiers_version_idx').on(t.orgId, t.versionId, t.position),
    codePerVersion: uniqueIndex('fleet_contract_version_tiers_version_code_idx').on(t.orgId, t.versionId, t.code),
    /* ADR-009 Tier 1 (`drizzle/0188`): a contract version's pricing is the sum of its tiers. A single-column key until `0188`. */
    version: foreignKey({
      name: 'fleet_contract_version_tiers_version_fk',
      columns: [t.orgId, t.versionId],
      foreignColumns: [fleetContractVersions.orgId, fleetContractVersions.id],
    }).onDelete('restrict'),
  }),
)

/** The service promise a version carries: the longest a vehicle of this fleet
 *  may sit in a bay for one class of repair, in whole hours. The class is the
 *  contract's word — a job card records a service and a priority, neither of
 *  which is a repair class, so nothing maps a job onto one. */
export const fleetSlaTargets = pgTable(
  'fleet_sla_targets',
  {
    ...tenant,
    /* The reference is the composite key in the table config below: a
     *  single-column `.references()` cannot carry the tenant column, and
     *  declaring both would re-assert the shape `0190` removed. */
    versionId: varchar('version_id', { length: ULID_LENGTH })
      .notNull()
      ,
    /** `standard` · `major` */
    repairClass: varchar('repair_class', { length: 16 }).notNull(),
    maxDowntimeHours: integer('max_downtime_hours').notNull(),
    notes: text('notes'),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `version_id`. */
    version: foreignKey({
      name: 'fleet_sla_targets_version_fk',
      columns: [t.orgId, t.versionId],
      foreignColumns: [fleetContractVersions.orgId, fleetContractVersions.id],
    }).onDelete('restrict'),
    classPerVersion: uniqueIndex('fleet_sla_targets_version_class_idx').on(t.orgId, t.versionId, t.repairClass),
    byVersion: index('fleet_sla_targets_version_idx').on(t.orgId, t.versionId),
  }),
)

/** An approval decision on a version. Append-only like the version itself: the
 *  decision is part of the contract's record, and one version takes at most one
 *  decision — a version already decided is not re-decidable, because a second
 *  verdict on the same terms would be two answers to one question. */
export const fleetContractVersionDecisions = pgTable(
  'fleet_contract_version_decisions',
  {
    ...tenant,
    /* The reference is the composite key in the table config below: a
     *  single-column `.references()` cannot carry the tenant column, and
     *  declaring both would re-assert the shape `0190` removed. */
    versionId: varchar('version_id', { length: ULID_LENGTH })
      .notNull()
      ,
    /* The reference is the composite `(org_id, fleet_id)` key in the table
     *  config below: a single-column `.references()` cannot carry the tenant
     *  column, and declaring both would re-assert the shape `0189` removed. */
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    /** `approved` · `rejected` */
    decision: varchar('decision', { length: 16 }).notNull(),
    reason: text('reason'),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `version_id`. */
    version: foreignKey({
      name: 'fleet_contract_version_decisions_version_fk',
      columns: [t.orgId, t.versionId],
      foreignColumns: [fleetContractVersions.orgId, fleetContractVersions.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose fleet's contract was decided.
     *  A single-column key until `0189`. */
    fleet: foreignKey({
      name: 'fleet_contract_version_decisions_fleet_fk',
      columns: [t.orgId, t.fleetId],
      foreignColumns: [fleets.orgId, fleets.id],
    }).onDelete('restrict'),
    onePerVersion: uniqueIndex('fleet_contract_version_decisions_version_idx').on(t.orgId, t.versionId),
    byFleet: index('fleet_contract_version_decisions_fleet_idx').on(t.orgId, t.fleetId, t.decidedAt),
  }),
)

/** MM-01 (N03): the driver master record.
 *
 *  A person who drives one of the workshop's vehicles: who they are, the
 *  driving licence they hold and the day it runs out, and the vehicle they
 *  are assigned to.
 *
 *  **This table holds no credential, and may never grow one.** A driver is not
 *  an account: there is no password, no email, no token and no sign-in state
 *  here. A member of staff who also drives has a row in `users` — which does
 *  hold credentials — and a row here; the two are separate records that happen
 *  to describe the same person, and joining them would give a roster entry a
 *  way into the system.
 *
 *  The licence number is the number as printed on the card. Recording it is
 *  not a claim that the card is genuine: checking it against the authority is
 *  a separate concern with its own boundary (`docs/gov-access/REGISTER.md`,
 *  G-01 and G-03) and is not performed here. */
export const drivers = pgTable(
  'drivers',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    /** The driving licence number, as printed — **sealed at rest** (OC-02,
     *  `security/encrypted-fields.ts`, `drizzle/0103`). `text` rather than
     *  `varchar(40)` because the stored value is now a ciphertext envelope,
     *  which is longer than the number it carries and varies in length with
     *  it; the 40-character limit on what a caller may *enter* is still
     *  enforced, by `driverCreate` in the contract.
     *
     *  In Saudi Arabia this number is normally the holder's national ID or
     *  iqama number, which is why it is sealed and not merely the `iqama_number`
     *  column below. */
    licenceNumber: text('licence_number').notNull(),
    /** The keyed hash of `licence_number`, carrying the two things the sealed
     *  column can no longer do for itself: uniqueness per tenant, and lookup.
     *  Randomised ciphertext defeats both — the same licence sealed twice is
     *  two different strings — so a UNIQUE on `licence_number` would have gone
     *  on constraining nothing, and `?q=` would have searched gibberish.
     *
     *  Nullable only for the window between `drizzle/0103` and
     *  `scripts/encrypt-backfill.ts`; the unique index below is partial so
     *  that an un-backfilled row does not collide with every other one. */
    licenceNumberBidx: varchar('licence_number_bidx', { length: 64 }),
    /** The last day the licence is inside its term. Not nullable: a driver
     *  whose expiry nobody recorded is a driver nobody can warn (MM-02 reads
     *  this date, and it cannot warn about a date that was never written). */
    licenceExpiresOn: date('licence_expires_on').notNull(),
    /** The residence permit, when the driver holds one. Independent of the
     *  licence — the two expire on different days, and MM-02 tracks them as
     *  separate kinds. */
    /** Sealed at rest (OC-02). `text` for the same reason as
     *  `licence_number`; the contract still caps what may be entered at 40. */
    iqamaNumber: text('iqama_number'),
    iqamaExpiresOn: date('iqama_expires_on'),
    /** The vehicle this driver is assigned to. A soft link, like
     *  `tyre_sets.vehicle_id`: the id points at a row the caller can see, and
     *  the server fills the label and the plate from it, so the roster and the
     *  vehicle register cannot disagree about who is on which car. */
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }),
    vehiclePlate: varchar('vehicle_plate', { length: 16 }),
    phone: varchar('phone', { length: 32 }),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    notes: text('notes'),
  },
  (t) => ({
    byOrg: index('drivers_org_idx').on(t.orgId, t.branchId),
    /** One licence per tenant: the same card cannot sit on two drivers.
     *  Enforced on the blind index, because the sealed column cannot carry it
     *  (see `licenceNumberBidx`). Partial, so rows still awaiting the backfill
     *  are exempt rather than all equal to each other.
     *
     *  **The name is load-bearing.** `uniqueViolationField` in `app.ts` reads
     *  the middle segment of `<table>_org_<column>_idx` to tell a form which
     *  control collided, so naming this after the index's own column would put
     *  `licenceBidx` — a field no form is bound to and no caller has heard of —
     *  into a user-facing 409. It is named for the thing it actually makes
     *  unique, which is also the contract's field name. */
    licencePerOrg: uniqueIndex('drivers_org_licence_number_idx')
      .on(t.orgId, t.licenceNumberBidx)
      .where(sql`${t.licenceNumberBidx} is not null and ${t.deletedAt} is null`),
    byVehicle: index('drivers_vehicle_idx').on(t.orgId, t.vehicleId),
  }),
)

/** GV-02 (N01, N03): the paper a workshop holds about a car and about the
 *  person who drives it — registration, insurance, periodic inspection for the
 *  vehicle; driving licence and iqama for the driver.
 *
 *  One table for both halves, because the **verification question is the same
 *  question**: is this document genuine and current, who says so, when, and
 *  against which reference number. A second table would answer it twice and
 *  drift.
 *
 *  The subject is a vehicle or a driver, never both and never neither — a CHECK
 *  enforces that, so a document cannot float unattached or be counted for two
 *  records at once. A driver subject points at the `customers` row: the person
 *  record this system keeps today. It carries no licence fields of its own; the
 *  driver's own record is a separate task's work (MM-01), and the open question
 *  is recorded in `docs/gov-access/vehicle-driver-documents.md`.
 *
 *  The verification columns are the hook an official check plugs into:
 *
 *  - `verification_status` — `unverified` · `verified` · `failed`. Three
 *    states and no fourth, because "nobody has checked this" must never read
 *    as a pass.
 *  - `verification_source` — `manual` · `gov_api`, null while unverified.
 *    `gov_api` is a value no code path writes today: no government access is
 *    configured.
 *  - `verification_note` — why the checker decided. Required by the contract
 *    for a check, and kept on the row so a reader of the record sees the
 *    reason without joining the audit trail.
 *
 *  A second CHECK holds the four together: a `verified` or `failed` document
 *  must name a source and a time, and an `unverified` one must not. That is
 *  what makes a fabricated "verified" impossible to write by accident. */
export const vehicleDriverDocuments = pgTable(
  'vehicle_driver_documents',
  {
    ...tenant,
    /** `vehicle` · `driver` — which of the two subject columns below is set. */
    subject: varchar('subject', { length: 16 }).notNull(),
    /** A `vehicles.id` when `subject` is `vehicle`, otherwise the driver's own
     *  record id. Deliberately not a foreign key: the driver side has no
     *  table of its own yet (MM-01), and a constraint to a table that does not
     *  exist cannot be written. The route resolves the subject inside the
     *  caller's RLS context, so an id from another tenant is a 404. */
    subjectId: varchar('subject_id', { length: ULID_LENGTH }).notNull(),
    /** `registration` · `insurance` · `inspection` · `driving_licence` ·
     *  `iqama`. Which half a type belongs to is enforced by the route and by
     *  the CHECK below. */
    documentType: varchar('document_type', { length: 24 }).notNull(),
    /** The number printed on the document, as read off the paper — **sealed at
     *  rest** (OC-02, `drizzle/0103`). Free text: the formats differ by
     *  authority, and a schema that guessed one would refuse a real number.
     *  The contract still caps an entered value at 80 characters.
     *
     *  Sealed for every document type, not only `iqama` and `driving_licence`
     *  where the value is literally a national identifier. A column that were
     *  ciphertext for two of its five types would need every reader to know
     *  which, and an insurance policy number is not worth that ambiguity. */
    referenceNumber: text('reference_number'),
    issuedOn: date('issued_on'),
    expiresOn: date('expires_on'),
    /** `unverified` · `verified` · `failed`. */
    verificationStatus: varchar('verification_status', { length: 16 }).notNull().default('unverified'),
    /** `manual` · `gov_api`; null until a check happens. */
    verificationSource: varchar('verification_source', { length: 24 }),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    verifiedBy: varchar('verified_by', { length: ULID_LENGTH }),
    verificationNote: text('verification_note'),
    notes: text('notes'),
  },
  (t) => ({
    bySubject: index('vehicle_driver_documents_subject_idx').on(t.orgId, t.subject, t.subjectId),
    byStatus: index('vehicle_driver_documents_status_idx').on(t.orgId, t.verificationStatus),
    /** One document of a type per subject. A withdrawn document keeps its
     *  slot — bringing it back is a restore, not a second row with the same
     *  type and a different answer. */
    typePerSubject: uniqueIndex('vehicle_driver_documents_type_per_subject_idx').on(
      t.orgId,
      t.subject,
      t.subjectId,
      t.documentType,
    ),
  }),
)

/** A kind of service that comes round on a km and/or day interval (MM-03,
 *  0133). `vehicleType` null means the template applies to every vehicle. */
export const maintenanceTemplates = pgTable(
  'maintenance_templates',
  {
    ...tenant,
    name: varchar('name', { length: 120 }).notNull(),
    vehicleType: varchar('vehicle_type', { length: 16 }),
    intervalKm: integer('interval_km'),
    intervalDays: integer('interval_days'),
    active: boolean('active').notNull().default(true),
  },
  (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('maintenance_templates_org_id_key').on(t.orgId, t.id),
    byOrg: index('maintenance_templates_org_idx').on(t.orgId, t.branchId),
  }),
)

/** A template attached to one vehicle, with the last service it has seen
 *  (MM-03, 0133). `remindedStatus` is the rung last reminded for the current
 *  cycle (`due` · `overdue`); recording a service clears it. */
export const vehicleMaintenanceSchedules = pgTable(
  'vehicle_maintenance_schedules',
  {
    ...tenant,
    /* The reference is the composite `(org_id, vehicle_id)` key in the table
     *  config below: a single-column `.references()` cannot carry the tenant
     *  column, and declaring both would re-assert the shape `0189` removed. */
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    /* The reference is the composite key in the table config below: a
     *  single-column `.references()` cannot carry the tenant column, and
     *  declaring both would re-assert the shape `0190` removed. */
    templateId: varchar('template_id', { length: ULID_LENGTH })
      .notNull()
      ,
    lastServiceKm: integer('last_service_km'),
    lastServiceAt: date('last_service_at'),
    snoozedUntil: date('snoozed_until'),
    remindedStatus: varchar('reminded_status', { length: 16 }),
    remindedAt: timestamp('reminded_at', { withTimezone: true }),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `template_id`. */
    template: foreignKey({
      name: 'vehicle_maintenance_schedules_template_fk',
      columns: [t.orgId, t.templateId],
      foreignColumns: [maintenanceTemplates.orgId, maintenanceTemplates.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose vehicle is scheduled.
     *  A single-column key until `0189`. */
    vehicle: foreignKey({
      name: 'vehicle_maintenance_schedules_vehicle_fk',
      columns: [t.orgId, t.vehicleId],
      foreignColumns: [vehicles.orgId, vehicles.id],
    }).onDelete('restrict'),
    livePerTemplate: uniqueIndex('vehicle_maintenance_schedules_live_idx')
      .on(t.orgId, t.vehicleId, t.templateId)
      .where(sql`${t.deletedAt} is null`),
    byVehicle: index('vehicle_maintenance_schedules_vehicle_idx').on(t.orgId, t.vehicleId),
  }),
)

/** A fleet manager's decision on an estimate over the fleet's auto-approval
 *  limit (`drizzle/0163`). Append-only in spirit: one FINAL decision
 *  (`approved` | `declined`) per estimate, enforced by a partial unique index,
 *  and any number of `question` rows. It never moves `estimates.status`. */
export const fleetEstimateDecisions = pgTable(
  'fleet_estimate_decisions',
  {
    ...tenant,
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }).notNull(),
    decision: varchar('decision', { length: 12 }).notNull(),
    note: text('note'),
    /** The estimate total when the decision was made, so the budget arithmetic
     *  is stable if the estimate is later revised. */
    totalHalalas: money('total_halalas').notNull(),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }).notNull(),
    decidedAt: timestamp('decided_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    finalPerEstimate: uniqueIndex('fleet_estimate_decisions_final_idx')
      .on(t.orgId, t.estimateId)
      .where(sql`decision in ('approved','declined')`),
    byFleet: index('fleet_estimate_decisions_fleet_idx').on(t.orgId, t.fleetId, t.decidedAt),
    fleet: foreignKey({
      name: 'fleet_estimate_decisions_fleet_fk',
      columns: [t.orgId, t.fleetId],
      foreignColumns: [fleets.orgId, fleets.id],
    }).onDelete('restrict'),
    estimate: foreignKey({
      name: 'fleet_estimate_decisions_estimate_fk',
      columns: [t.orgId, t.estimateId],
      foreignColumns: [estimates.orgId, estimates.id],
    }).onDelete('restrict'),
  }),
)

/* ── MM-04: fuel log ── */
/** What a vehicle was put in, and when (MM-04, `drizzle/0088_fuel_logs.sql`).
 *
 *  A receipt, not a computed record: litres, the price per litre, the odometer
 *  and the station are what the pump said. `total_halalas` is the one derived
 *  column — price per litre times litres, in integer halalas, computed once at
 *  write time (`fuelTotalHalalas` in `@salis/contract`) so no two readers can
 *  disagree about what the fill cost, and so a later correction to the price
 *  does not silently rewrite what was paid.
 *
 *  `litres` and `tank_capacity` are `numeric(12,3)`: the same three decimals as
 *  every line quantity (`0030`), because the capacity rule compares the two and
 *  a float comparison of `60.000` against `60.001` is not one anybody can trust.
 *
 *  **No unique key on (vehicle, date).** One car refuelled twice is two facts,
 *  so there is nothing to make unique there; re-importing the same file twice
 *  therefore duplicates rows, which is why `POST /fuel-logs/import` reports how
 *  many rows it wrote and is a dry-run-first operation rather than an upsert.
 *  A true idempotency key needs a receipt number, and no fuel pump in this
 *  product has been asked for one.
 *
 *  Written only by `routes/fuel-logs.ts` (the import and the single create),
 *  read through the generic router as `fuelLogs`. */
export const fuelLogs = pgTable(
  'fuel_logs',
  {
    ...tenant,
    /* The reference is the composite `(org_id, vehicle_id)` key in the table
     *  config below: a single-column `.references()` cannot carry the tenant
     *  column, and declaring both would re-assert the shape `0189` removed. */
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    /** Copied from the vehicle at write time, the way `tyre_sets` and
     *  `loaner_agreements` copy their label: a fuel receipt is still readable
     *  when the plate is re-registered. */
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    litres: quantity('litres').notNull(),
    /** Halalas **per litre** — `235` is SAR 2.35. Not an amount: see
     *  `totalHalalas` for the money. */
    priceHalalasPerLitre: money('price_halalas_per_litre').notNull(),
    totalHalalas: money('total_halalas').notNull(),
    odometerKm: integer('odometer_km'),
    /** The driver, as every other employee reference in this schema keeps it:
     *  the id when there is an employee record, the typed name always. */
    driverId: varchar('driver_id', { length: ULID_LENGTH }),
    driverName: varchar('driver_name', { length: 200 }),
    station: varchar('station', { length: 200 }).notNull(),
    filledAt: timestamp('filled_at', { withTimezone: true }).notNull().defaultNow(),
    notes: text('notes'),
  },
  (t) => ({
    /** ADR-009 Tier 2 (`drizzle/0189`): whose vehicle consumed the fuel.
     *  A single-column key until `0189`. */
    vehicle: foreignKey({
      name: 'fuel_logs_vehicle_fk',
      columns: [t.orgId, t.vehicleId],
      foreignColumns: [vehicles.orgId, vehicles.id],
    }).onDelete('restrict'),
    byOrg: index('fuel_logs_org_idx').on(t.orgId, t.branchId),
    /* Reconciliation reads one vehicle's fills in time order. */
    byVehicle: index('fuel_logs_vehicle_filled_idx').on(t.orgId, t.vehicleId, t.filledAt),
  }),
)
/* ── end MM-04 ── */
