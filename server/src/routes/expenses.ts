/** Expenses: approved, then paid — and posted to the general ledger at each.
 *
 *  Why a bespoke route. The `expenses` collection is **read-only** through the
 *  generic router (registry.ts carries no `writable: true` for it, writers.ts
 *  has no writer, and the contract has no expense schema), so before this file
 *  the only expense rows were the seeded ones and nothing that happened to an
 *  expense reached the ledger. The collection stays read-only on purpose:
 *  making it generically writable would let a client PATCH `status` straight
 *  to `paid`, which moves the status without the posting that must go with
 *  it. A lifecycle that has ledger consequences is a named action, modelled on
 *  `routes/insurance-claims.ts`:
 *
 *   - approve — POST /accounting/expenses/:id/approve   pending  → approved
 *   - pay     — POST /accounting/expenses/:id/pay       approved → paid
 *
 *  (Creating expenses and rejecting them are not built here. A reject, when it
 *  is, posts nothing: nothing has been recognised before approval.)
 *
 *  The postings, each in the transaction that moves the status and after its
 *  version-checked update, so a failed posting rolls the transition back:
 *
 *   - approve: Dr 6000 Operating Expenses / Cr 2000 Accounts Payable
 *   - pay:     Dr 2000 Accounts Payable   / Cr 1000 Cash & Bank
 *
 *  Decisions, each recorded as a known gap in
 *  `docs/21_DOMAIN_DOCUMENTATION/CHART_OF_ACCOUNTS_MAPPING.md`:
 *
 *   - Every category posts to 6000. An expense has no account column, and a
 *     free-text category ("Salaries") is too ambiguous to route to 6100, which
 *     payroll owns. Per-category accounts need an account on the expense.
 *   - Approval credits 2000 AP, not cash: an expense carries a vendor, and
 *     recording a vendor's bill and paying it are two events — the same
 *     split goods receipts already use.
 *   - No input-VAT line. An expense carries one gross figure and no VAT, as
 *     the VAT return already assumes (`routes/finance-reports.ts`).
 *   - A SAR 0 expense posts nothing (`postOnce`).
 *
 *  Permissions. Approval is `accounting:a` (the accountant and the owner),
 *  checked against the role's SAR ceiling on the expense amount, then
 *  segregation of duties against whoever recorded it — the same order as
 *  claims and estimates. Paying is `accounting:e`, which only the accountant
 *  holds: the owner's `vax` on accounting authorises, it does not operate.
 *
 *  The rules (the status moves, the postings, the approval ceiling and
 *  segregation of duties) live in `modules/expenses/expenses.service.ts` and
 *  the queries in `expenses.repository.ts`; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { assertNotImpersonating } from '../security/impersonation'
import { presentRow, type RouteDeps } from './collections'
import * as expenses from '../modules/expenses/expenses.service'

const EXPENSE_MODULE = 'accounting'

function def() {
  const found = collectionByKey('expenses')
  if (!found) throw new Error('collection "expenses" is not registered')
  return found
}

export function registerExpenseRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ------------------------------------------------------- whole-scope counts */

  /** `GET /accounting/expenses/summary`
   *
   *  The status totals for the Expenses Management board (F-165), counted in
   *  SQL over every expense the caller's tenant holds — never from a page of
   *  rows. Counts only; the money stays on each row. Categories are the
   *  free-text category, with the empty category reported as an empty string. */
  app.get('/accounting/expenses/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, EXPENSE_MODULE, 'v')
    return withTenant(deps.db, principal, (tx) => expenses.expenseStatusSummary(tx, principal))
  })

  /* ------------------------------------------------------ approve an expense */
  app.post('/accounting/expenses/:id/approve', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, EXPENSE_MODULE, 'a')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const after = await expenses.approveExpense(tx, principal, id, metaOf(request))
      return presentRow(def(), principal, after as Record<string, unknown>)
    })
  })

  /* ---------------------------------------------------------- pay an expense */
  app.post('/accounting/expenses/:id/pay', async (request) => {
    const principal = principalOf(request)
    /* OC-07, and *before* the grant check: paying an expense moves money
     * outward, and the rule is that an impersonated session cannot do it —
     * not "cannot do it if its role could have". Checked first, every money
     * route in this change answers the same way whatever the subject's
     * grants, which is also what makes the refusal testable. Gated on the
     * expense module's `e` rather than `payments:c`, which is why the first
     * pass's sweep of `payments:c` call sites missed it entirely. Reviewer
     * finding on #154. */
    assertNotImpersonating(principal, 'payments')
    requirePermission(principal, EXPENSE_MODULE, 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const after = await expenses.payExpense(tx, principal, id, metaOf(request))
      return presentRow(def(), principal, after as Record<string, unknown>)
    })
  })
}
