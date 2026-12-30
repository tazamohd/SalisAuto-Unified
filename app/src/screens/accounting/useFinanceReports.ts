import { useQuery } from '@tanstack/react-query'
import {
  financeReports,
  productReports,
  type InsuranceClaimsSummary,
  type InvoiceSummary,
  type LoansSummary,
  type NetIncomeByYear,
  type ReportRange,
  type TaxReturn,
  type TrialBalance,
} from '@/data/repository'
import { queryKeys } from '@/data/useCollection'
import type {
  AgingQuery,
  AgingReport,
  GeneralLedger,
  GeneralLedgerQuery,
  PartnerLedgerQuery,
  PartnerLedgerReport,
  TrialBalancePeriod,
  TrialBalancePeriodQuery,
} from '@contract'

/** The server-computed financial aggregates (§A10), read through TanStack Query.
 *
 *  There is deliberately no fixture fallback. `financeReports` is null on a
 *  build with no API, so each hook stays `disabled` there — nothing is fetched
 *  and the caller renders the honest `AggregateGapNotice` instead. A period
 *  total, a VAT return or a trial balance is a cross-record sum the server owns;
 *  the client displays what these return and never adds up a page of rows to
 *  fill the gap, which is the entire reason the endpoints exist (F-028).
 */

/** `GET /invoices/summary` for a period and optional status. Feeds SalesReports'
 *  revenue / paid / outstanding / VAT totals.
 *
 *  Kept under the invoices collection's own key, so whatever refreshes the
 *  invoice list (a payment, an issue, a cancellation) refreshes these figures
 *  with it. */
export function useInvoicesSummary(range: ReportRange & { status?: string }) {
  return useQuery<InvoiceSummary>({
    queryKey: [...queryKeys.all('invoices'), 'summary', range],
    queryFn: () => financeReports!.invoicesSummary(range),
    enabled: financeReports !== null,
  })
}

/** `GET /accounting/tax/return` — TaxManagement's output-VAT figure at the
 *  configured rate. Input VAT arrives `inputVatModelled:false`; the screen
 *  honours that rather than showing a net payable that is not modelled. */
export function useTaxReturn(range: ReportRange) {
  return useQuery<TaxReturn>({
    queryKey: ['finance-report', 'tax-return', range],
    queryFn: () => financeReports!.taxReturn(range),
    enabled: financeReports !== null,
  })
}

/** `GET /accounting/reports/trial-balance` — the trial balance, P&L roll-up and
 *  the balance-sheet identity block that carries F-008's real imbalance. */
export function useTrialBalance() {
  return useQuery<TrialBalance>({
    queryKey: ['finance-report', 'trial-balance'],
    queryFn: () => financeReports!.trialBalance(),
    enabled: financeReports !== null,
  })
}

/** `GET /accounting/reports/trial-balance-by-period` — initial, period and end
 *  balances per account, optionally grouped (finance F1-09, F2). */
export function useTrialBalanceByPeriod(query: TrialBalancePeriodQuery) {
  return useQuery<TrialBalancePeriod>({
    queryKey: ['finance-report', 'trial-balance-by-period', query.from ?? null, query.to ?? null, query.groupLevel ?? 0],
    queryFn: () => financeReports!.trialBalanceByPeriod(query),
    enabled: financeReports !== null,
  })
}

/** `GET /accounting/reports/general-ledger` — one account's journal items with
 *  a running balance (finance F1-09, F2). Idle until an account is chosen. */
export function useGeneralLedger(query: Partial<GeneralLedgerQuery>) {
  return useQuery<GeneralLedger>({
    queryKey: ['finance-report', 'general-ledger', query.accountId ?? null, query.from ?? null, query.to ?? null],
    queryFn: () => financeReports!.generalLedger({ accountId: query.accountId!, from: query.from, to: query.to }),
    enabled: financeReports !== null && Boolean(query.accountId),
  })
}

/** `GET /accounting/reports/aging` — the five aging buckets for one side of
 *  the ledger, overall and per counterparty (finance F2-09). The as-of date is
 *  left to the server unless the screen asks for one, so "how late is this"
 *  is answered in the workshop's own calendar rather than the browser's. */
export function useAging(query: AgingQuery) {
  return useQuery<AgingReport>({
    queryKey: ['finance-report', 'aging', query.side, query.asOf ?? null],
    queryFn: () => financeReports!.aging(query),
    enabled: financeReports !== null,
  })
}

/** `GET /accounting/reports/partner-ledger` — one partner's movement on the
 *  reconcilable accounts, with the running balance and the opening balance the
 *  server computed (finance F2-09). Idle until a partner is chosen. */
export function usePartnerLedger(query: Partial<PartnerLedgerQuery>) {
  return useQuery<PartnerLedgerReport>({
    queryKey: [
      'finance-report',
      'partner-ledger',
      query.partnerId ?? null,
      query.from ?? null,
      query.to ?? null,
      query.accountId ?? null,
    ],
    queryFn: () =>
      financeReports!.partnerLedger({
        partnerId: query.partnerId!,
        from: query.from,
        to: query.to,
        accountId: query.accountId,
      }),
    enabled: financeReports !== null && Boolean(query.partnerId),
  })
}

/** `GET /accounting/reports/net-income-by-year` — net income per fiscal year
 *  from the posted ledger (F-160). Feeds Retained Earnings, which used to
 *  render four invented years; this is the one column of those four the ledger
 *  can actually answer for. The response's `retainedEarningsTracked`,
 *  `dividendsTracked` and `periodClosesTracked` flags carry the reason the
 *  other three are absent, so the screen states the gap rather than showing a
 *  zero as a balance. */
export function useNetIncomeByYear(range: ReportRange = {}) {
  return useQuery<NetIncomeByYear>({
    queryKey: ['finance-report', 'net-income-by-year', range.from ?? null, range.to ?? null],
    queryFn: () => financeReports!.netIncomeByYear(range),
    enabled: financeReports !== null,
  })
}

/** `GET /insurance/claims/summary` — claim totals by status (F-035). Feeds the
 *  Insurance report. Null accessor on a fixture build, so the report keeps its
 *  honest gap; the figures are the server's, never a page the client summed. */
export function useInsuranceClaimsSummary() {
  return useQuery<InsuranceClaimsSummary>({
    queryKey: ['product-report', 'insurance-claims-summary'],
    queryFn: () => productReports!.insuranceClaimsSummary(),
    enabled: productReports !== null,
  })
}

/** `GET /loans/summary` — loan portfolio outstanding/overdue (F-035). Feeds the
 *  Loan report; same disabled-on-fixture discipline. */
export function useLoansSummary() {
  return useQuery<LoansSummary>({
    queryKey: ['product-report', 'loans-summary'],
    queryFn: () => productReports!.loansSummary(),
    enabled: productReports !== null,
  })
}
