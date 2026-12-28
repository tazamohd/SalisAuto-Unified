import { useQueries } from '@tanstack/react-query'
import { isLive, repository, type Paged, type Query } from '@/data/repository'
import { MAX_PAGE_SIZE, queryKeys, usePagedCollection } from '@/data/useCollection'
import { railIndexFor, type JobRow } from '@/screens/workshop/stages'

/** The six floor stages, in rail order — one board column each. */
export const FLOOR_STAGES = ['checkin', 'inspection', 'estimate', 'repair', 'qc', 'delivery'] as const

const OFF_FLOOR_STATUSES = new Set(['delivered', 'cancelled'])
const OFF_FLOOR_STAGES = new Set(['invoiced', 'closed'])

export interface FloorColumn {
  /** Rows shown in the column: at most one page of `MAX_PAGE_SIZE`. */
  rows: readonly JobRow[]
  /** How many cards the server holds in this stage, which can exceed `rows`. */
  total: number
  /** The server stopped counting at its ceiling; render as "N+". */
  totalIsLowerBound: boolean
}

/** Every job card still on the floor, one column per stage.
 *
 *  Against the API this is one request per stage (`stage=<stage>`, up to 200
 *  rows each), because `useCollection('jobs')` is page 1 of 25 and a busy
 *  floor would simply lose cars. The column count is the server's `total`, so
 *  it stays true even when a column holds more cards than it can draw.
 *
 *  The fixture rows carry no `stage`, and the mock filters strictly, so with
 *  no API the board reads the whole fixture once and places each row the way
 *  the job card's stepper does — a row with no stage sits in Check-In. */
export function useFloorJobs(search: string) {
  const q = search.trim()
  const live = useQueries({
    queries: FLOOR_STAGES.map((stage) => {
      const query: Query = { filter: { stage }, pageSize: MAX_PAGE_SIZE, ...(q ? { q } : {}) }
      return {
        queryKey: queryKeys.list('jobs', query),
        queryFn: () => repository.jobs.list(query) as Promise<Paged<JobRow>>,
        enabled: isLive,
        refetchInterval: 60_000,
      }
    }),
  })
  const fixture = usePagedCollection('jobs', q ? { q } : undefined, { enabled: !isLive })

  if (isLive) {
    const failed = live.find((result) => result.isError)
    return {
      columns: live.map((result): FloorColumn => {
        const listed = result.data?.rows ?? []
        const rows = listed.filter((job) => !OFF_FLOOR_STATUSES.has(job.st))
        return {
          rows,
          /* A cancelled card keeps the stage it stopped at, so the server's
           * count for the stage includes it. */
          total: (result.data?.page.total ?? listed.length) - (listed.length - rows.length),
          totalIsLowerBound: result.data?.page.totalIsLowerBound ?? false,
        }
      }),
      isLoading: live.some((result) => result.isLoading),
      error: failed?.error ?? null,
      refetch: () => live.forEach((result) => void result.refetch()),
    }
  }

  const rows = ((fixture.data?.rows ?? []) as readonly JobRow[]).filter(
    (job) => !OFF_FLOOR_STATUSES.has(job.st) && !(job.stage && OFF_FLOOR_STAGES.has(job.stage)),
  )
  return {
    columns: FLOOR_STAGES.map((_, index): FloorColumn => {
      const inColumn = rows.filter((job) => railIndexFor(job.stage) === index)
      return { rows: inColumn, total: inColumn.length, totalIsLowerBound: false }
    }),
    isLoading: fixture.isLoading,
    error: fixture.error ?? null,
    refetch: () => void fixture.refetch(),
  }
}
