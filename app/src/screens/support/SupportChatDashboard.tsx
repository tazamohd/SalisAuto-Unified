import { useMemo, useState } from 'react'
import { EndpointRef } from '@/components/ui/EndpointRef'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { Bilingual } from '@/components/ui/Bilingual'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { supportReports } from '@/data/repository'
import { useSupportQueueSummary } from './useSupportReports'

/** Support Chat Dashboard (BLK-013). Showed an honest `GapCard` naming a
 *  collection called `supportChatDashboard` that does not exist.
 *
 *  `support_tickets` does exist, and nothing read it: it is tenant-owned under
 *  the same FORCE'd RLS policy as every other tenant table, and carries a
 *  subject, a body, a priority, a status, an assignee and a `jsonb` thread. That
 *  thread is the "chat" in this screen's name — the conversation recorded on a
 *  ticket — so the queue and its threads are what this now shows.
 *
 *  **What a support dashboard usually shows and this one cannot.** First-response
 *  time, resolution time and satisfaction are recorded nowhere: a ticket carries
 *  `createdAt` and `updatedAt` and nothing else with a clock in it, nothing rates
 *  a ticket, and the thread's entries are `unknown[]` — nothing validates that a
 *  message has an author or a timestamp, so no reply can be dated and no wait
 *  measured. The endpoint carries the three as flags and this screen says so,
 *  because a "0h first response" tile reads as a measurement rather than an
 *  absence.
 *
 *  For the same reason the thread is shown as a **count of recorded entries**
 *  and never as a transcript: rendering unvalidated `jsonb` as a conversation
 *  would be asserting a shape nothing checks.
 *
 *  **The totals come from the server (§A10).** `GET /support/reports/queue-summary`
 *  counts over every ticket in the tenant; the list caps `pageSize` at 200, so a
 *  backlog counted here would be one page's backlog wearing the queue's label. On
 *  a build with no API the tiles are replaced by a note saying so, and the ticket
 *  list below stays real either way. */
type Ticket = RowOf<'supportTickets'> & { _id?: string }

/** Why the tiles are absent, rather than showing figures counted in the browser. */
function TotalsNote() {
  const { t } = usePreferences()
  return (
    <div className="flex items-start gap-3 rounded-lg border border-blue-tint-border bg-blue-tint px-4 py-3">
      <span className="flex flex-shrink-0 rounded-md bg-card p-2 text-blue-ink">
        <Icon name="Info" size={16} />
      </span>
      <div className="min-w-0 text-[13px]">
        <p className="font-semibold text-heading">{t('Queue totals are computed by the server')}</p>
        <p className="mt-0.5 text-muted">
          {t(
            'The backlog and its split by status and priority cover every ticket, so they need a server aggregate this build has no API for:',
          )}{' '}
          <EndpointRef value="support/reports/queue-summary" className="text-[11px]" />
          {'. '}
          {t('The tickets below are real; they are one page of them, not every one.')}
        </p>
      </div>
    </div>
  )
}

/** The queue split one way, from the server's own grouping. Statuses and
 *  priorities are whatever the rows hold — the columns are `varchar`, not enums,
 *  so nothing here assumes a fixed set. Generic over the group's own key rather
 *  than casting, so a renamed field is a type error and not a blank row. */
function QueueSplit<TRow extends { tickets: number }>({
  title,
  rows,
  name,
}: {
  title: string
  rows: readonly TRow[]
  name: (row: TRow) => string
}) {
  const { t } = usePreferences()
  return (
    <Card padded dense>
      <Bilingual en={title} as="h2" className="m-0 text-heading" />
      {rows.length === 0 ? (
        <p className="mt-2 text-[12.5px] text-muted">{t('No tickets yet')}</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-1.5">
          {rows.map((row) => (
            <li key={name(row)} className="flex items-center justify-between gap-3 text-[13px]">
              <span className="min-w-0 truncate text-body">{t(name(row))}</span>
              <span className="font-mono text-xs text-muted" dir="ltr">{row.tickets}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export function SupportChatDashboard() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data: rows = [], isLoading, isError, error, refetch } = useCollection('supportTickets')
  const summary = useSupportQueueSummary()
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((r) => [r.subject, r.body].some((v) => (v ?? '').toLowerCase().includes(needle)))
  }, [rows, query])

  const kpis = summary.data
    ? [
        { label: t('Tickets'), labelEn: 'Tickets', value: String(summary.data.tickets), icon: 'Inbox' },
        {
          label: t('Unassigned'),
          labelEn: 'Unassigned',
          value: String(summary.data.unassigned),
          icon: 'UserPlus',
          tone: summary.data.unassigned > 0 ? ('attention' as const) : undefined,
        },
        { label: t('With a Thread'), labelEn: 'With a Thread', value: String(summary.data.withThread), icon: 'MessageSquare' },
        { label: t('Recorded Messages'), labelEn: 'Recorded Messages', value: String(summary.data.messages), icon: 'Activity' },
      ]
    : []

  /* The ticket row stores an assignee *id*; the name comes from the queue
   * summary, which joins `users` server-side (the generic collection router
   * never joins — a `present()` sees one row's own columns). The summary covers
   * every assignee in the queue rather than the page held here, so a row on any
   * page resolves. */
  const assigneeNames = useMemo(
    () => new Map((summary.data?.assignees ?? []).map((a) => [a.id, a.name])),
    [summary.data],
  )

  /** The holder of a ticket, named where the platform can name them.
   *
   *  Three distinct states, and the difference between the last two matters:
   *  nobody holds it, someone holds it and we know who, or someone holds it and
   *  the id belongs to no user this tenant can see. The last one keeps showing
   *  the id — it is the only true thing known about that holder, and hiding it
   *  would turn a data problem into an invisible one — but it is marked as
   *  unresolved rather than passed off as a name. */
  function Assignee({ id }: { id: string }) {
    if (!id) return <span className="text-muted">{t('Unassigned')}</span>
    const name = assigneeNames.get(id)
    if (name) return <>{name}</>
    return (
      <span className="font-mono text-xs text-muted" dir="ltr" title={t('No user matches this id')}>
        {id}
      </span>
    )
  }

  const columns: Column<Ticket>[] = [
    { header: 'Subject', cell: (r) => r.subject },
    { header: 'Status', cell: (r) => <StatusChip tone={toneOf(r.status)}>{t(r.status)}</StatusChip> },
    { header: 'Priority', cell: (r) => t(r.priority) },
    /* `present()` serves an unheld ticket's assignee as `''`, not null, so
     * `Assignee` tests truthiness — `?? '—'` would leave a blank cell. */
    { header: 'Assignee', cell: (r) => <Assignee id={r.assignee} /> },
    /* A count of recorded entries, never the entries themselves. */
    { header: 'Messages', cell: (r) => String(r.messages), className: 'text-end' },
  ]

  if (isError) {
    return (
      <Card className="p-6">
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
      </Card>
    )
  }

  const totals = supportReports === null ? <TotalsNote /> : null
  const header = (
    <PageHeader title="Support Chat Dashboard" titleEn="Support Chat Dashboard" subtitle="Support tickets and their threads" />
  )

  const notMeasured = summary.data ? (
    <p className="m-0 text-[12.5px] text-muted">
      {t(
        'First-response time, resolution time and satisfaction are recorded nowhere yet: a ticket carries no reply timestamp and nothing rates one, so none of the three is shown. A thread is counted, not rendered — nothing validates the shape of its entries.',
      )}
    </p>
  ) : null

  const split = summary.data ? (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
      <QueueSplit title="By Status" rows={summary.data.byStatus} name={(row) => row.status} />
      <QueueSplit title="By Priority" rows={summary.data.byPriority} name={(row) => row.priority} />
    </div>
  ) : null

  const table = isLoading ? (
    <Loading />
  ) : rows.length === 0 ? (
    <Card className="p-4">
      <EmptyState
        icon="Headset"
        title={t('No support tickets yet')}
        description={t('Tickets appear here once support records them.')}
      />
    </Card>
  ) : (
    <DataTable
      caption="Support tickets"
      columns={columns}
      rows={filtered}
      rowKey={(r, index) => r._id ?? `${r.subject}-${index}`}
      mobileCard={(r) => (
        <>
          <MobileCardHeader
            title={r.subject}
            trailing={<span className="font-mono text-xs text-muted" dir="ltr">{r.messages}</span>}
          />
          <MobileCardRow label={t('Status')} value={t(r.status)} />
          <MobileCardRow label={t('Priority')} value={t(r.priority)} />
          <MobileCardRow
            label={t('Assignee')}
            value={r.assignee ? (assigneeNames.get(r.assignee) ?? r.assignee) : t('Unassigned')}
          />
        </>
      )}
    />
  )

  const search = (
    <Input
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder={t('Search tickets')}
      aria-label={t('Search tickets')}
    />
  )

  if (isMobile) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        {totals}
        {kpis.length > 0 ? (
          <div className="grid grid-cols-2 gap-3">
            {kpis.map((k) => (
              <KpiCard key={k.label} {...k} />
            ))}
          </div>
        ) : null}
        {notMeasured}
        {split}
        {search}
        {table}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {header}
      {totals}
      {kpis.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {kpis.map((k) => (
            <KpiCard key={k.label} {...k} />
          ))}
        </div>
      ) : null}
      {notMeasured}
      {split}
      <div className="max-w-sm">{search}</div>
      {table}
    </div>
  )
}
