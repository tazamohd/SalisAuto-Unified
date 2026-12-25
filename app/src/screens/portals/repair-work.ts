import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useToast } from '@/components/ui/Toast'
import { jobTimerApi, RepositoryError } from '@/data/repository'
import { queryKeys } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  fetchWorkLines,
  setWorkLineDone,
  transitionFailureMessage,
  transitionJob,
  type JobWorkLines,
} from '@/screens/workshop/api'
import type { JobRow } from '@/screens/workshop/stages'

/** The transition to quality control failed after the timer had stopped, so
 *  the message can say both. */
class TimerStoppedError extends Error {
  constructor(readonly reason: unknown) {
    super('The timer was stopped, and the job was not sent.')
  }
}

/** One job card's repair work and the technician's own timer: the reads and
 *  the actions the job screen and My jobs share, so the two cannot disagree.
 *
 *  `onSent` is taken here and not at `mutate()`: the refetch moves the card out
 *  of the technician's hands and unmounts the screen that sent it, and a
 *  callback given to `mutate()` is dropped with it. */
export function useRepairWork(job: JobRow, mayEdit: boolean, onSent?: (minutes: number) => void) {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const jobRef = job._id ?? job.id
  const linesKey = ['job-work-lines', jobRef]

  const lines = useQuery<JobWorkLines, RepositoryError>({
    queryKey: linesKey,
    queryFn: () => fetchWorkLines(jobRef),
    enabled: mayEdit || can('jobcards', 'v'),
    retry: false,
  })
  const timer = useQuery({
    queryKey: ['job-timer', 'current'],
    queryFn: () => jobTimerApi!.current(),
    enabled: jobTimerApi !== null,
  })

  const refused = (title: string) => (cause: unknown) =>
    toast.show({
      title: t(title),
      description: cause instanceof RepositoryError ? cause.message : t('Something went wrong. Nothing was saved.'),
      error: true,
    })
  const refreshTimer = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ['job-timer'] }),
      client.invalidateQueries({ queryKey: linesKey }),
    ])

  const setDone = (lineId: string, done: boolean | undefined) =>
    client.setQueryData<JobWorkLines>(linesKey, (held) =>
      held && {
        ...held,
        rows: held.rows.map((row) => (row.lineId === lineId ? { ...row, done: done ?? row.done } : row)),
      },
    )
  const toggle = useMutation({
    mutationFn: (input: { lineId: string; done: boolean }) => setWorkLineDone(jobRef, input.lineId, input.done),
    /* Ticks are saved one after the other, and each is drawn at once: a
     * second row can be ticked while the first is on its way. */
    scope: { id: `work-lines-${jobRef}` },
    onMutate: (input) => setDone(input.lineId, input.done),
    onSuccess: (next, input) => setDone(input.lineId, next.rows.find((row) => row.lineId === input.lineId)?.done),
    onError: (cause) => {
      refused('Could not save')(cause)
      void client.invalidateQueries({ queryKey: linesKey })
    },
  })
  const start = useMutation({
    mutationFn: () => jobTimerApi!.start(jobRef),
    onSettled: refreshTimer,
    onError: refused('Could not start the timer'),
  })

  const rows = lines.data?.rows ?? []
  const remaining = rows.filter((row) => !row.done).length
  const entry = timer.data?.entry ?? null
  const timerHere = entry !== null && (entry.jobCardId === job._id || entry.jobCode === job.id)

  /** Hands the card to quality control and answers with the net minutes on it.
   *  The server refuses a card with a live timer, so `stopTimer` ends the
   *  technician's own timer on this job first. */
  const complete = useMutation({
    mutationFn: async ({ stopTimer = false }: { stopTimer?: boolean } = {}): Promise<number> => {
      let minutes = lines.data?.loggedMinutes ?? 0
      const stopping = stopTimer && timerHere
      if (stopping) minutes += (await jobTimerApi!.stop()).entry.netMinutes ?? 0
      try {
        await transitionJob(jobRef, 'qc', 'repair complete — handed to quality control')
      } catch (cause) {
        throw stopping ? new TimerStoppedError(cause) : cause
      }
      return minutes
    },
    onSuccess: async (minutes) => {
      onSent?.(minutes)
      await client.invalidateQueries({ queryKey: queryKeys.all('jobs') })
      if (!onSent) toast.show({ title: t('Sent to quality check'), description: job.id })
    },
    onError: (cause) => {
      const stopped = cause instanceof TimerStoppedError
      const why = transitionFailureMessage(stopped ? cause.reason : cause, t('The stage could not be changed.'))
      toast.show({
        title: t('Not sent to quality check'),
        description: stopped ? `${why} ${t('Your timer was stopped.')}` : why,
        error: true,
      })
    },
    onSettled: refreshTimer,
  })

  return {
    jobRef,
    lines,
    rows,
    remaining,
    timer,
    entry,
    timerHere,
    timerElsewhere: entry !== null && !timerHere,
    toggle,
    start,
    refreshTimer,
    complete,
  }
}

export type RepairWork = ReturnType<typeof useRepairWork>
