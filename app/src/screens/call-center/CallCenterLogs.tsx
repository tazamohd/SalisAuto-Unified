import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { crmChannelsApi, type CallDirection, type CallFilters, type CallLogRow, type CallOutcome } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { ApiGap, Stamp, Tag, errorText } from '@/screens/crm/channels-ui'
import { DIRECTION_LABEL, Duration, OUTCOME_LABEL } from './call-ui'

/** Call Logs (BLK-013 wave 2, pack AG).
 *
 *  Every call an agent logged, filtered by direction, outcome and text on the
 *  server (`GET /callcenter/calls`), with the totals for the same filter
 *  aggregated there too (`/callcenter/calls/summary`) rather than counted from
 *  the page shown. Durations are the agent's own record and the average is
 *  over the calls that have one. There is no phone-system integration, so no
 *  call is captured automatically and no recording exists to play. */
export function CallCenterLogs() {
  const { t } = usePreferences()
  const [direction, setDirection] = useState<'' | CallDirection>('')
  const [outcome, setOutcome] = useState<'' | CallOutcome>('')
  const [search, setSearch] = useState('')
  const filters: CallFilters = {
    ...(direction ? { direction } : {}),
    ...(outcome ? { outcome } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
  }
  const calls = useQuery({
    queryKey: ['callcenter', 'logs', filters],
    queryFn: () => crmChannelsApi!.calls(filters),
    enabled: crmChannelsApi !== null,
  })
  const summary = useQuery({
    queryKey: ['callcenter', 'logs-summary', filters],
    queryFn: () => crmChannelsApi!.callSummary(filters),
    enabled: crmChannelsApi !== null,
  })

  const header = <FeatureHeader icon="List" title="Call Logs" subtitle="Every call an agent logged, with its outcome" />

  if (crmChannelsApi === null) {
    return (
      <div className="flex max-w-[1240px] animate-fade-up flex-col gap-5 motion-reduce:animate-none">
        {header}
        <ApiGap
          icon="PhoneOff"
          title="Call Logs"
          endpoint="GET /callcenter/calls"
          detail="Calls are logged to the server by the agents. This build has no API configured, so no call is shown."
        />
      </div>
    )
  }

  const s = summary.data
  const stats: Stat[] = s
    ? [
        { label: 'Calls', value: s.total, caption: `${s.inbound} ${t('inbound')} · ${s.outbound} ${t('outbound')}`, highlight: true },
        {
          label: 'Average Duration',
          value: s.averageDurationSeconds === null ? '—' : `${Math.floor(s.averageDurationSeconds / 60)}:${String(s.averageDurationSeconds % 60).padStart(2, '0')}`,
          caption: `${s.timedCalls} ${t('calls with a recorded duration')}`,
          tone: 'info',
        },
        { label: 'Follow-ups Open', value: s.followUpsOpen, caption: 'Call-back tasks not done', tone: 'warning' },
        { label: 'No Answer', value: s.byOutcome.find((o) => o.outcome === 'no_answer')?.calls ?? 0, caption: 'Outbound attempts that did not connect' },
      ]
    : []

  const columns: Column<CallLogRow>[] = [
    { header: 'Code', cell: (c) => c.code, code: true },
    { header: 'When', cell: (c) => <Stamp value={c.calledAt} /> },
    { header: 'Caller', cell: (c) => <span className="font-medium text-heading">{c.customerName ?? c.callerName}</span> },
    { header: 'Phone', cell: (c) => c.phone ?? '—', code: true },
    { header: 'Direction', cell: (c) => t(DIRECTION_LABEL[c.direction]) },
    { header: 'Outcome', cell: (c) => <Tag tone={c.outcome === 'follow_up' || c.outcome === 'no_answer' ? 'orange' : 'blue'}>{t(OUTCOME_LABEL[c.outcome])}</Tag> },
    { header: 'Subject', cell: (c) => c.subject },
    { header: 'Duration', cell: (c) => <Duration seconds={c.durationSeconds} />, className: 'text-end' },
    { header: 'Follow-up', cell: (c) => (c.followUpDue ? `${c.followUpDue} · ${c.followUpStatus ?? ''}` : '—') },
    { header: 'Agent', cell: (c) => c.agentName },
  ]

  return (
    <div className="flex max-w-[1240px] animate-fade-up flex-col gap-5 motion-reduce:animate-none">
      {header}
      {summary.isError ? <ErrorState description={errorText(summary.error)} onRetry={() => void summary.refetch()} /> : <StatRow stats={stats} />}
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Direction')}</span>
          <Select id="logs-direction" value={direction} onChange={(event) => setDirection(event.target.value as '' | CallDirection)} aria-label={t('Direction')}>
            <option value="">{t('All directions')}</option>
            <option value="inbound">{t('Inbound')}</option>
            <option value="outbound">{t('Outbound')}</option>
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Outcome')}</span>
          <Select id="logs-outcome" value={outcome} onChange={(event) => setOutcome(event.target.value as '' | CallOutcome)} aria-label={t('Outcome')}>
            <option value="">{t('All outcomes')}</option>
            {(Object.keys(OUTCOME_LABEL) as CallOutcome[]).map((o) => (
              <option key={o} value={o}>{t(OUTCOME_LABEL[o])}</option>
            ))}
          </Select>
        </label>
        <label className="flex min-w-[14rem] flex-1 flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Search')}</span>
          <Input id="logs-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('Caller, phone, subject or code')} aria-label={t('Search')} />
        </label>
      </div>
      {calls.isError ? (
        <ErrorState description={errorText(calls.error)} onRetry={() => void calls.refetch()} />
      ) : (
        <DataTable
          caption="Call logs"
          columns={columns}
          rows={calls.data?.rows ?? []}
          loading={calls.isLoading}
          rowKey={(c) => c.id}
          empty={<p className="m-0 p-4 text-center text-[13px] text-muted">{t('No logged call matches.')}</p>}
          mobileCard={(c) => (
            <>
              <MobileCardHeader title={`${c.code} · ${c.customerName ?? c.callerName}`} trailing={<Tag tone="blue">{t(OUTCOME_LABEL[c.outcome])}</Tag>} />
              <MobileCardRow label={t('When')}>
                <Stamp value={c.calledAt} />
              </MobileCardRow>
              <MobileCardRow label={t('Direction')} value={t(DIRECTION_LABEL[c.direction])} />
              <MobileCardRow label={t('Subject')} value={c.subject} />
              <MobileCardRow label={t('Duration')}>
                <Duration seconds={c.durationSeconds} />
              </MobileCardRow>
            </>
          )}
        />
      )}
      {calls.data?.truncated ? <p className="m-0 text-[12.5px] text-muted">{t('Only the most recent calls are listed; the totals above count every matching call.')}</p> : null}
      <p className="m-0 text-[12.5px] text-muted">
        {t('Calls are logged by the agent. There is no phone-system integration, so nothing is captured automatically and there are no recordings.')}
      </p>
    </div>
  )
}
