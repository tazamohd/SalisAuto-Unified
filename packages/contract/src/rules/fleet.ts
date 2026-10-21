/** Fleet service-contract eligibility (SALIS §12, rule 2).
 *
 *  A fleet's service contract must be usable *at the moment a transaction is
 *  raised against it* — an invoice, estimate or job card for a fleet customer.
 *  "Usable" is two facts read off the fleet row together: the contract is
 *  `active`, and the day the document is raised falls inside the contract
 *  term. A contract flagged for renewal, suspended or lapsed is not active; a
 *  term that has not begun, or has ended, is not current. Either way the
 *  transaction is refused, because it would otherwise bill against a contract
 *  the fleet no longer (or does not yet) hold.
 *
 *  The rule is pure and lives here, beside the lifecycle it guards
 *  (`FLEET_CONTRACT_STATUS_TRANSITIONS` in `../entities/fleet`), so the server
 *  enforces it at the write and a form validates it before one — one
 *  definition, both sides, no drift.
 */
import type { FleetContractStatus } from '../entities/fleet'
import type { RuleFailure } from './money'

/** The facts the eligibility check reads off a fleet row. Dates are date-only
 *  ISO strings (`YYYY-MM-DD`), as the `date` columns and `isoDate` both carry
 *  them; a `null` bound is an open end of the term, never a closed one, so an
 *  active contract with no recorded end date does not read as expired. */
export interface FleetContractTerm {
  status: FleetContractStatus | string
  startDate: string | null
  endDate: string | null
}

/** The calendar day a comparison is made against, as `YYYY-MM-DD`. A `Date` is
 *  reduced to its UTC day: a contract term is a run of days, not instants, so
 *  the time of day never decides eligibility. A string is trusted to be a
 *  date already and only trimmed to its day, so a caller may pass either the
 *  stored `isoDate` or a live `new Date()`. */
function dayOf(on: Date | string): string {
  return (typeof on === 'string' ? on : on.toISOString()).slice(0, 10)
}

/** Whether a fleet's service contract may back a transaction raised on `on`
 *  (default: today). Eligible when the contract is `active` and `on` is within
 *  `[startDate, endDate]` inclusive — a `null` bound leaving that side open.
 *  Pure: the same inputs always give the same answer, and nothing is read or
 *  written. Date-only `YYYY-MM-DD` strings order correctly under `<`/`>`. */
export function canUseContract(term: FleetContractTerm, on: Date | string = new Date()): boolean {
  if (term.status !== 'active') return false
  const day = dayOf(on)
  if (term.startDate && day < term.startDate) return false
  if (term.endDate && day > term.endDate) return false
  return true
}

/** `canUseContract` as a `RuleFailure`, so a route surfaces the reason the way
 *  every other rule does and a form shows it on the customer field. `null`
 *  when the contract is usable. The message names which half failed — not
 *  active, or outside the term — so the refusal reads on its own. */
export function checkContractUsable(
  term: FleetContractTerm,
  on: Date | string = new Date(),
): RuleFailure | null {
  if (canUseContract(term, on)) return null
  if (term.status !== 'active') {
    return {
      code: 'rule_violated',
      message: `This fleet's service contract is ${term.status}; it must be active to raise a transaction against it.`,
      field: 'customerName',
    }
  }
  return {
    code: 'rule_violated',
    message:
      "This fleet's service contract is not in its term today; renew it before raising a transaction against it.",
    field: 'customerName',
  }
}
