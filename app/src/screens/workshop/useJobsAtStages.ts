import { useQuery } from '@tanstack/react-query'
import { isLive, repository, type Paged, type RepositoryError } from '@/data/repository'
import { MAX_PAGE_SIZE } from '@/data/useCollection'
import type { JobRow, JobStage } from './stages'

/** Every job card at the named stages, not the first page of the job list
 *  (API-003). The list endpoint pages at 25 when asked for no page size, so a
 *  busy workshop's older jobs were never offered. Against the server this asks
 *  for each stage and reads every page of it; the fixture repository holds the
 *  whole set and its rows carry no stage, so there the whole list is filtered
 *  here, a missing stage reading as check-in as it always has. The key sits
 *  under `jobs`, so a job write refreshes it. */
export function useJobsAtStages(stages: readonly JobStage[], enabled = true) {
  return useQuery<readonly JobRow[], RepositoryError>({
    queryKey: ['jobs', 'at-stages', isLive, ...stages] as const,
    enabled,
    queryFn: async () => {
      const read = async (filter?: Record<string, string>) => {
        const rows: JobRow[] = []
        // Bounded as `useWholeCollection` is: 50 pages of 200 per stage.
        for (let page = 1; page <= 50; page += 1) {
          const next = (await repository.jobs.list({ pageSize: MAX_PAGE_SIZE, page, ...(filter ? { filter } : {}) })) as Paged<JobRow>
          rows.push(...next.rows.filter((job) => job.st !== 'cancelled'))
          if (next.rows.length < MAX_PAGE_SIZE || page >= next.page.totalPages) break
        }
        return rows
      }
      if (!isLive) return (await read()).filter((job) => (stages as readonly string[]).includes(job.stage ?? 'checkin'))
      const byStage = await Promise.all(stages.map((stage) => read({ stage })))
      return byStage.flat()
    },
  })
}
