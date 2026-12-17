/** Server-side finance aggregates (F-154 · F-165 · F-169) — the board
 *  numbers that must never be recomputed in a browser from a page of rows.
 *
 *  Every figure an aggregate carries is computed in SQL over the caller's
 *  whole scope: bank movement grouped by account label in integer halalas
 *  (with reconciled and unreconciled halves kept separate, and no verified
 *  available balance claimed), expense status and category counts, and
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

export interface BankAccountSummaryView {
  accounts: {
    account: string | null
    lineCount: number
    matchedCount: number
    unmatchedCount: number
    creditHalalas: number
    debitHalalas: number
    netMovementHalalas: number
    matchedNetMovementHalalas: number
    unmatchedNetMovementHalalas: number
    lastStatementDate: string
  }[]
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

export interface FinanceTotalsApi {
  bankAccounts(): Promise<BankAccountSummaryView>
  expenses(): Promise<ExpenseSummaryView>
  warranties(): Promise<WarrantySummaryView>
  /** Records an expense, `pending`. The reply is the row as the collection
   *  presents it: `id` is its code (`EXP-0046`). */
  recordExpense(input: ExpenseRecordInput, idempotencyKey?: string): Promise<Record<string, unknown>>
  approveExpense(id: string): Promise<unknown>
  payExpense(id: string): Promise<unknown>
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
  }
}

export const financeTotalsApi: FinanceTotalsApi | null = API_URL ? createFinanceTotalsApi(API_URL) : null
