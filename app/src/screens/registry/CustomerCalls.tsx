import { Link } from 'react-router'
import { StatusChip } from '@/components/ui/StatusChip'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePagedCollection } from '@/data/useCollection'
import { formatDateTime } from '@/lib/formatDate'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CALL_DIRECTION_LABEL, CALL_STATUS_LABEL } from '@/screens/call-center/call-log'
import { CALL_TONE } from '@/screens/call-center/inbox/shared'

const SHOWN = 20

/** The calls logged against this customer, newest first. Drawn only for a role
 *  that may read the call log; the server refuses the rest. */
export function CustomerCalls({ customerId }: { customerId: string }) {
  const { t, language } = usePreferences()
  const calls = usePagedCollection('callLogs', { filter: { customerId }, sort: 'startedAt:desc', pageSize: SHOWN })

  if (calls.isLoading) return <Loading label={t('Loading call logs…')} />
  if (calls.isError) {
    return <ErrorState title={t('Could not load the call log')} description={calls.error?.message} onRetry={() => void calls.refetch()} />
  }
  const rows = calls.data?.rows ?? []
  if (rows.length === 0) {
    return <EmptyState icon="PhoneCall" title="No calls with this customer yet" description="Calls linked to this customer appear here." />
  }
  return (
    <div className="flex flex-col gap-2 py-3">
      <ul className="m-0 flex list-none flex-col p-0">
        {rows.map((row) => (
          <li key={row._id ?? row.code} className="flex flex-wrap items-center gap-3 border-b border-border py-3 last:border-b-0">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-sm font-semibold text-heading">
                {t(CALL_DIRECTION_LABEL[row.direction])} · {formatDateTime(row.startedAt, language)}
              </span>
              <span className="text-xs text-muted">
                <span dir="ltr" className="font-mono">{row.phone}</span>
                {row.agentName ? ` · ${row.agentName}` : ''}
              </span>
              {row.notes ? <span className="whitespace-pre-wrap text-[13px] text-body">{row.notes}</span> : null}
              {row.followUpDue ? (
                <span className="text-xs text-muted">
                  {t(row.status === 'resolved' ? 'Follow-up was due' : 'Follow-up due')}{' '}
                  <span dir="ltr" className="font-mono">{row.followUpDue}</span>
                </span>
              ) : null}
            </span>
            <StatusChip tone={CALL_TONE[row.status]}>{t(CALL_STATUS_LABEL[row.status])}</StatusChip>
          </li>
        ))}
      </ul>
      {(calls.data?.page.total ?? 0) > rows.length ? (
        <Link to="/call-center/logs" className="self-start text-sm font-semibold text-link">
          {t('View call logs')}
        </Link>
      ) : null}
    </div>
  )
}
