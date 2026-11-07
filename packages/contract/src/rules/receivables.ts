/** Receivables rules, as pure functions — Phase 2 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *  The server enforces them (the boundary); the allocation form reuses a
 *  transcription of them so the button is disabled exactly when the server
 *  would refuse (the courtesy). No I/O and no clock: every date is an
 *  argument, as in `rules/payables.ts`.
 *
 *  The aging bucket is **not** here. `apAgingBucket` in `rules/payables.ts`
 *  already decides a bucket from a due date and an as-of date, with the same
 *  boundaries the payables summary computes in SQL and a test holding the two
 *  together. A receivables copy of it would be a third implementation of one
 *  rule, so the receivables side calls that one.
 */
import { formatSar } from '../primitives'
import type { RuleFailure } from './money'

/** An allocation may not exceed what is left of the payment, and the lines
 *  may not name the same invoice twice.
 *
 *  Two invoices is the normal case; the same invoice twice in one request is
 *  always a mistake, and summing them silently would make the request's own
 *  total disagree with the rows the user typed. The field named is the one the
 *  form can put the message beside.
 */
export function checkAllocationTotal(args: {
  /** What the payment was for. */
  amountHalalas: number
  /** What is already applied to invoices. */
  allocatedHalalas: number
  lines: readonly { invoiceId: string; amountHalalas: number }[]
}): RuleFailure | null {
  if (args.lines.length === 0) {
    return { code: 'rule_violated', message: 'An allocation needs at least one invoice.', field: 'allocations' }
  }
  const seen = new Set<string>()
  for (const line of args.lines) {
    if (line.amountHalalas <= 0) {
      return {
        code: 'rule_violated',
        message: 'Every allocated amount must be greater than zero.',
        field: 'allocations',
      }
    }
    if (seen.has(line.invoiceId)) {
      return {
        code: 'rule_violated',
        message: 'The same invoice is listed twice. Allocate one amount to it, not two.',
        field: 'allocations',
      }
    }
    seen.add(line.invoiceId)
  }
  const asked = args.lines.reduce((sum, line) => sum + line.amountHalalas, 0)
  const unallocated = args.amountHalalas - args.allocatedHalalas
  if (asked > unallocated) {
    return {
      code: 'rule_violated',
      message: `This payment has ${formatSar(unallocated)} left to allocate; ${formatSar(asked)} was requested.`,
      field: 'allocations',
    }
  }
  return null
}

/** The part of a payment not yet applied to any invoice. Stated as a function
 *  so the screen's "unallocated" figure and the server's are one subtraction
 *  with one name, and so that it is never derived by summing allocation rows a
 *  page happens to hold. */
export function unallocatedHalalas(args: { amountHalalas: number; allocatedHalalas: number }): number {
  return args.amountHalalas - args.allocatedHalalas
}
