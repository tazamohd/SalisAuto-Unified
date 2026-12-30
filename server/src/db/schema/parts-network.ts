/** The parts supply network: members, requests, quotations and orders. */
import {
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
import { money, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { suppliers } from './procurement'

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
     *  trading peer (another garage) and not a vendor of record. The link is
     *  a composite, tenant-scoped key (`drizzle/0137` converted 0024's
     *  single-column key, which accepted a foreign tenant's id). */
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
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
    /* Composite since `drizzle/0137`: same-tenant by construction. RESTRICT,
     *  not 0024's SET NULL — a composite SET NULL would null `org_id` too. */
    supplier: foreignKey({
      name: 'parts_network_members_supplier_fk',
      columns: [t.orgId, t.supplierId],
      foreignColumns: [suppliers.orgId, suppliers.id],
    }).onDelete('restrict'),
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
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `parts_network_quotations` and `parts_network_orders`. */
    orgScopedId: uniqueIndex('parts_network_requests_org_id_key').on(t.orgId, t.id),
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
    /** Since `drizzle/0155` a quotation prices its request's part lines in
     *  `parts_network_quotation_lines`. These two header columns are the
     *  summary of its first priced line (lowest request `line_no`): its unit
     *  price, and `qtyAvailable` summed across every priced line. Written by
     *  the server from the lines, never posted alongside them. */
    unitPriceHalalas: money('unit_price_halalas').notNull().default(0),
    qtyAvailable: integer('qty_available').notNull().default(0),
    /** The quote's total, `partsNetworkQuotationCoverage` over its lines:
     *  Σ min(requested qty, qty available) × unit price. Computed by the server
     *  whenever the lines are written (`drizzle/0155`), never posted. */
    totalHalalas: money('total_halalas').notNull().default(0),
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
    /* Composite since `drizzle/0137` (converted from 0024's single-column
     *  key): an offer belongs to one of this organization's requests. */
    orgScopedId: uniqueIndex('parts_network_quotations_org_id_key').on(t.orgId, t.id),
    request: foreignKey({
      name: 'parts_network_quotations_request_fk',
      columns: [t.orgId, t.requestId],
      foreignColumns: [partsNetworkRequests.orgId, partsNetworkRequests.id],
    }).onDelete('restrict'),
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
    /** Σ of the order lines' totals (`drizzle/0155`), computed by the server,
     *  never posted. A single-line order's total is `qty × unitPriceHalalas`.
     *  `partName`, `qty` and `unitPriceHalalas` above are the summary of the
     *  lines: the first line's part and price, and the quantity summed. */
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
    /* `drizzle/0155`: the composite FK target `parts_network_order_lines`
     *  needs, as `parts_network_requests_org_id_key` is for quotations. */
    orgScopedId: uniqueIndex('parts_network_orders_org_id_key').on(t.orgId, t.id),
    /* ADR-009 Tier 1 (`drizzle/0137`): an order's price comes from the
     *  accepted quotation, and it belongs to its request. */
    quotation: foreignKey({
      name: 'parts_network_orders_quotation_fk',
      columns: [t.orgId, t.quotationId],
      foreignColumns: [partsNetworkQuotations.orgId, partsNetworkQuotations.id],
    }).onDelete('restrict'),
    request: foreignKey({
      name: 'parts_network_orders_request_fk',
      columns: [t.orgId, t.requestId],
      foreignColumns: [partsNetworkRequests.orgId, partsNetworkRequests.id],
    }).onDelete('restrict'),
  }),
)

/** The part lines of a network request (`drizzle/0155`). A request asks for
 *  1..N parts; the request row's `partSku`, `partName`, `partNumber` are line
 *  1's, and its `qty` is the sum across lines, kept by the writer so every
 *  reader of the header (the supplier portal, the procurement task lists) still
 *  reads a true summary. Lines change only while no quotation has arrived:
 *  after that they are what the quotations priced. */
export const partsNetworkRequestLines = pgTable(
  'parts_network_request_lines',
  {
    ...tenant,
    requestId: varchar('request_id', { length: ULID_LENGTH }).notNull(),
    /** 1-based position on the request, as the form listed the parts. */
    lineNo: integer('line_no').notNull(),
    /** This workshop's own `parts.sku`, a loose reference as on the header. */
    partSku: varchar('part_sku', { length: 64 }),
    partName: varchar('part_name', { length: 200 }).notNull(),
    partNumber: varchar('part_number', { length: 64 }),
    qty: integer('qty').notNull(),
    notes: text('notes'),
  },
  (t) => ({
    byRequest: index('parts_network_request_lines_request_idx').on(t.orgId, t.requestId, t.lineNo),
    lineNoPerRequest: uniqueIndex('parts_network_request_lines_request_line_no_idx').on(t.requestId, t.lineNo),
    /* Composite FK target for the quotation and order lines. */
    orgScopedId: uniqueIndex('parts_network_request_lines_org_id_key').on(t.orgId, t.id),
    request: foreignKey({
      name: 'parts_network_request_lines_request_fk',
      columns: [t.orgId, t.requestId],
      foreignColumns: [partsNetworkRequests.orgId, partsNetworkRequests.id],
    }).onDelete('restrict'),
  }),
)

/** One request line as a quotation prices it (`drizzle/0155`). A quotation
 *  may leave out lines its member cannot supply, but prices at least one, and
 *  never the same line twice. There is no counter-offer: a price is the
 *  member's, entered once and editable only while the quote is pending. */
export const partsNetworkQuotationLines = pgTable(
  'parts_network_quotation_lines',
  {
    ...tenant,
    quotationId: varchar('quotation_id', { length: ULID_LENGTH }).notNull(),
    requestLineId: varchar('request_line_id', { length: ULID_LENGTH }).notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    qtyAvailable: integer('qty_available').notNull().default(0),
  },
  (t) => ({
    byQuotation: index('parts_network_quotation_lines_quotation_idx').on(t.orgId, t.quotationId),
    byRequestLine: index('parts_network_quotation_lines_request_line_idx').on(t.orgId, t.requestLineId),
    onePricePerLine: uniqueIndex('parts_network_quotation_lines_quotation_line_idx').on(
      t.quotationId,
      t.requestLineId,
    ),
    quotation: foreignKey({
      name: 'parts_network_quotation_lines_quotation_fk',
      columns: [t.orgId, t.quotationId],
      foreignColumns: [partsNetworkQuotations.orgId, partsNetworkQuotations.id],
    }).onDelete('restrict'),
    requestLine: foreignKey({
      name: 'parts_network_quotation_lines_request_line_fk',
      columns: [t.orgId, t.requestLineId],
      foreignColumns: [partsNetworkRequestLines.orgId, partsNetworkRequestLines.id],
    }).onDelete('restrict'),
  }),
)

/** What an order bought, line by line (`drizzle/0155`). Raised from the
 *  accepted quotation's lines by the accept route, or one line for an order
 *  agreed directly. `requestLineId` is null for that direct order, which
 *  answers no request. `totalHalalas` is `qty × unitPriceHalalas`, computed by
 *  the server. */
export const partsNetworkOrderLines = pgTable(
  'parts_network_order_lines',
  {
    ...tenant,
    orderId: varchar('order_id', { length: ULID_LENGTH }).notNull(),
    requestLineId: varchar('request_line_id', { length: ULID_LENGTH }),
    lineNo: integer('line_no').notNull(),
    partName: varchar('part_name', { length: 200 }).notNull(),
    qty: integer('qty').notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    totalHalalas: money('total_halalas').notNull(),
  },
  (t) => ({
    byOrder: index('parts_network_order_lines_order_idx').on(t.orgId, t.orderId, t.lineNo),
    byRequestLine: index('parts_network_order_lines_request_line_idx').on(t.orgId, t.requestLineId),
    order: foreignKey({
      name: 'parts_network_order_lines_order_fk',
      columns: [t.orgId, t.orderId],
      foreignColumns: [partsNetworkOrders.orgId, partsNetworkOrders.id],
    }).onDelete('restrict'),
    requestLine: foreignKey({
      name: 'parts_network_order_lines_request_line_fk',
      columns: [t.orgId, t.requestLineId],
      foreignColumns: [partsNetworkRequestLines.orgId, partsNetworkRequestLines.id],
    }).onDelete('restrict'),
  }),
)
