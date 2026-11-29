/** Billing core (C3, PLAN §2 `BillingService`): invoice kind and the single
 *  billing status, credit notes as the only correction of a cleared invoice,
 *  payment allocations, a partner's credit exposure, short pays and disputes.
 *
 *  - An invoice is `b2b` (standard profile, cleared by ZATCA before it is a
 *    tax invoice; needs the buyer's VAT number and national address) or `b2c`
 *    (simplified profile, reported). The kind is a column, set when the draft
 *    is made or, at the latest, when it is submitted.
 *  - The billing status is one machine: draft → sending → cleared | rejected.
 *    It is derived from the invoice's own `status` / `zatcaStatus`, never
 *    stored twice (`billingStatusOf`). `cleared` covers a B2C document the
 *    authority has accepted as reported.
 *  - Once cleared, no column of the invoice or its lines changes except the
 *    settlement bookkeeping (paid, credited, credit applied, payment status);
 *    the database refuses anything else. A correction is a credit note.
 *  - A rejected invoice was never a tax invoice. `fixAndResubmit` voids it and
 *    issues the corrected supply as a new invoice under the next ICV (the
 *    rejected document's chain position is spent; re-signing it in place is
 *    refused by the chain trigger). Allowed only in `rejected`.
 *  - A payment may pay many invoices: `payment_allocations`. Oldest first is
 *    by due date, then issue date; nothing is over-allocated, and what is not
 *    allocated stays on the payment.
 *  - With ZATCA not configured for the tenant, submit answers
 *    `external_dependency_unavailable` (503, `GovAccessNotConfigured`) in both
 *    languages and the invoice stays a draft.
 *
 *  Money is integer halalas; VAT 15% is computed, never typed. */
import { z } from 'zod'
import { halalas, isoDate, nonEmpty, ulid, vatNumber } from '../primitives'
import { creditNoteReasonCode, creditQuantity } from './creditNote'
import { buyerAddress } from './invoice'

/* ── enums ── */

export const invoiceKind = z.enum(['b2b', 'b2c'])
export type InvoiceKind = z.infer<typeof invoiceKind>

/** The one billing status a screen shows (PLAN §2 `ZatcaStatus`). */
export const billingStatus = z.enum(['draft', 'sending', 'cleared', 'rejected'])
export type BillingStatus = z.infer<typeof billingStatus>

export const allocationMode = z.enum(['oldest_first', 'explicit', 'direct'])
export type AllocationMode = z.infer<typeof allocationMode>

export const shortPayResolution = z.enum(['accept', 'dispute'])
export type ShortPayResolution = z.infer<typeof shortPayResolution>

/** Why a payer disputes an invoice (HANDOFF fleet rules F3; insurer short pay). */
export const disputeReasonCode = z.enum(['more_hours_than_approved', 'billed_twice', 'not_done', 'short_pay', 'other'])
export type DisputeReasonCode = z.infer<typeof disputeReasonCode>

export const disputeStatus = z.enum(['open', 'resolved'])
export type DisputeStatus = z.infer<typeof disputeStatus>

/** How a dispute ended: a credit note for the agreed amount, or no change. */
export const disputeOutcome = z.enum(['credit_note', 'no_change'])
export type DisputeOutcome = z.infer<typeof disputeOutcome>

/* ── request bodies ── */

/** `POST /billing/invoices/:id/submit`. `kind` may be given while the invoice
 *  is a draft; omitted, a draft that has none takes b2b when it carries a
 *  buyer VAT number, else b2c. */
export const billingSubmit = z.object({ kind: invoiceKind.optional() }).strict()
export type BillingSubmit = z.infer<typeof billingSubmit>

/** What a rejected invoice's correction may change. Lines, when given,
 *  replace the rejected invoice's lines; totals are recomputed. */
export const billingFixPatch = z
  .object({
    customerName: nonEmpty.max(160).optional(),
    buyerVatNumber: vatNumber.nullable().optional(),
    buyerAddress: buyerAddress.nullable().optional(),
    dueDate: isoDate.optional(),
    notes: z.string().max(2000).nullable().optional(),
    kind: invoiceKind.optional(),
    lines: z
      .array(
        z.object({
          description: nonEmpty.max(300),
          descriptionAr: z.string().max(300).optional(),
          kind: z.enum(['part', 'labour', 'fee']),
          qty: z.number().positive().max(100_000),
          unitPriceHalalas: halalas,
          partSku: z.string().max(64).optional(),
        }),
      )
      .min(1)
      .max(500)
      .optional(),
    discountHalalas: halalas.optional(),
  })
  .strict()
export type BillingFixPatch = z.infer<typeof billingFixPatch>

export const billingFixAndResubmit = z.object({ patch: billingFixPatch, reason: nonEmpty.max(500) }).strict()
export type BillingFixAndResubmit = z.infer<typeof billingFixAndResubmit>

/** `POST /billing/invoices/:id/credit-notes`: credit these quantities of the
 *  invoice's lines. Cannot exceed what is left of the invoice. */
export const billingCreditNote = z
  .object({
    reasonCode: creditNoteReasonCode,
    reason: nonEmpty.max(1000),
    lines: z.array(z.object({ invoiceLineId: ulid, qty: creditQuantity })).min(1).max(500),
  })
  .strict()
export type BillingCreditNote = z.infer<typeof billingCreditNote>

/** `POST /billing/payments`: money received from a partner, not yet
 *  allocated. Idempotency-Key required. */
export const billingPaymentCreate = z
  .object({
    partnerId: ulid,
    amountHalalas: halalas.refine((v) => v > 0, 'a payment must be greater than zero'),
    method: z.enum(['Bank transfer', 'Bank Transfer', 'Cheque', 'Cash', 'Mada', 'Visa', 'Mastercard']),
    paidOn: isoDate.optional(),
    reference: z.string().max(64).optional(),
    note: z.string().max(500).optional(),
  })
  .strict()
export type BillingPaymentCreate = z.infer<typeof billingPaymentCreate>

export const explicitAllocation = z.object({
  invoiceId: ulid,
  amountHalalas: halalas.refine((v) => v > 0, 'an allocation must be greater than zero'),
})
export type ExplicitAllocation = z.infer<typeof explicitAllocation>

/** `POST /billing/payments/:id/allocate`. */
export const billingAllocate = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('oldest_first') }).strict(),
  z.object({ mode: z.literal('explicit'), allocations: z.array(explicitAllocation).min(1).max(200) }).strict(),
])
export type BillingAllocate = z.infer<typeof billingAllocate>

/** `POST /billing/invoices/:id/short-pay`. `receivedHalalas` is what the payer
 *  paid against this invoice in all; the shortfall is what remains of the
 *  invoice after it (net of credit already applied). */
export const billingShortPay = z
  .object({
    receivedHalalas: halalas,
    reason: nonEmpty.max(500),
    resolution: shortPayResolution,
    /** For a dispute; defaults to `short_pay`. */
    reasonCode: disputeReasonCode.optional(),
    note: z.string().max(2000).optional(),
  })
  .strict()
export type BillingShortPay = z.infer<typeof billingShortPay>

/** `POST /billing/invoices/:id/disputes`: a payer queries an invoice line or
 *  amount (statement disputes, F3). */
export const billingDisputeCreate = z
  .object({
    reasonCode: disputeReasonCode,
    note: nonEmpty.max(2000),
    amountHalalas: halalas.optional(),
  })
  .strict()
export type BillingDisputeCreate = z.infer<typeof billingDisputeCreate>

/** `POST /billing/disputes/:id/resolve`. A credit-note outcome names the
 *  agreed amount incl. VAT; the credit note goes through ZATCA. */
export const billingDisputeResolve = z.discriminatedUnion('outcome', [
  z.object({ outcome: z.literal('no_change'), note: nonEmpty.max(2000) }).strict(),
  z
    .object({
      outcome: z.literal('credit_note'),
      note: nonEmpty.max(2000),
      creditHalalas: halalas.refine((v) => v > 0, 'a credit must be greater than zero'),
    })
    .strict(),
])
export type BillingDisputeResolve = z.infer<typeof billingDisputeResolve>

/** `PUT /billing/partners/:id/hold`. */
export const billingPartnerHold = z.object({ onHold: z.boolean(), reason: z.string().max(500).optional() }).strict()
export type BillingPartnerHold = z.infer<typeof billingPartnerHold>

/* ── responses ── */

export const billingInvoiceView = z.object({
  id: ulid,
  code: z.string(),
  kind: invoiceKind,
  billingStatus: billingStatus.nullable(),
  /** The authority's messages when rejected (code + message), else empty. */
  rejectionReasons: z.array(z.object({ code: z.string().nullable(), message: z.string() })),
  status: z.string(),
  zatcaStatus: z.string().nullable(),
  customerName: z.string(),
  dueDate: isoDate,
  totalHalalas: halalas,
  paidHalalas: halalas,
  creditedHalalas: halalas,
  balanceHalalas: z.number().int(),
  /** The rejected invoice this one re-issues, when it is a resubmission. */
  resubmitsInvoiceId: ulid.nullable(),
})
export type BillingInvoiceView = z.infer<typeof billingInvoiceView>

export const paymentAllocationView = z.object({
  id: ulid,
  paymentId: ulid,
  invoiceId: ulid,
  invoiceCode: z.string(),
  amountHalalas: halalas,
  mode: allocationMode,
})
export type PaymentAllocationView = z.infer<typeof paymentAllocationView>

export const billingPaymentView = z.object({
  id: ulid,
  partnerId: ulid.nullable(),
  amountHalalas: halalas,
  allocatedHalalas: halalas,
  /** What is not allocated stays on the payment. */
  unallocatedHalalas: halalas,
  allocations: z.array(paymentAllocationView),
})
export type BillingPaymentView = z.infer<typeof billingPaymentView>

export const exposureView = z.object({
  partnerId: ulid,
  /** Σ open balances of cleared invoices, net of credit notes and allocations. */
  usedHalalas: halalas,
  /** Null: the partner has no credit limit. */
  limitHalalas: halalas.nullable(),
  onHold: z.boolean(),
  overdue: z.boolean(),
  oldestOverdueDays: z.number().int().min(0).nullable(),
})
export type ExposureView = z.infer<typeof exposureView>

export const wouldExceedView = exposureView.extend({ extraHalalas: halalas, wouldExceed: z.boolean() })
export type WouldExceedView = z.infer<typeof wouldExceedView>

export const shortPayView = z.object({
  id: ulid,
  invoiceId: ulid,
  receivedHalalas: halalas,
  shortfallHalalas: halalas,
  resolution: shortPayResolution,
  reason: z.string(),
  creditNoteId: ulid.nullable(),
  disputeId: ulid.nullable(),
})
export type ShortPayView = z.infer<typeof shortPayView>

export const invoiceDisputeView = z.object({
  id: ulid,
  invoiceId: ulid,
  reasonCode: disputeReasonCode,
  note: z.string(),
  amountHalalas: halalas.nullable(),
  status: disputeStatus,
  outcome: disputeOutcome.nullable(),
  resolutionNote: z.string().nullable(),
  creditNoteId: ulid.nullable(),
})
export type InvoiceDisputeView = z.infer<typeof invoiceDisputeView>

/** A partner's billing figures (the remittance / statement KPIs). */
export const partnerBillingKpis = z.object({
  partnerId: ulid,
  /** Σ totals of the partner's cleared invoices. */
  invoicedHalalas: halalas,
  /** Σ payments allocated to them. */
  receivedHalalas: halalas,
  /** Σ shortfalls recorded against them. */
  shortPaidHalalas: halalas,
  /** Σ what is still open on them. */
  outstandingHalalas: halalas,
})
export type PartnerBillingKpis = z.infer<typeof partnerBillingKpis>

/** What submit answers while ZATCA e-invoicing is not configured for the
 *  tenant (the deployment cannot sign, or the org is not onboarded). The
 *  invoice stays a draft. */
export const ZATCA_NOT_CONFIGURED_MESSAGE = {
  en: 'ZATCA e-invoicing is not set up for this garage yet, so this invoice cannot be sent for clearance. It stays a draft.',
  ar: 'لم يُفعَّل الربط مع منصة فاتورة (هيئة الزكاة والضريبة والجمارك) لهذه الورشة بعد، لذا لا يمكن إرسال هذه الفاتورة للاعتماد. تبقى مسودة.',
} as const
