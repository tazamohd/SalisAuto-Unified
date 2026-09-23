import { useQuery } from '@tanstack/react-query'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, Loading } from '@/components/ui/States'
import { useDateFormat } from '@/lib/formatDate'
import { usePreferences } from '@/providers/PreferencesProvider'
import { history, type EntityHistory, type RepositoryError } from '@/data/repository'
import { STAGE_LABELS, isJobStage, type JobStage } from './stages'

/** The audit-history timeline for one job card — who moved it, when, and what
 *  the record said afterwards (Sprint 02 S2-T03).
 *
 *  `GET /jobs/:id/history` is the only source: every entry is an audit row the
 *  server wrote inside the same transaction as the change, so the actor, the
 *  timestamp and the resulting stage/status are facts rather than
 *  reconstructions. The fixture build has no audit log to read, so the
 *  component renders nothing there — the static stage rail already says what a
 *  fixture row can prove, and inventing stamps would be the fabrication this
 *  build refuses.
 *
 *  Shares its query key with WorkshopQC's audit-trail card, so both surfaces
 *  read the same cached trail for one job card. */

/** Labels for the audit actions a job card's trail carries. The generic router
 *  writes `create`/`update`/`delete`; the workshop routes write `transition`,
 *  `assign` and `record`. An action not listed falls back to itself. */
const ACTION_LABELS: Readonly<Record<string, string>> = {
  create: 'Job card created',
  assign: 'Technician assigned',
  record: 'Findings recorded',
  transition: 'Stage change',
  delete: 'Job card cancelled',
  restore: 'Job card restored',
}

/** The stage a transition landed on, read off the audit row's `after` payload.
 *  Anything else — a non-object payload, a missing stage — reads as none. */
function stageOf(value: unknown): JobStage | undefined {
  if (!value || typeof value !== 'object') return undefined
  const candidate = (value as Record<string, unknown>).stage
  return isJobStage(candidate) ? candidate : undefined
}

function statusOf(value: unknown): string | undefined {
  if (!value || typeof value !== 'object') return undefined
  const candidate = (value as Record<string, unknown>).status
  return typeof candidate === 'string' ? candidate : undefined
}

export function JobStageTimeline({ jobRef, className }: { jobRef: string | undefined; className?: string }) {
  const { t } = usePreferences()
  const { dateTime } = useDateFormat()

  const trail = useQuery<EntityHistory, RepositoryError>({
    queryKey: ['job-history', jobRef],
    queryFn: () => history!.job(jobRef as string),
    enabled: Boolean(jobRef) && Boolean(history),
    retry: false,
  })

  /* No API behind the build: there is no trail to show, and the caller's own
   *  stage rail says everything a fixture row can prove. */
  if (!history) return null
  if (!jobRef) return null
  if (trail.isLoading) return <Loading inline label="Loading timeline..." />
  if (trail.isError) {
    return (
      <EmptyState
        icon="History"
        title={t("Couldn't load the stage timeline")}
        description={trail.error?.message}
      />
    )
  }

  const entries = trail.data?.entries ?? []
  if (entries.length === 0) {
    return <EmptyState icon="History" title={t('No trail entries recorded yet.')} />
  }

  /* Newest first: the timeline reads as "where the card is and how it got
   *  here", which is the question a detail screen is answering. */
  const ordered = [...entries].reverse()

  return (
    <ol aria-label={t('Stage timeline')} className={cn('m-0 flex list-none flex-col p-0', className)}>
      {ordered.map((entry, index) => {
        const to = stageOf(entry.after)
        const label =
          entry.action === 'transition' && to
            ? `${t('Moved to')} ${t(STAGE_LABELS[to])}`
            : t(ACTION_LABELS[entry.action] ?? entry.action)
        const status = statusOf(entry.after)
        const when = entry.at ? dateTime(entry.at) : null
        return (
          <li
            key={entry.id}
            className={cn(
              'flex items-start gap-2.5 py-2',
              index > 0 && 'border-0 border-t border-solid border-border'
            )}
          >
            <Icon
              name={entry.action === 'transition' ? 'CircleDot' : 'Dot'}
              size={14}
              className="mt-0.5 flex-shrink-0 text-muted"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-semibold text-heading">
                {label}
                {status ? (
                  <span className="ms-1.5 font-normal text-muted">· {t(status.replace(/_/g, ' '))}</span>
                ) : null}
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                {entry.actorRole || t('unknown role')}
                {when ? ` · ${when}` : ''}
              </p>
              {entry.reason ? (
                <p className="mt-0.5 truncate text-[11px] text-faint" title={entry.reason}>
                  {entry.reason}
                </p>
              ) : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
