/** Period financial statements, derived from the posted ledger (BLK-013 wave 2,
 *  pack AA — Assets, Liabilities, Capital, Loss Account, Partners' Current
 *  Account and Cash Flow Statement).
 *
 *  **One derivation, reused.** Every figure here comes from `accountLedger`
 *  below, which is the same arithmetic the existing reports use, extended by a
 *  period:
 *
 *  - It reads `journal_lines` joined to their `journal_entries` header and to
 *    the `chart_of_accounts` row by `(org_id, account_code)` — the join
 *    `GET /accounting/reports/net-income-by-year` makes — and counts only
 *    `status = 'posted'` entries, as that report and the trial balance do.
 *  - Each account's figure is placed on its natural side by its recorded
 *    `type`: Assets and Expense are debit-normal, Liabilities, Equity and
 *    Revenue credit-normal — the trial balance's CASE, and `DEBIT_POSITIVE` in
 *    `accounting/posting.ts`.
 *
 *  **Balances the ledger does not explain.** `chart_of_accounts.balance_halalas`
 *  is what the trial balance reports, and `postJournalEntry` moves it with
 *  every posting. It also carries whatever the account held before any line
 *  was posted — the seeded or imported opening balances, which no journal line
 *  records. That remainder is `carriedHalalas` = stored balance − the natural
 *  sum of every posted line, reported per account rather than hidden, and it is
 *  what lets a closing balance here equal the trial balance's figure exactly.
 *
 *  It is organization-level. A branch-scoped caller (a branch manager) sees
 *  only its own branch's journal lines under RLS, so adding an org-wide
 *  remainder to a branch's lines would produce a figure that is neither. For
 *  that caller the carried balances are left out and the response says so
 *  (`carriedBalancesIncluded: false`): the statements are then the branch's own
 *  posted activity.
 *
 *  **Periods.** `?from=&to=` (YYYY-MM-DD) or `?year=YYYY`. A year is a fiscal
 *  year when the organization has set `finance.fiscalYearStartMonth` (D-001)
 *  and a calendar year when it has not; the response's `period.basis` says
 *  which, so a screen can state it. No bound means all time.
 *
 *  Gated on `accounting:v`, like every other ledger report.
 *
 *  This file is HTTP only. The derivation is in
 *  `modules/finance/finance-statements.service.ts` and the queries in
 *  `finance-statements.repository.ts`.
 */
import type { FastifyInstance } from 'fastify'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { principalOf } from '../http/context'
import {
  ACCOUNT_CLASSES,
  accountActivity,
  cashFlowStatement,
  financialStatements,
  type AccountClass,
} from '../modules/finance/finance-statements.service'
import { requirePermission } from '../security/permissions'

export interface FinanceStatementDeps {
  db: Database
}

export function registerFinanceStatementRoutes(
  app: FastifyInstance,
  deps: FinanceStatementDeps,
): void {
  /* ------------------------------------- GET /accounting/reports/statements
   * The period trial balance, the balance sheet as at `to` and the
   * profit-and-loss account for the period. Assets, Liabilities, Capital and
   * the Loss Account screens all read this. */
  app.get('/accounting/reports/statements', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')
    return withTenant(deps.db, principal, (tx) =>
      financialStatements(tx, principal, request.query),
    )
  })

  /* ------------------------------------ GET /accounting/reports/cash-flow
   * A direct-method cash-flow statement over the organization's cash, bank
   * and mada-clearing accounts, reconciled against their balances. */
  app.get('/accounting/reports/cash-flow', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')
    return withTenant(deps.db, principal, (tx) => cashFlowStatement(tx, principal, request.query))
  })

  /* ------------------------------ GET /accounting/reports/account-activity
   * The statement of account for every account of one class. Partners'
   * Current Account reads it for `Equity`. */
  app.get('/accounting/reports/account-activity', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')
    const query = (request.query ?? {}) as Record<string, unknown>
    const type = query.type
    if (typeof type !== 'string' || !(ACCOUNT_CLASSES as readonly string[]).includes(type)) {
      throw badRequest(`"type" must be one of ${ACCOUNT_CLASSES.join(', ')}.`, 'type')
    }
    return withTenant(deps.db, principal, (tx) =>
      accountActivity(tx, principal, type as AccountClass, request.query),
    )
  })
}
