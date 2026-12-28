import { useMemo, useState } from 'react'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { KpiCard } from '@/components/ui/KpiCard'
import { Search } from '@/components/ui/Search'
import { Select } from '@/components/ui/Select'
import { Toggle } from '@/components/ui/Toggle'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { formatDateTime } from '@/lib/formatDate'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { usePagedCollection, useUpdate } from '@/data/useCollection'
import { API_URL, ENDPOINTS, RepositoryError, apiUrl, isLive, request, type CallLogRow } from '@/data/repository'
import {
  CALL_DIRECTIONS,
  CALL_DIRECTION_LABEL,
  CALL_DISPOSITIONS,
  CALL_DISPOSITION_LABEL,
  CALL_LOG_STATUSES,
  CALL_STATUS_LABEL,
  formatDuration,
  rowStatusOptions,
} from './call-log'

const PAGE_SIZE = 25

/** Call status → the design's status tone: a follow-up owed is attention, a
 *  resolved call is finished. */
const CALL_STATUS_TONE: Readonly<Record<string, StatusTone>> = {
  logged: 'neutral',
  follow_up_required: 'attention',
  resolved: 'done',
}

const labelOf = (table: Readonly<Record<string, string>>, value: string) => table[value] ?? value

/** The export URL for the current search and filters: the generic
 *  `GET /call-logs/export`, which takes the same `q`/`filter[…]` as the list
 *  and is audited server-side. */
function exportUrl(q: string, filter: Readonly<Record<string, string>>): string {
  const url = apiUrl(`${API_URL.replace(/\/$/, '')}/${ENDPOINTS.callLogs}/export`)
  url.searchParams.set('sort', 'startedAt:desc')
  if (q) url.searchParams.set('q', q)
  for (const [field, value] of Object.entries(filter)) url.searchParams.set(`filter[${field}]`, value)
  return url.toString()
}

/* ---------- component ----------
 *
 * D-CallCenter.Logs (BLK-013 pack R).
 *
 * This screen was MOCK_ONLY (BLK-004) — eight fictional calls, a "Showing 1-8
 * of 186" pager and recording links to nothing — and then an honest gap state
 * naming a `callLogs` collection that did not exist. It does now
 * (`server/drizzle/0037`, `GET /call-logs`), written by the Agent Console.
 *
 * Searched, filtered and paged **on the server**: `q` over code, phone,
 * customer, vehicle, agent, job and notes; equality filters on status,
 * direction, disposition and agent; newest call first. The KPI tiles are
 * server totals from one-row reads, so "Inbound" is every inbound call, not
 * the inbound calls on this page. A date-range filter is not offered: the
 * generic list is equality-only, and a from/to range needs a shared change to
 * the query layer.
 *
 * No recordings and no wait/handle times, because no telephony system is
 * integrated to produce them. A row's status select offers only the moves the
 * lifecycle allows (`call-log.ts`, pinned to the contract by a parity test);
 * the server enforces the same table and would refuse anything else. It also
 * drops "Follow-up required" from a row with no saved follow-up date: the
 * writer 422s that move without one, and this screen PATCHes status alone
 * (`rowStatusOptions`).
 */
export function CallCenterLogs() {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const { can, user } = useSession()
  const canEdit = isLive && can('callcenter', 'e')
  const canExport = isLive && can('callcenter', 'x')

  const [search, setSearchText] = useState('')
  const [status, setStatusFilter] = useState('')
  const [direction, setDirectionFilter] = useState('')
  const [disposition, setDispositionFilter] = useState('')
  const [mine, setMineFilter] = useState(false)
  const [page, setPage] = useState(1)
  /* Every filter change goes back to page 1: page 4 of a narrower set may not
   * exist. */
  const resetting =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value)
      setPage(1)
    }
  const setSearch = resetting(setSearchText)
  const setStatus = resetting(setStatusFilter)
  const setDirection = resetting(setDirectionFilter)
  const setDisposition = resetting(setDispositionFilter)
  const setMine = resetting(setMineFilter)

  const q = search.trim()
  const filter = useMemo(() => {
    const out: Record<string, string> = {}
    if (status) out.status = status
    if (direction) out.direction = direction
    if (disposition) out.disposition = disposition
    if (mine && user) out.agentId = user.id
    return out
  }, [status, direction, disposition, mine, user])
  const filtered = q !== '' || Object.keys(filter).length > 0

  const listQuery = useMemo(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      sort: 'startedAt:desc',
      ...(q ? { q } : {}),
      ...(Object.keys(filter).length ? { filter } : {}),
    }),
    [page, q, filter],
  )
  const paged = usePagedCollection('callLogs', listQuery, { keepPrevious: true })

  /* Whole-log totals, independent of the search box: one row each, and the
   * server's `page.total`. */
  const everyCall = usePagedCollection('callLogs', { pageSize: 1 })
  const inbound = usePagedCollection('callLogs', { pageSize: 1, filter: { direction: 'inbound' } })
  const outbound = usePagedCollection('callLogs', { pageSize: 1, filter: { direction: 'outbound' } })
  const openFollowUps = usePagedCollection('callLogs', { pageSize: 1, filter: { status: 'follow_up_required' } })

  const update = useUpdate('callLogs')
  const setRowStatus = (row: CallLogRow, next: string) => {
    if (!row._id || next === row.status) return
    update.mutate(
      { id: row._id, patch: { status: next as CallLogRow['status'] } },
      {
        onSuccess: () => toast.show({ title: t('Call updated') }),
        onError: (error) =>
          toast.show({ title: t('Could not update the call'), description: error.message, error: true }),
      },
    )
  }

  const [exporting, setExporting] = useState(false)
  const exportCsv = async () => {
    setExporting(true)
    try {
      const blob = await request<Blob>(exportUrl(q, filter), {
        headers: { accept: '*/*' },
        responseType: 'blob',
      }).catch((error: unknown) => {
        /* The toast has always said the status line, not the server's prose. */
        if (error instanceof RepositoryError && error.status) throw new Error(`HTTP ${error.status}`)
        throw error
      })
      const href = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = href
      anchor.download = 'call-logs.csv'
      anchor.click()
      URL.revokeObjectURL(href)
    } catch (error) {
      toast.show({
        title: t('Could not export the call log'),
        description: error instanceof Error ? error.message : String(error),
        error: true,
      })
    } finally {
      setExporting(false)
    }
  }

  const when = (iso: string) => formatDateTime(iso, rtl ? 'ar' : 'en')

  const rows = paged.data?.rows ?? []
  const matched = paged.data?.page.total ?? rows.length
  const matchedIsLowerBound = paged.data?.page.totalIsLowerBound ?? false
  /* DEF-012: over the server's count ceiling the KPI is a lower bound and
   * says so ("5000+") rather than passing the ceiling off as the count. */
  const total = (query: typeof everyCall) => {
    if (!query.data) return '—'
    return `${query.data.page.total}${query.data.page.totalIsLowerBound ? '+' : ''}`
  }

  const kpis = [
    { label: t('Calls logged'), labelEn: 'Calls logged', value: total(everyCall), icon: 'PhoneCall', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    { label: t('Inbound'), labelEn: 'Inbound', value: total(inbound), icon: 'PhoneIncoming', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    { label: t('Outbound'), labelEn: 'Outbound', value: total(outbound), icon: 'PhoneOutgoing', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    {
      label: t('Follow-up required'),
      labelEn: 'Follow-up required',
      value: total(openFollowUps),
      icon: 'CalendarClock',
      tone: 'attention' as const,
    },
  ]

  const statusBadge = (value: string) => (
    <StatusChip tone={CALL_STATUS_TONE[value] ?? 'neutral'}>{t(labelOf(CALL_STATUS_LABEL, value))}</StatusChip>
  )

  const statusCell = (row: CallLogRow) => {
    const options = rowStatusOptions(row)
    if (!canEdit || !row._id || options.length <= 1) return statusBadge(row.status)
    return (
      <Select
        value={row.status}
        onChange={(event) => setRowStatus(row, event.target.value)}
        aria-label={`${t('Status')}: ${row.code}`}
        disabled={update.isPending}
      >
        {options.map((value) => (
          <option key={value} value={value}>
            {t(labelOf(CALL_STATUS_LABEL, value))}
          </option>
        ))}
      </Select>
    )
  }

  const directionBadge = (value: string) => (
    <StatusChip tone="neutral" icon={<Icon name={value === 'outbound' ? 'PhoneOutgoing' : 'PhoneIncoming'} size={12} />}>
      {t(labelOf(CALL_DIRECTION_LABEL, value))}
    </StatusChip>
  )

  const columns: Column<CallLogRow>[] = [
    {
      header: 'Code',
      cell: (r) => (
        <span dir="ltr" translate="no" className="font-mono text-xs">
          {r.code}
        </span>
      ),
    },
    { header: 'Started', cell: (r) => when(r.startedAt) },
    { header: 'Direction', cell: (r) => directionBadge(r.direction) },
    {
      header: 'Phone',
      cell: (r) => (
        <span dir="ltr" translate="no">
          {r.phone}
        </span>
      ),
    },
    { header: 'Customer', cell: (r) => r.customerName || '—' },
    { header: 'Vehicle', cell: (r) => r.vehicleLabel || '—' },
    { header: 'Agent', cell: (r) => r.agentName || '—' },
    { header: 'Disposition', cell: (r) => t(labelOf(CALL_DISPOSITION_LABEL, r.disposition)) },
    {
      header: 'Duration',
      cell: (r) => (
        <span dir="ltr" className="font-mono">
          {formatDuration(r.durationSeconds)}
        </span>
      ),
    },
    { header: 'Status', cell: statusCell },
    {
      header: 'Follow-up due',
      /* A resolved call owes nothing: its date stays, as history. */
      cell: (r) => (
        <span className={r.status === 'resolved' ? 'text-muted' : undefined}>
          {r.followUpDue && r.status === 'resolved' ? `${t('Was due')} ` : ''}
          <span dir="ltr" className="font-mono">
            {r.followUpDue ?? '—'}
          </span>
        </span>
      ),
    },
  ]

  const header = (
    <PageHeader
      title="Call Logs"
      titleEn="Call Logs"
      subtitle="Every call an agent has logged, newest first"
      secondaryActions={
        canExport ? (
          <Button variant="secondary" onClick={() => void exportCsv()} loading={exporting}>
            <Icon name="Download" size={15} />
            {t('Export CSV')}
          </Button>
        ) : null
      }
    />
  )

  let body
  if (paged.isLoading) {
    body = <Loading label={t('Loading call logs…')} />
  } else if (paged.isError) {
    body = (
      <ErrorState
        title={t('Could not load the call log')}
        description={paged.error?.message}
        onRetry={() => void paged.refetch()}
      />
    )
  } else {
    body = (
      <DataTable
        caption="Call Logs"
        columns={columns}
        rows={[...rows]}
        rowKey={(r, i) => r._id ?? r.code ?? String(i)}
        empty={
          <EmptyState
            icon="PhoneCall"
            title={filtered ? t('No calls match these filters') : t('No calls logged yet')}
            description={
              filtered
                ? t('Clear the search or a filter to see more calls.')
                : t('Calls appear here once an agent logs one from the Agent Console.')
            }
          />
        }
        pagination={
          matched > PAGE_SIZE ? { page, pageSize: PAGE_SIZE, total: matched, totalIsLowerBound: matchedIsLowerBound, onPageChange: setPage } : undefined
        }
        mobileCard={(r) => (
          <>
            <MobileCardHeader
              leading={
                <div className="flex items-center gap-2">
                  <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
                    <Icon name={r.direction === 'outbound' ? 'PhoneOutgoing' : 'PhoneIncoming'} size={14} />
                  </span>
                  <div>
                    <p className="text-[13px] font-semibold text-heading">{r.customerName || r.phone}</p>
                    <p className="font-mono text-xs text-muted" dir="ltr" translate="no">
                      {r.code}
                    </p>
                  </div>
                </div>
              }
              trailing={statusBadge(r.status)}
            />
            <MobileCardRow label={t('Started')} value={when(r.startedAt)} />
            <MobileCardRow
              label={t('Phone')}
              value={
                <span dir="ltr" translate="no">
                  {r.phone}
                </span>
              }
            />
            <MobileCardRow label={t('Disposition')} value={t(labelOf(CALL_DISPOSITION_LABEL, r.disposition))} />
            <MobileCardRow label={t('Duration')} value={formatDuration(r.durationSeconds)} />
            <MobileCardRow label={t('Agent')} value={r.agentName || '—'} />
            {r.followUpDue ? <MobileCardRow label={t(r.status === 'resolved' ? 'Follow-up was due' : 'Follow-up due')} value={r.followUpDue} /> : null}
            {canEdit && rowStatusOptions(r).length > 1 ? (
              <MobileCardRow label={t('Status')} value={statusCell(r)} />
            ) : null}
          </>
        )}
      />
    )
  }

  return (
    <div className="flex max-w-[1240px] animate-fade-up flex-col gap-5 motion-reduce:animate-none">
      {header}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <KpiCard key={kpi.label} {...kpi} />
        ))}
      </div>

      <Card className="flex flex-wrap items-center gap-2 p-3">
        <Search
          value={search}
          onChange={setSearch}
          placeholder={t('Search calls...')}
          className="w-full sm:w-[260px]"
          compact
        />
        <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label={t('Status')}>
          <option value="">{t('All statuses')}</option>
          {CALL_LOG_STATUSES.map((value) => (
            <option key={value} value={value}>
              {t(CALL_STATUS_LABEL[value])}
            </option>
          ))}
        </Select>
        <Select value={direction} onChange={(event) => setDirection(event.target.value)} aria-label={t('Direction')}>
          <option value="">{t('All directions')}</option>
          {CALL_DIRECTIONS.map((value) => (
            <option key={value} value={value}>
              {t(CALL_DIRECTION_LABEL[value])}
            </option>
          ))}
        </Select>
        <Select
          value={disposition}
          onChange={(event) => setDisposition(event.target.value)}
          aria-label={t('Disposition')}
        >
          <option value="">{t('All dispositions')}</option>
          {CALL_DISPOSITIONS.map((value) => (
            <option key={value} value={value}>
              {t(CALL_DISPOSITION_LABEL[value])}
            </option>
          ))}
        </Select>
        {user ? (
          <span className="flex items-center gap-2 text-xs text-muted">
            <Toggle on={mine} onToggle={() => setMine(!mine)} label={t('Only my calls')} />
            {t('Only my calls')}
          </span>
        ) : null}
      </Card>

      {body}
    </div>
  )
}
