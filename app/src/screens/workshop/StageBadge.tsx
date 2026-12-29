import { useQuery } from '@tanstack/react-query'
import { Icon } from '@/components/ui/Icon'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { workshopFloorApi, type StuckJobItem } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ageLabel } from '@/screens/workshop-ops/floor-time'
import { jobBadgeFor, type JobRow } from './stages'

/** A job card's main badge: the stage it is at (`jobBadgeFor`). */
export function StageBadge({ job }: { job: Pick<JobRow, 'st' | 'stage'> }) {
  const { t } = usePreferences()
  const badge = jobBadgeFor(job)
  return <StatusChip tone={toneOf(badge.key)}>{t(badge.label)}</StatusChip>
}

export const STUCK_JOBS_KEY = ['workshop-floor', 'stuck-jobs'] as const

/** The cards that have stayed at one stage longer than the garage allows, as
 *  the server judges them (`GET /workshop/stuck-jobs`): the same read Blocked
 *  work lists and the managers' alert is raised from.
 *
 *  A read that was refused or failed marks nothing, and `count` is then
 *  undefined rather than zero. */
export function useStuckJobs() {
  const { can } = useSession()
  const query = useQuery({
    queryKey: STUCK_JOBS_KEY,
    queryFn: () => workshopFloorApi!.stuckJobs(),
    enabled: workshopFloorApi !== null && can('jobcards', 'v'),
    refetchInterval: 60_000,
  })
  const rows = query.isError ? undefined : query.data?.rows
  return {
    query,
    count: rows?.length,
    /** The card's stuck row, unless it has moved since the list was read. */
    of: (job: Pick<JobRow, '_id' | 'stage'>): StuckJobItem | undefined =>
      rows?.find((row) => row.jobCardId === job._id && row.stage === job.stage),
  }
}

/** The mark beside the badge of a stuck card, with how long it has been at its
 *  stage. Nothing for a card that is not stuck. */
export function StuckMark({ stuck }: { stuck: StuckJobItem | undefined }) {
  const { t } = usePreferences()
  if (!stuck) return null
  return (
    <StatusChip tone="attention" icon={<Icon name="AlertTriangle" size={12} />}>
      {t('Stuck')} · {ageLabel(stuck.ageMinutes, t)}
    </StatusChip>
  )
}
