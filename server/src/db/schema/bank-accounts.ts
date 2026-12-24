/** Bank accounts: the opening balance of each account the bank statements
 *  name (FI6, `drizzle/0192`).
 *
 *  There was no bank-account table before this. The statements carry a free
 *  `bank_account` label (`bank_statements`), and the summary grouped by it;
 *  that says how each account moved and never what it held, so the Bank
 *  Account Management screen stopped at net movement. An opening balance is
 *  the figure that turns movement into a balance, and it belongs to the
 *  account, not to a line — hence one row per (organization, account label).
 *
 *  `account` is the label exactly as the statement lines carry it, so the
 *  summary joins on equality. The join is to lines, not the other way round:
 *  a row here with no lines yet is a new account given its opening balance
 *  before its first import, and the summary lists it.
 *
 *  `opening_balance_halalas` is signed: an account can be overdrawn on the
 * day it opens in the books. `opening_as_of` is the day the balance holds at
 * the close of; the balance is it plus the lines dated **after** that day —
 * that day's own lines are already inside the balance, so counting them again
 * would count the opening day twice. The balance itself is not stored — it is
 * the opening balance plus whatever has been imported since, summed when it
 * is read.
 *
 *  It is the bank's own figure, entered by the accountant. Nothing is posted
 *  to the ledger by it; the ledger's opening balances are `opening_balances`.
 *  Organization-owned, so `branch_id` is null. */
import { date, pgTable, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { money } from './_columns'
import { tenant } from './_tenant'

export const bankAccounts = pgTable(
  'bank_accounts',
  {
    ...tenant,
    account: varchar('account', { length: 120 }).notNull(),
    openingBalanceHalalas: money('opening_balance_halalas').notNull(),
    openingAsOf: date('opening_as_of').notNull(),
  },
  (t) => ({
    /* One opening balance per account label in an organization. A soft-deleted
     * row keeps its label, as a deleted document keeps its code: a label
     * reused for a different balance would join the old lines to it. */
    accountPerOrg: uniqueIndex('bank_accounts_org_account_idx').on(t.orgId, t.account),
  }),
)
