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
 *  posts to the ledger — never a client status edit.
 *
 *  Live only, like the Integration Center: there is no fixture that could
 *  answer "what does the whole ledger total", so with no API configured the
 *  screens say so and show no fabricated figure.
 */
import { API_URL } from './active'
import { request } from './http'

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
