import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { Card } from '@/components/ui/Card'
import { MonoId } from '@/components/ui/MonoId'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { callCenterApi, RepositoryError, type CallLogFollowUps } from '@/data/repository'
import { riyadhToday } from '@/lib/riyadhDate'
import { KEYS } from './shared'

/** Today's follow-up queue from the call log, read-only here: resolving and
 *  rescheduling stay on the Agent Console, which owns the form for them. */
export function FollowUps() {
  const { t } = usePreferences()
  const { can } = useSession()
  /* The workshop's calendar date (Asia/Riyadh), as on the Agent Console — a
   * device west of Riyadh would otherwise ask the queue for yesterday. */
  const [today] = useState(() => riyadhToday())
  const queue = useQuery<CallLogFollowUps, RepositoryError>({
    queryKey: [...KEYS.followUps, today],
    queryFn: () => callCenterApi!.followUps(today),
    enabled: callCenterApi !== null && can('callcenter', 'v'),
  })
  if (!can('callcenter', 'v')) return null

  let body: ReactNode
  if (callCenterApi === null) {
    body = <p className="m-0 text-[13px] text-muted">{t('The follow-up queue is read from the live API. This demo build has none to show.')}</p>
  } else if (queue.isLoading) {
    body = <Loading label="Loading follow-ups…" rows={3} />
  } else if (queue.error || !queue.data) {
    body = (
      <ErrorState
        title={t('Could not load the follow-up queue')}
        description={queue.error?.message}
        onRetry={() => void queue.refetch()}
      />
    )
  } else if (queue.data.rows.length === 0) {
    body = <EmptyState icon="CalendarCheck" title="No follow-ups due today" description="Calls marked as needing a follow-up appear here on the day they are due." />
  } else {
    const data = queue.data
    body = (
      <ul className="m-0 flex list-none flex-col p-0">
        {data.rows.map((row) => {
          const overdue = row.followUpDue !== null && row.followUpDue < data.on
          return (
            <li key={row._id ?? row.code} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 last:border-b-0">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-sm font-semibold text-heading">{row.customerName || row.phone}</span>
                <span dir="ltr" className="self-start font-mono text-xs text-muted">{row.phone}</span>
              </span>
              <span className="flex items-center gap-2">
                <MonoId id={row.code} />
                <StatusChip tone={overdue ? 'attention' : 'progress'}>{t(overdue ? 'Overdue' : 'Due today')}</StatusChip>
                <span dir="ltr" className="font-mono text-xs text-muted">{row.followUpDue}</span>
              </span>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <Card padded className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Bilingual en="Follow-ups due" as="h2" className="m-0 text-heading" />
        {queue.data ? (
          <span className="text-[13px] text-muted">
            <span dir="ltr" className="font-mono">{queue.data.overdue}</span> {t('overdue')} ·{' '}
            <span dir="ltr" className="font-mono">{queue.data.dueToday}</span> {t('due today')}
          </span>
        ) : null}
      </div>
      {queue.data?.truncated ? (
        <p className="m-0 text-xs text-muted">{t('The oldest follow-ups are listed first and more are due than fit here. The counts above include them all.')}</p>
      ) : null}
      {body}
      <Link to="/call-center" className="self-start text-sm font-semibold text-link">
        {t('Work follow-ups in the Agent Console')}
      </Link>
    </Card>
  )
}

