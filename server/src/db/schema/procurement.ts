/** Procurement: suppliers, requisitions, purchase orders and supplier bills
 *  (accounts payable). */
import { sql } from 'drizzle-orm'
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

/** A tenant-owned vendor directory. The parts network carried only free-text
 *  supplier names; a purchase order references a supplier row by id (F-022). */
export const suppliers = pgTable(
  'suppliers',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    contactName: varchar('contact_name', { length: 200 }),
    contactPhone: varchar('contact_phone', { length: 32 }),
    contactEmail: varchar('contact_email', { length: 254 }),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('suppliers_org_code_idx').on(t.orgId, t.code),
    byOrg: index('suppliers_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `parts_network_members.supplier_id` (composite since 0137). */
    orgScopedId: uniqueIndex('suppliers_org_id_key').on(t.orgId, t.id),
  }),
)

/** A request to buy, raised into a purchase order once approved (F-022). The
 *  estimated total is summed from the lines by the server, never sent. */
export const requisitions = pgTable(
  'requisitions',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    requesterName: varchar('requester_name', { length: 200 }).notNull(),
    department: varchar('department', { length: 160 }),
    priority: varchar('priority', { length: 16 }).notNull().default('normal'),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    neededBy: date('needed_by'),
    estimatedTotalHalalas: money('estimated_total_halalas').notNull().default(0),
    notes: text('notes'),
    /** Segregation of duties: the submitter may not also approve. */
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('requisitions_org_code_idx').on(t.orgId, t.code),
    byOrg: index('requisitions_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `requisition_lines.requisition_id`. */
    orgScopedId: uniqueIndex('requisitions_org_id_key').on(t.orgId, t.id),
  }),
)

export const requisitionLines = pgTable(
  'requisition_lines',
  {
    ...tenant,
    requisitionId: varchar('requisition_id', { length: ULID_LENGTH }).notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    qty: integer('qty').notNull(),
    estUnitPriceHalalas: money('est_unit_price_halalas').notNull(),
    sort: integer('sort').notNull().default(0),
  },
  (t) => ({
    byReq: index('requisition_lines_req_idx').on(t.orgId, t.requisitionId),
    /* ADR-009 Tier 1 (`drizzle/0137`): committed spend — the estimated total
     *  is summed from these lines by the server. */
    requisition: foreignKey({
      name: 'requisition_lines_requisition_fk',
      columns: [t.orgId, t.requisitionId],
      foreignColumns: [requisitions.orgId, requisitions.id],
    }).onDelete('restrict'),
  }),
)

export const purchaseOrders = pgTable(
  'purchase_orders',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    /** Points at a `suppliers` row when one is chosen; the name is always
     *  carried for display, denormalised like `estimates.customerName`. */
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    supplierName: varchar('supplier_name', { length: 200 }).notNull(),
    /** The approved requisition this order was raised from, when any. */
    requisitionId: varchar('requisition_id', { length: ULID_LENGTH }),
    status: varchar('status', { length: 24 }).notNull().default('draft'),
    subtotalHalalas: money('subtotal_halalas').notNull().default(0),
    taxHalalas: money('tax_halalas').notNull().default(0),
    totalHalalas: money('total_halalas').notNull().default(0),
    notes: text('notes'),
    orderedAt: timestamp('ordered_at', { withTimezone: true }),
    expectedAt: timestamp('expected_at', { withTimezone: true }),
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    /** When the last outstanding line was met (BLK-013 wave 2, pack AB).
     *  Written by the receiving route from that transition, never accepted as
     *  input; null until the order has fully arrived. The lead-time report
     *  reads `ordered_at → received_at`. */
    receivedAt: timestamp('received_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('purchase_orders_org_code_idx').on(t.orgId, t.code),
    byOrg: index('purchase_orders_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `purchase_order_lines.purchase_order_id`. */
    orgScopedId: uniqueIndex('purchase_orders_org_id_key').on(t.orgId, t.id),
  }),
)

export const purchaseOrderLines = pgTable(
  'purchase_order_lines',
  {
    ...tenant,
    purchaseOrderId: varchar('purchase_order_id', { length: ULID_LENGTH }).notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    qty: integer('qty').notNull(),
    /** Running total of quantity received, updated by the receiving route under
     *  the invariant `received ≤ ordered` (§5b). */
    receivedQty: integer('received_qty').notNull().default(0),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    sort: integer('sort').notNull().default(0),
  },
  (t) => ({
    byPo: index('po_lines_po_idx').on(t.orgId, t.purchaseOrderId),
    /* `drizzle/0228`: composite FK target for the parts flow. */
    orgScopedId: uniqueIndex('purchase_order_lines_org_id_key').on(t.orgId, t.id),
    /* ADR-009 Tier 1 (`drizzle/0137`): committed spend — an order's lines
     *  are what was promised. */
    purchaseOrder: foreignKey({
      name: 'purchase_order_lines_po_fk',
      columns: [t.orgId, t.purchaseOrderId],
      foreignColumns: [purchaseOrders.orgId, purchaseOrders.id],
    }).onDelete('restrict'),
  }),
)

/* ── BLK-013 pack S: accounts payable & refunds ── */

/** A supplier's tax invoice, recorded as a payable (`drizzle/0038`).
 *
 *  Draft, then posted (the ledger hears about it), then paid in one or more
 *  payments — or voided, with a reason, while nothing has been paid. Every
 *  move is a named action in `routes/payables.ts`; the collection is read-only
 *  on the generic router, because a generic PATCH or DELETE would move the
 *  status (or remove the row) without the posting that goes with it.
 *
 *  `accrualClearedHalalas` is the part of the net that the linked purchase
 *  order's goods receipts had already credited to 2000 Accounts Payable: the
 *  posting credits payables only for VAT + (net − cleared), so a PO-linked
 *  bill never books the same goods into payables twice. The duplicate-bill
 *  control is the expression index in the migration (`lower(supplier_bill_
 *  number)` per supplier among live non-void bills); drizzle cannot declare an
 *  expression column in `.on(...)` portably, so it lives in SQL only. */
export const supplierBills = pgTable(
  'supplier_bills',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    /* The reference is the composite key in the table config below. This
     *  column also carried a single-column `.references()` that no migration
     *  ever created, so the schema asserted a key the database never had
     *  (ADR-009 follow-up 8, `drizzle/0191`). */
    supplierId: varchar('supplier_id', { length: ULID_LENGTH })
      .notNull()
      ,
    supplierName: varchar('supplier_name', { length: 200 }).notNull(),
    supplierVatNumber: varchar('supplier_vat_number', { length: 20 }),
    supplierBillNumber: varchar('supplier_bill_number', { length: 64 }).notNull(),
    /** The supplier tax invoice's date: the input-VAT tax point. */
    billDate: date('bill_date').notNull(),
    dueDate: date('due_date').notNull(),
    /* The reference is the composite key in the table config below. This
     *  column also carried a single-column `.references()` that no migration
     *  ever created, so the schema asserted a key the database never had
     *  (ADR-009 follow-up 8, `drizzle/0191`). */
    purchaseOrderId: varchar('purchase_order_id', { length: ULID_LENGTH }),
    purchaseOrderCode: varchar('purchase_order_code', { length: 32 }),
    expenseAccountCode: varchar('expense_account_code', { length: 16 }).notNull().default('6000'),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    netHalalas: money('net_halalas').notNull().default(0),
    vatHalalas: money('vat_halalas').notNull().default(0),
    grossHalalas: money('gross_halalas').notNull().default(0),
    paidHalalas: money('paid_halalas').notNull().default(0),
    accrualClearedHalalas: money('accrual_cleared_halalas').notNull().default(0),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    postedBy: varchar('posted_by', { length: ULID_LENGTH }),
    voidedAt: timestamp('voided_at', { withTimezone: true }),
    voidedBy: varchar('voided_by', { length: ULID_LENGTH }),
    voidReason: text('void_reason'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('supplier_bills_org_code_idx').on(t.orgId, t.code),
    byOrg: index('supplier_bills_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 (`drizzle/0188`): a legal target for the payments against a
     *  bill. */
    orgScopedId: uniqueIndex('supplier_bills_org_id_key').on(t.orgId, t.id),
    /* ADR-009 Tier 1 (`drizzle/0188`): the committed spend the bill draws
     *  down, and who is being paid. Both were single-column keys until
     *  `0188`. */
    purchaseOrder: foreignKey({
      name: 'supplier_bills_purchase_order_fk',
      columns: [t.orgId, t.purchaseOrderId],
      foreignColumns: [purchaseOrders.orgId, purchaseOrders.id],
    }).onDelete('restrict'),
    supplier: foreignKey({
      name: 'supplier_bills_supplier_fk',
      columns: [t.orgId, t.supplierId],
      foreignColumns: [suppliers.orgId, suppliers.id],
    }).onDelete('restrict'),
    openByDue: index('supplier_bills_open_due_idx')
      .on(t.orgId, t.dueDate)
      .where(sql`${t.status} in ('posted', 'partially_paid') and ${t.deletedAt} is null`),
    byPurchaseOrder: index('supplier_bills_po_idx').on(t.orgId, t.purchaseOrderId),
  }),
)

/** Money out against one supplier bill. Posted Dr 2000 / Cr 1000 with this
 *  row's id as the journal source. */
export const supplierBillPayments = pgTable(
  'supplier_bill_payments',
  {
    ...tenant,
    /* The reference is the composite key in the table config below. This
     *  column also carried a single-column `.references()` that no migration
     *  ever created, so the schema asserted a key the database never had
     *  (ADR-009 follow-up 8, `drizzle/0191`). */
    supplierBillId: varchar('supplier_bill_id', { length: ULID_LENGTH })
      .notNull()
      ,
    paidOn: date('paid_on').notNull(),
    method: varchar('method', { length: 40 }).notNull(),
    reference: varchar('reference', { length: 64 }),
    amountHalalas: money('amount_halalas').notNull(),
    note: text('note'),
  },
  (t) => ({
    byBill: index('supplier_bill_payments_bill_idx').on(t.orgId, t.supplierBillId),
    /* ADR-009 Tier 1 (`drizzle/0188`): a payment against no bill cannot be
     *  reconciled. A single-column key until `0188`. */
    bill: foreignKey({
      name: 'supplier_bill_payments_supplier_bill_fk',
      columns: [t.orgId, t.supplierBillId],
      foreignColumns: [supplierBills.orgId, supplierBills.id],
    }).onDelete('restrict'),
  }),
)
/* ── end pack S ── */
