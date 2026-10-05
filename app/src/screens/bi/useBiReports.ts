import { useQuery } from '@tanstack/react-query'
import {
  biReports,
  type BiOverview,
  type CustomerValueReport,
  type HeatmapReport,
  type KpiReport,
  type PeriodQuery,
  type ProfitReport,
} from '@/data/repository'

/** The BI aggregates (BLK-013 wave 2, pack AA). Live only: `biReports` is null
 *  on a build with no API, so each hook stays disabled and the screen names the
 *  gap rather than inventing a figure. */

const key = (name: string, query: PeriodQuery) =>
  ['bi-report', name, query.year ?? null, query.from ?? null, query.to ?? null] as const

/** `GET /bi/reports/overview`. */
export function useBiOverview(query: PeriodQuery) {
  return useQuery<BiOverview>({
    queryKey: key('overview', query),
    queryFn: () => biReports!.overview(query),
    enabled: biReports !== null,
  })
}

/** `GET /bi/reports/profit`. */
export function useProfitReport(query: PeriodQuery) {
  return useQuery<ProfitReport>({
    queryKey: key('profit', query),
    queryFn: () => biReports!.profit(query),
    enabled: biReports !== null,
  })
}

/** `GET /bi/reports/heatmap`. */
export function useBusinessHeatmap(query: PeriodQuery) {
  return useQuery<HeatmapReport>({
    queryKey: key('heatmap', query),
    queryFn: () => biReports!.heatmap(query),
    enabled: biReports !== null,
  })
}

/** `GET /bi/reports/kpis?month=` — one month against its configured targets. */
export function useKpiReport(month: string) {
  return useQuery<KpiReport>({
    queryKey: ['bi-report', 'kpis', month],
    queryFn: () => biReports!.kpis(month),
    enabled: biReports !== null,
  })
}

/** `GET /crm/reports/customer-value`. */
export function useCustomerValue(query: PeriodQuery) {
  return useQuery<CustomerValueReport>({
    queryKey: key('customer-value', query),
    queryFn: () => biReports!.customerValue(query),
    enabled: biReports !== null,
  })
}
