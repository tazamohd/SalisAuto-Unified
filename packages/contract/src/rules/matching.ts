/** The matching engine's pure arithmetic (finance F1-07): Odoo's allocation of
 *  a payment over open items and its `payment_state` from residuals.
 *
 *  Integer halalas throughout; every amount here is a magnitude.
 */
import type { PaymentState } from '../entities/move'

/** An open item a payment can be matched against. */
export interface OpenLine {
  id: string
  /** What is still open on the line, as a positive magnitude. */
  residualHalalas: number
  /** `YYYY-MM-DD`, or null for a line with no due date (matched last). */
  dateMaturity: string | null
  /** The line's position in its entry. */
  sort: number
}

export interface MatchingPlan {
  /** The partials to write, in the order they are taken. */
  partials: { lineId: string; amountHalalas: number }[]
  /** What the amount leaves unmatched: open on the partner (on account). */
  remainderHalalas: number
}

/** The order Odoo matches open items in: oldest due date first, then the
 *  line's position, then its id so the order is total. */
export function compareOpenLines(a: Omit<OpenLine, 'residualHalalas'>, b: Omit<OpenLine, 'residualHalalas'>): number {
  if (a.dateMaturity !== b.dateMaturity) {
    if (a.dateMaturity === null) return 1
    if (b.dateMaturity === null) return -1
    return a.dateMaturity < b.dateMaturity ? -1 : 1
  }
  if (a.sort !== b.sort) return a.sort - b.sort
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

/** Spreads `amountHalalas` over `openLines` oldest first: each line takes what
 *  it still owes until the amount runs out. Lines with nothing open are
 *  skipped. A zero amount plans nothing. */
export function planMatching(openLines: readonly OpenLine[], amountHalalas: number): MatchingPlan {
  if (!Number.isSafeInteger(amountHalalas) || amountHalalas < 0) {
    throw new RangeError('amountHalalas must be a non-negative integer count of halalas')
  }
  let left = amountHalalas
  const partials: MatchingPlan['partials'] = []
  for (const line of [...openLines].sort(compareOpenLines)) {
    if (left === 0) break
    if (!Number.isSafeInteger(line.residualHalalas)) throw new RangeError('residualHalalas must be an integer')
    if (line.residualHalalas <= 0) continue
    const take = Math.min(left, line.residualHalalas)
    partials.push({ lineId: line.id, amountHalalas: take })
    left -= take
  }
  return { partials, remainderHalalas: left }
}

/** A document's `payment_state` from what is left open on its receivable or
 *  payable lines, in Odoo's meaning:
 *
 *   - nothing matched yet → `not_paid` (a zero-total document owes nothing
 *     and is `paid`);
 *   - something still open → `partial`;
 *   - nothing open, but some of it was matched against a payment whose money
 *     still waits on an outstanding account (not yet on the bank statement)
 *     → `in_payment`;
 *   - nothing open otherwise → `paid`. */
export function paymentStateFromResiduals(args: {
  totalHalalas: number
  receivableResidualHalalas: number
  matchedAgainstOutstandingHalalas: number
}): PaymentState {
  const total = Math.max(0, args.totalHalalas)
  const residual = Math.max(0, args.receivableResidualHalalas)
  if (residual <= 0) return args.matchedAgainstOutstandingHalalas > 0 ? 'in_payment' : 'paid'
  if (residual >= total) return 'not_paid'
  return 'partial'
}
