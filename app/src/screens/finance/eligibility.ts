/** Which actions an invoice's own state allows (SAL-07).
 *
 *  One function answers it for the whole finance area, so the list, the
 *  detail screen and the payment dialog cannot disagree about what an
 *  invoice may still be done to. Before this, the row actions and the
 *  payment dialog each decided for themselves: the row offered **Cancel** on
 *  a paid invoice because "cancelled" was the only status it excluded, and
 *  the dialog offered **Record payment** on one because it only refused a
 *  zero balance, which a fixture row — having no balance column — never had.
 *  A paid invoice showed both buttons, and both were actions the API
 *  refuses.
 *
 *  The rules are the invoice lifecycle, not a second opinion about it:
 *  `paid`, `cancelled` and `credited` are final, so a settled invoice
 *  exposes neither a payment nor a cancellation; a draft has to be issued
 *  before it is money; and an issued invoice is reduced by a credit note
 *  rather than cancelled.
 *
 *  The client's copy of the contract's `invoiceMayIssue` / `invoiceMayCancel`
 *  / `invoiceMayPay` (`packages/contract/src/entities/invoice.ts`) is
 *  transcribed rather than imported, because `@salis/contract` is not one of
 *  the app's dependencies — the same decision, and the same reasoning, as
 *  `screens/finance/money.ts`. `tests/unit/finance-invoice-eligibility.test.ts`
 *  imports the contract helpers and asserts the two agree for every status,
 *  so the copy cannot drift silently. **If that parity test is deleted,
 *  delete this file with it.**
 */
import { invoiceMoney } from './money'

/** The row this file decides on: anything carrying an invoice reference and
 *  the server's money columns. */
export interface PayableInvoice {
  id: string
  cust: string
  status: string
  _id?: string
  /** The customer record, when there is one: whose store credit may be used. */
  customerId?: string | null
  subtotalHalalas?: number
  taxHalalas?: number
  discountHalalas?: number
  totalHalalas?: number
  paidHalalas?: number
  balanceHalalas?: number
  amount?: string
}

/** Whether an invoice in this state can **take a payment**.
 *
 *  A payment is the move to `paid`, so the eligible states are exactly those
 *  whose lifecycle table lists it: `unpaid`, `partial` and `overdue`. */
export function invoiceMayPay(status: string): boolean {
  return status === 'unpaid' || status === 'partial' || status === 'overdue'
}

/** Whether an invoice in this state can be **issued**. Issuing is the move
 *  out of `draft`, so a draft only. */
export function invoiceMayIssue(status: string): boolean {
  return status === 'draft'
}

/** Whether an invoice in this state can be **cancelled**.
 *
 *  Cancellation is a plain edit, and an edit may only cancel an invoice that
 *  has not been issued: an issued invoice is immutable and is reduced by a
 *  credit note instead. A draft only. */
export function invoiceMayCancel(status: string): boolean {
  return status === 'draft'
}

/** What this invoice's state allows, and why not.
 *
 *  `pay` is the status first and the balance second: a state that cannot take
 *  money never can, whatever the balance says, and a balance is only read
 *  when the server actually supplied one. A fixture row carries no balance
 *  column at all, and its status is enough to decide — which is how a paid
 *  fixture invoice ends up with no payment button rather than with one. */
export interface InvoiceEligibility {
  /** The invoice may take a payment. */
  pay: boolean
  /** The invoice may be issued. */
  issue: boolean
  /** The invoice may be cancelled. */
  cancel: boolean
  /** Why the invoice cannot take a payment, or null when it can. */
  paymentBlock: string | null
}

/** The one eligibility rule for pay / issue / cancel. */
export function invoiceEligibility(invoice: PayableInvoice): InvoiceEligibility {
  const status = invoice.status
  const money = invoiceMoney(invoice)
  const payable = invoiceMayPay(status)
  /* A settled balance is only known when the server said so. A fixture row
   * has no balance column, so its status alone decides — inventing a balance
   * for it would refuse payments the server would have accepted. */
  const settled = money.fromServer && money.balanceHalalas <= 0

  return {
    pay: payable && !settled,
    issue: invoiceMayIssue(status),
    cancel: invoiceMayCancel(status),
    paymentBlock: !payable
      ? paymentBlockFor(status)
      : settled
        ? 'This invoice is settled in full.'
        : null,
  }
}

/** Why this state cannot take money, in the user's words.
 *
 *  Every state but an open one is refused here, and the refusal names the
 *  state rather than the arithmetic — the same reason the API gives. An
 *  unrecognised state is refused too: fail closed, never fail open. */
function paymentBlockFor(status: string): string {
  switch (status) {
    case 'cancelled':
      return 'A cancelled invoice cannot take a payment.'
    case 'credited':
      return 'A fully credited invoice cannot take a payment.'
    case 'draft':
      return 'An invoice must be issued before it can take a payment.'
    case 'pending_clearance':
      return 'This invoice is awaiting ZATCA clearance and cannot take a payment until it is cleared.'
    case 'rejected':
      return 'ZATCA rejected this invoice. Cancel it and issue a corrected invoice.'
    case 'paid':
      return 'This invoice is already paid in full.'
    default:
      return 'This invoice cannot take a payment.'
  }
}
