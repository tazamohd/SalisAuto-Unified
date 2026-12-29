/** Customers and vehicles: the customer record, vehicles and their parties,
 *  history shares, documents and expiry alerts, VIN decodes, odometer
 *  readings, service reminders and tyres. */
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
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
import { fleets } from './fleet'
import { jobCards } from './jobs'

export const customers = pgTable(
  'customers',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    phone: varchar('phone', { length: 32 }).notNull(),
    email: varchar('email', { length: 254 }),
    type: varchar('type', { length: 16 }).notNull().default('individual'),
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }),
    /** This customer may sign in to the fleet portal and decide estimates for
     *  every customer on `fleet_id` (`drizzle/0162`). Set only by staff through
     *  `PUT /fleets/:id/portal-settings`; never accepted from a client. */
    fleetPortalManager: boolean('fleet_portal_manager').notNull().default(false),
    /** Derived from `vehicles` by triggers (`drizzle/0221`); never accepted
     *  from a client. */
    vehicleCount: integer('vehicle_count').notNull().default(0),
    /** Derived from paid invoices; never accepted from a client. */
    totalSpentHalalas: money('total_spent_halalas').notNull().default(0),
    /** When the latest live job card linked to this customer was opened, a
     *  cancelled one left out; kept by triggers (`drizzle/0221`, `0223`). */
    lastVisitAt: timestamp('last_visit_at', { withTimezone: true }),
    /** The design seed's words. No longer read: screens date `lastVisitAt`. */
    lastVisitLabel: varchar('last_visit_label', { length: 64 }),
    notes: text('notes'),
    /** What the phone is unique on (`drizzle/0185`): its E.164 form, computed
     *  by the database — never written. `phone` itself is stored in E.164 by a
     *  trigger whenever it parses. */
    phoneKey: varchar('phone_key', { length: 64 }).generatedAlwaysAs(sql`public.salis_phone_key("phone")`),
    /** Set only by 0185 on a record that shared its phone key with an older
     *  one: the older record's id. No route writes it; clearing it after a
     *  merge puts the row back under `customers_org_phone_idx`. */
    duplicateOfId: varchar('duplicate_of_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byOrg: index('customers_org_idx').on(t.orgId, t.branchId),
    phonePerOrg: uniqueIndex('customers_org_phone_idx')
      .on(t.orgId, t.phoneKey)
      .where(sql`${t.deletedAt} is null and ${t.duplicateOfId} is null`),
    /* ADR-009 (`drizzle/0138`): legal composite FK target for `users`,
     *  `vehicles`, `job_cards` and `insurance_policies`; adds no uniqueness. */
    orgScopedId: uniqueIndex('customers_org_id_key').on(t.orgId, t.id),
    fleet: foreignKey({
      name: 'customers_fleet_fk',
      columns: [t.orgId, t.fleetId],
      foreignColumns: [fleets.orgId, fleets.id],
    }).onDelete('restrict'),
    duplicateOf: foreignKey({
      name: 'customers_duplicate_of_fk',
      columns: [t.orgId, t.duplicateOfId],
      foreignColumns: [t.orgId, t.id],
    }).onDelete('restrict'),
  }),
)

/** Notes staff write about a customer (0220). Add-only, and never shown to the
 *  customer: RLS gives `self` and `external` no row. `branchId` stays null; a
 *  note is visible to whoever may read its customer. */
export const customerNotes = pgTable(
  'customer_notes',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    authorId: varchar('author_id', { length: ULID_LENGTH }).notNull(),
    body: text('body').notNull(),
  },
  (t) => ({
    customer: foreignKey({
      name: 'customer_notes_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    byCustomer: index('customer_notes_customer_idx').on(t.orgId, t.customerId, t.createdAt),
    bodyLength: check('customer_notes_body_length', sql`char_length(btrim(${t.body})) between 1 and 2000`),
  }),
)

export const vehicles = pgTable(
  'vehicles',
  {
    ...tenant,
    plate: varchar('plate', { length: 16 }).notNull(),
    makeModel: varchar('make_model', { length: 160 }).notNull(),
    /** `make_model`'s parts (0052) — see `jobCards.vehicleBrand`. */
    vehicleBrand: varchar('vehicle_brand', { length: 60 }),
    vehicleSeries: varchar('vehicle_series', { length: 80 }),
    vehicleModel: varchar('vehicle_model', { length: 60 }),
    vehicleYear: integer('vehicle_year'),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    ownerName: varchar('owner_name', { length: 200 }),
    vin: varchar('vin', { length: 17 }),
    mileageKm: integer('mileage_km').notNull().default(0),
    /** How big the tank is (MM-04, `0096`). Recorded, never derived from a
     *  fill: null means "not recorded", and the fuel reconciliation reports a
     *  vehicle with no tank size as **unmeasured** rather than as passing.
     *
     *  **Litres**, not millilitres: the column is `numeric(12,3)` and holds
     *  55.000 for a 55-litre tank, the same three decimals `fuel_logs.litres`
     *  has had since 0030 — because the reconciliation compares the two and a
     *  float comparison of 60.000 against 60.001 is not one anybody can
     *  trust. The arithmetic that has to be exact happens in millilitres, in
     *  `toLitresMilli`; the column keeps the unit a person reads off a
     *  gauge. The property is named after the column, and the contract's own
     *  field is `tankCapacityLitres` for the same reason. */
    tankCapacityLitres: quantity('tank_capacity_litres'),
    lastServiceAt: timestamp('last_service_at', { withTimezone: true }),
    lastServiceLabel: varchar('last_service_label', { length: 64 }),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    /** `MAINTENANCE_VEHICLE_TYPES` in the contract (0133's CHECK). Null is
     *  "not classified": the vehicle then gets only the templates written for
     *  every vehicle. */
    vehicleType: varchar('vehicle_type', { length: 16 }),
    /** What staff recorded of the car itself (`drizzle/0224`), in their own
     *  words. Null is "not recorded"; none is taken from the VIN. */
    engine: varchar('engine', { length: 60 }),
    gearbox: varchar('gearbox', { length: 40 }),
    colour: varchar('colour', { length: 40 }),
    fuel: varchar('fuel', { length: 40 }),
    engineOil: varchar('engine_oil', { length: 40 }),
    tyreSize: varchar('tyre_size', { length: 24 }),
    /** What the plate is unique on (`drizzle/0185`): upper case, ASCII
     *  digits, no spacing — `RUH 4821` and `ruh-4821` are one car. Computed by
     *  the database, never written. */
    plateKey: varchar('plate_key', { length: 32 }).generatedAlwaysAs(sql`public.salis_plate_key("plate")`),
    /** See `customers.duplicateOfId`. */
    duplicateOfId: varchar('duplicate_of_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byOrg: index('vehicles_org_idx').on(t.orgId, t.branchId),
    platePerOrg: uniqueIndex('vehicles_org_plate_idx')
      .on(t.orgId, t.plateKey)
      .where(sql`${t.deletedAt} is null and ${t.duplicateOfId} is null`),
    /** `DATA_MODEL.md`: VIN unique per tenant. */
    vinPerOrg: uniqueIndex('vehicles_org_vin_idx').on(t.orgId, t.vin),
    /* ADR-009 (`drizzle/0138`): legal composite FK target for `job_cards`
     *  and the party/loan tables; adds no uniqueness. */
    orgScopedId: uniqueIndex('vehicles_org_id_key').on(t.orgId, t.id),
    customer: foreignKey({
      name: 'vehicles_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    duplicateOf: foreignKey({
      name: 'vehicles_duplicate_of_fk',
      columns: [t.orgId, t.duplicateOfId],
      foreignColumns: [t.orgId, t.id],
    }).onDelete('restrict'),
  }),
)

/** Vehicle party roles (V5-05). Who a vehicle's people and organizations are,
 *  by the role each one holds, so owner, operator, driver and payer are
 *  independent of one another: the driver need not be the owner, and the owner
 *  need not be the party billed.
 *
 *  The directory link `vehicles.customer_id` / `owner_name` stays the owner of
 *  record and is migrated to a `legal_owner` row here (0109); the other roles
 *  are additive. A party is either a `customers` row or an `organizations` row,
 *  named by `party_type` + `party_id`; `party_name` is the denormalised label
 *  kept for display the way `vehicles.owner_name` is. One party may hold
 *  several roles at once (owner, employee of a company, beneficiary), and one
 *  role may be held by several parties — except an exact (role, party) pairing,
 *  which 0109's partial unique index admits only once while active, so adding
 *  the same role to the same party twice is a no-op rather than a duplicate.
 *
 *  `active` plus the `start_date`/`end_date` window say whether a role is
 *  current; a role that ended keeps its row for history. `role`, `party_type`
 *  and the date order are bounded by CHECKs in 0109. */
export const vehicleParties = pgTable(
  'vehicle_parties',
  {
    ...tenant,
    /* The reference is the composite `(org_id, vehicle_id)` key in the table
     *  config below: a single-column `.references()` cannot carry the tenant
     *  column, and declaring both would re-assert the shape `0189` removed. */
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    /** One of `VEHICLE_PARTY_ROLES` (contract). 0109's CHECK is the authority:
     *  `legal_owner` · `registered_operator` · `authorized_driver` · `company`
     *  · `responsible_payer` · `beneficiary` · `approval_authority` ·
     *  `warranty_provider` · `insurance_provider`. */
    role: varchar('role', { length: 24 }).notNull(),
    /** `customer` · `organization` — which table `party_id` points into. */
    partyType: varchar('party_type', { length: 16 }).notNull(),
    /** The `customers.id` or `organizations.id` this role belongs to. No FK:
     *  it is polymorphic, and `vehicles.customer_id` carries none either —
     *  existence is checked under the caller's RLS context at write time, the
     *  way the job card's `assigned_tech_id` is. */
    partyId: varchar('party_id', { length: ULID_LENGTH }).notNull(),
    /** Denormalised party label for display, like `vehicles.owner_name`. */
    partyName: varchar('party_name', { length: 200 }),
    /** The day the role began, and the day it ended — null while current. */
    startDate: date('start_date'),
    endDate: date('end_date'),
    active: boolean('active').notNull().default(true),
    notes: text('notes'),
  },
  (t) => ({
    /** ADR-009 Tier 2 (`drizzle/0189`): the vehicle an interest is held in.
     *  A single-column key until `0189`. */
    vehicle: foreignKey({
      name: 'vehicle_parties_vehicle_fk',
      columns: [t.orgId, t.vehicleId],
      foreignColumns: [vehicles.orgId, vehicles.id],
    }).onDelete('restrict'),
    byOrg: index('vehicle_parties_org_idx').on(t.orgId, t.branchId),
    byVehicle: index('vehicle_parties_vehicle_idx').on(t.orgId, t.vehicleId, t.role),
    /** At most one live row per (vehicle, role, party): the same role may go to
     *  many parties and a party may hold many roles, but not the identical
     *  pairing twice. Partial on the soft-delete and `active` flags so a role
     *  that ended, or a row retired, frees the pairing to be set again. */
    oneActivePerPairing: uniqueIndex('vehicle_parties_pairing_idx')
      .on(t.orgId, t.vehicleId, t.role, t.partyId)
      .where(sql`${t.deletedAt} is null and ${t.active}`),
  }),
)

/** Brief 4: shareable vehicle service history. One row per link an owner
 *  mints for a vehicle. The plaintext token is never stored — `token_hash`
 *  (SHA-256 hex) is the only trace of it, and it crosses the API boundary
 *  exactly once, in the create response. The scope switches are columns, so
 *  the public read is a pure function of this row; `expires_at` and
 *  `revoked_at` are the two kill switches every public read checks, and both
 *  read as a 404 outside the window. RLS mirrors `approval_links` (0072):
 *  `p_tenant` admits `external` for the cross-tenant hash lookup, `r_branch`
 *  bypasses it, `r_self` narrows a customer portal through `vehicles`, and
 *  `r_external` admits only the two named server-side principals (0131). */
export const vehicleHistoryShares = pgTable(
  'vehicle_history_shares',
  {
    ...tenant,
    /* The reference is the composite `(org_id, vehicle_id)` key in the table
     *  config below: a single-column `.references()` cannot carry the tenant
     *  column, and declaring both would re-assert the shape `0189` removed. */
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    /** SHA-256 hex of the opaque token. The hash is what the public route
     *  looks up; it cannot be reversed into a working link. */
    tokenHash: varchar('token_hash', { length: 64 }).notNull(),
    includePrices: boolean('include_prices').notNull().default(false),
    includeGarageIdentity: boolean('include_garage_identity').notNull().default(false),
    /** Past this instant the link reads as a 404 — the same answer an unknown
     *  token gets, so a probed URL learns nothing. */
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    /** Set by the owner's revoke action. Null while the link is live; the
     *  CHECK pins the reason to the same moments (0131). */
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    revokedReason: text('revoked_reason'),
    /** How many times the public link was opened. Shown to the owner, so a
     *  forwarded link that keeps being read is visible to them. */
    accessCount: integer('access_count').notNull().default(0),
    lastAccessedAt: timestamp('last_accessed_at', { withTimezone: true }),
  },
  (t) => ({
    /** ADR-009 Tier 2 (`drizzle/0189`): what the share discloses.
     *  A single-column key until `0189`. */
    vehicle: foreignKey({
      name: 'vehicle_history_shares_vehicle_fk',
      columns: [t.orgId, t.vehicleId],
      foreignColumns: [vehicles.orgId, vehicles.id],
    }).onDelete('restrict'),
    /** One hash per organization among live rows — the mint's idempotence
     *  under a retry race. */
    tokenPerOrg: uniqueIndex('vehicle_history_shares_token_idx')
      .on(t.orgId, t.tokenHash)
      .where(sql`${t.deletedAt} is null`),
    /** The public lookup filters by hash alone — it does not know the org
     *  yet — so the pair index above cannot serve it. */
    byHash: index('vehicle_history_shares_hash_idx').on(t.tokenHash),
    byVehicle: index('vehicle_history_shares_vehicle_idx').on(t.orgId, t.vehicleId, t.createdAt),
    /** The expiry sweep and the list screen both want live rows only. */
    live: index('vehicle_history_shares_live_idx')
      .on(t.orgId, t.expiresAt)
      .where(sql`${t.revokedAt} is null and ${t.deletedAt} is null`),
  }),
)

/** MM-02: a registration, an insurance or a periodic inspection, with the date
 *  it runs out. One current document per vehicle per kind; a superseded one is
 *  soft-deleted, not replaced. Created by migration 0103; declared here so the
 *  schema parity check sees what the database holds. */
export const vehicleDocuments = pgTable(
  'vehicle_documents',
  {
    ...tenant,
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    /** `registration` · `insurance` · `periodic_inspection` ·
     *  `driving_licence` · `iqama` (CHECK in 0103). */
    kind: varchar('kind', { length: 32 }).notNull(),
    reference: varchar('reference', { length: 80 }),
    issueDate: date('issue_date'),
    expiryDate: date('expiry_date').notNull(),
    notes: text('notes'),
    /** When the messaging provider last accepted a text to the owner about
     *  this paper (`drizzle/0224`). Cleared when the expiry date changes. */
    lastRemindedAt: timestamp('last_reminded_at', { withTimezone: true }),
  },
  (t) => ({
    liveKind: uniqueIndex('vehicle_documents_live_kind_idx')
      .on(t.orgId, t.vehicleId, t.kind)
      .where(sql`${t.deletedAt} is null`),
    byExpiry: index('vehicle_documents_expiry_idx').on(t.orgId, t.expiryDate),
    byOrg: index('vehicle_documents_org_idx').on(t.orgId, t.branchId),
  }),
)

/** MM-02: a tenant's own expiry lead times. No row means the contract
 *  defaults; the absence of a row is a real answer. Migration 0103.
 *
 *  **A null `leadTimes` means "never configured".** 0103 gave the column a
 *  NOT NULL default of `{60,30,7}`, which made a tenant that chose those
 *  three days and a tenant that chose nothing the same row. 0108 made the
 *  column nullable so the absence of a choice is a value of its own; the
 *  defaults live in the contract and are never copied into a row. */
export const documentExpirySettings = pgTable(
  'document_expiry_settings',
  {
    ...tenant,
    /** The tenant's own lead times, largest first. Null when it has never
     *  configured any, in which case the contract's defaults apply. */
    leadTimes: integer('lead_times').array(),
    /** The day this tenant was last swept. The daily job reads it to know
     *  which tenants still need a sweep today. */
    lastSweptOn: date('last_swept_on'),
  },
  (t) => ({
    onePerOrg: uniqueIndex('document_expiry_settings_org_idx')
      .on(t.orgId)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** MM-02: what the daily expiry job raised — one row per subject per document
 *  per lead time. The unique index is the fires-once guarantee, and it is
 *  deliberately not partial on `deleted_at`: an acknowledged, archived alert
 *  must still block a re-raise for the same document at the same lead time.
 *  Migration 0103. */
export const expiryAlerts = pgTable(
  'expiry_alerts',
  {
    ...tenant,
    /** `vehicle` · `driver` (CHECK in 0103). */
    subjectKind: varchar('subject_kind', { length: 16 }).notNull(),
    subjectId: varchar('subject_id', { length: ULID_LENGTH }).notNull(),
    subjectLabel: varchar('subject_label', { length: 200 }).notNull(),
    documentId: varchar('document_id', { length: ULID_LENGTH }).notNull(),
    kind: varchar('kind', { length: 32 }).notNull(),
    expiryDate: date('expiry_date').notNull(),
    thresholdDays: integer('threshold_days').notNull(),
    daysLeftAtFire: integer('days_left_at_fire').notNull(),
    /** `info` · `warning` · `critical` (CHECK in 0103). */
    severity: varchar('severity', { length: 16 }).notNull(),
    notificationId: varchar('notification_id', { length: ULID_LENGTH }),
    acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }),
  },
  (t) => ({
    firesOnce: uniqueIndex('expiry_alerts_once_idx').on(
      t.orgId,
      t.subjectKind,
      t.subjectId,
      t.kind,
      t.expiryDate,
      t.thresholdDays,
    ),
    outstanding: index('expiry_alerts_outstanding_idx')
      .on(t.orgId, t.expiryDate)
      .where(sql`${t.acknowledgedAt} is null`),
    byOrg: index('expiry_alerts_org_idx').on(t.orgId, t.branchId),
  }),
)

// ── BLK-013 wave 2 · pack AD ──
/* Workshop ops B (drizzle/0043_workshop_ops_b.sql). Every table below is
 * tenant-owned under FORCE'd RLS with `p_tenant`, `r_branch` and a flat
 * `r_self` deny — no customer-portal screen reads any of them. */

/** VIN Decoder — one row per decode a user ran. `vin` is the normalised input
 *  and may be structurally invalid, which is exactly what an invalid decode
 *  records. `vehicleId`/`savedAt` are set together when the VIN is written onto
 *  a vehicle (`POST /vin/decodes/:id/save-to-vehicle`). */
export const vinDecodes = pgTable(
  'vin_decodes',
  {
    ...tenant,
    vin: varchar('vin', { length: 40 }).notNull(),
    wmi: varchar('wmi', { length: 3 }).notNull(),
    valid: boolean('valid').notNull(),
    matched: boolean('matched').notNull(),
    manufacturer: varchar('manufacturer', { length: 120 }),
    make: varchar('make', { length: 60 }),
    country: varchar('country', { length: 80 }),
    modelYear: integer('model_year'),
    /** `valid` · `invalid` · `not_applicable` (CHECK). */
    checkDigit: varchar('check_digit', { length: 16 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    savedAt: timestamp('saved_at', { withTimezone: true }),
    decodedBy: varchar('decoded_by', { length: ULID_LENGTH }),
  },
  (t) => ({ byOrg: index('vin_decodes_org_idx').on(t.orgId, t.branchId, t.createdAt) }),
)

/** Odometer history and rollback check (CC-04). One row per reading captured at
 *  the three existing points (`checkin`, `walkaround`, `delivery`). The
 *  vehicle's `mileageKm` mirrors the latest accepted reading. A reading lower
 *  than the highest earlier one is `flagged` and carries the supervisor
 *  override that let it through. */
export const odometerReadings = pgTable(
  'odometer_readings',
  {
    ...tenant,
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    source: varchar('source', { length: 16 }).notNull(),
    km: integer('km').notNull(),
    recordedBy: varchar('recorded_by', { length: ULID_LENGTH }).notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
    flagged: boolean('flagged').notNull().default(false),
    overrideBy: varchar('override_by', { length: ULID_LENGTH }),
    overrideReason: text('override_reason'),
    overrideAt: timestamp('override_at', { withTimezone: true }),
  },
  (t) => ({
    byVehicle: index('odometer_readings_vehicle_idx').on(t.orgId, t.vehicleId, t.recordedAt),
    byJob: index('odometer_readings_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** Service reminders (kilometre-based) — what a vehicle will need next, due at
 *  a mileage (`dueKm`, evaluated at the odometer capture) or on a date
 *  (`dueDate`, evaluated when the reminder list is read — this deployment has
 *  no scheduler), whichever arrives first. `createdFrom` + `sourceId` trace a
 *  reminder back to the job, invoice or declined line that suggested it. */
export const serviceReminders = pgTable(
  'service_reminders',
  {
    ...tenant,
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    serviceType: varchar('service_type', { length: 80 }).notNull(),
    dueKm: integer('due_km'),
    dueDate: date('due_date'),
    createdFrom: varchar('created_from', { length: 16 }).notNull().default('manual'),
    sourceId: varchar('source_id', { length: ULID_LENGTH }),
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    notes: text('notes'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
  },
  (t) => ({
    /** ADR-009 Tier 2 (`drizzle/0189`): whose vehicle is due.
     *  A single-column key until `0189`. */
    vehicle: foreignKey({
      name: 'service_reminders_vehicle_fk',
      columns: [t.orgId, t.vehicleId],
      foreignColumns: [vehicles.orgId, vehicles.id],
    }).onDelete('restrict'),
    byVehicle: index('service_reminders_vehicle_idx').on(t.orgId, t.vehicleId, t.status),
    byStatus: index('service_reminders_status_idx').on(t.orgId, t.status, t.dueDate),
  }),
)

/** A set of tyres belonging to one vehicle (summer set, winter set…). */
export const tyreSets = pgTable(
  'tyre_sets',
  {
    ...tenant,
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    label: varchar('label', { length: 80 }).notNull(),
    season: varchar('season', { length: 16 }).notNull().default('all_season'),
    status: varchar('status', { length: 16 }).notNull().default('fitted'),
    notes: text('notes'),
  },
  (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('tyre_sets_org_id_key').on(t.orgId, t.id),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose vehicle the set is fitted to.
     *  A single-column key until `0189`. */
    vehicle: foreignKey({
      name: 'tyre_sets_vehicle_fk',
      columns: [t.orgId, t.vehicleId],
      foreignColumns: [vehicles.orgId, vehicles.id],
    }).onDelete('restrict'), byVehicle: index('tyre_sets_vehicle_idx').on(t.orgId, t.vehicleId) }),
)

/** One tyre of a set. `latestTreadTenthsMm` / `lastMeasuredAt` are the latest
 *  row of `tyre_measurements`, written in the same transaction that appends it
 *  — the ledger is the fact, these are its current reading. */
export const tyres = pgTable(
  'tyres',
  {
    ...tenant,
    tyreSetId: varchar('tyre_set_id', { length: ULID_LENGTH }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    position: varchar('position', { length: 8 }).notNull(),
    brand: varchar('brand', { length: 60 }).notNull(),
    size: varchar('size', { length: 24 }).notNull(),
    dotCode: varchar('dot_code', { length: 4 }),
    latestTreadTenthsMm: integer('latest_tread_tenths_mm'),
    lastMeasuredAt: timestamp('last_measured_at', { withTimezone: true }),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `tyre_set_id`. */
    tyreSet: foreignKey({
      name: 'tyres_tyre_set_fk',
      columns: [t.orgId, t.tyreSetId],
      foreignColumns: [tyreSets.orgId, tyreSets.id],
    }).onDelete('restrict'),
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('tyres_org_id_key').on(t.orgId, t.id),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose vehicle the tyre is on.
     *  A single-column key until `0189`. */
    vehicle: foreignKey({
      name: 'tyres_vehicle_fk',
      columns: [t.orgId, t.vehicleId],
      foreignColumns: [vehicles.orgId, vehicles.id],
    }).onDelete('restrict'), bySet: index('tyres_set_idx').on(t.orgId, t.tyreSetId) }),
)

/** Tread measurements — append-only. A trigger refuses UPDATE and DELETE, the
 *  audit log's discipline: a depth once recorded is history. */
export const tyreMeasurements = pgTable(
  'tyre_measurements',
  {
    ...tenant,
    tyreId: varchar('tyre_id', { length: ULID_LENGTH }).notNull(),
    tyreSetId: varchar('tyre_set_id', { length: ULID_LENGTH }).notNull(),
    treadTenthsMm: integer('tread_tenths_mm').notNull(),
    pressureKpa: integer('pressure_kpa'),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    note: varchar('note', { length: 300 }),
    measuredAt: timestamp('measured_at', { withTimezone: true }).notNull().defaultNow(),
    measuredBy: varchar('measured_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `tyre_id`. */
    tyre: foreignKey({
      name: 'tyre_measurements_tyre_fk',
      columns: [t.orgId, t.tyreId],
      foreignColumns: [tyres.orgId, tyres.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `tyre_set_id`. */
    tyreSet: foreignKey({
      name: 'tyre_measurements_tyre_set_fk',
      columns: [t.orgId, t.tyreSetId],
      foreignColumns: [tyreSets.orgId, tyreSets.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose car was measured.
     *  A single-column key until `0189`. */
    jobCard: foreignKey({
      name: 'tyre_measurements_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'), byTyre: index('tyre_measurements_tyre_idx').on(t.orgId, t.tyreId, t.measuredAt) }),
)
