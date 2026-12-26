/** Inventory: parts, stock movements and per-branch stock, reorder rules,
 *  warehouse zones, catalogue lookups and part warranties. */
import { sql } from 'drizzle-orm'
import {
  boolean,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { money, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { jobCards } from './jobs'
import { organizations } from './organizations'
import { branches } from './tenancy'
import { vehicles } from './customers-vehicles'
import { suppliers } from './procurement'
import { invoiceLines } from './invoicing'

export const parts = pgTable(
  'parts',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    sku: varchar('sku', { length: 64 }).notNull(),
    priceHalalas: money('price_halalas').notNull().default(0),
    /** Redacted from roles that may not see margin (`FIELD_RULES`).
     *
     *  **Not null from migration 0216.** A part with no cost on record cannot
     *  be valued when it moves: its stock never reaches the chart of accounts,
     *  and the stock figure is short by whatever that stock is worth. A part
     *  added from now on must carry one (the contract's `partCreate`), and
     *  the parts already in the catalogue were priced by
     *  `scripts/backfill-part-costs.ts` — the number the organization itself
     *  paid for the part, never one this codebase invented. */
    costHalalas: money('cost_halalas').notNull(),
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
    /** Shown in the customer app's marketplace (BLK-013, `drizzle/0045`).
     *  Defaults to hidden; `r_self` lets a customer read only visible rows. */
    customerVisible: boolean('customer_visible').notNull().default(false),
    /** What the SKU is unique on (`drizzle/0185`): upper case, ASCII digits,
     *  no spaces. Computed by the database, never written. */
    skuKey: varchar('sku_key', { length: 64 }).generatedAlwaysAs(sql`public.salis_sku_key("sku")`),
    /** See `customers.duplicateOfId`. */
    duplicateOfId: varchar('duplicate_of_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    skuPerOrg: uniqueIndex('parts_org_sku_idx')
      .on(t.orgId, t.skuKey)
      .where(sql`${t.deletedAt} is null and ${t.duplicateOfId} is null`),
    byOrg: index('parts_org_idx').on(t.orgId, t.branchId),
    byZone: index('parts_org_zone_idx').on(t.orgId, t.zoneCode),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `inventory_movements.part_id`. */
    orgScopedId: uniqueIndex('parts_org_id_key').on(t.orgId, t.id),
    duplicateOf: foreignKey({
      name: 'parts_duplicate_of_fk',
      columns: [t.orgId, t.duplicateOfId],
      foreignColumns: [t.orgId, t.id],
    }).onDelete('restrict'),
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
    /** Which branch's shelf this row moved (`part_branch_stock`, 0137): a
     *  transfer's debit names the source and its credit the destination.
     *  `branch_id` stays the branch of the account that booked it. Null before
     *  0137, and on a movement of unallocated stock only. */
    /* The reference is the composite key in the table config below: a
     *  single-column `.references()` cannot carry the tenant column, and
     *  declaring both would re-assert the shape `0190` removed. */
    stockBranchId: varchar('stock_branch_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `stock_branch_id`. */
    stockBranch: foreignKey({
      name: 'inventory_movements_stock_branch_fk',
      columns: [t.orgId, t.stockBranchId],
      foreignColumns: [branches.orgId, branches.id],
    }).onDelete('restrict'),
    byPart: index('inventory_movements_part_idx').on(t.orgId, t.partId),
    /* ADR-009 Tier 1 (`drizzle/0137`): stock on hand is the sum of
     *  movements; a movement naming no part breaks the reconstruction. */
    part: foreignKey({
      name: 'inventory_movements_part_fk',
      columns: [t.orgId, t.partId],
      foreignColumns: [parts.orgId, parts.id],
    }).onDelete('restrict'),
  }),
)

/** How much of a part each branch's shelf holds (2030-XBS, 0137).
 *
 *  `parts.on_hand` stays the organization's total; these rows split it, and
 *  what they do not account for is unallocated. Written only by the
 *  `part_branch_stock_apply()` function under the part's row lock — the
 *  application role holds SELECT and nothing else (`scripts/migrate.ts`). No
 *  `r_branch` policy: every branch of the organization may read every
 *  branch's quantities, which is what makes the cross-branch view possible. */
export const partBranchStock = pgTable(
  'part_branch_stock',
  {
    orgId: varchar('org_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    /* The reference is the composite `(org_id, part_id)` key in the table
     *  config below: a single-column `.references()` cannot carry the tenant
     *  column, and declaring both would re-assert the shape `0189` removed. */
    partId: varchar('part_id', { length: ULID_LENGTH }).notNull(),
    branchId: varchar('branch_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    onHand: integer('on_hand').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    /** ADR-009 Tier 1 straggler (`drizzle/0189`): the part whose on-hand stock this row IS (missed in 0188).
     *  A single-column key until `0189`. */
    part: foreignKey({
      name: 'part_branch_stock_part_fk',
      columns: [t.orgId, t.partId],
      foreignColumns: [parts.orgId, parts.id],
    }).onDelete('restrict'),
    pk: primaryKey({ name: 'part_branch_stock_pk', columns: [t.orgId, t.partId, t.branchId] }),
    byBranch: index('part_branch_stock_branch_idx').on(t.orgId, t.branchId),
  }),
)

/** Auto-reorder rules (BLK-013 wave 2, pack AB). One live rule per part: the
 *  recorded point at which available stock is low enough to reorder, the
 *  quantity to ask for, and an optional preferred supplier. The evaluation
 *  turns a due rule into a **draft** row in `requisitions` — never a parallel
 *  requisition model, never submitted, approved or ordered. `pausedAt` is
 *  derived from the `active` ⇄ `paused` transition; the two `last*` columns
 *  are written by the evaluation only. See `drizzle/0068_reorder_rules.sql`. */
export const reorderRules = pgTable(
  'reorder_rules',
  {
    ...tenant,
    /* The reference is the composite `(org_id, part_id)` key in the table
     *  config below. `drizzle/0188` converted it but left this
     *  single-column `.references()` behind, so the schema claimed a key the
     *  database no longer had; `0189` removes the claim. */
    partId: varchar('part_id', { length: ULID_LENGTH }).notNull(),
    reorderPoint: integer('reorder_point').notNull(),
    reorderQty: integer('reorder_qty').notNull(),
    /* The reference is the composite key in the table config below: a
     *  single-column `.references()` cannot carry the tenant column, and
     *  declaring both would re-assert the shape `0190` removed. */
    preferredSupplierId: varchar('preferred_supplier_id', { length: ULID_LENGTH }),
    /** `active` · `paused`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    pausedAt: timestamp('paused_at', { withTimezone: true }),
    lastTriggeredAt: timestamp('last_triggered_at', { withTimezone: true }),
    /* The reference is the composite key in the table config below: a
     *  single-column `.references()` cannot carry the tenant column, and
     *  declaring both would re-assert the shape `0190` removed. */
    lastRequisitionId: varchar('last_requisition_id', { length: ULID_LENGTH }),
    notes: text('notes'),
  },
  (t) => ({
    livePerPart: uniqueIndex('reorder_rules_org_part_live_idx')
      .on(t.orgId, t.partId)
      .where(sql`${t.deletedAt} is null`),
    byOrg: index('reorder_rules_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 Tier 1 (`drizzle/0188`): the part whose stock the reorder
     *  quantity replenishes. A single-column key until `0188`. */
    part: foreignKey({
      name: 'reorder_rules_part_fk',
      columns: [t.orgId, t.partId],
      foreignColumns: [parts.orgId, parts.id],
    }).onDelete('restrict'),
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

/** The parts-catalogue lookup log (TecDoc, `drizzle/0156`).
 *
 *  One row per question a workshop asked the catalogue — a search by article,
 *  OE or trade number, or the articles for one of its vehicles — with how many
 *  articles came back and from which transport. `mock` is on the row because
 *  the only transport this build ships is the mock, and a log that could not
 *  say so would read like a catalogue had been consulted.
 *
 *  `articles` is a bounded cache of the answer: the requirements ask for
 *  responses to be cached to spare the subscription, so a repeated question
 *  within `expires_at` is served from here. The row outlives the cache; a
 *  purge nulls `articles` and `expires_at` and keeps the record of the ask.
 *  No credential and no provider error body is ever stored here. */
export const partsCatalogLookups = pgTable(
  'parts_catalog_lookups',
  {
    ...tenant,
    /** `tecdoc` — the Integration Center's catalog key. */
    providerKey: varchar('provider_key', { length: 64 }).notNull(),
    /** `search` · `vehicle_applicability` (CHECK). */
    kind: varchar('kind', { length: 32 }).notNull(),
    /** `article_number` · `oe_number` · `trade_number` · `text`; null for a
     *  vehicle question with no narrowing text. */
    searchType: varchar('search_type', { length: 24 }),
    query: varchar('query', { length: 160 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    resultCount: integer('result_count').notNull().default(0),
    /** `mock` · `live` (CHECK). */
    source: varchar('source', { length: 16 }).notNull(),
    mock: boolean('mock').notNull(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    articles: jsonb('articles').$type<unknown[]>(),
    requestedBy: varchar('requested_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    byOrg: index('parts_catalog_lookups_org_idx').on(t.orgId, t.branchId, t.fetchedAt),
    byVehicle: index('parts_catalog_lookups_vehicle_idx').on(t.orgId, t.vehicleId),
    /* ADR-009: a lookup about a vehicle names one of this organization's. */
    vehicle: foreignKey({
      name: 'parts_catalog_lookups_vehicle_fk',
      columns: [t.orgId, t.vehicleId],
      foreignColumns: [vehicles.orgId, vehicles.id],
    }).onDelete('restrict'),
  }),
)

/** Catalogue references on a stock part (TecDoc, `drizzle/0156`).
 *
 *  A brand's article number and the OE numbers it replaces, recorded against
 *  one of the workshop's own `parts` rows. A parts clerk types these in today
 *  (`source = 'manual'`); a catalogue answer saves them tomorrow (`catalog`,
 *  with the provider's `article_id`). Either way they are the workshop's data
 *  and need no subscription to read or write. The normalised article number
 *  is what the partial unique index compares, so "34 11 6 794 300" and
 *  "34116794300" cannot both be live on one part; the typed form is kept for
 *  display. */
export const partCatalogReferences = pgTable(
  'part_catalog_references',
  {
    ...tenant,
    partId: varchar('part_id', { length: ULID_LENGTH }).notNull(),
    providerKey: varchar('provider_key', { length: 64 }).notNull(),
    /** `manual` · `catalog` (CHECK). */
    source: varchar('source', { length: 16 }).notNull(),
    brandName: varchar('brand_name', { length: 120 }).notNull(),
    articleNumber: varchar('article_number', { length: 80 }).notNull(),
    /** `normalizePartNumber(article_number)` — upper-cased, separators removed. */
    articleNumberNormalized: varchar('article_number_normalized', { length: 80 }).notNull(),
    oeNumbers: jsonb('oe_numbers').$type<string[]>().notNull().default([]),
    /** The catalogue's own id for the article, when the reference came from
     *  one. Null for a typed-in reference. */
    articleId: varchar('article_id', { length: 64 }),
    note: varchar('note', { length: 500 }),
  },
  (t) => ({
    byPart: index('part_catalog_references_part_idx').on(t.orgId, t.partId),
    liveUnique: uniqueIndex('part_catalog_references_live_idx')
      .on(t.orgId, t.partId, t.articleNumberNormalized)
      .where(sql`${t.deletedAt} IS NULL`),
    /* ADR-009: a reference belongs to one of this organization's parts. */
    part: foreignKey({
      name: 'part_catalog_references_part_fk',
      columns: [t.orgId, t.partId],
      foreignColumns: [parts.orgId, parts.id],
    }).onDelete('restrict'),
  }),
)

/** Customer part warranties (GL-07, `drizzle/0136`) — one row per part fitted
 *  to a customer's car on a job card: the part number as invoiced, the
 *  invoice line it was billed on, its manufacture date, the warranty window
 *  and, optionally on the same record, the labour warranty on the fitting.
 *  Not `equipment_warranties`, which is cover on the shop's own tools.
 *
 *  `pending` until the line is closed to `fitted` by
 *  `POST /part-warranties/:id/close`, which refuses a line without its new-
 *  and old-part photos when the garage has switched the photo rule on
 *  (`PART_WARRANTY_PHOTOS_FLAG`). Dates are calendar dates; `warrantyEnd` is
 *  inclusive. The job card's vehicle, label and customer are copied in at
 *  creation, so the vehicle's history reads the cover without a join. */
export const customerPartWarranties = pgTable(
  'customer_part_warranties',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    jobCardCode: varchar('job_card_code', { length: 32 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    invoiceLineId: varchar('invoice_line_id', { length: ULID_LENGTH }),
    partId: varchar('part_id', { length: ULID_LENGTH }),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    partNumber: varchar('part_number', { length: 64 }).notNull(),
    partName: varchar('part_name', { length: 300 }).notNull(),
    serialNumber: varchar('serial_number', { length: 80 }),
    manufactureDate: date('manufacture_date'),
    warrantyStart: date('warranty_start').notNull(),
    warrantyEnd: date('warranty_end').notNull(),
    labourWarrantyEnd: date('labour_warranty_end'),
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    fittedAt: timestamp('fitted_at', { withTimezone: true }),
    fittedBy: varchar('fitted_by', { length: ULID_LENGTH }),
    notes: text('notes'),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `invoice_line_id`. */
    invoiceLine: foreignKey({
      name: 'customer_part_warranties_invoice_line_fk',
      columns: [t.orgId, t.invoiceLineId],
      foreignColumns: [invoiceLines.orgId, invoiceLines.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): the job that fitted the warranted part.
     *  A single-column key until `0189`. */
    jobCard: foreignKey({
      name: 'customer_part_warranties_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    byVehicle: index('customer_part_warranties_vehicle_idx').on(t.orgId, t.vehicleId, t.warrantyEnd),
    byJob: index('customer_part_warranties_job_idx').on(t.orgId, t.jobCardId),
    byOrg: index('customer_part_warranties_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 (`drizzle/0188`): a legal target for the claims made against a
     *  warranty. */
    orgScopedId: uniqueIndex('customer_part_warranties_org_id_key').on(t.orgId, t.id),
  }),
)

/** A claim against the part's supplier or its manufacturer (GL-07). Its own
 *  lifecycle (`PART_WARRANTY_CLAIM_TRANSITIONS`), moved only by
 *  `POST /part-warranty-claims/:id/transition`. `recoveredHalalas` is not
 *  capped at `claimedHalalas`: a supplier that also pays the labour it caused
 *  recovers more than the part was claimed at. */
export const partWarrantyClaims = pgTable(
  'part_warranty_claims',
  {
    ...tenant,
    claimNumber: varchar('claim_number', { length: 32 }).notNull(),
    partWarrantyId: varchar('part_warranty_id', { length: ULID_LENGTH }).notNull(),
    claimAgainst: varchar('claim_against', { length: 16 }).notNull(),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    oemName: varchar('oem_name', { length: 200 }),
    reason: text('reason').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    claimedHalalas: money('claimed_halalas').notNull().default(0),
    recoveredHalalas: money('recovered_halalas'),
    settlementKind: varchar('settlement_kind', { length: 16 }),
    externalReference: varchar('external_reference', { length: 80 }),
    decisionNotes: text('decision_notes'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    settledAt: timestamp('settled_at', { withTimezone: true }),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('part_warranty_claims_org_number_idx').on(t.orgId, t.claimNumber),
    byWarranty: index('part_warranty_claims_warranty_idx').on(t.orgId, t.partWarrantyId),
    byOrg: index('part_warranty_claims_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 Tier 1 (`drizzle/0188`): the warranty the claimed and recovered
     *  amounts are taken against, and the supplier the recovery is claimed
     *  from. Both were single-column keys until `0188`. */
    warranty: foreignKey({
      name: 'part_warranty_claims_part_warranty_fk',
      columns: [t.orgId, t.partWarrantyId],
      foreignColumns: [customerPartWarranties.orgId, customerPartWarranties.id],
    }).onDelete('restrict'),
    supplier: foreignKey({
      name: 'part_warranty_claims_supplier_fk',
      columns: [t.orgId, t.supplierId],
      foreignColumns: [suppliers.orgId, suppliers.id],
    }).onDelete('restrict'),
  }),
)
