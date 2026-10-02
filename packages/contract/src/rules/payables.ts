/** Accounts-payable rules, as pure functions (BLK-013, Batch 4 pack S).
 *
 *  The server enforces them (the boundary); the Accounts Payable screen reuses
 *  them for the aging column it prints beside each bill (the courtesy). No I/O
 *  and no clock: the as-of date is always an argument. */
import type { ApAgingBucket } from '../entities/supplierBill'
import { formatSar } from '../primitives'
import type { RuleFailure } from './money'

const DAY_MS = 86_400_000

/** Whole days from `from` to `to`, both `YYYY-MM-DD`, read as UTC midnights —
 *  so a daylight-saving shift (none in the Kingdom, but the reader's browser
 *  may observe one) can never make a day 23 or 25 hours long. */
function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`)
  const b = Date.parse(`${to}T00:00:00Z`)
  return Math.round((b - a) / DAY_MS)
}

/** The aging bucket of a bill due on `dueDate`, as of `asOf`.
 *
 *  Days past due is `asOf − dueDate`. Zero or fewer (not yet due, or due
 *  today) is `current`; then 1–30, 31–60, 61–90, and over 90. The server's
 *  summary computes the same CASE in SQL (`routes/payables.ts`), and
 *  `server/tests/supplier-bills.test.ts` holds the two to the same fixtures. */
export function apAgingBucket(dueDate: string, asOf: string): ApAgingBucket {
  const overdue = daysBetween(dueDate, asOf)
  if (overdue <= 0) return 'current'
  if (overdue <= 30) return 'd1_30'
  if (overdue <= 60) return 'd31_60'
  if (overdue <= 90) return 'd61_90'
  return 'd90_plus'
}

/** A payment against a bill may not exceed what is still owed on it, and must
 *  move something. The field is the route's own body field, `amountHalalas`. */
export function checkBillPayment(args: {
  grossHalalas: number
  paidHalalas: number
  amountHalalas: number
}): RuleFailure | null {
  const remaining = args.grossHalalas - args.paidHalalas
  if (args.amountHalalas <= 0) {
    return {
      code: 'rule_violated',
      message: 'A payment must be greater than zero.',
      field: 'amountHalalas',
    }
  }
  if (args.amountHalalas > remaining) {
    return {
      code: 'rule_violated',
      message: `This bill has ${formatSar(remaining)} left to pay; ${formatSar(args.amountHalalas)} was requested.`,
      field: 'amountHalalas',
    }
  }
  return null
}

/* ── a6-defects/minors ── */
/** A payment's date lies between the bill's own date and today, both inclusive.
 *
 *  Before `billDate` there was nothing to pay: the supplier's tax invoice did
 *  not exist, and the ledger would carry a Dr 2000 settling a payable that was
 *  only credited later. After `today` it is a payment not yet made, and the
 *  entry would sit in a period nobody has reached. All three are plain
 *  `YYYY-MM-DD` calendar dates, so the string comparison is the date
 *  comparison. No clock here: the caller passes `today` — the server its
 *  Riyadh calendar date (`riyadhToday` in `routes/payables.ts`), the screen
 *  the same. The field is the route's own body field, `paidOn`. */
export function checkBillPaidOn(args: { paidOn: string; billDate: string; today: string }): RuleFailure | null {
  if (args.paidOn < args.billDate) {
    return {
      code: 'rule_violated',
      message: `A payment cannot be dated before the bill date (${args.billDate}).`,
      field: 'paidOn',
    }
  }
  if (args.paidOn > args.today) {
    return {
      code: 'rule_violated',
      message: `A payment cannot be dated in the future (today is ${args.today}).`,
      field: 'paidOn',
    }
  }
  return null
}
/* ── end ── */
