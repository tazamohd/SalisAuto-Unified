import { useQuery } from '@tanstack/react-query'
import { jobTimerApi, type JobTimerEntryRow } from './repository'

/** Every job-timer read sits under this key, so one invalidation refreshes the
 *  banner, the boards and the timer screen together. */
export const JOB_TIMER_KEY = ['job-timer'] as const

/** The caller's own live job timer, running or paused, whatever stage its job
 *  has reached. Off in a build with no API: nothing times a job there. */
export function useRunningTimer({ enabled = true, refetchInterval }: { enabled?: boolean; refetchInterval?: number } = {}) {
  return useQuery({
    queryKey: [...JOB_TIMER_KEY, 'current'],
    queryFn: () => jobTimerApi!.current(),
    enabled: enabled && jobTimerApi !== null,
    refetchInterval,
  })
}

/** Whether a live timer is on this job card. */
export const isTimedJob = (
  entry: Pick<JobTimerEntryRow, 'jobCardId' | 'jobCode'> | null | undefined,
  job: { _id?: string; id?: string },
): boolean => Boolean(entry) && (entry!.jobCardId === job._id || entry!.jobCode === job.id)
