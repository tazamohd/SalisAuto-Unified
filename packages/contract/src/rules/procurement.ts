/** Procurement business rules, as pure functions.
 *
 *  Enforced server-side (the boundary) and reused by the form for the inline
 *  message (the courtesy). A rule that lives only in a component is a rule a
 *  second component will contradict.
 *
 *  Money is an integer count of halalas throughout. A purchase-order total is
 *  subtotal + VAT at the ZATCA rate — the same computation the invoice uses —
 *  so the figure the ceiling is checked against is the figure the order is
 *  raised for. A requisition's estimated total is a plain sum, VAT-exclusive:
 *  it is a budget request, not a tax document.
 */
import { computeInvoiceTotals, type LineInput, type RuleFailure } from './money'

/** `subtotal + VAT`, summed from the lines by the server. Never sent by the
 *  client — a purchase order's total is decided here. */
export function purchaseOrderTotals(lines: readonly LineInput[]): {
  subtotalHalalas: number
  taxHalalas: number
  totalHalalas: number
} {
  const totals = computeInvoiceTotals(lines)
  return {
    subtotalHalalas: totals.subtotalHalalas,
    taxHalalas: totals.taxHalalas,
    totalHalalas: totals.totalHalalas,
  }
}

/** The VAT-exclusive estimated value of a requisition's lines. */
export function requisitionEstimatedTotalHalalas(
  lines: readonly { qty: number; estUnitPriceHalalas: number }[],
): number {
  return lines.reduce((sum, line) => sum + line.qty * line.estUnitPriceHalalas, 0)
}

export type ReceiveOutcome =
  | { kind: 'ok' }
  | { kind: 'invalid'; message: string }
  | { kind: 'over'; overBy: number; message: string }

/** Receiving quantity ≤ ordered quantity (§5b). An over-receipt is never
 *  returned as `ok`: the caller must refuse it or route it to approval. */
export function checkReceive(args: {
  orderedQty: number
  receivedQty: number
  incomingQty: number
}): ReceiveOutcome {
  const { orderedQty, receivedQty, incomingQty } = args
  if (!Number.isInteger(incomingQty) || incomingQty <= 0) {
    return { kind: 'invalid', message: 'Receive a positive whole number of units.' }
  }
  const after = receivedQty + incomingQty
  if (after > orderedQty) {
    return {
      kind: 'over',
      overBy: after - orderedQty,
      message: `Receiving ${incomingQty} takes this line to ${after} of ${orderedQty} ordered — ${
        after - orderedQty
      } over. An over-receipt needs approval.`,
    }
  }
  return { kind: 'ok' }
}

/** A purchase order may only be sent to the supplier once it is approved.
 *
 *  Sending publishes the order to the supplier's portal, so an unapproved order
 *  must never reach a supplier: the ceiling and the segregation of duties
 *  around the approval are the controls that keep a commitment honest, and
 *  the supplier only sees the order after they have passed. */
export function checkPurchaseOrderSendable(status: string): RuleFailure | null {
  if (status === 'approved') return null
  if (status === 'sent') {
    return { code: 'rule_violated', message: 'This purchase order has already been sent to the supplier.' }
  }
  return {
    code: 'rule_violated',
    message: `A ${status} purchase order cannot be sent to the supplier — approve it first.`,
  }
}

/** The expected delivery date cannot fall before the order date.
 *
 *  An order cannot be expected to arrive before it was placed. The order
 *  date is the server's own — it stamps `orderedAt` — so the check is the
 *  server's; the form reuses this rule for its inline message rather than
 *  deciding a second time.
 *
 *  Both dates are `YYYY-MM-DD`, the shape the API carries, and ISO dates
 *  order as strings — so this compares days, not instants. An order with no
 *  date yet is not checked: there is no order date to be before. */
export function checkPurchaseOrderExpectedDate(args: {
  /** The expected delivery date, or null when none was set. */
  expectedDate: string | null | undefined
  /** The order date — the day the order was raised or placed — or null. */
  orderedOn: string | null | undefined
}): RuleFailure | null {
  const expected = args.expectedDate?.trim() ?? ''
  const ordered = args.orderedOn?.trim() ?? ''
  if (!expected || !ordered) return null
  if (expected >= ordered) return null
  return {
    code: 'rule_violated',
    field: 'expectedDate',
    /* One sentence, with no dates in it: the screen that shows it names the
     * field it sits under, and a message carrying a date would be a
     * different key in the dictionary every day. */
    message: 'The expected delivery date is before the order date.',
  }
}

/** The same rule at the send step, said for the person sending.
 *
 *  An order raised as a draft is placed with the supplier when it is sent, so
 *  its order date becomes the day it is sent. An expected date that has passed
 *  by then is refused, and the person pressing Send did not type either date:
 *  "before the order date" would not tell them what went wrong. This sentence
 *  says it in their terms. Like the rule above it carries no dates, so the
 *  screen can translate it. */
export function checkPurchaseOrderSendDate(args: {
  /** The expected delivery date, or null when none was set. */
  expectedDate: string | null | undefined
  /** The day the order is placed: the day it was placed, or the day it is sent. */
  orderedOn: string | null | undefined
}): RuleFailure | null {
  const failure = checkPurchaseOrderExpectedDate(args)
  if (!failure) return null
  return {
    ...failure,
    message: 'The expected delivery date has passed, so this order cannot be sent to the supplier. Choose today or a later date, then send the order.',
  }
}

/** What an edit may change, by the order's status.
 *
 *  A draft changes freely. An approved order not yet sent may move its
 *  expected delivery date and nothing else: the send step refuses a date that
 *  has passed, so without this the order could never be sent, while the
 *  supplier, the lines and the money stay what was approved. Every later
 *  status changes nothing. `fields` names what the edit carries. */
export function checkPurchaseOrderAmendment(status: string, fields: readonly string[]): RuleFailure | null {
  if (status === 'draft') return null
  if (status !== 'approved') {
    return { code: 'rule_violated', message: 'Only a draft purchase order can be edited.' }
  }
  if (fields.length === 1 && fields[0] === 'expectedDate') return null
  return { code: 'rule_violated', message: 'Only the expected date of an approved purchase order can be changed.' }
}

/** A purchase order may only be approved while it is a draft. */
export function checkPurchaseOrderApprovable(status: string): RuleFailure | null {
  if (status === 'draft') return null
  if (status === 'approved') {
    return { code: 'rule_violated', message: 'This purchase order is already approved.' }
  }
  return {
    code: 'rule_violated',
    message: `A ${status} purchase order can no longer be approved.`,
  }
}
