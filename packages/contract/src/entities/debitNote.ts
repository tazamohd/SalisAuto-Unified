/** Debit notes — the tax document that adds to what a customer owes for a
 *  supply already invoiced (ZATCA document type 383).
 *
 *  An issued invoice is immutable, so a charge discovered after issue —
 *  additional labour, a part fitted on the same job, a price under-billed —
 *  is billed on a debit note that references the invoice (BG-3) and states
 *  why (KSA-10), exactly as a credit note does in the other direction.
 *
 *  A debit note is its own receivable. It is not folded into the invoice's
 *  balance: an invoice's `paid`, `cancelled` and `credited` states are final
 *  (`INVOICE_STATUS_TRANSITIONS`), and a charge added to a paid invoice would
 *  have to reopen it. So the note carries its own total and its own
 *  `paidHalalas`, and takes its own payments (`POST /debit-notes/:id/payments`,
 *  `Idempotency-Key` required, as for every route that moves money).
 *
 *  The client sends line descriptions, quantities and net unit prices; the
 *  subtotal, VAT and total are computed server-side (`computeInvoiceTotals`),
 *  never accepted from the request. */
import { z } from 'zod'
import { halalas, isoDate, isoDateTime, lineQuantity, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'
import { invoiceLineKind } from './invoice'
import { paymentMethod } from './payment'
import { creditNoteReasonCode, creditQuantity } from './creditNote'

/** ZATCA UBL `InvoiceTypeCode` for a debit note. */
export const ZATCA_DEBIT_NOTE_TYPE_CODE = 383 as const

export const debitNoteStatus = z.enum(['draft', 'issued', 'cancelled'])
export type DebitNoteStatus = z.infer<typeof debitNoteStatus>

/** The debit-note lifecycle (enforced by `checkTransition('debitNote', …)`).
 *
 *  - draft to issued is `POST /debit-notes/:id/issue`: the approval ceiling
 *    is applied, the note is signed and chained when the org is onboarded to
 *    ZATCA Phase 2, and the receivable is posted (for a standard B2B note, at
 *    clearance instead — as for invoices).
 *  - draft to cancelled is `POST /debit-notes/:id/cancel`; a draft moved
 *    nothing, so cancelling moves nothing.
 *  - issued and cancelled are final. How much of an issued note has been paid
 *    lives in its money columns (`paidHalalas`), not in its status, so a
 *    payment is not a transition. */
export const DEBIT_NOTE_STATUS_TRANSITIONS: Readonly<Record<DebitNoteStatus, readonly DebitNoteStatus[]>> = {
  draft: ['issued', 'cancelled'],
  issued: [],
  cancelled: [],
}

/** Why the debit note was issued — the code half of ZATCA KSA-10; `reason`
 *  carries it in words, as ZATCA requires. */
export const debitNoteReasonCode = z.enum(['additional_supply', 'price_increase', 'amount_changed', 'other'])
export type DebitNoteReasonCode = z.infer<typeof debitNoteReasonCode>

export const debitNoteLineCreate = z.object({
  description: nonEmpty.max(300),
  descriptionAr: z.string().max(300).optional(),
  kind: invoiceLineKind,
  qty: lineQuantity,
  /** Net unit price in halalas. VAT is never sent by the client. */
  unitPriceHalalas: halalas.refine((v) => v > 0, 'a debit-note line must charge something'),
  partSku: z.string().max(64).optional(),
  /** The line's tax (`account_taxes`, finance F1-06); omitted means the organization's default sale tax. */
  taxId: ulid.optional(),
  /** An income account overriding the role of the line's kind; omitted means that role's account. */
  incomeAccountId: ulid.optional(),
})
export type DebitNoteLineCreate = z.infer<typeof debitNoteLineCreate>

export const debitNoteCreate = z.object({
  reasonCode: debitNoteReasonCode,
  reason: nonEmpty.max(1000),
  lines: z.array(debitNoteLineCreate).min(1).max(500),
  notes: z.string().max(2000).optional(),
})
export type DebitNoteCreate = z.infer<typeof debitNoteCreate>

export const debitNotePaymentCreate = z.object({
  /** Omitted means the whole remaining balance. */
  amountHalalas: halalas.refine((v) => v > 0, 'a payment must be greater than zero').optional(),
  method: paymentMethod,
  paidOn: isoDate.optional(),
  reference: z.string().max(64).optional(),
  note: z.string().max(500).optional(),
})
export type DebitNotePaymentCreate = z.infer<typeof debitNotePaymentCreate>

/** The wire shape of `GET /debit-notes/:id`. Documentary: debit notes are
 *  served by `routes/debit-notes.ts`, not by the generic collection registry. */
export const debitNoteRow = appRow({
  id: z.string(),
  code: z.string(),
  invoiceId: ulid,
  invoiceCode: z.string(),
  status: debitNoteStatus,
  reasonCode: debitNoteReasonCode,
  reason: z.string(),
  subtotalHalalas: z.number().int().min(0),
  taxHalalas: z.number().int().min(0),
  totalHalalas: z.number().int().min(0),
  paidHalalas: z.number().int().min(0),
  balanceHalalas: z.number().int().min(0),
  issuedAt: isoDateTime.nullable(),
})
export type DebitNoteRow = z.infer<typeof debitNoteRow>

/** A credit note that reverses (part of) an issued debit note — the only way
 *  an issued debit note is reduced. It references the debit note (BG-3), not
 *  the invoice, and its effects land on the debit note's own receivable.
 *  Money is never sent: a request names the debit note's lines and the
 *  quantity to reverse; the server prices it from the debit note's figures. */
export const debitNoteReversalCreate = z
  .object({
    reasonCode: creditNoteReasonCode,
    reason: nonEmpty.max(1000),
    /** Omitted means everything still reversible: the whole debit note. */
    lines: z
      .array(z.object({ debitNoteLineId: ulid, qty: creditQuantity }))
      .min(1)
      .max(500)
      .optional(),
    notes: z.string().max(2000).optional(),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>()
    value.lines?.forEach((line, index) => {
      if (seen.has(line.debitNoteLineId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'That debit-note line is listed twice; reverse it once with the combined quantity.',
          path: ['lines', index, 'debitNoteLineId'],
        })
      }
      seen.add(line.debitNoteLineId)
    })
  })
export type DebitNoteReversalCreate = z.infer<typeof debitNoteReversalCreate>
