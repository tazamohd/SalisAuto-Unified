/** Credit notes — the only way an issued invoice's amount is reduced.
 *
 *  An issued invoice is immutable (`PATCH` refuses with 409 and says "raise a
 *  credit note instead"), so a return, a price correction or a cancelled
 *  supply is recorded as a separate tax document that reverses part or all of
 *  the original. ZATCA calls it a credit note, document type 381, and requires
 *  it to reference the invoice it corrects (BG-3) and to carry the reason for
 *  issuing it (KSA-10). Both are stored on the row from the draft onwards.
 *
 *  Money is never sent by the client. A request names the original invoice
 *  lines and the quantity to credit; the server prices it from the invoice's
 *  own lines and header with `computeCreditNoteTotals` (`rules/money.ts`), so
 *  the VAT reversed is exactly the invoice's VAT, proportionally, and several
 *  partial credits can never add up to more than the invoice.
 *
 *  If the invoice had already been paid (in whole or in part) the portion of
 *  the credit that exceeds what is still owed becomes a refund the workshop
 *  owes the customer (`refundableHalalas`), paid out by
 *  `POST /credit-notes/:id/refund` — which, like a payment, requires an
 *  `Idempotency-Key`. */
import { z } from 'zod'
import { halalas, isMilliQuantity, isoDate, isoDateTime, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'
import { settlementMethod } from './payment'

/** ZATCA UBL `InvoiceTypeCode` for a credit note. A tax invoice is 388 and a
 *  debit note 383; this module only ever produces 381. */
export const ZATCA_CREDIT_NOTE_TYPE_CODE = 381 as const

export const creditNoteStatus = z.enum(['draft', 'issued', 'cancelled'])
export type CreditNoteStatus = z.infer<typeof creditNoteStatus>

/** The credit-note lifecycle (enforced by `checkTransition('creditNote', …)`
 *  in `rules/transitions.ts`).
 *
 *  - draft to issued is `POST /credit-notes/:id/issue`. The amounts are
 *    recomputed under the invoice row lock at that moment, the approval
 *    ceiling is applied, and the ledger reversal is posted in the same
 *    transaction. A draft reserves nothing: two drafts may each name the
 *    whole remaining quantity, and the second to issue is refused.
 *  - draft to cancelled is `POST /credit-notes/:id/cancel`. It touches neither
 *    the invoice nor the ledger, because a draft moved neither.
 *  - issued and cancelled are final. An issued credit note is a tax document
 *    and is never edited or withdrawn; a mistaken one is corrected by a new
 *    document. The refund state of an issued note lives in its money columns
 *    (`refundableHalalas`, `refundedHalalas`), not in its status, so paying a
 *    refund is not a transition. */
export const CREDIT_NOTE_STATUS_TRANSITIONS: Readonly<
  Record<CreditNoteStatus, readonly CreditNoteStatus[]>
> = {
  draft: ['issued', 'cancelled'],
  issued: [],
  cancelled: [],
}

/** Why the credit note was issued — the code half of ZATCA KSA-10. The code
 *  alone is not enough for ZATCA, which wants the reason in words, so `reason`
 *  (free text, mandatory) travels beside it. */
export const creditNoteReasonCode = z.enum([
  'cancellation',
  'returned',
  'amount_changed',
  'supply_changed',
  'other',
])
export type CreditNoteReasonCode = z.infer<typeof creditNoteReasonCode>

/** A quantity to credit. Not `lineQuantity`: that has a floor of 0.01, which
 *  would make a remaining 0.005 of a line impossible to credit. Any positive
 *  thousandth is legal; the cap is the line's remaining creditable quantity,
 *  which the server checks (`checkCreditQuantity`). */
export const creditQuantity = z
  .number()
  .positive()
  .max(100_000)
  .refine(isMilliQuantity, 'a quantity has at most three decimal places')

export const creditNoteLineCreate = z.object({
  /** The original invoice line being credited. */
  invoiceLineId: ulid,
  qty: creditQuantity,
  /** Omitted: the credited line's own tax and income account. */
  taxId: ulid.optional(),
  incomeAccountId: ulid.optional(),
})
export type CreditNoteLineCreate = z.infer<typeof creditNoteLineCreate>

export const creditNoteCreate = z
  .object({
    reasonCode: creditNoteReasonCode,
    reason: nonEmpty.max(1000),
    /** Omitted means "everything still creditable": every line's remaining
     *  quantity — the full credit of a cancelled supply. */
    lines: z.array(creditNoteLineCreate).min(1).max(500).optional(),
    notes: z.string().max(2000).optional(),
  })
  .superRefine((value, ctx) => {
    /* One entry per invoice line. Two entries for one line would be checked
     * separately against the same remaining quantity and together exceed it. */
    const seen = new Set<string>()
    value.lines?.forEach((line, index) => {
      if (seen.has(line.invoiceLineId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'That invoice line is listed twice; credit it once with the combined quantity.',
          path: ['lines', index, 'invoiceLineId'],
        })
      }
      seen.add(line.invoiceLineId)
    })
  })
export type CreditNoteCreate = z.infer<typeof creditNoteCreate>

export const creditNoteRefundCreate = z.object({
  /** Omitted means the whole remaining refundable amount. */
  amountHalalas: halalas.refine((v) => v > 0, 'a refund must be greater than zero').optional(),
  method: settlementMethod,
  paidOn: isoDate.optional(),
  reference: z.string().max(64).optional(),
  note: z.string().max(500).optional(),
})
export type CreditNoteRefundCreate = z.infer<typeof creditNoteRefundCreate>

export const creditNoteLineRow = z.object({
  _id: ulid,
  /** Exactly one of the two: the invoice line credited, or — for a note that
   *  reverses a debit note — the debit-note line. */
  invoiceLineId: ulid.nullable(),
  debitNoteLineId: ulid.nullable(),
  desc: z.string(),
  ar: z.string(),
  kind: z.string(),
  qty: z.number(),
  unitPriceHalalas: z.number().int().min(0),
  /** `qty × unit price`, rounded once — informational. The note's totals are
   *  NOT the sum of these; see `computeCreditNoteTotals`. */
  lineAmountHalalas: z.number().int().min(0),
  taxId: ulid.nullable().optional(),
  incomeAccountId: ulid.nullable().optional(),
})

export const creditNoteRefundRow = z.object({
  _id: ulid,
  paidOn: isoDate,
  method: z.string(),
  reference: z.string().nullable(),
  amountHalalas: z.number().int().min(1),
})

/** The wire shape of `GET /credit-notes/:id`. Documentary: credit notes are
 *  served by `routes/invoices.ts`, not by the generic collection registry. */
export const creditNoteRow = appRow({
  id: z.string(),
  code: z.string(),
  /** Exactly one of the invoice or the debit note the note corrects
   *  (`debitNoteReversalCreate`); the other pair is null. */
  invoiceId: ulid.nullable(),
  invoiceCode: z.string().nullable(),
  debitNoteId: ulid.nullable(),
  debitNoteCode: z.string().nullable(),
  status: creditNoteStatus,
  reasonCode: creditNoteReasonCode,
  reason: z.string(),
  subtotalHalalas: z.number().int().min(0),
  discountHalalas: z.number().int().min(0),
  taxHalalas: z.number().int().min(0),
  totalHalalas: z.number().int().min(0),
  /** `"1,840 SAR"`. */
  amount: z.string(),
  /** The part of the credit that reduced what the customer still owed. */
  appliedToReceivableHalalas: z.number().int().min(0),
  /** The part that exceeded what was owed — money the workshop must return. */
  refundableHalalas: z.number().int().min(0),
  refundedHalalas: z.number().int().min(0),
  refundBalanceHalalas: z.number().int().min(0),
  issuedAt: isoDateTime.nullable(),
  zatca: z.object({
    documentTypeCode: z.literal(ZATCA_CREDIT_NOTE_TYPE_CODE),
    /** BG-3: the original invoice's number and issue date. */
    billingReference: z.string(),
    billingReferenceIssuedAt: isoDateTime,
    reasonCode: creditNoteReasonCode,
    reason: z.string(),
  }),
  sellerVatNumber: z.string().nullable(),
  buyerVatNumber: z.string().nullable(),
  lines: z.array(creditNoteLineRow),
  refunds: z.array(creditNoteRefundRow),
})
export type CreditNoteRow = z.infer<typeof creditNoteRow>
