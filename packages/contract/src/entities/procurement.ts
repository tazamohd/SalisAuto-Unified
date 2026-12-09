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
import { crNumber, halalas, isoDate, nonEmpty, ulid, vatNumber } from '../primitives'
import { pageMeta } from '../envelope'
import { appRow } from './common'
/* Audit M2/B6: an expected delivery date already gone needs a supervisor
 * override, with the same shape the past-dated booking carries. */
import { pastDateOverride } from './appointment'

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
 *  duties. Receiving books quantities against the lines and moves the order to
 *  receiving (some lines short) or received (every line met). A further partial
 *  receipt of a receiving order is a same-state repeat, which the guard allows.
 *  No route writes sent or closed yet; both are declared so the lifecycle is
 *  complete, and closed is the only final state. */
export const PURCHASE_ORDER_STATUS_TRANSITIONS: Readonly<Record<PurchaseOrderStatus, readonly PurchaseOrderStatus[]>> = {
  draft: ['approved'],
  approved: ['sent', 'receiving', 'received'],
  sent: ['receiving', 'received'],
  receiving: ['received'],
  received: ['closed'],
  closed: [],
}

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
  /** Tax identity on the supplier master (live audit M4). The supplier's VAT
   *  registration is what an input-VAT claim is made against, and the CR is
   *  the legal entity behind it. Optional and nullable — a directory row is
   *  opened before the documents arrive — but the shape is refused whenever a
   *  value is sent: a Saudi VAT number is 15 digits starting and ending with
   *  3, a CR is 10 digits (`vatNumber`/`crNumber` in `primitives.ts`, the same
   *  validators the supplier-bill and partner contracts use). */
  vatNumber: vatNumber.nullable().optional(),
  crNumber: crNumber.nullable().optional(),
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
  /** Tax identity (M4): null until recorded. */
  vatNumber: z.string().nullable(),
  crNumber: z.string().nullable(),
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
    /** Required when `expectedDate` is already in the past (audit M2/B6):
     *  only a supervisor with approval authority may record a back-dated
     *  delivery promise, and must say why. */
    pastDateOverride: pastDateOverride.optional(),
    /** `placed` raises the order straight to `sent`; `draft` keeps it editable
     *  until approval. Approval is a separate, ceiling-gated action either way. */
    place: z.boolean().optional(),
    notes: z.string().max(2000).optional(),
    lines: z.array(purchaseOrderLine).min(1).max(200),
  })
  .refine((body) => Boolean(body.supplierId) || Boolean(body.supplierName), {
    message: 'A purchase order needs a supplier — choose one or name it.',
    path: ['supplierName'],
  })
export type PurchaseOrderCreate = z.infer<typeof purchaseOrderCreate>

export const purchaseOrderUpdate = z.object({
  supplierId: ulid.optional(),
  supplierName: z.string().max(200).optional(),
  expectedDate: isoDate.optional(),
  /** See `purchaseOrderCreate.pastDateOverride` — the edit path is held to
   *  the same rule, checked only when the date actually changes. */
  pastDateOverride: pastDateOverride.optional(),
  notes: z.string().max(2000).optional(),
  lines: z.array(purchaseOrderLine).min(1).max(200).optional(),
})
export type PurchaseOrderUpdate = z.infer<typeof purchaseOrderUpdate>

export const purchaseOrderApproveBody = z.object({
  reason: z.string().max(500).optional(),
})
export type PurchaseOrderApproveBody = z.infer<typeof purchaseOrderApproveBody>

/** One line's incoming quantity, addressed by the line's ULID. */
export const purchaseOrderReceiptLine = z.object({
  lineId: ulid,
  qty: z.number().int().min(1).max(1_000_000),
})
export type PurchaseOrderReceiptLine = z.infer<typeof purchaseOrderReceiptLine>

export const purchaseOrderReceiveBody = z.object({
  lines: z.array(purchaseOrderReceiptLine).min(1).max(200),
  /** An over-receipt (incoming > ordered on a line) is refused unless this is
   *  set AND the caller holds procurement approval authority. Never silent. */
  overReceiptApproved: z.boolean().optional(),
  reason: z.string().max(500).optional(),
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

/** One open purchase order, as the open-payables report presents it.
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
 *  - `openOrders` is what the organization has **committed** on purchase
 *    orders that are neither a draft nor closed. It is a commitment, not a
 *    payment, and it is not money that has left.
 *  - `capturedPayments` is what has actually been **captured** — payments
 *    recorded against the supplier bills those orders were invoiced on. A
 *    capture is money that left.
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
