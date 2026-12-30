import { sql } from 'drizzle-orm'
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { ULID_LENGTH, money } from './_columns'
import { tenant } from './_tenant'

/* ── C4: spare parts flow (`drizzle/0229`, HANDOFF §7, P1–P3). ── */

/** A parts request (PR-YYYY-NNNN) for one job card; its lines are
 *  `job_part_requests` rows. Sent means priced at sale prices, valid to the end
 *  of the branch's local day. CHECKs are SQL only. */
export const partsRequests = pgTable(
  'parts_requests',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    jobCode: varchar('job_code', { length: 32 }).notNull(),
    vehicleLabel: varchar('vehicle_label', { length: 200 }),
    reason: varchar('reason', { length: 500 }).notNull(),
    requestedBy: varchar('requested_by', { length: ULID_LENGTH }).notNull(),
    status: varchar('status', { length: 24 }).notNull().default('open'),
    markupBps: integer('markup_bps'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    sentBy: varchar('sent_by', { length: ULID_LENGTH }),
    priceValidUntil: timestamp('price_valid_until', { withTimezone: true }),
    keepOldParts: boolean('keep_old_parts').notNull().default(false),
    /** Parts for rework (`drizzle/0231`): never billed, no supplement. */
    rework: boolean('rework').notNull().default(false),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    subtotalHalalas: money('subtotal_halalas'),
    vatHalalas: money('vat_halalas'),
    totalHalalas: money('total_halalas'),
  },
  (t) => ({
    orgScopedId: uniqueIndex('parts_requests_org_id_key').on(t.orgId, t.id),
    codePerOrg: uniqueIndex('parts_requests_org_code_idx').on(t.orgId, t.code),
    byJob: index('parts_requests_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** A flow line's sale price and the storekeeper's pick. Staff only. */
export const partsLinePrices = pgTable(
  'parts_line_prices',
  {
    ...tenant,
    partsRequestId: varchar('parts_request_id', { length: ULID_LENGTH }).notNull(),
    jobPartRequestId: varchar('job_part_request_id', { length: ULID_LENGTH }).notNull(),
    /** `stock` · `supplier`. */
    source: varchar('source', { length: 16 }).notNull(),
    saleUnitHalalas: money('sale_unit_halalas'),
    chosenQuoteId: varchar('chosen_quote_id', { length: ULID_LENGTH }),
    chosenBy: varchar('chosen_by', { length: ULID_LENGTH }),
    chosenAt: timestamp('chosen_at', { withTimezone: true }),
  },
  (t) => ({
    perLine: uniqueIndex('parts_line_prices_line_idx').on(t.orgId, t.jobPartRequestId),
    byRequest: index('parts_line_prices_request_idx').on(t.orgId, t.partsRequestId),
  }),
)

/** One RFQ (RFQ-YYYY-NNNN) per non-stock request line. */
export const rfqs = pgTable(
  'rfqs',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    partsRequestId: varchar('parts_request_id', { length: ULID_LENGTH }).notNull(),
    jobPartRequestId: varchar('job_part_request_id', { length: ULID_LENGTH }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('open'),
  },
  (t) => ({
    orgScopedId: uniqueIndex('rfqs_org_id_key').on(t.orgId, t.id),
    codePerOrg: uniqueIndex('rfqs_org_code_idx').on(t.orgId, t.code),
    perLine: uniqueIndex('rfqs_line_idx').on(t.orgId, t.jobPartRequestId).where(sql`${t.deletedAt} is null`),
  }),
)

export const rfqSuppliers = pgTable(
  'rfq_suppliers',
  {
    ...tenant,
    rfqId: varchar('rfq_id', { length: ULID_LENGTH }).notNull(),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }).notNull(),
  },
  (t) => ({
    pair: uniqueIndex('rfq_suppliers_pair_idx').on(t.orgId, t.rfqId, t.supplierId),
  }),
)

/** A supplier's quote on an RFQ: what one unit costs us. Never customer-facing. */
export const supplierQuotes = pgTable(
  'supplier_quotes',
  {
    ...tenant,
    rfqId: varchar('rfq_id', { length: ULID_LENGTH }).notNull(),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }).notNull(),
    /** `oem` · `aftermarket`. */
    partKind: varchar('part_kind', { length: 16 }).notNull(),
    unitCostHalalas: money('unit_cost_halalas').notNull(),
    etaDays: integer('eta_days').notNull(),
    note: varchar('note', { length: 500 }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('supplier_quotes_org_id_key').on(t.orgId, t.id),
    onePerSupplier: uniqueIndex('supplier_quotes_one_per_supplier_idx')
      .on(t.orgId, t.rfqId, t.supplierId)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** The customer's decision on a parts request. Append-only (SQL trigger). */
export const partsCustomerApprovals = pgTable(
  'parts_customer_approvals',
  {
    ...tenant,
    partsRequestId: varchar('parts_request_id', { length: ULID_LENGTH }).notNull(),
    /** `approved` · `rejected`. */
    decision: varchar('decision', { length: 16 }).notNull(),
    approvedLineIds: jsonb('approved_line_ids').$type<string[]>().notNull(),
    declinedLineIds: jsonb('declined_line_ids').$type<string[]>().notNull(),
    keepOldParts: boolean('keep_old_parts').notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    /** `portal` · `app`. */
    channel: varchar('channel', { length: 8 }).notNull(),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
    subtotalHalalas: money('subtotal_halalas').notNull(),
    vatHalalas: money('vat_halalas').notNull(),
    totalHalalas: money('total_halalas').notNull(),
    note: varchar('note', { length: 500 }),
  },
  (t) => ({
    byRequest: index('parts_customer_approvals_request_idx').on(t.orgId, t.partsRequestId, t.at),
  }),
)

/** A goods receipt (GRN-YYYY-NNNN), written by
 *  `POST /procurement/purchase-orders/:id/receive`. Its id is the ledger
 *  posting's `source_id`. */
export const goodsReceipts = pgTable(
  'goods_receipts',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    purchaseOrderId: varchar('purchase_order_id', { length: ULID_LENGTH }).notNull(),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    receivedBy: varchar('received_by', { length: ULID_LENGTH }).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
    photoRefs: jsonb('photo_refs').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    note: text('note'),
  },
  (t) => ({
    orgScopedId: uniqueIndex('goods_receipts_org_id_key').on(t.orgId, t.id),
    codePerOrg: uniqueIndex('goods_receipts_org_code_idx').on(t.orgId, t.code),
    byPo: index('goods_receipts_po_idx').on(t.orgId, t.purchaseOrderId),
  }),
)

/** One received PO line: `accepted = received − damaged` (SQL CHECK). */
export const goodsReceiptLines = pgTable(
  'goods_receipt_lines',
  {
    ...tenant,
    goodsReceiptId: varchar('goods_receipt_id', { length: ULID_LENGTH }).notNull(),
    purchaseOrderLineId: varchar('purchase_order_line_id', { length: ULID_LENGTH }).notNull(),
    jobPartRequestId: varchar('job_part_request_id', { length: ULID_LENGTH }),
    partId: varchar('part_id', { length: ULID_LENGTH }),
    receivedQty: integer('received_qty').notNull(),
    damagedQty: integer('damaged_qty').notNull().default(0),
    acceptedQty: integer('accepted_qty').notNull(),
    binLocation: varchar('bin_location', { length: 32 }),
    unitCostHalalas: money('unit_cost_halalas').notNull(),
  },
  (t) => ({
    orgScopedId: uniqueIndex('goods_receipt_lines_org_id_key').on(t.orgId, t.id),
    byReceipt: index('goods_receipt_lines_receipt_idx').on(t.orgId, t.goodsReceiptId),
    byPoLine: index('goods_receipt_lines_po_line_idx').on(t.orgId, t.purchaseOrderLineId),
  }),
)

/** The supplier invoice's lines against a `supplier_bills` row, written once
 *  and never edited (SQL trigger). */
export const supplierInvoiceLines = pgTable(
  'supplier_invoice_lines',
  {
    ...tenant,
    supplierBillId: varchar('supplier_bill_id', { length: ULID_LENGTH }).notNull(),
    purchaseOrderLineId: varchar('purchase_order_line_id', { length: ULID_LENGTH }).notNull(),
    qty: integer('qty').notNull(),
    unitHalalas: money('unit_halalas').notNull(),
  },
  (t) => ({
    pair: uniqueIndex('supplier_invoice_lines_pair_idx').on(t.orgId, t.supplierBillId, t.purchaseOrderLineId),
  }),
)

/** Parts going back to a supplier (RTN-YYYY-NNNN): damaged on arrival (a GRN
 *  line) or issued and unused (a request line). */
export const supplierReturns = pgTable(
  'supplier_returns',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    reason: varchar('reason', { length: 24 }).notNull(),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    goodsReceiptLineId: varchar('goods_receipt_line_id', { length: ULID_LENGTH }),
    jobPartRequestId: varchar('job_part_request_id', { length: ULID_LENGTH }),
    qty: integer('qty').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('requested'),
    note: varchar('note', { length: 500 }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('supplier_returns_org_id_key').on(t.orgId, t.id),
    codePerOrg: uniqueIndex('supplier_returns_org_code_idx').on(t.orgId, t.code),
  }),
)

/** The credit note a supplier return is expected to bring. Expected, not
 *  booked: the supplier's own credit note is the document. */
export const supplierCreditNotesExpected = pgTable(
  'supplier_credit_notes_expected',
  {
    ...tenant,
    supplierReturnId: varchar('supplier_return_id', { length: ULID_LENGTH }).notNull(),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    amountHalalas: money('amount_halalas').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('expected'),
  },
  (t) => ({
    perReturn: uniqueIndex('supplier_credit_notes_expected_return_idx').on(t.orgId, t.supplierReturnId),
  }),
)
