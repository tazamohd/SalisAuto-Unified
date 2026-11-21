/** The server-owned figures the inventory and procurement screens print.
 *
 *  These are the reads that must not be computed in the browser (§A10): the
 *  collection endpoint caps `pageSize` at 200, so a screen summing the rows
 *  it holds reports a page's worth of stock, or of committed money, as the
 *  whole. The server aggregates over everything the caller can see.
 *
 *  Each hook takes a **reader** — the slice of the transport the screen needs
 *  — so a test can stand in for the server and a build with no API passes
 *  `null` and is told the figure is unavailable rather than shown a number
 *  nobody counted.
 */
import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import type {
  InventoryValuation,
  LowStockReport,
  OpenPayablesReport,
  ProcurementInsightsApi,
} from './repository'

/** The slice of the transport each read needs, so a screen takes only
 *  what it uses and a test's stand-in stays small. */
export type ValuationReader = Pick<ProcurementInsightsApi, 'valuation'>
export type LowStockReader = Pick<ProcurementInsightsApi, 'lowStock'>
export type OpenPayablesReader = Pick<ProcurementInsightsApi, 'openPayables'>

/** All three, for a screen that reads them all. */
export type StockReportsReader = ValuationReader & LowStockReader & OpenPayablesReader

/** The server's stock valuation. `null` while loading, after a failure, and
 *  on a build with no server. */
export function useStockValuation(
  reader: ValuationReader | null,
  enabled = true,
): UseQueryResult<InventoryValuation, Error> {
  return useQuery<InventoryValuation, Error>({
    queryKey: ['inventory', 'valuation'],
    queryFn: () => {
      if (!reader) throw new Error('No server to read the stock valuation from.')
      return reader.valuation()
    },
    enabled: enabled && reader !== null,
    retry: false,
  })
}

/** The server's low-stock list, one page at a time. */
export function useLowStock(
  reader: LowStockReader | null,
  query: { page?: number; pageSize?: number; q?: string } = {},
  enabled = true,
): UseQueryResult<LowStockReport, Error> {
  const page = query.page ?? 1
  const pageSize = query.pageSize ?? 25
  const q = query.q ?? ''
  return useQuery<LowStockReport, Error>({
    queryKey: ['inventory', 'low-stock', page, pageSize, q],
    queryFn: () => {
      if (!reader) throw new Error('No server to read the low-stock list from.')
      return reader.lowStock({ page, pageSize, q: q || undefined })
    },
    enabled: enabled && reader !== null,
    retry: false,
  })
}

/** The open-payables report: the committed open-order total and the captured
 *  payments, kept apart by the server. */
export function useOpenPayables(
  reader: OpenPayablesReader | null,
  query: { page?: number; pageSize?: number } = {},
  enabled = true,
): UseQueryResult<OpenPayablesReport, Error> {
  const page = query.page ?? 1
  const pageSize = query.pageSize ?? 25
  return useQuery<OpenPayablesReport, Error>({
    queryKey: ['procurement', 'open-payables', page, pageSize],
    queryFn: () => {
      if (!reader) throw new Error('No server to read the open-payables report from.')
      return reader.openPayables({ page, pageSize })
    },
    enabled: enabled && reader !== null,
    retry: false,
  })
}
