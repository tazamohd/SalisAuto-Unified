/** Procurement: suppliers, requisitions and purchase orders.
 *
 *  The golden path is requisition → purchase order → receiving. A requisition
 *  is a request to buy; once approved it can be raised into a purchase order,
 *  whose total the server sums from its lines (subtotal + VAT, integer halalas)
 *  and whose approval is gated on the raiser's ceiling with segregation of
 *  duties — the person who raised it may not approve it (`SOD`: "Raise purchase
 *  order" / "Approve purchase order"). Receiving books quantities against the
 *  order's lines under the invariant `received ≤ ordered`; an over-receipt is
 *  never accepted silently (§5b).
 *
 *  No money total is ever accepted from the client. The line arrays carry
 *  quantity and unit price; the server decides every currency value.
 */
import { z } from 'zod'
import { halalas, isoDate, nonEmpty, ulid } from '../primitives'
import { pageMeta } from '../envelope'
import { appRow } from './common'

/* ------------------------------------------------------------- enumerations */

export const supplierStatus = z.enum(['active', 'inactive'])
export type SupplierStatus = z.infer<typeof supplierStatus>

/** The supplier lifecycle (enforced by `checkTransition('supplier', …)`).
 *
 *  A directory status, not a workflow: a supplier is switched off and on again
 *  as the relationship changes, so neither state is final. The table still
 *  names both, so a stored status it does not recognise (a legacy import)
 *  fails closed rather than being edited around. */
export const SUPPLIER_STATUS_TRANSITIONS: Readonly<Record<SupplierStatus, readonly SupplierStatus[]>> = {
  active: ['inactive'],
  inactive: ['active'],
}

export const requisitionStatus = z.enum([
  'draft',
  'submitted',
  'approved',
  'rejected',
  'ordered',
])
export type RequisitionStatus = z.infer<typeof requisitionStatus>

/** The requisition lifecycle (F-022; enforced by
 *  `checkTransition('requisition', …)` in `rules/transitions.ts`).
 *
 *  Every move is a named action; the requisition PATCH carries no status.
 *  Submit takes a draft to submitted. Approve takes a submitted requisition to
 *  approved, behind the procurement ceiling and segregation of duties. Reject
 *  (with a reason) takes a draft or a submitted one to rejected. Raising a
 *  purchase order from an approved requisition marks it ordered, so it cannot
 *  be raised twice. Rejected and ordered are final. */
export const REQUISITION_STATUS_TRANSITIONS: Readonly<Record<RequisitionStatus, readonly RequisitionStatus[]>> = {
  draft: ['submitted', 'rejected'],
  submitted: ['approved', 'rejected'],
  approved: ['ordered'],
  rejected: [],
  ordered: [],
}

export const requisitionPriority = z.enum(['low', 'normal', 'high', 'urgent'])
export type RequisitionPriority = z.infer<typeof requisitionPriority>

export const purchaseOrderStatus = z.enum([
  'draft',
  'approved',
  'sent',
  'receiving',
  'received',
  'closed',
])
export type PurchaseOrderStatus = z.infer<typeof purchaseOrderStatus>

/** The purchase-order lifecycle (F-022; enforced by
 *  `checkTransition('purchaseOrder', …)` in `rules/transitions.ts`).
 *
 *  Approve takes a draft to approved, behind the ceiling and segregation of
 *  duties. Sending takes an approved order to sent: publishing it to the
 *  supplier is what puts the order to the supplier, so it happens after the
 *  approval and before any goods arrive — the supplier portal shows a supplier
 *  only the orders that are sent (`0069_portal_scopes.sql`), so an order that
 *  never reaches `sent` is an order the supplier never sees. Receiving books
 *  quantities against the lines and moves the order to receiving (some lines
 *  short) or received (every line met). A further partial receipt of a
 *  receiving order is a same-state repeat, which the guard allows.
 *  No route writes closed yet; it is declared so the lifecycle is complete, and
 *  closed is the only final state. */
export const PURCHASE_ORDER_STATUS_TRANSITIONS: Readonly<Record<PurchaseOrderStatus, readonly PurchaseOrderStatus[]>> = {
  draft: ['approved'],
  approved: ['sent', 'receiving', 'received'],
  sent: ['receiving', 'received'],
  receiving: ['received'],
  received: ['closed'],
  closed: [],
}

/** The purchase-order statuses that are still **open** — an order the
 *  organization is committed to and whose goods have not all arrived.
 *
 *  `approved`, `sent` and `receiving`: approved but not yet issued to the
 *  supplier, issued and waiting on the supplier, and part-received with lines
 *  still outstanding.
 *
 *  A `received` order is **not** open: its goods have arrived, so it is
 *  settled on the goods side. A `draft` is a proposal, not a commitment, and
 *  a `closed` order is finished.
 *
 *  One list, because the answer was written out by hand in four places — the
 *  procurement reports, the procurement portal and the two role dashboards —
 *  and the hand-written copies did not agree. The portal counted only `sent`
 *  and `receiving`, so an approved-but-not-yet-sent order was missing from
 *  its "Open Orders" figure; the parts dashboard counted the same two and
 *  called them "in transit". A count that answers a different question
 *  depending on the screen is not a count.
 *
 *  Note the difference from the payables notion of "open": a received order
 *  may still owe its money, so it stays in the open-payables report, which is
 *  about what is owed rather than about what is outstanding on the goods
 *  side. */
export const OPEN_PURCHASE_ORDER_STATUSES: readonly PurchaseOrderStatus[] = ['approved', 'sent', 'receiving']

/* ---------------------------------------------------------------- suppliers */

/** Suppliers are a simple tenant-owned directory, writable through the generic
 *  collection router — gated on `procurement`, audited, RLS-scoped. The server
 *  assigns `SUP-0001` when a code is not supplied. */
export const supplierCreate = z.object({
  code: z.string().max(32).optional(),
  name: nonEmpty.max(200),
  nameAr: z.string().max(200).optional(),
  contactName: z.string().max(200).optional(),
  contactPhone: z.string().max(32).optional(),
  contactEmail: z.string().max(254).optional(),
  status: supplierStatus.optional(),
  notes: z.string().max(2000).optional(),
})
export type SupplierCreate = z.infer<typeof supplierCreate>

export const supplierUpdate = supplierCreate.partial().omit({ code: true })
export type SupplierUpdate = z.infer<typeof supplierUpdate>

export const supplierRow = appRow({
  /** `SUP-0001` — the human code the design shows. */
  id: z.string(),
  code: z.string(),
  name: z.string(),
  nameAr: z.string().nullable(),
  contact: z.string().nullable(),
  contactPhone: z.string().nullable(),
  contactEmail: z.string().nullable(),
  status: supplierStatus,
})
export type SupplierRow = z.infer<typeof supplierRow>

/* ------------------------------------------------------------ requisitions */

export const requisitionLine = z.object({
  partSku: z.string().max(64).optional(),
  description: nonEmpty.max(300),
  descriptionAr: z.string().max(300).optional(),
  qty: z.number().int().min(1).max(1_000_000),
  /** Estimated unit price at request time; the real price is set on the PO. */
  estUnitPriceHalalas: halalas,
})
export type RequisitionLine = z.infer<typeof requisitionLine>

/** No estimated total is accepted — it is summed from the lines by the server. */
export const requisitionCreate = z.object({
  requesterName: nonEmpty.max(200),
  department: z.string().max(160).optional(),
  priority: requisitionPriority.optional(),
  neededBy: isoDate.optional(),
  notes: z.string().max(2000).optional(),
  lines: z.array(requisitionLine).min(1).max(200),
})
export type RequisitionCreate = z.infer<typeof requisitionCreate>

/** An edit may not move status — that is the submit / decide lifecycle's job. */
export const requisitionUpdate = requisitionCreate.partial()
export type RequisitionUpdate = z.infer<typeof requisitionUpdate>

export const requisitionApproveBody = z.object({
  reason: z.string().max(500).optional(),
})
export type RequisitionApproveBody = z.infer<typeof requisitionApproveBody>

export const requisitionRow = appRow({
  /** `REQ-0001` — the human code the design shows. */
  id: z.string(),
  code: z.string(),
  requester: z.string(),
  department: z.string().nullable(),
  priority: requisitionPriority,
  status: requisitionStatus,
  neededBy: z.string().nullable(),
  /** `"1,250 SAR"` — formatted from `estimatedTotalHalalas` at the boundary. */
  amount: z.string(),
  estimatedTotalHalalas: z.number().int().min(0),
  notes: z.string().nullable(),
  /** Who raised the requisition and who decided it — the pair the SOD row check
   *  reads. `approvedBy` is null until a decision has been recorded. */
  submittedBy: ulid.nullable(),
  approvedBy: ulid.nullable(),
})
export type RequisitionRow = z.infer<typeof requisitionRow>

/* --------------------------------------------------------- purchase orders */

export const purchaseOrderLine = z.object({
  partSku: z.string().max(64).optional(),
  description: nonEmpty.max(300),
  descriptionAr: z.string().max(300).optional(),
  qty: z.number().int().min(1).max(1_000_000),
  unitPriceHalalas: halalas,
})
export type PurchaseOrderLine = z.infer<typeof purchaseOrderLine>

/** Raised standalone or from an approved requisition. No total is accepted; the
 *  server sums subtotal + VAT from the lines. `supplierId` points at a supplier
 *  row when one is chosen; `supplierName` is always carried for display. */
export const purchaseOrderCreate = z
  .object({
    supplierId: ulid.optional(),
    supplierName: z.string().max(200).optional(),
    requisitionId: ulid.optional(),
    expectedDate: isoDate.optional(),
    /** `placed` records that the order was placed with the supplier when it
     *  was raised, so `orderedAt` is stamped at once; without it the order is
     *  raised as a draft and `orderedAt` is stamped when it is sent. Either way
     *  the order stays a draft until it is approved, and the supplier sees it
     *  only once it has been approved and sent. */
    place: z.boolean().optional(),
    notes: z.string().max(2000).optional(),
    lines: z.array(purchaseOrderLine).min(1).max(200),
  })
  .refine((body) => Boolean(body.supplierId) || Boolean(body.supplierName), {
    message: 'A purchase order needs a supplier — choose one or name it.',
    path: ['supplierName'],
  })
export type PurchaseOrderCreate = z.infer<typeof purchaseOrderCreate>

/** A draft takes any of these; an approved order takes `expectedDate` alone
 *  (`checkPurchaseOrderAmendment`). */
export const purchaseOrderUpdate = z.object({
  supplierId: ulid.optional(),
  supplierName: z.string().max(200).optional(),
  expectedDate: isoDate.optional(),
  notes: z.string().max(2000).optional(),
  lines: z.array(purchaseOrderLine).min(1).max(200).optional(),
})
export type PurchaseOrderUpdate = z.infer<typeof purchaseOrderUpdate>

export const purchaseOrderApproveBody = z.object({
  reason: z.string().max(500).optional(),
})
export type PurchaseOrderApproveBody = z.infer<typeof purchaseOrderApproveBody>

/** The send action's body: the order is issued to the supplier, so a reason is
 *  optional — sending is an ordinary step, not an exception — but when one is
 *  given it is recorded beside the audit row that moved the order. */
export const purchaseOrderSendBody = z.object({
  reason: z.string().max(500).optional(),
})
export type PurchaseOrderSendBody = z.infer<typeof purchaseOrderSendBody>

/** One line's incoming quantity, addressed by the line's ULID. */
export const purchaseOrderReceiptLine = z
  .object({
    lineId: ulid,
    qty: z.number().int().min(1).max(1_000_000),
    /** C4: of `qty` received, how many were damaged on arrival. Only the rest
     *  is stocked and counts toward the order; the damaged units go back to
     *  the supplier against an expected credit note. */
    damagedQty: z.number().int().min(0).max(1_000_000).optional(),
    /** C4: where the accepted units were put away. */
    binLocation: z.string().trim().min(1).max(32).optional(),
  })
  .refine((v) => (v.damagedQty ?? 0) <= v.qty, { path: ['damagedQty'], message: 'More damaged than received.' })
export type PurchaseOrderReceiptLine = z.infer<typeof purchaseOrderReceiptLine>

export const purchaseOrderReceiveBody = z.object({
  lines: z.array(purchaseOrderReceiptLine).min(1).max(200),
  /** An over-receipt (incoming > ordered on a line) is refused unless this is
   *  set AND the caller holds procurement approval authority. Never silent. */
  overReceiptApproved: z.boolean().optional(),
  reason: z.string().max(500).optional(),
  /** C4: inspection photos already uploaded (file references), kept on the GRN. */
  photoRefs: z.array(z.string().trim().min(1).max(128)).max(20).optional(),
})
export type PurchaseOrderReceiveBody = z.infer<typeof purchaseOrderReceiveBody>

export const purchaseOrderRow = appRow({
  /** `PO-0001` — the human code the design shows. */
  id: z.string(),
  code: z.string(),
  supplierId: ulid.nullable(),
  supplierName: z.string(),
  requisitionId: ulid.nullable(),
  status: purchaseOrderStatus,
  /** `"1,840 SAR"` — formatted from `totalHalalas` at the boundary. */
  amount: z.string(),
  subtotalHalalas: z.number().int().min(0),
  taxHalalas: z.number().int().min(0),
  totalHalalas: z.number().int().min(0),
  orderedAt: z.string().nullable(),
  expectedAt: z.string().nullable(),
  /** Who raised the order and who approved it — the SOD row check pair. */
  submittedBy: ulid.nullable(),
  approvedBy: ulid.nullable(),
  /** When it was approved and when its last outstanding line arrived — both
   *  derived from the transition, never accepted as input. */
  approvedAt: z.string().nullable(),
  receivedAt: z.string().nullable(),
})
export type PurchaseOrderRow = z.infer<typeof purchaseOrderRow>


/* ───────────────────────────────────────────────────── open payables (A10) */

/** Why a capture is not possible, in the server's own vocabulary.
 *
 *  The screen words it in the reader's language; the server never sends a
 *  sentence, because a sentence the client cannot translate is an English
 *  label in an Arabic session.
 *
 *  - `none` — the capture may go ahead.
 *  - `no_permission` — the caller's role may not capture payments at all
 *    (`payments:c` + `accounting:v` + approval authority).
 *  - `no_bill` — the order has no supplier bill yet. This system pays
 *    against a **bill** — the supplier's own tax invoice — and never against
 *    an order, so an order with nothing invoiced on it has nothing to pay.
 *  - `bill_not_payable` — the bill is a draft, a void bill or otherwise not
 *    on the books yet.
 *  - `bill_paid` — the bill is settled; there is nothing left to capture.
 */
export const captureBlockedBy = z.enum([
  'none',
  'no_permission',
  'no_bill',
  'bill_not_payable',
  'bill_paid',
])
export type CaptureBlockedBy = z.infer<typeof captureBlockedBy>

/** One committed purchase order, as the open-payables report presents it.
 *
 *  It may be a received order: its goods have arrived, so it is not an open
 *  order any more, but it can still owe its money — and the bill a capture
 *  goes against travels with the order.
 *
 *  `totalHalalas` is the **order's** figure — what the organization
 *  committed. `billPaidHalalas` and `billBalanceHalalas` are the **bill's**
 *  figures — what has been captured against the supplier's invoice and what
 *  that invoice still owes. The two are deliberately not combined into one
 *  "outstanding" number: an order's total and a bill's gross are different
 *  documents' amounts (the bill is the supplier's own document, and a
 *  receipt clears only part of an order), so their difference is a figure
 *  neither document states.
 */
export const openPayablesOrder = z.object({
  _id: z.string(),
  code: z.string(),
  supplierId: z.string().nullable(),
  supplierName: z.string(),
  status: purchaseOrderStatus,
  /** The order's own VAT-inclusive total, in halalas. */
  totalHalalas: z.number().int().min(0),
  subtotalHalalas: z.number().int().min(0),
  taxHalalas: z.number().int().min(0),
  orderedAt: z.string().nullable(),
  expectedAt: z.string().nullable(),
  /** The supplier bill this order's goods were invoiced on, when there is one. */
  billId: z.string().nullable(),
  billCode: z.string().nullable(),
  billStatus: z.string().nullable(),
  /** What has been captured against that bill, in halalas. */
  billPaidHalalas: z.number().int().min(0).nullable(),
  /** What that bill still owes, in halalas — the bill's own balance. */
  billBalanceHalalas: z.number().int().min(0).nullable(),
  /** Whether a capture may go against this order right now, and what stops it
   *  when it may not. */
  canCapture: z.boolean(),
  blockedBy: captureBlockedBy,
})
export type OpenPayablesOrder = z.infer<typeof openPayablesOrder>

/** `GET /procurement/reports/open-payables` — the Purchase Agent Payments
 *  screen's figures, aggregated by the server (§A10).
 *
 *  Two sums, kept apart because they answer two different questions:
 *
 *  - `openOrders` is what the organization has **committed** on the **open
 *    purchase orders** — the ones on `OPEN_PURCHASE_ORDER_STATUSES`, whose
 *    goods have not all arrived. It is a commitment, not a payment, and it is
 *    not money that has left. A received order is not counted: its goods are
 *    in, so it is not an open order any more.
 *  - `capturedPayments` is what has actually been **captured** — payments
 *    recorded against the supplier bills those orders were invoiced on. A
 *    capture is money that left.
 *
 *  The `orders` list is the organization's **committed** orders — it may
 *  hold a received order that still owes its money, because that bill is
 *  still payable and a capture is made against it. So the list can be longer
 *  than `openOrders.count`, and the two answer different questions: "is the
 *  money owed?" (the list) and "are the goods still to come?" (the count).
 *
 *  The orders list holds a page; the totals never do.
 */
export const openPayablesReport = z.object({
  asOf: z.string(),
  openOrders: z.object({
    /** How many open orders the organization has. */
    count: z.number().int().min(0),
    subtotalHalalas: z.number().int().min(0),
    taxHalalas: z.number().int().min(0),
    /** The committed total, summed by the server over every open order. */
    totalHalalas: z.number().int().min(0),
    /** True when the orders list holds fewer rows than there are open orders. */
    truncated: z.boolean(),
  }),
  capturedPayments: z.object({
    /** How many captures were recorded against those orders' bills. */
    count: z.number().int().min(0),
    /** What was captured, in halalas. */
    totalHalalas: z.number().int().min(0),
  }),
  /** The **open purchase orders** — the ones whose goods have not all
   *  arrived, on the one list `OPEN_PURCHASE_ORDER_STATUSES`.
   *
   *  A received order is not among them: its goods are in. This is the figure
   *  the procurement portal and the role dashboards show.
   *
   *  It is deliberately a different set from `openOrders` above. That one is
   *  the money still owed, and a received order can still owe its money while
   *  it is no longer an open order — so the two answer different questions
   *  and are reported apart. */
  openPurchaseOrders: z.object({
    /** How many open purchase orders the organization has. */
    count: z.number().int().min(0),
    /** The VAT-inclusive total of those orders, in halalas. */
    totalHalalas: z.number().int().min(0),
  }),
  /** Whether this caller may capture a supplier payment at all. */
  capture: z.object({
    available: z.boolean(),
    blockedBy: captureBlockedBy,
    /** The caller's approval ceiling in halalas; null means unlimited. The
     *  pay route judges a capture against the bill's *running* paid total,
     *  so a bill already partly paid can be over the ceiling before any
     *  further capture is refused. */
    ceilingHalalas: z.number().int().min(0).nullable(),
  }),
  orders: z.object({
    page: pageMeta,
    rows: z.array(openPayablesOrder),
  }),
})
export type OpenPayablesReport = z.infer<typeof openPayablesReport>

/** A purchase-order line as the lines sub-route returns it. */
export const purchaseOrderLineRow = z.object({
  _id: ulid,
  partSku: z.string().nullable(),
  description: z.string(),
  descriptionAr: z.string().nullable(),
  qty: z.number().int().min(0),
  receivedQty: z.number().int().min(0),
  unitPriceHalalas: z.number().int().min(0),
  lineTotalHalalas: z.number().int().min(0),
  sort: z.number().int().min(0),
})
export type PurchaseOrderLineRow = z.infer<typeof purchaseOrderLineRow>
