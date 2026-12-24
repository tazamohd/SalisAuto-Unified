/** The counts behind the role dashboards.
 *
 *  Every figure on a role board used to be `.filter(...).length` over the
 *  rows the browser happened to be holding — page 1 of a paged API, twenty-five
 *  rows — so a workshop with three hundred job cards reported the twenty-five
 *  on its first page, and a reader had no way to tell the two apart. The
 *  counts here are the server's:
 *
 *   - `useServerCount` reads a collection's own envelope and takes `total`:
 *     the server's count over every row the caller can see, with the same
 *     filter the figure names. `pageSize: 1`, because the rows are never
 *     used — only the count is.
 *   - `useJobStatusCounts` reads the workshop report's job aggregate, counted
 *     in SQL over the whole scope under the caller's row-level security — so
 *     a technician's figure is their own job cards and nobody else's.
 *   - `useLowStockCount` reads the server's low-stock report.
 *
 *  A build with no server has none of the server's own aggregates, so the job
 *  and stock counts fall back to the fixture repository — which IS the server
 *  in that build and which holds every row, so counting the whole set is the
 *  same figure and not a page's worth of it. That is the same discipline the
 *  inventory boards follow (see `data/stock-reports.ts`): the browser's own
 *  tally survives only where the collection holds the whole dataset.
 *
 *  Nothing here invents a figure. A count that cannot be had is `undefined`,
 *  and the screen says so rather than showing a number it worked out.
 */
import { useQuery } from '@tanstack/react-query'
import { OPEN_PURCHASE_ORDER_STATUSES } from '@contract/procurement'
import {
  isLive,
  procurementInsights,
  workshopReports,
  type CollectionKey,
  type Query,
  type RepositoryError,
  type WorkshopReport,
} from '@/data/repository'
import { useLowStock } from '@/data/stock-reports'
import { usePagedCollection, useWholeCollection } from '@/data/useCollection'

/** The server's count of the rows a query selects.
 *
 *  `page.total` is the count over the whole set the filter selects, not the
 *  rows that came back — which is why `pageSize: 1` is safe here and why the
 *  figure never depends on how many rows the page held.
 *
 *  On the fixture repository the same envelope carries the same figure: the
 *  mock counts the whole filtered set and then serves a page of it, so a
 *  seeded collection of thirty rows answers `total: 30` and `rows: [1]`.
 */
export function useServerCount<K extends CollectionKey>(key: K, query?: Query): number | undefined {
  const paged = usePagedCollection(key, { pageSize: 1, ...query })
  return paged.data?.page.total
}

/** The server's count of the **open** purchase orders — the ones whose goods
 *  have not all arrived, on the one list in the contract.
 *
 *  The collection's filter is exact-match on one status, so the count is one
 *  read per open status and the figure is their sum. `pageSize: 1`, because
 *  only the envelope's total is used and the rows are never read.
 *
 *  The reads are mapped over the list rather than written out one by one, so
 *  the list stays the single place the open statuses are named. The list is a
 *  module constant, so the number of reads never changes between renders and
 *  the hooks keep their order.
 *
 *  `undefined` while any status is still being read: a count that is only
 *  part of the answer is not a count. */
export function useOpenPurchaseOrderCount(): number | undefined {
  const reads = OPEN_PURCHASE_ORDER_STATUSES.map((status) =>
    usePagedCollection('purchaseOrders', { pageSize: 1, filter: { status } }),
  )
  if (reads.some((read) => read.data === undefined)) return undefined
  return reads.reduce((sum, read) => sum + (read.data?.page.total ?? 0), 0)
}

/** Cache key of `GET /reports/workshop`. It sits under the `jobs` prefix, so
 *  every job write (each invalidates `['jobs']`) re-reads the counts with the
 *  rows, and a dashboard never shows a moved card beside its old total. The
 *  optimistic list patch skips it: it only rewrites entries carrying `rows`. */
export const WORKSHOP_REPORT_KEY = ['jobs', 'workshop-report'] as const

/** The server's job-card counts. */
export interface JobStatusCounts {
  /** Every job card the caller can see. */
  total: number
  /** The count per status — the board's own vocabulary (`st`). */
  byStatus: Readonly<Record<string, number>>
}

/** The server's count of the job cards in each status.
 *
 *  `GET /reports/workshop` counts the job cards in SQL over the whole scope,
 *  inside the RLS transaction, so the figure is the count of every card the
 *  caller may read — and for a technician, whose own cards are all the RLS
 *  leaves them, it is their own count.
 *
 *  The generic list cannot do this: its filter is exact-match on one status,
 *  so "active" would be a sum of one request per status, and the job rows
 *  the client holds carry a presented name (`st`) rather than the column the
 *  filter names (`status`) — a filter the browser could fake but the server
 *  would refuse.
 */
export function useJobStatusCounts(): JobStatusCounts | null {
  const report = useQuery<WorkshopReport, RepositoryError>({
    queryKey: WORKSHOP_REPORT_KEY,
    queryFn: () => workshopReports!.workshop(),
    enabled: workshopReports !== null,
  })
  const everyJob = useWholeCollection('jobs', undefined, { enabled: workshopReports === null })

  if (workshopReports !== null) {
    const data = report.data
    if (!data) return null
    const byStatus: Record<string, number> = {}
    for (const row of data.jobs.byStatus) byStatus[row.status] = row.count
    return { total: data.jobs.total, byStatus }
  }

  /* No server to ask: the fixture repository is the server in this build, and
   * it holds every job row, so counting the whole set is its count. */
  const byStatus: Record<string, number> = {}
  let total = 0
  for (const job of everyJob.data ?? []) {
    if (!job.st) continue
    total += 1
    byStatus[job.st] = (byStatus[job.st] ?? 0) + 1
  }
  return { total, byStatus }
}

/** The job cards that are not finished — the board's "active" set: everything
 *  that is neither delivered nor cancelled.
 *
 *  The same two statuses the job queue treats as closed, so the dashboard and
 *  the queue cannot disagree about which card is still open.
 */
export function activeJobCount(counts: JobStatusCounts | null): number | undefined {
  if (!counts) return undefined
  return counts.total - (counts.byStatus.delivered ?? 0) - (counts.byStatus.cancelled ?? 0)
}

/** The count of the job cards in one status. */
export function jobStatusCount(counts: JobStatusCounts | null, ...statuses: string[]): number | undefined {
  if (!counts) return undefined
  let sum = 0
  for (const status of statuses) sum += counts.byStatus[status] ?? 0
  return sum
}

/** The server's count of the parts below their reorder level.
 *
 *  `GET /inventory/reports/low-stock` is the server's own list — it derives
 *  "below its reorder level" from the parts table and the reserved units, so
 *  the browser does not re-derive it from the page of parts it holds.
 */
export function useLowStockCount(): number | undefined {
  const report = useLowStock(procurementInsights, { pageSize: 1 })
  const everyPart = useWholeCollection('parts', undefined, { enabled: procurementInsights === null })
  if (procurementInsights !== null) return report.data?.page.total
  const parts = everyPart.data ?? []
  return parts.filter((part) => part.stock <= part.reorder).length
}

/** Whether this build is connected to the workshop's server. */
export { isLive }
