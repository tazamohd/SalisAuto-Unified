/** Server-side finance aggregates (F-154 · F-165 · F-169) — the board
 *  numbers that must never be recomputed in a browser from a page of rows.
 *
 *  Every figure an aggregate carries is computed in SQL over the caller's
 *  whole scope: bank movement grouped by account label in integer halalas
 *  (with reconciled and unreconciled halves kept separate, and a balance only
 *  where an opening balance has been recorded for the account — FI6), expense
 *  status and category counts, and
 *  warranty status totals derived from coverage end against the server's own
 *  calendar day. The expense lifecycle actions live here too, because a
 *  pending -> approved -> paid transition is a named server operation that
 *  posts to the ledger — never a client status edit — and recording one is
 *  the same kind of named operation (`POST /accounting/expenses`, FI11): the
 *  `expenses` collection is read-only through the generic repository, so a
 *  create sent through it never reached a route.
 *
 *  Live only, like the Integration Center: there is no fixture that could
 *  answer "what does the whole ledger total", so with no API configured the
 *  screens say so and show no fabricated figure.
 */
import { API_URL } from './active'
import { request } from './http'

/** What `POST /accounting/expenses` accepts — the contract's `expenseCreate`,
 *  field for field. The server validates it again; a body carrying anything
 *  else (a status, a description) is refused with the field named. `vendor` is
 *  left out entirely, not sent empty, when the expense has none. */
export interface ExpenseRecordInput {
  /** The day the cost was incurred, `YYYY-MM-DD`. */
  expenseDate: string
  category: string
  vendor?: string
  /** Whole halalas, more than zero. */
  amountHalalas: number
}

/** One bank account as the summary reports it — the contract's
 *  `bankAccountSummaryRow`, field for field. The balance side is all of
 *  `openingBalanceHalalas`, `openingAsOf`, `movementSinceOpeningHalalas` and
 *  `balanceHalalas`, or none of them: an account reports a balance only once
 *  an opening balance is recorded for it (FI6), and a negative one is an
 *  overdrawn account. A reader confined to a branch gets all four null, with
 *  `balanceWithheld` saying why.
 *  `account` is null for lines imported with no label;
 *  that account can never take an opening balance. */
export interface BankAccountView {
  account: string | null
  lineCount: number
  matchedCount: number
  unmatchedCount: number
  creditHalalas: number
  debitHalalas: number
  netMovementHalalas: number
  matchedNetMovementHalalas: number
  unmatchedNetMovementHalalas: number
  /** Null when the account has no statement line. */
  firstStatementDate: string | null
  lastStatementDate: string | null
  openingBalanceHalalas: number | null
  openingAsOf: string | null
  /** The movement of the lines dated after `openingAsOf`. */
  movementSinceOpeningHalalas: number | null
  /** The opening balance plus that movement. */
  balanceHalalas: number | null
  /** Why an account with an opening balance has no balance here: the reader
   *  does not see every branch's lines. Absent otherwise. */
  balanceWithheld?: 'branch_scope'
}

export interface BankAccountSummaryView {
  accounts: BankAccountView[]
  /** False for a reader confined to a branch: the server refuses the write. */
  mayRecordOpeningBalance: boolean
  totals: {
    accountCount: number
    lineCount: number
    matchedCount: number
    unmatchedCount: number
    creditHalalas: number
    debitHalalas: number
    netMovementHalalas: number
    matchedNetMovementHalalas: number
    unmatchedNetMovementHalalas: number
  }
}

export interface ExpenseSummaryView {
  total: number
  pending: number
  approved: number
  paid: number
  rejected: number
  categoryCount: number
  categories: { category: string; count: number }[]
}

export interface WarrantySummaryView {
  total: number
  active: number
  expiring: number
  claimed: number
  expired: number
  windowDays: number
  asOf: string
}

/** What `PUT /accounting/bank-accounts/opening-balance` accepts — the
 *  contract's `bankAccountOpeningBalance`. The label exactly as the statement
 *  lines carry it, the balance in whole signed halalas, and the day it holds
 *  at the close of. */
export interface BankOpeningBalanceInput {
  account: string
  openingBalanceHalalas: number
  asOf: string
}

export interface FinanceTotalsApi {
  bankAccounts(): Promise<BankAccountSummaryView>
  expenses(): Promise<ExpenseSummaryView>
  warranties(): Promise<WarrantySummaryView>
  /** Records an expense, `pending`. The reply is the row as the collection
   *  presents it: `id` is its code (`EXP-0046`). */
  recordExpense(input: ExpenseRecordInput, idempotencyKey?: string): Promise<Record<string, unknown>>
  approveExpense(id: string): Promise<unknown>
  payExpense(id: string): Promise<unknown>
  /** Records or replaces a bank account's opening balance (FI6). The reply
   *  is the account as the summary reports it from then on. */
  setOpeningBalance(input: BankOpeningBalanceInput): Promise<BankAccountView>
}

export function createFinanceTotalsApi(baseUrl: string): FinanceTotalsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async bankAccounts() {
      return request<BankAccountSummaryView>(`${root}/accounting/bank-accounts/summary`)
    },
    async expenses() {
      return request<ExpenseSummaryView>(`${root}/accounting/expenses/summary`)
    },
    async warranties() {
      return request<WarrantySummaryView>(`${root}/equipment-warranties/summary`)
    },
    async recordExpense(input, idempotencyKey) {
      return request(`${root}/accounting/expenses`, {
        method: 'POST',
        body: JSON.stringify(input),
        ...(idempotencyKey ? { idempotencyKey } : {}),
      })
    },
    async approveExpense(id) {
      return request(`${root}/accounting/expenses/${encodeURIComponent(id)}/approve`, {
        method: 'POST',
        body: '{}',
      })
    },
    async payExpense(id) {
      return request(`${root}/accounting/expenses/${encodeURIComponent(id)}/pay`, {
        method: 'POST',
        body: '{}',
      })
    },
    async setOpeningBalance(input) {
      return request<BankAccountView>(`${root}/accounting/bank-accounts/opening-balance`, {
        method: 'PUT',
        body: JSON.stringify(input),
      })
    },
  }
}

export const financeTotalsApi: FinanceTotalsApi | null = API_URL ? /* @__PURE__ */ createFinanceTotalsApi(API_URL) : null
