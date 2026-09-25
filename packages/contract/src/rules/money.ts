/** Money rules from `MASTER_BUSINESS_RULES.md` §Money, as pure functions.
 *
 *  Called from the server handler — that is the enforcement point — and from
 *  the form for the inline message, which is the courtesy. A rule that lives
 *  only in a component is a rule a second component will contradict. */
import { QTY_SCALE } from '../primitives'

/** ZATCA standard rate. Stored as basis points so the rate itself is exact. */
export const VAT_RATE_BPS = 1500
const BPS_DIVISOR = 10_000

/** Half-up rounding at the last halala, applied once — never per line. (The
 *  invoice subtotal itself is rounded in integer arithmetic by `divHalfUp`
 *  below, with the same away-from-zero rule; this float form remains for the
 *  loan schedule and other callers whose inputs are already fractional.) */
export function roundHalfUp(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value))
}

export interface LineInput {
  qty: number
  unitPriceHalalas: number
}

export interface InvoiceTotals {
  subtotalHalalas: number
  taxHalalas: number
  discountHalalas: number
  totalHalalas: number
}

/** A line quantity as an integer count of thousandths. Quantities are exact
 *  to three decimals (`lineQuantity`, `numeric(12,3)`), so this is a lossless
 *  change of unit for every stored value; it also removes the float noise a
 *  decimal quantity carries in IEEE-754 (`0.7` → `700`, not `699.999…`). A
 *  finer input is rounded to the thousandth here — the boundary schema has
 *  already refused one, so that only happens for a caller that skipped it. */
export function quantityToMilli(qty: number): number {
  if (!Number.isFinite(qty)) throw new RangeError('qty must be a finite number')
  return Math.round(qty * QTY_SCALE)
}

/** `n / d` rounded half away from zero — the integer twin of `roundHalfUp`,
 *  so a negative amount rounds as the mirror of its positive. `d > 0`. */
function divHalfUp(n: bigint, d: bigint): bigint {
  const negative = n < 0n
  const abs = negative ? -n : n
  const q = (abs + d / 2n) / d
  return negative ? -q : q
}

/** A BigInt result back to a JS number, refusing one that a `number` cannot
 *  hold exactly — a silently rounded total is worse than an error. */
function toSafeNumber(value: bigint): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < -BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('money total exceeds the safe-integer range')
  }
  return Number(value)
}

function lineMilliHalalas(line: LineInput): bigint {
  if (!Number.isSafeInteger(line.unitPriceHalalas)) {
    throw new RangeError('unitPriceHalalas must be an integer count of halalas')
  }
  return BigInt(quantityToMilli(line.qty)) * BigInt(line.unitPriceHalalas)
}

/** One line's value in halalas — `qty × unit price`, exact, rounded half-up
 *  once. For displaying a line or valuing a single line on its own; an
 *  invoice subtotal is NOT the sum of these (see `computeInvoiceTotals`). */
export function lineAmountHalalas(line: LineInput): number {
  return toSafeNumber(divHalfUp(lineMilliHalalas(line), BigInt(QTY_SCALE)))
}

/** `total = subtotal + tax − discount`, with tax computed on the discounted
 *  net. Rounding happens at the subtotal and at the tax, not on every line, so
 *  a 500-line invoice does not drift by 500 halalas.
 *
 *  The arithmetic is exact: each line contributes `qty in thousandths × unit
 *  price in halalas` as a BigInt count of milli-halalas, and the sum is
 *  divided by 1000 once, half-up. The float version this replaced summed
 *  `0.7 × 45` three times to 94.4999… and rounded to 94; the exact sum is
 *  94.5, which rounds to 95. BigInt because `100,000 × 1000 × price` passes
 *  2^53 long before any single total does. */
export function computeInvoiceTotals(
  lines: readonly LineInput[],
  discountHalalas = 0,
  vatRateBps: number = VAT_RATE_BPS,
): InvoiceTotals {
  let milli = 0n
  for (const line of lines) milli += lineMilliHalalas(line)
  const subtotal = toSafeNumber(divHalfUp(milli, BigInt(QTY_SCALE)))
  if (!Number.isFinite(discountHalalas)) throw new RangeError('discountHalalas must be finite')
  if (!Number.isSafeInteger(vatRateBps)) throw new RangeError('vatRateBps must be an integer')
  const discount = Math.round(Math.min(Math.max(discountHalalas, 0), subtotal))
  const net = subtotal - discount
  const tax = toSafeNumber(divHalfUp(BigInt(net) * BigInt(vatRateBps), BigInt(BPS_DIVISOR)))
  return {
    subtotalHalalas: subtotal,
    taxHalalas: tax,
    discountHalalas: discount,
    totalHalalas: net + tax,
  }
}

export type RuleFailure = { code: 'rule_violated'; message: string; field?: string }

export function ok(): null {
  return null
}

/** `Payment.amount ≤ invoice.balance`, and a cancelled invoice takes none. */
export function checkPayment(args: {
  amountHalalas: number
  balanceHalalas: number
  invoiceStatus: string
}): RuleFailure | null {
  if (args.invoiceStatus === 'cancelled') {
    return { code: 'rule_violated', message: 'A cancelled invoice cannot take a payment.' }
  }
  if (args.invoiceStatus === 'draft') {
    return {
      code: 'rule_violated',
      message: 'An invoice must be issued before it can take a payment.',
    }
  }
  if (args.amountHalalas <= 0) {
    return {
      code: 'rule_violated',
      message: 'A payment must be greater than zero.',
      field: 'amountHalalas',
    }
  }
  if (args.amountHalalas > args.balanceHalalas) {
    return {
      code: 'rule_violated',
      message: 'A payment cannot exceed the outstanding balance.',
      field: 'amountHalalas',
    }
  }
  return null
}

/** `Refund ≤ amount collected`. */
export function checkRefund(args: {
  refundHalalas: number
  collectedHalalas: number
}): RuleFailure | null {
  if (args.refundHalalas > args.collectedHalalas) {
    return {
      code: 'rule_violated',
      message: 'A refund cannot exceed the amount collected.',
      field: 'refundHalalas',
    }
  }
  return null
}

/** Double-entry: debits must equal credits. */
export function checkJournalBalanced(
  lines: readonly { debitHalalas: number; creditHalalas: number }[],
): RuleFailure | null {
  if (lines.length < 2) {
    return { code: 'rule_violated', message: 'A journal entry needs at least two lines.' }
  }
  const debits = lines.reduce((sum, l) => sum + l.debitHalalas, 0)
  const credits = lines.reduce((sum, l) => sum + l.creditHalalas, 0)
  if (debits !== credits) {
    return { code: 'rule_violated', message: 'Journal entry debits must equal credits.' }
  }
  return null
}
