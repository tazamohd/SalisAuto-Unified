/** Credit notes and customer refunds, as the Refund Management screen
 *  consumes them (BLK-013, Batch 4 pack S).
 *
 *  The transport is `creditNotesApi` in `data/repository.ts`, over the routes
 *  in `server/src/routes/invoices.ts`. The list is read by the screen itself;
 *  the four actions go through here, so the fixture build refuses honestly
 *  rather than inventing an issued note or a refund — issuing reverses revenue
 *  and a refund pays money out, both under the approval ceiling. The failure
 *  mapping and key minting are the Accounts Payable helper's own. */
import {
  RepositoryError,
  creditNotesApi,
  isLive,
  type CreditNoteReasonCode,
  type CreditNoteRefundInput,
  type CreditNotesApi,
} from '@/data/repository'

export { actionFailureMessage, isRefusal, newIdempotencyKey } from './payables-api'

/** Why a credit note was issued — the code half of ZATCA KSA-10, in the words
 *  the screens show.
 *
 *  One list, so the credit-notes screen and the invoice detail's full-credit
 *  note dialog cannot offer different words for the same code. */
export const CREDIT_NOTE_REASONS: readonly [CreditNoteReasonCode, string][] = [
  ['cancellation', 'Supply cancelled'],
  ['returned', 'Goods returned'],
  ['amount_changed', 'Price corrected'],
  ['supply_changed', 'Supply changed'],
  ['other', 'Other reason'],
]

function require(): CreditNotesApi {
  if (!creditNotesApi || !isLive) {
    throw new RepositoryError(
      'unsupported',
      'Credit notes and refunds need the live API. Set VITE_API_URL to run against it.',
    )
  }
  return creditNotesApi
}

export const refunds = {
  /** The whole remaining creditable amount of the invoice (no `lines`):
   *  partial line credits stay an invoice-detail action. */
  create(invoiceId: string, input: { reasonCode: CreditNoteReasonCode; reason: string; notes?: string }) {
    return require().create(invoiceId, input)
  },
  issue(id: string) {
    return require().issue(id)
  },
  cancel(id: string) {
    return require().cancel(id)
  },
  refund(id: string, input: CreditNoteRefundInput, idempotencyKey: string) {
    return require().refund(id, input, idempotencyKey)
  },
}
