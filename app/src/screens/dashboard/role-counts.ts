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
import { useCollection, usePagedCollection, useWholeCollection } from '@/data/useCollection'
import { isOpenJob, jobStatusFor, openJobTotal, type BoardStatus } from '@/screens/workshop/stages'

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
  /** Those neither closed nor cancelled (`isOpenJob`). */
  open: number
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
  return useJobStatusRead().counts
}

/** The same counts with the state of the read behind them, for a screen that
 *  tells "still counting" from "could not be counted". */
export function useJobStatusRead() {
  const report = useQuery<WorkshopReport, RepositoryError>({
    queryKey: WORKSHOP_REPORT_KEY,
    queryFn: () => workshopReports!.workshop(),
    enabled: workshopReports !== null,
  })
  const everyJob = useWholeCollection('jobs', undefined, { enabled: workshopReports === null })

  const read = workshopReports !== null ? report : everyJob
  const state = { isLoading: read.isLoading, isError: read.isError, error: read.error, refetch: read.refetch }

  if (workshopReports !== null) {
    const data = report.data
    if (!data) return { ...state, counts: null }
    const byStatus: Record<string, number> = {}
    for (const row of data.jobs.byStatus) byStatus[row.status] = row.count
    return { ...state, counts: { total: data.jobs.total, open: openJobTotal(data.jobs.byStage), byStatus } }
  }

  /* No server to ask: the fixture repository is the server in this build, and
   * it holds every job row, so counting the whole set is its count. */
  const byStatus: Record<string, number> = {}
  let total = 0
  let open = 0
  for (const job of everyJob.data ?? []) {
    if (!job.st) continue
    total += 1
    if (isOpenJob(job)) open += 1
    byStatus[job.st] = (byStatus[job.st] ?? 0) + 1
  }
  return { ...state, counts: { total, open, byStatus } }
}

/** The open job cards — every card that is neither closed nor cancelled, by
 *  the one rule the owner's pipeline and the job cards list count with
 *  (`stages.ts`), so no two of them can disagree. */
export function activeJobCount(counts: JobStatusCounts | null): number | undefined {
  return counts?.open
}

/** The count of the job cards in one status. */
export function jobStatusCount(counts: JobStatusCounts | null, ...statuses: string[]): number | undefined {
  if (!counts) return undefined
  let sum = 0
  for (const status of statuses) sum += counts.byStatus[status] ?? 0
  return sum
}

/** The job cards in the given statuses, longest-waiting first.
 *
 *  Asked of the server by status. The generic list answers with its 25 oldest
 *  cards, so a list picked out of that page showed a busy workshop none of its
 *  open ones beside a figure that counted them all (SAL-08). The rows are put
 *  through `jobStatusFor` again because a move is shown before the server
 *  answers, and a card that has just left the status must leave the list. */
export function useJobsInStatus(statuses: readonly BoardStatus[], limit: number) {
  const byStatus = statuses.map((status) =>
    useCollection('jobs', { filter: { status }, sort: 'createdAt:asc', pageSize: limit }, { enabled: isLive }),
  )
  const everyJob = useWholeCollection('jobs', undefined, { enabled: !isLive })
  const reads = isLive ? byStatus : [everyJob]
  return {
    rows: reads
      .flatMap((read) => read.data ?? [])
      .filter((job) => statuses.includes(jobStatusFor(job).key))
      .sort((a, b) => (a._createdAt ?? '').localeCompare(b._createdAt ?? ''))
      .slice(0, limit),
    isLoading: reads.some((read) => read.isLoading),
    isError: reads.some((read) => read.isError),
    error: reads.find((read) => read.isError)?.error ?? null,
    refetch: () => {
      for (const read of reads) if (read.isError) void read.refetch()
    },
  }
}

/** Work still on the floor, and every card `activeJobCount` counts. */
export const WORKING_STATUSES = ['pending', 'in_progress'] as const satisfies readonly BoardStatus[]
export const ACTIVE_STATUSES = [...WORKING_STATUSES, 'completed'] as const satisfies readonly BoardStatus[]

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
