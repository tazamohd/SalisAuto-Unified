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

/* ------------------------------------------------------------ credit notes */

/** The credited amounts for CUMULATIVE credited quantities against one
 *  invoice header — "if these quantities of the invoice's lines had been
 *  credited in total, how much subtotal, discount, VAT and total is that?".
 *
 *  Every component is derived from the invoice's own stored figures, never
 *  recomputed at the VAT rate: the VAT reversed is a proportional share of the
 *  VAT actually charged, and the discount a proportional share of the discount
 *  actually given. With S, D, Tx the invoice subtotal, discount and tax and
 *  N = S − D its net:
 *
 *    s = Σ(qtyMilli × price) / 1000, half-up once   (as computeInvoiceTotals)
 *    d = D × s / S, half-up                         (0 when S = 0)
 *    n = s − d
 *    t = Tx × n / N, half-up                        (0 when N = 0)
 *    total = n + t
 *
 *  Bounds. `credited` holds quantities of the invoice's own lines at its own
 *  prices, so when every line is credited in full s = S exactly (the route
 *  refuses an invoice whose lines do not reconcile with its header), which
 *  gives d = D, n = N and t = Tx: the header, to the halala. For s < S each
 *  component is at most the header's.
 *
 *  Monotonicity. d rises by at most 1 for each halala of s because D ≤ S, so
 *  n = s − d never falls as s rises; t is a non-decreasing function of n. So
 *  every component is non-decreasing in the credited quantities. */
export function creditedTotals(
  invoice: InvoiceTotals,
  credited: readonly LineInput[],
): InvoiceTotals {
  let milli = 0n
  for (const line of credited) milli += lineMilliHalalas(line)
  const s = divHalfUp(milli, BigInt(QTY_SCALE))
  const S = BigInt(invoice.subtotalHalalas)
  const D = BigInt(invoice.discountHalalas)
  const Tx = BigInt(invoice.taxHalalas)
  const N = S - D
  const d = S === 0n ? 0n : divHalfUp(D * s, S)
  const n = s - d
  const t = N === 0n ? 0n : divHalfUp(Tx * n, N)
  return {
    subtotalHalalas: toSafeNumber(s),
    discountHalalas: toSafeNumber(d),
    taxHalalas: toSafeNumber(t),
    totalHalalas: toSafeNumber(n + t),
  }
}

/** One credit note's amounts: `creditedTotals(after) − creditedTotals(before)`,
 *  component by component, where `before` is what the invoice's issued credit
 *  notes have already credited and `after` is that plus this note.
 *
 *  Why differencing and not pricing the note on its own. Each note rounded on
 *  its own (its own 15 %, its own discount share) drifts by up to a halala per
 *  note, so a run of partial credits could sum to more than the invoice — and a
 *  per-line quantity cap does not bound money. Differencing telescopes: the
 *  notes always sum to `creditedTotals(everything credited so far)`, which is
 *  bounded by the header and equals it once everything is credited. Every
 *  delta is ≥ 0 by the monotonicity stated on `creditedTotals`.
 *
 *  Worked example: lines 3 × 3333 and 1 × 1001, discount 500 (header 11000 /
 *  500 / 1575 / 12075). Crediting 1 × L1, then 2 × L1, then L2 gives totals of
 *  3658, 7318 and 1099 — 12075 exactly. */
export function computeCreditNoteTotals(
  invoice: InvoiceTotals,
  before: readonly LineInput[],
  after: readonly LineInput[],
): InvoiceTotals {
  const a = creditedTotals(invoice, after)
  const b = creditedTotals(invoice, before)
  return {
    subtotalHalalas: a.subtotalHalalas - b.subtotalHalalas,
    discountHalalas: a.discountHalalas - b.discountHalalas,
    taxHalalas: a.taxHalalas - b.taxHalalas,
    totalHalalas: a.totalHalalas - b.totalHalalas,
  }
}

function milliToText(milli: number): string {
  return String(milli / QTY_SCALE)
}

/** A requested credit quantity against one invoice line: positive, and at most
 *  what is left after the credit notes already issued. Compared in integer
 *  thousandths, so `0.1 + 0.2` is never "more than 0.3". The failure names
 *  `lines.<index>.qty`, the field in the request body. */
export function checkCreditQuantity(args: {
  invoiceQty: number
  creditedQty: number
  requestedQty: number
  index: number
  label?: string
}): RuleFailure | null {
  const field = `lines.${args.index}.qty`
  const requested = quantityToMilli(args.requestedQty)
  const remaining = quantityToMilli(args.invoiceQty) - quantityToMilli(args.creditedQty)
  const what = args.label ? `"${args.label}"` : 'That line'
  if (requested <= 0) {
    return { code: 'rule_violated', message: 'A credited quantity must be greater than zero.', field }
  }
  if (remaining <= 0) {
    return { code: 'rule_violated', message: `${what} has already been credited in full.`, field }
  }
  if (requested > remaining) {
    return {
      code: 'rule_violated',
      message: `${what} has ${milliToText(remaining)} left to credit; ${milliToText(requested)} was requested.`,
      field,
    }
  }
  return null
}

/** How an issued credit note settles against its invoice.
 *
 *  The credit first reduces what the customer still owes; whatever exceeds that
 *  was already paid and becomes a refund the workshop owes back:
 *
 *    outstanding = total − paid − creditApplied   (before this note)
 *    applied     = min(creditTotal, outstanding)
 *    refundable  = creditTotal − applied
 *
 *  The invoice's next status:
 *  - credited, when the issued credits now equal the total and the invoice is
 *    unpaid, partial or overdue — it has been reversed in full;
 *  - else paid, when nothing is outstanding any more (payments and credit
 *    together settle it) and it was not already paid;
 *  - else unchanged. A partial credit on an open invoice lowers its balance
 *    and leaves its status. A paid invoice stays paid however much of it is
 *    credited — paid is final, and its credit is entirely refundable. */
export function applyCreditToInvoice(args: {
  status: string
  totalHalalas: number
  paidHalalas: number
  creditedHalalas: number
  creditAppliedHalalas: number
  creditTotalHalalas: number
}): {
  appliedHalalas: number
  refundableHalalas: number
  creditedHalalas: number
  creditAppliedHalalas: number
  nextStatus: string
} {
  const outstanding = Math.max(
    0,
    args.totalHalalas - args.paidHalalas - args.creditAppliedHalalas,
  )
  const applied = Math.min(args.creditTotalHalalas, outstanding)
  const refundable = args.creditTotalHalalas - applied
  const credited = args.creditedHalalas + args.creditTotalHalalas
  const creditApplied = args.creditAppliedHalalas + applied
  const open = args.status === 'unpaid' || args.status === 'partial' || args.status === 'overdue'
  let nextStatus = args.status
  if (open && credited === args.totalHalalas) nextStatus = 'credited'
  else if (open && args.totalHalalas - args.paidHalalas - creditApplied === 0) nextStatus = 'paid'
  return {
    appliedHalalas: applied,
    refundableHalalas: refundable,
    creditedHalalas: credited,
    creditAppliedHalalas: creditApplied,
    nextStatus,
  }
}

export type RuleFailure = { code: 'rule_violated'; message: string; field?: string }

/** `0 ≤ discount ≤ subtotal`, for a discount a person typed (audit M3/B6).
 *
 *  `computeInvoiceTotals` still clamps, deliberately: a *derived* discount may
 *  legitimately exceed the subtotal (a fixed-value promotion code worth more
 *  than the document, a kept discount after lines shrink — see the estimate
 *  PATCH), and there clamping is the stated behaviour. But a figure typed at a
 *  form that is larger than the document is a mistake, and silently clamping
 *  it bills a number nobody entered. The route that accepts a typed
 *  `discountHalalas` calls this before computing and refuses with 422. */
export function checkDiscountEntry(args: {
  discountHalalas: number
  subtotalHalalas: number
}): RuleFailure | null {
  if (!Number.isSafeInteger(args.discountHalalas) || args.discountHalalas < 0) {
    return {
      code: 'rule_violated',
      message: 'A discount cannot be negative.',
      field: 'discountHalalas',
    }
  }
  if (args.discountHalalas > args.subtotalHalalas) {
    return {
      code: 'rule_violated',
      message: 'A discount cannot be more than the subtotal.',
      field: 'discountHalalas',
    }
  }
  return null
}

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
  if (args.invoiceStatus === 'credited') {
    return { code: 'rule_violated', message: 'A fully credited invoice cannot take a payment.' }
  }
  if (args.invoiceStatus === 'draft') {
    return {
      code: 'rule_violated',
      message: 'An invoice must be issued before it can take a payment.',
    }
  }
  /* A settled invoice takes no more money (SAL-07). It was refused before only
   * by the balance arithmetic — `amount > balance` — which says the wrong
   * thing about the request ("you paid too much" rather than "this invoice is
   * finished") and leaves a zero-amount payment to the generic "must be
   * greater than zero" refusal. The status is the honest reason, and it is
   * the same reason `invoiceMayPay` gives the screen that hides the button. */
  if (args.invoiceStatus === 'paid') {
    return {
      code: 'rule_violated',
      message: 'This invoice is already paid in full.',
    }
  }
  /* ZATCA Phase 2: a standard (B2B) invoice is not a tax invoice until the
   * authority clears it, and a rejected one never becomes one. */
  if (args.invoiceStatus === 'pending_clearance') {
    return {
      code: 'rule_violated',
      message: 'This invoice is awaiting ZATCA clearance and cannot take a payment until it is cleared.',
    }
  }
  if (args.invoiceStatus === 'rejected') {
    return {
      code: 'rule_violated',
      message: 'ZATCA rejected this invoice. Cancel it and issue a corrected invoice.',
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

/** `Refund ≤ amount collected`. Called by `POST /credit-notes/:id/refund`
 *  with the invoice's payments net of refunds already made; the route renames
 *  the field to its own body field, `amountHalalas`. */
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
