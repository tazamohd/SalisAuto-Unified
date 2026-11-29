/** Spare parts flow (HANDOFF §7, screens P1–P3): a parts request for a job
 *  card, the automatic stock check, RFQs and supplier quotes, the storekeeper's
 *  pick, the customer's approval, the purchase order for what is not in stock,
 *  the goods receipt (GRN) with its ok / damaged split, the 3-way match
 *  PO ↔ GRN ↔ supplier invoice, issue to the job card, and returns.
 *
 *  - The goods receipt is `POST /procurement/purchase-orders/:id/receive`,
 *    whose lines carry `damagedQty` and `binLocation` and whose body carries
 *    `photoRefs` (see `procurement.ts`); it answers with `goodsReceipt`.
 *  - One request line is one `job_part_requests` row. In stock at request time
 *    ⇒ reserved, and it skips RFQ, PO and GRN and goes straight to issue.
 *  - The customer sees the SALE price only, never what a supplier quoted: a
 *    stock part at its catalogue price, a supplier part at the quote's cost ×
 *    (1 + the tenant's parts markup). The markup has no default; while it is
 *    unset nothing is sent to the customer.
 *  - The price a customer approves is valid until the end of the local day it
 *    was sent; an approval after that is refused.
 *  - The supplier pick suggestion is a suggestion only (HANDOFF §4 rule 7):
 *    never applied by itself; the pick is the storekeeper's recorded action.
 *  - A supplier invoice is never edited. Damaged on arrival is a return to the
 *    supplier and an expected supplier credit note.
 *
 *  Money is integer halalas; VAT is 15% and computed, never typed. */
import { z } from 'zod'
import { halalas, nonEmpty, ulid } from '../primitives'

/* ── enums ── */

/** Where a request line stands in the flow. */
export const partsLineState = z.enum([
  /** In stock when requested: reserved on the shelf, straight to issue. */
  'reserved',
  /** Not in stock: an RFQ is out to suppliers. */
  'rfq',
  /** The storekeeper picked a supplier quote. */
  'picked',
  /** On a purchase order to the chosen supplier. */
  'ordered',
  /** Received on a GRN and accepted. */
  'received',
  /** Issued, or part of it is: the rest waits for a replacement. */
  'waiting_replacement',
  'issued',
  /** The customer declined this line. */
  'declined',
  /** Issued and not fitted: back on the shelf, or back to the supplier. */
  'returned_to_stock',
  'returned_to_supplier',
])
export type PartsLineState = z.infer<typeof partsLineState>

export const partsRequestStatus = z.enum(['open', 'sent_to_customer', 'customer_approved', 'customer_rejected'])
export type PartsRequestStatus = z.infer<typeof partsRequestStatus>

export const partKind = z.enum(['oem', 'aftermarket'])
export type PartKind = z.infer<typeof partKind>

export const partsIssueSource = z.enum(['reserved', 'receipt', 'waiting_replacement'])
export type PartsIssueSource = z.infer<typeof partsIssueSource>

export const partsApprovalChannel = z.enum(['portal', 'app'])
export type PartsApprovalChannel = z.infer<typeof partsApprovalChannel>

export const supplierReturnReason = z.enum(['damaged_on_arrival', 'unused'])
export type SupplierReturnReason = z.infer<typeof supplierReturnReason>

/** The eight steps the parts desk shows (P1 stepper). */
export const PARTS_STEPS = [
  'request',
  'stock_check',
  'supplier_quotes',
  'pick',
  'customer_approval',
  'purchase_order',
  'receiving',
  'issue',
] as const
export type PartsStep = (typeof PARTS_STEPS)[number]

/* ── bodies ── */

export const partsRequestLineInput = z.object({
  /** A catalogue SKU of this organization; the stock check reads it. */
  partSku: nonEmpty.max(64),
  description: nonEmpty.max(200),
  qty: z.number().int().min(1).max(999),
})
export type PartsRequestLineInput = z.infer<typeof partsRequestLineInput>

export const partsRequestCreate = z.object({
  jobCardId: ulid,
  reason: nonEmpty.max(500),
  lines: z.array(partsRequestLineInput).min(1).max(50),
})
export type PartsRequestCreate = z.infer<typeof partsRequestCreate>

export const rfqCreate = z.object({
  /** The suppliers asked to quote, from this organization's directory. */
  supplierIds: z.array(ulid).min(1).max(20),
})
export type RfqCreate = z.infer<typeof rfqCreate>

/** A supplier's reply, recorded by the parts desk. */
export const supplierQuoteInput = z.object({
  supplierId: ulid,
  partKind,
  /** The supplier's price for one unit, before VAT. Never shown to a customer. */
  unitCostHalalas: halalas.refine((v) => v > 0, 'A quote states a price above zero.'),
  etaDays: z.number().int().min(0).max(365),
  note: z.string().max(500).optional(),
})
export type SupplierQuoteInput = z.infer<typeof supplierQuoteInput>

export const quotePickBody = z.object({ quoteId: ulid })
export type QuotePickBody = z.infer<typeof quotePickBody>

/** The customer's answer. `approve` with `lineIds` approves those lines and
 *  declines the rest (reject-or-modify); omitted, every line is approved.
 *  `reject` declines them all and needs a reason. */
export const partsCustomerDecisionBody = z
  .object({
    decision: z.enum(['approve', 'reject']),
    lineIds: z.array(ulid).min(1).max(50).optional(),
    keepOldParts: z.boolean().default(false),
    note: z.string().max(500).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.decision === 'reject' && !v.note?.trim()) {
      ctx.addIssue({ code: 'custom', path: ['note'], message: 'Say why the parts are rejected or what to change.' })
    }
    if (v.decision === 'reject' && v.lineIds) {
      ctx.addIssue({ code: 'custom', path: ['lineIds'], message: 'A rejection declines every line; to keep some, approve those.' })
    }
  })
export type PartsCustomerDecisionBody = z.infer<typeof partsCustomerDecisionBody>

/** The supplier invoice's lines, recorded once against a supplier bill linked
 *  to the purchase order. Never edited afterwards. */
export const supplierInvoiceLinesBody = z.object({
  lines: z
    .array(
      z.object({
        purchaseOrderLineId: ulid,
        qty: z.number().int().min(1).max(100_000),
        unitHalalas: halalas,
      }),
    )
    .min(1)
    .max(100),
})
export type SupplierInvoiceLinesBody = z.infer<typeof supplierInvoiceLinesBody>

/** Issue a line to the job card: from its shelf reservation (in stock when
 *  requested), from the goods receipt that brought it, or record that it waits
 *  for a replacement (nothing leaves the shelf). */
export const partsIssueBody = z.object({
  lineId: ulid,
  source: partsIssueSource,
  /** The technician who takes the part (a `technicians` row). */
  technicianId: ulid,
})
export type PartsIssueBody = z.infer<typeof partsIssueBody>

/** `POST /parts/goods-receipt-lines/:id/return`: damaged units of that line. */
export const supplierReturnCreate = z.object({
  qty: z.number().int().min(1).max(100_000),
  note: z.string().max(500).optional(),
})
export type SupplierReturnCreate = z.infer<typeof supplierReturnCreate>

/** An issued part that was not fitted. */
export const partsLineReturnBody = z.object({
  destination: z.enum(['stock', 'supplier']),
  reason: nonEmpty.max(500),
})
export type PartsLineReturnBody = z.infer<typeof partsLineReturnBody>

/* ── responses ── */

export const moneyTriple = z.object({ subtotalHalalas: halalas, vatHalalas: halalas, totalHalalas: halalas })
export type MoneyTriple = z.infer<typeof moneyTriple>

export const supplierQuote = z.object({
  id: ulid,
  rfqId: ulid,
  supplierId: ulid,
  supplierName: z.string(),
  partKind,
  unitCostHalalas: halalas,
  etaDays: z.number().int(),
  note: z.string().nullable(),
  recordedAt: z.string(),
})
export type SupplierQuote = z.infer<typeof supplierQuote>

/** A ranking the desk may follow or ignore. Never applied by itself. */
export const quoteSuggestion = z.object({
  quoteId: ulid,
  suggestionOnly: z.literal(true),
  label: z.literal('اقتراح فقط · Suggestion only'),
  reason: z.string(),
  reasonAr: z.string(),
})
export type QuoteSuggestion = z.infer<typeof quoteSuggestion>

export const partsRfq = z.object({
  id: ulid,
  code: z.string(),
  supplierIds: z.array(ulid),
  quotes: z.array(supplierQuote),
  suggestion: quoteSuggestion.nullable(),
})
export type PartsRfq = z.infer<typeof partsRfq>

/** The parts desk's view of one line (staff only: carries supplier cost). */
export const partsRequestLine = z.object({
  id: ulid,
  code: z.string(),
  partSku: z.string(),
  partId: ulid.nullable(),
  description: z.string(),
  qty: z.number().int(),
  onHandAtRequest: z.number().int(),
  state: partsLineState,
  status: z.string(),
  saleUnitHalalas: halalas.nullable(),
  chosenQuoteId: ulid.nullable(),
  chosenBy: z.string().nullable(),
  chosenAt: z.string().nullable(),
  purchaseOrderLineId: ulid.nullable(),
  rfq: partsRfq.nullable(),
})
export type PartsRequestLine = z.infer<typeof partsRequestLine>

export const partsRequest = z.object({
  id: ulid,
  code: z.string(),
  jobCardId: ulid,
  jobCode: z.string(),
  vehicleLabel: z.string().nullable(),
  status: partsRequestStatus,
  step: z.enum(PARTS_STEPS),
  markupBps: z.number().int().nullable(),
  sentAt: z.string().nullable(),
  priceValidUntil: z.string().nullable(),
  keepOldParts: z.boolean(),
  lines: z.array(partsRequestLine),
  /** What the customer is (or was) asked to approve, at sale prices. */
  totals: moneyTriple.nullable(),
})
export type PartsRequest = z.infer<typeof partsRequest>

/** What the customer sees (P2). Sale prices only: no field here can carry a
 *  supplier's cost, a supplier's name or the markup. */
export const partsCustomerOfferLine = z
  .object({
    lineId: ulid,
    description: z.string(),
    partSku: z.string(),
    qty: z.number().int(),
    source: z.enum(['stock', 'supplier']),
    partKind: partKind.nullable(),
    etaDays: z.number().int().nullable(),
    saleUnitHalalas: halalas,
    lineTotalHalalas: halalas,
    state: partsLineState,
  })
  .strict()
export type PartsCustomerOfferLine = z.infer<typeof partsCustomerOfferLine>

export const partsCustomerOffer = z
  .object({
    id: ulid,
    code: z.string(),
    jobCode: z.string(),
    vehicleLabel: z.string().nullable(),
    status: partsRequestStatus,
    priceValidUntil: z.string().nullable(),
    expired: z.boolean(),
    keepOldParts: z.boolean(),
    lines: z.array(partsCustomerOfferLine),
    totals: moneyTriple,
  })
  .strict()
export type PartsCustomerOffer = z.infer<typeof partsCustomerOffer>

export const threeWayMatchLine = z.object({
  purchaseOrderLineId: ulid,
  partSku: z.string().nullable(),
  description: z.string(),
  orderedQty: z.number().int(),
  orderedUnitHalalas: halalas,
  receivedQty: z.number().int(),
  acceptedQty: z.number().int(),
  damagedQty: z.number().int(),
  invoicedQty: z.number().int().nullable(),
  invoicedUnitHalalas: halalas.nullable(),
  qtyMismatch: z.boolean(),
  priceMismatch: z.boolean(),
  status: z.enum(['matched', 'mismatch', 'awaiting_invoice']),
})
export type ThreeWayMatchLine = z.infer<typeof threeWayMatchLine>

export const threeWayMatch = z.object({
  purchaseOrderId: ulid,
  purchaseOrderCode: z.string(),
  status: z.enum(['matched', 'mismatch', 'awaiting_invoice']),
  lines: z.array(threeWayMatchLine),
})
export type ThreeWayMatch = z.infer<typeof threeWayMatch>

export const expectedCreditNote = z.object({
  id: ulid,
  supplierReturnId: ulid,
  supplierId: ulid.nullable(),
  amountHalalas: halalas,
  status: z.enum(['expected', 'received']),
})
export type ExpectedCreditNote = z.infer<typeof expectedCreditNote>

export const supplierReturn = z.object({
  id: ulid,
  code: z.string(),
  reason: supplierReturnReason,
  qty: z.number().int(),
  goodsReceiptLineId: ulid.nullable(),
  jobPartRequestId: ulid.nullable(),
  status: z.enum(['requested', 'sent', 'closed']),
  expectedCreditNote: expectedCreditNote,
})
export type SupplierReturn = z.infer<typeof supplierReturn>

/** The GRN the receive route wrote (GRN-YYYY-NNNN). Received value is
 *  received qty × the order's unit price; only the accepted units are stocked. */
export const goodsReceiptLine = z.object({
  id: ulid,
  purchaseOrderLineId: ulid,
  jobPartRequestId: ulid.nullable(),
  receivedQty: z.number().int(),
  damagedQty: z.number().int(),
  acceptedQty: z.number().int(),
  binLocation: z.string().nullable(),
  unitCostHalalas: halalas,
  receivedValueHalalas: halalas,
})
export type GoodsReceiptLine = z.infer<typeof goodsReceiptLine>

export const goodsReceipt = z.object({
  id: ulid,
  code: z.string(),
  purchaseOrderId: ulid,
  photoRefs: z.array(z.string()),
  receivedValueHalalas: halalas,
  lines: z.array(goodsReceiptLine),
})
export type GoodsReceipt = z.infer<typeof goodsReceipt>

/* ── refusals a user acts on, in both languages ── */

export const PARTS_FLOW_MESSAGES = {
  markupUnset: {
    en: 'The parts markup is not set for this organization (D-223, inventory.partsMarkupBps). Set it in settings before sending parts to the customer.',
    ar: 'لم تُحدَّد نسبة هامش قطع الغيار لهذه المنشأة (D-223). حدِّدها في الإعدادات قبل إرسال القطع إلى العميل.',
  },
  priceExpired: {
    en: 'This parts price was valid until the end of the day it was sent. Ask the workshop to send it again.',
    ar: 'كان سعر القطع صالحًا حتى نهاية يوم إرساله. اطلب من الورشة إعادة إرساله.',
  },
  notInCatalog: {
    en: 'This SKU is not in the parts catalogue. Add the part to the catalogue first.',
    ar: 'رمز القطعة غير موجود في دليل القطع. أضف القطعة إلى الدليل أولًا.',
  },
  unpricedLines: {
    en: 'Every line not in stock needs a picked supplier quote before the customer is asked.',
    ar: 'كل بند غير متوفر في المخزون يحتاج إلى عرض مورد مختار قبل إرساله إلى العميل.',
  },
} as const
export type PartsFlowMessageKey = keyof typeof PARTS_FLOW_MESSAGES
