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
  /** Parts for rework. Rework is never billed: the approved lines go on the
   *  estimate as rework at 0 and no supplement is raised. */
  rework: z.boolean().default(false),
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
  /** The estimate line the approved part became; its payer decision gates
   *  purchase and issue. */
  estimateLineId: ulid.nullable(),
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
  /** Parts for rework: never billed. */
  rework: z.boolean(),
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
    /** Whom the customer calls about this offer: the job branch's stored
     *  phone, else the organization's contact phone, else null. Never a
     *  constant. */
    workshopPhone: z.string().nullable(),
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
  /** The credit before VAT (the order price of the units returned); the
   *  same figure as `subtotalHalalas`, kept for existing readers. */
  amountHalalas: halalas,
  /** The expected credit as a document's totals: before VAT, VAT 15% shown
   *  separately, and the total the supplier credits. */
  subtotalHalalas: halalas,
  vatHalalas: halalas,
  totalHalalas: halalas,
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
  /* Every other refusal of the flow, both languages. `{name}` placeholders
   * are filled by the server (codes, statuses, counts — never free text). */
  requestNotFound: { en: 'Parts request not found.', ar: 'طلب القطع غير موجود.' },
  lineNotFound: { en: 'Parts request line not found.', ar: 'بند طلب القطع غير موجود.' },
  lineChanged: { en: 'This parts request line changed since it was loaded.', ar: 'تغيّر بند طلب القطع منذ تحميله. حدِّث الصفحة.' },
  jobNotFound: { en: 'Job card not found.', ar: 'بطاقة العمل غير موجودة.' },
  jobClosed: {
    en: 'Job card {code} is {status}; it needs no more parts.',
    ar: 'بطاقة العمل {code} حالتها {status}؛ لا تحتاج إلى قطع أخرى.',
  },
  requestNotOpen: {
    en: 'Parts request {code} is {status}; quotes and picks are made before it is sent.',
    ar: 'طلب القطع {code} حالته {status}؛ تُطلب العروض وتُختار قبل إرساله.',
  },
  lineNotRfq: { en: 'Only a line that is not in stock goes out for quotes.', ar: 'يُطلب عرض سعر للبند غير المتوفر في المخزون فقط.' },
  supplierNotFound: { en: 'Supplier not found.', ar: 'المورد غير موجود.' },
  rfqNotFound: { en: 'RFQ not found.', ar: 'طلب عرض السعر غير موجود.' },
  supplierNotInvited: {
    en: 'This supplier was not asked to quote on this RFQ.',
    ar: 'لم يُطلب من هذا المورد تقديم عرض على طلب عرض السعر هذا.',
  },
  alreadyQuoted: { en: 'This supplier has already quoted on this RFQ.', ar: 'قدّم هذا المورد عرضه على طلب عرض السعر هذا من قبل.' },
  lineNotPickable: { en: 'Only a line out for quotes takes a supplier pick.', ar: 'يُختار المورد للبند المطروح لعروض الأسعار فقط.' },
  quoteNotFound: { en: 'Supplier quote not found.', ar: 'عرض المورد غير موجود.' },
  requestStatus: { en: 'Parts request {code} is {status}.', ar: 'طلب القطع {code} حالته {status}.' },
  nothingToSend: { en: 'This parts request has no line to send.', ar: 'لا يحتوي طلب القطع هذا على بند يُرسل.' },
  notWaitingForCustomer: {
    en: 'Parts request {code} is {status}; it is not waiting for the customer.',
    ar: 'طلب القطع {code} حالته {status}؛ ليس بانتظار العميل.',
  },
  noEstimate: {
    en: 'This job card has no estimate to carry the approved parts. Create the estimate first.',
    ar: 'لا يوجد تقدير لبطاقة العمل هذه ليحمل القطع الموافق عليها. أنشئ التقدير أولًا.',
  },
  decidedBeforeRepair: {
    en: 'The payer has decided this estimate and the job is not in repair yet. Revise the estimate before adding parts to it.',
    ar: 'قرّر الدافع هذا التقدير والعمل لم يدخل مرحلة الإصلاح بعد. عدِّل التقدير قبل إضافة القطع إليه.',
  },
  basePartlyDecided: {
    en: 'The payer is deciding this estimate and has already decided some lines. Wait for the decision, then add the parts.',
    ar: 'يقرّر الدافع هذا التقدير وقد قرّر بعض بنوده بالفعل. انتظر القرار ثم أضف القطع.',
  },
  poNeedsCustomerApproval: {
    en: 'Purchase orders are raised for parts the customer approved.',
    ar: 'تُصدر أوامر الشراء للقطع التي وافق عليها العميل.',
  },
  noLineForPo: { en: 'No approved line is waiting for a purchase order.', ar: 'لا يوجد بند موافق عليه بانتظار أمر شراء.' },
  payerDecisionPending: {
    en: 'The payer has not approved this part on the estimate yet. Purchase and issue wait for the payer’s decision.',
    ar: 'لم يوافق الدافع على هذه القطعة في التقدير بعد. ينتظر الشراء والصرف قرار الدافع.',
  },
  billNotFound: { en: 'Supplier bill not found.', ar: 'فاتورة المورد غير موجودة.' },
  billNoPo: { en: 'This supplier bill names no purchase order to match.', ar: 'لا تذكر فاتورة المورد هذه أمر شراء للمطابقة.' },
  billVoid: {
    en: 'This supplier bill has been voided. Record the invoice lines on a live bill.',
    ar: 'أُلغيت فاتورة المورد هذه. سجّل بنود الفاتورة على فاتورة سارية.',
  },
  billAlreadyHasLines: {
    en: 'This supplier invoice already has its lines. A supplier invoice is never edited; a correction is the supplier’s credit note.',
    ar: 'لفاتورة المورد هذه بنودها بالفعل. لا تُعدَّل فاتورة المورد أبدًا؛ التصحيح بإشعار دائن من المورد.',
  },
  billLineNotOnPo: { en: 'That line is not on the bill’s purchase order.', ar: 'هذا البند ليس في أمر الشراء الخاص بالفاتورة.' },
  billLineTwice: { en: 'A purchase order line is invoiced twice.', ar: 'بند أمر الشراء مُفوتر مرتين.' },
  poNotFound: { en: 'Purchase order not found.', ar: 'أمر الشراء غير موجود.' },
  issueNeedsApproval: {
    en: 'This line is {status}; only a line the customer approved is issued.',
    ar: 'هذا البند حالته {status}؛ يُصرف البند الذي وافق عليه العميل فقط.',
  },
  technicianNotFound: { en: 'Technician not found.', ar: 'الفني غير موجود.' },
  replacementNotBought: {
    en: 'Only a line bought for this job can wait for a replacement.',
    ar: 'ينتظر البديلَ البندُ المشترى لهذا العمل فقط.',
  },
  receivedNoReplacement: {
    en: 'This line has been received in full; issue it from its goods receipt. Only a line still missing units waits for a replacement.',
    ar: 'استُلم هذا البند كاملًا؛ اصرفه من سند الاستلام الخاص به. ينتظر البديلَ البندُ الذي ما زالت كميته ناقصة فقط.',
  },
  issueFromReceipt: {
    en: 'This line was not in stock when requested; issue it from its goods receipt.',
    ar: 'لم يكن هذا البند متوفرًا عند طلبه؛ اصرفه من سند الاستلام الخاص به.',
  },
  notReceivedInFull: {
    en: 'This line has not been received in full; issue it once it arrives, or record that it waits for a replacement.',
    ar: 'لم يُستلم هذا البند كاملًا؛ اصرفه عند وصوله، أو سجّل أنه ينتظر بديلًا.',
  },
  notEnoughHeld: { en: 'Not enough is held on the shelf for this line.', ar: 'الكمية المحجوزة على الرف لا تكفي لهذا البند.' },
  receiptLineNotFound: { en: 'Goods receipt line not found.', ar: 'بند سند الاستلام غير موجود.' },
  damagedLeft: {
    en: 'Only {left} damaged unit(s) on this receipt line are left to return.',
    ar: 'المتبقي للإرجاع من الوحدات التالفة في بند الاستلام هذا {left} فقط.',
  },
  notIssued: { en: 'Only an issued part comes back unused.', ar: 'تُرجع القطعة المصروفة غير المستخدمة فقط.' },
  draftInvoiceOpen: {
    en: 'Draft invoice {code} already bills this job card. Cancel the draft, return the part, then raise the invoice again.',
    ar: 'مسودة الفاتورة {code} تفوتر بطاقة العمل هذه بالفعل. ألغِ المسودة، وأرجع القطعة، ثم أصدر الفاتورة من جديد.',
  },
  fromStockNotSupplier: {
    en: 'This part came from stock, not from a supplier order; return it to stock.',
    ar: 'جاءت هذه القطعة من المخزون لا من طلب مورد؛ أعدها إلى المخزون.',
  },
} as const
export type PartsFlowMessageKey = keyof typeof PARTS_FLOW_MESSAGES

/** The labels a status is shown by inside a refusal, never its raw code:
 *  parts request statuses, parts line statuses and the job statuses that end
 *  a card's need for parts. */
export const PARTS_STATUS_LABELS: Record<string, { en: string; ar: string }> = {
  open: { en: 'open', ar: 'مفتوح' },
  sent_to_customer: { en: 'sent to the customer', ar: 'مُرسل إلى العميل' },
  customer_approved: { en: 'approved by the customer', ar: 'وافق عليه العميل' },
  customer_rejected: { en: 'rejected by the customer', ar: 'رفضه العميل' },
  requested: { en: 'requested', ar: 'مطلوب' },
  approved: { en: 'approved', ar: 'موافق عليه' },
  declined: { en: 'declined', ar: 'مرفوض' },
  issued: { en: 'issued', ar: 'مصروف' },
  delivered: { en: 'delivered', ar: 'مُسلَّم' },
  cancelled: { en: 'cancelled', ar: 'ملغى' },
}
