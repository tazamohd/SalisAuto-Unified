import { useQuery } from '@tanstack/react-query'
import {
  budgetsApi,
  financeStatements,
  type AccountActivityReport,
  type BudgetList,
  type CashFlowReport,
  type FinancialStatements,
  type LedgerClass,
  type PayablesReport,
  type PeriodQuery,
} from '@/data/repository'

/** The period statements (BLK-013 wave 2, pack AA), read through TanStack Query.
 *
 *  No fixture fallback, the `useFinanceReports` discipline: the accessors are
 *  null on a build with no API, so each hook stays disabled and the screen
 *  names the gap. Every total is the server's — the screens display, never
 *  re-sum. */

const key = (name: string, query: PeriodQuery) =>
  ['finance-statement', name, query.year ?? null, query.from ?? null, query.to ?? null] as const

/** `GET /accounting/reports/statements` — per-account opening/movement/closing,
 *  the balance sheet as at the period end and the P&L for the period. */
export function useFinancialStatements(query: PeriodQuery) {
  return useQuery<FinancialStatements>({
    queryKey: key('statements', query),
    queryFn: () => financeStatements!.statements(query),
    enabled: financeStatements !== null,
  })
}

/** `GET /accounting/reports/cash-flow` — direct method, reconciled to cash. */
export function useCashFlow(query: PeriodQuery) {
  return useQuery<CashFlowReport>({
    queryKey: key('cash-flow', query),
    queryFn: () => financeStatements!.cashFlow(query),
    enabled: financeStatements !== null,
  })
}

/** `GET /accounting/reports/payables` — AP control balance by supplier. */
export function usePayables(query: PeriodQuery) {
  return useQuery<PayablesReport>({
    queryKey: key('payables', query),
    queryFn: () => financeStatements!.payables(query),
    enabled: financeStatements !== null,
  })
}

/** `GET /accounting/reports/account-activity?type=` — statement of account. */
export function useAccountActivity(type: LedgerClass, query: PeriodQuery) {
  return useQuery<AccountActivityReport>({
    queryKey: [...key('account-activity', query), type],
    queryFn: () => financeStatements!.accountActivity(type, query),
    enabled: financeStatements !== null,
  })
}

/** `GET /budgets` — every budget with its posted actual. */
export function useBudgets(query: PeriodQuery) {
  return useQuery<BudgetList>({
    queryKey: ['budgets', query.year ?? null, query.from ?? null, query.to ?? null],
    queryFn: () => budgetsApi!.list(query),
    enabled: budgetsApi !== null,
  })
}
