/** The chart of accounts a tenant starts with — the ten accounts every posting
 *  rule in `accounting/posting.ts` is written against, plus the equity account an
 *  opening entry balances into.
 *
 *  **Why this exists.** `POST /auth/register` creates an organization, its main
 *  branch, its owner and the default service list; it does not create a chart of
 *  accounts, and before this module nothing else did either. `postJournalEntry`
 *  refuses to post against an account that is not there — deliberately, because a
 *  chart that has lost its cash account is a data problem and not something to
 *  paper over. The consequence was that a freshly registered workshop could not
 *  issue an invoice or take a payment: every posting failed with "the chart of
 *  accounts has no account 1000". The demo organization never showed it because
 *  `scripts/seed.ts` writes the chart directly.
 *
 *  **The codes and classes are the seed's, exactly.** `1000 Cash & Bank`,
 *  `1100 Accounts Receivable`, `1200 Inventory`, `1300 Fixed Assets`,
 *  `2000 Accounts Payable`, `2100 VAT Payable`, `3000 Owner's Equity`,
 *  `4000 Service Revenue`, `5000 Cost of Services`, `6000 Operating Expenses` —
 *  the same list `app/src/data/generated/tables.ts` shows on the Chart of
 *  Accounts screen. A bootstrap with different names would render two different
 *  charts depending on how a tenant was created, and `DEBIT_POSITIVE` in
 *  `posting.ts` matches the class literals `'Assets'`, `'Liabilities'`,
 *  `'Equity'`, `'Revenue'`, `'Expense'`, so `'Asset'` would post without error
 *  and then sit on the wrong side of every report.
 *
 *  **Not the provisioned accounts.** `PROVISIONED_ACCOUNTS` (1150, 1400, 2150,
 *  2200, 2210, 6100) is a different mechanism with a different rule: those are
 *  created the first time a posting needs them, so a garage that has never run
 *  payroll does not carry an empty salaries account. These ten are the base the
 *  rest of the ledger refers to, and they exist from the day the books open.
 *
 *  **Idempotent, never destructive.** `INSERT … ON CONFLICT (org_id, code) DO
 *  NOTHING` against `coa_org_code_idx`: a second call adds nothing, and an
 *  account an accountant renamed or re-classed is left alone. A soft-deleted
 *  account holding one of the codes is not resurrected — the same choice
 *  `ensureProvisionedAccounts` makes, because somebody retired it on purpose.
 */
import { ulid } from 'ulid'
import { and, eq, isNull } from 'drizzle-orm'
import { chartOfAccounts } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import type { AccountType } from '@salis/contract'

export interface BaseAccount {
  code: string
  name: string
  type: 'Assets' | 'Liabilities' | 'Equity' | 'Revenue' | 'Expense'
  /** The detailed type the five-class `type` is derived from (`account_type`,
   *  NOT NULL since the finance foundation). The values the garage template
   *  gives these same codes, so both bootstraps class them alike. */
  accountType: AccountType
}

/** The ten accounts a new tenant's books open with. Order is the reading order
 *  of a trial balance: assets, liabilities, equity, revenue, expense. */
export const BASE_CHART: readonly BaseAccount[] = [
  { code: '1000', name: 'Cash & Bank', type: 'Assets', accountType: 'asset_cash' },
  { code: '1100', name: 'Accounts Receivable', type: 'Assets', accountType: 'asset_receivable' },
  { code: '1200', name: 'Inventory', type: 'Assets', accountType: 'asset_current' },
  { code: '1300', name: 'Fixed Assets', type: 'Assets', accountType: 'asset_fixed' },
  { code: '2000', name: 'Accounts Payable', type: 'Liabilities', accountType: 'liability_payable' },
  { code: '2100', name: 'VAT Payable', type: 'Liabilities', accountType: 'liability_current' },
  { code: '3000', name: "Owner's Equity", type: 'Equity', accountType: 'equity' },
  { code: '4000', name: 'Service Revenue', type: 'Revenue', accountType: 'income' },
  { code: '5000', name: 'Cost of Services', type: 'Expense', accountType: 'expense_direct_cost' },
  { code: '6000', name: 'Operating Expenses', type: 'Expense', accountType: 'expense' },
]

/** Which of the base codes are missing from this tenant's live chart. */
export async function missingBaseAccounts(tx: Tx, principal: Principal): Promise<string[]> {
  const present = await tx
    .select({ code: chartOfAccounts.code })
    .from(chartOfAccounts)
    .where(and(eq(chartOfAccounts.orgId, principal.orgId), isNull(chartOfAccounts.deletedAt)))
  const have = new Set(present.map((row) => row.code))
  return BASE_CHART.filter((account) => !have.has(account.code)).map((account) => account.code)
}

/** Creates whichever base accounts the tenant does not have, and returns the
 *  codes it actually inserted (empty on a second call).
 *
 *  Runs inside the caller's transaction and under its RLS context. `branch_id`
 *  is NULL — the chart is the organization's, one set of books for every
 *  branch, which `chart_of_accounts_org_level` (`drizzle/0034`) requires. */
export async function ensureBaseChart(tx: Tx, principal: Principal): Promise<string[]> {
  const missing = await missingBaseAccounts(tx, principal)
  if (missing.length === 0) return []
  const wanted = BASE_CHART.filter((account) => missing.includes(account.code))
  const inserted = await tx
    .insert(chartOfAccounts)
    .values(
      wanted.map((account) => ({
        id: ulid(),
        orgId: principal.orgId,
        branchId: null,
        code: account.code,
        name: account.name,
        type: account.type,
        accountType: account.accountType,
        balanceHalalas: 0,
        childrenCount: 0,
        parentId: null,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })),
    )
    .onConflictDoNothing({ target: [chartOfAccounts.orgId, chartOfAccounts.code] })
    .returning({ code: chartOfAccounts.code })
  return inserted.map((row) => row.code)
}
