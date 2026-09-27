/** Invoices — ZATCA-compliant, immutable once issued.
 *
 *  `total = subtotal + tax − discount`, with VAT computed at the ZATCA rate by
 *  the server. The client may display a total; the server decides it. */
import { z } from 'zod'
import { halalas, isoDate, isoDateTime, lineQuantity, nonEmpty, ulid, vatNumber } from '../primitives'
import { appRow } from './common'

export const invoiceStatus = z.enum([
  'draft',
  'unpaid',
  'partial',
  'paid',
  'overdue',
  'cancelled',
  'credited',
])
export type InvoiceStatus = z.infer<typeof invoiceStatus>

/** The invoice lifecycle (`MASTER_BUSINESS_RULES.md` §Money; enforced by
 *  `checkTransition('invoice', …)` in `rules/transitions.ts`).
 *
 *  - draft to unpaid is `POST /invoices/:id/issue`: the ZATCA hash chain, the
 *    QR and the ledger posting all happen there, so no edit may perform it.
 *  - draft to cancelled is a plain `PATCH` (the finance screen cancels a draft
 *    by patching its status). Once issued, an invoice is never cancelled here:
 *    that is a credit note, and the issued row stays immutable.
 *  - unpaid, partial and overdue to partial or paid are the payment moves made
 *    by `settleInvoice` (payments and receipts), after `checkPayment`.
 *  - to overdue is reserved for an ageing job. No route performs it yet;
 *    seeded overdue rows exist, and payments against them must keep working.
 *  - unpaid, partial and overdue to credited is `POST /credit-notes/:id/issue`
 *    when the issued credit notes together reach the invoice total
 *    (`applyCreditToInvoice`). A partial credit moves no status; it lowers
 *    the balance through `creditAppliedHalalas`. If the credit and the
 *    payments together settle the invoice without a full credit, the move is
 *    to paid instead (the same edge a payment takes).
 *  - paid, cancelled and credited are final. A paid invoice stays paid when it
 *    is credited, partly or fully: its credit becomes refundable on the credit
 *    note, and `creditedHalalas` shows the reversal.
 *
 *  ZATCA Phase 2 (Batch 6) will add `pending_clearance`, `cleared`, `reported`
 *  and `rejected`. Issue will then move draft to pending_clearance, and the
 *  clearance or reporting response will move it to cleared or reported (from
 *  which payments apply) or to rejected. That ZATCA `rejected` is a submission
 *  failure to be corrected and resubmitted; it is not a customer refusal and
 *  must not inherit terminal semantics by analogy with the estimate's
 *  `rejected`. Adding those enum members makes this Record fail to compile
 *  until their edges are declared here, which is intended. */
export const INVOICE_STATUS_TRANSITIONS: Readonly<Record<InvoiceStatus, readonly InvoiceStatus[]>> = {
  draft: ['unpaid', 'cancelled'],
  unpaid: ['partial', 'paid', 'overdue', 'credited'],
  partial: ['paid', 'overdue', 'credited'],
  overdue: ['partial', 'paid', 'credited'],
  paid: [],
  cancelled: [],
  credited: [],
}

export const invoiceLineKind = z.enum(['part', 'labour', 'fee'])

export const invoiceLineCreate = z.object({
  description: nonEmpty.max(300),
  descriptionAr: z.string().max(300).optional(),
  kind: invoiceLineKind,
  /** Exact to three decimals — see `lineQuantity` and `drizzle/0030`. */
  qty: lineQuantity,
  /** Net unit price in halalas. VAT is never sent by the client. */
  unitPriceHalalas: halalas,
  partSku: z.string().max(64).optional(),
})

export type InvoiceLineCreate = z.infer<typeof invoiceLineCreate>

export const invoiceCreate = z.object({
  customerId: ulid.optional(),
  customerName: nonEmpty.max(160),
  jobCardId: ulid.optional(),
  vehicleId: ulid.optional(),
  dueDate: isoDate,
  lines: z.array(invoiceLineCreate).min(1).max(500),
  discountHalalas: halalas.default(0),
  buyerVatNumber: vatNumber.optional(),
  notes: z.string().max(2000).optional(),
})

/** An issued invoice is immutable — the server refuses a patch to one with 409
 *  rather than accepting the fields it happens to allow. */
export const invoiceUpdate = invoiceCreate.partial().extend({
  status: z.enum(['draft', 'cancelled']).optional(),
})

export type InvoiceCreate = z.infer<typeof invoiceCreate>
export type InvoiceUpdate = z.infer<typeof invoiceUpdate>

export const invoiceRow = appRow({
  id: z.string(),
  cust: z.string(),
  /** `"SAR 1,840"`. */
  amount: z.string(),
  /** `"Jul 28, 2026"`. */
  due: z.string(),
  status: invoiceStatus,
  subtotalHalalas: z.number().int().min(0),
  taxHalalas: z.number().int().min(0),
  discountHalalas: z.number().int().min(0),
  totalHalalas: z.number().int().min(0),
  paidHalalas: z.number().int().min(0),
  /** Σ issued credit-note totals against this invoice. */
  creditedHalalas: z.number().int().min(0),
  /** The part of `creditedHalalas` that reduced the receivable (the rest was
   *  refundable, because it had already been paid). */
  creditAppliedHalalas: z.number().int().min(0),
  /** `total − paid − creditApplied`. */
  balanceHalalas: z.number().int(),
  issuedAt: isoDateTime.nullable(),
  qrCode: z.string().nullable(),
  /** The job card this invoice bills, and the approved estimate it was raised
   *  from — the document chain, readable from the invoice end (DF-007). Both
   *  null for an invoice with neither behind it: a parts sale, a fee. */
  jobCardId: ulid.nullable(),
  estimateId: ulid.nullable(),
})

export type InvoiceRow = z.infer<typeof invoiceRow>

export const invoiceLineRow = appRow({
  desc: z.string(),
  ar: z.string(),
  kind: invoiceLineKind,
  qty: z.number(),
  /** Net unit price in **SAR**, as the design's line table renders it. */
  unit: z.number(),
  part: z.string(),
  unitPriceHalalas: z.number().int().min(0),
  invoiceId: ulid,
})

export type InvoiceLineRow = z.infer<typeof invoiceLineRow>
