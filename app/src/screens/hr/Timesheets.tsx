import { Link } from 'react-router'
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { Input } from '@/components/ui/Input'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { FilterSheet } from '@/components/shell/FilterSheet'
import { useIsMobile } from '@/lib/useMediaQuery'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection } from '@/data/useCollection'
import { isLive, type TimesheetRow } from '@/data/repository'
import { technicianClockReport, type TechnicianClockRow } from './api'
import { KpiCard } from '@/components/ui/KpiCard'
import { ConnectApi, StatusPill } from './bits'

/** Timesheets (`Timesheet-Management` and `Timeclock-Payroll`).
 *
 *  Registered under both feature-map names: they list the same `timesheets`
 *  collection — employee, date, clock in/out, worked hours, status — and the
 *  reference screenshots show the same record, so one honest component answers
 *  both rather than two that would drift. Rows are grouped by employee and
 *  filterable by status; worked minutes are the stored integer and `hours` is the
 *  server's decimal presentation, shown as-is (no client arithmetic).
 *
 *  Provenance: feature-map spec + screenshot, no `.dc.html` — design-system
 *  layout. See `./bits`.
 *
 *  Below 860px the search comes first, the status filter moves into a sheet,
 *  the figures sit two to a row and each record is one card.
 */

const STATUSES: readonly TimesheetRow['status'][] = ['submitted', 'approved', 'rejected']

/** The two HR screens this one links on to. */
const LINKS = [
  { to: '/leave-requests', label: 'Leave Requests' },
  { to: '/payroll-management', label: 'Payroll Management' },
] as const

const LINK_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-center text-sm font-semibold text-body no-underline hover:border-salis-blue hover:no-underline'

export function Timesheets() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | TimesheetRow['status']>('all')

  const sheets = useCollection('timesheets', { sort: 'workDate:desc' })
  const rows = (sheets.data ?? []) as readonly TimesheetRow[]

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return rows.filter(
      (r) =>
        (filter === 'all' || r.status === filter) &&
        (!needle || r.employeeName.toLowerCase().includes(needle)),
    )
  }, [rows, filter, q])

  const grouped = useMemo(() => {
    const map = new Map<string, TimesheetRow[]>()
    for (const row of shown) {
      const list = map.get(row.employeeName) ?? []
      list.push(row)
      map.set(row.employeeName, list)
    }
    return [...map.entries()]
  }, [shown])

  // Sum of worked minutes → hours, for the stat rail. Minutes are the stored
  // integer, so this is a count of worked time, not a money figure.
  const totalMinutes = shown.reduce((sum, r) => sum + r.minutes, 0)
  const pending = rows.filter((r) => r.status === 'submitted').length

  const timesheetColumns: Column<TimesheetRow>[] = [
    { header: 'Date', cell: (r) => r.workDate, code: true },
    { header: 'Clock in', cell: (r) => r.clockIn ?? '—', code: true },
    { header: 'Clock out', cell: (r) => r.clockOut ?? '—', code: true },
    { header: 'Hours', cell: (r) => r.hours.toFixed(2), code: true },
    { header: 'Status', cell: (r) => <StatusPill value={r.status} /> },
  ]

  const links = LINKS.map((link) => (
    <Link key={link.to} to={link.to} className={LINK_BUTTON}>
      {t(link.label)}
    </Link>
  ))
  const filterOptions = (['all', ...STATUSES] as const).map((key) => ({
    value: key,
    label: key === 'all' ? t('All') : t(key),
  }))
  // The fixture build and the two server states have nothing to search.
  const searchable = isLive && !sheets.isLoading && !sheets.isError

  return (
    <div className={isMobile ? 'flex min-w-0 flex-col gap-4' : 'flex min-w-0 flex-col gap-6'}>
      {isMobile ? (
        <>
          <MobilePageHeader icon="Clock" title="Timesheets" subtitle="Clock records and worked hours" />
          {searchable ? (
            <>
              <Search value={q} onChange={setQ} label="Search timesheets" placeholder={t('Search employee')} className="w-full" />
              <FilterSheet options={filterOptions} value={filter} onChange={setFilter} />
            </>
          ) : null}
          <div className="grid grid-cols-2 gap-2">{links}</div>
        </>
      ) : (
        <PageHeader secondaryActions={<>{links}</>} title="Timesheets" titleEn="Timesheets" subtitle="Clock records and worked hours" />
      )}

      {!isLive ? (
        <ConnectApi
          icon="Clock"
          title="No timesheets to show"
          description="Timesheets and clock records live on the server, gated on HR. The fixture build has none — connect a live API to see worked hours."
          collection="timesheets"
        />
      ) : sheets.isLoading ? (
        <Loading label="Loading timesheets..." />
      ) : sheets.isError ? (
        <ErrorState description={sheets.error?.message} onRetry={() => void sheets.refetch()} />
      ) : (
        <>
          <div className={isMobile ? 'grid grid-cols-2 gap-2.5 [&>*:last-child]:col-span-2' : 'grid grid-cols-1 gap-2.5 sm:grid-cols-3'}>
            {[
              { icon: 'FileText', value: String(shown.length), label: 'Records shown' },
              { icon: 'Clock', value: (totalMinutes / 60).toFixed(1), label: 'Hours shown' },
              { icon: 'Hourglass', value: String(pending), label: 'Awaiting review' },
            ].map((stat) => (
              <KpiCard key={stat.label} dense={isMobile} icon={stat.icon} value={stat.value} label={t(stat.label)} labelEn={stat.label} />
            ))}
          </div>

          {isMobile ? null : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ChipGroup label={t('Filter by status')}>
                {filterOptions.map((option) => (
                  <Chip key={option.value} label={option.label} selected={filter === option.value} onToggle={() => setFilter(option.value)} />
                ))}
              </ChipGroup>
              <Input
                icon="Search"
                inputSize="sm"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('Search employee')}
                className="w-full sm:w-56"
                aria-label={t('Search timesheets')}
              />
            </div>
          )}

          {grouped.length === 0 ? (
            <Card className="p-4">
              <EmptyState
                icon="Clock"
                title={t('No timesheets here')}
                description={q.trim() || filter !== 'all' ? t('No records match the current search and filter.') : t('No timesheets have been recorded yet.')}
              />
            </Card>
          ) : (
            <div className="flex flex-col gap-3">
              {grouped.map(([employee, records]) => (
                <div key={employee}>
                  <div className="flex items-center gap-2 px-4 py-2.5">
                    <Icon name="User" size={14} className="text-salis-blue" />
                    <span className="text-[13px] font-bold text-heading">{employee}</span>
                    <span className="text-[11px] text-muted">
                      {records.length} {t(records.length === 1 ? 'record' : 'records')}
                    </span>
                  </div>
                  <DataTable
                    caption={`Timesheet records for ${employee}`}
                    columns={timesheetColumns}
                    rows={records}
                    rowKey={(r, i) => r._id ?? `${r.workDate}-${i}`}
                    mobileCard={(r) => (
                      <>
                        <MobileCardHeader
                          leading={
                            <span className="font-mono text-[12px] font-semibold text-heading" dir="ltr">
                              {r.workDate}
                            </span>
                          }
                          trailing={<StatusPill value={r.status} />}
                        />
                        <MobileCardRow
                          label={t('Clock in')}
                          value={<span className="font-mono" dir="ltr">{r.clockIn ?? '—'}</span>}
                        />
                        <MobileCardRow
                          label={t('Clock out')}
                          value={<span className="font-mono" dir="ltr">{r.clockOut ?? '—'}</span>}
                        />
                        <MobileCardRow
                          label={t('Hours')}
                          value={
                            <span className="font-mono font-semibold" dir="ltr">
                              {r.hours.toFixed(2)}
                            </span>
                          }
                        />
                      </>
                    )}
                  />
                </div>
              ))}
            </div>
          )}

          <TechnicianClockSection />
        </>
      )}
    </div>
  )
}

/** Technician punches beside the typed sheets (live audit, HR row: clock-ins
 *  were stored against technicians and never reached any HR view). The server
 *  joins `time_clock_entries` to `employees` through the login both carry
 *  (`GET /hr/reports/technician-clock`); this section only renders what came
 *  back — including the count of punches no employee record could be matched
 *  to, which is HR's cue to link the account in the staff directory. */
function TechnicianClockSection() {
  const { t } = usePreferences()
  const report = useQuery({
    queryKey: ['hr', 'technician-clock'],
    queryFn: technicianClockReport,
    enabled: isLive,
  })

  const clockColumns: Column<TechnicianClockRow>[] = [
    { header: 'Employee', cell: (r) => r.employeeName },
    { header: 'Date', cell: (r) => r.workDate, code: true },
    { header: 'Clock in', cell: (r) => r.clockIn, code: true },
    { header: 'Clock out', cell: (r) => r.clockOut ?? '—', code: true },
    /* Worked minutes are computed at clock-out; a running shift has none yet,
     * and showing 0.00 would read as "worked nothing". */
    { header: 'Hours', cell: (r) => (r.status === 'closed' ? (r.minutes / 60).toFixed(2) : '—'), code: true },
    { header: 'Status', cell: (r) => <StatusPill value={r.status} /> },
  ]

  if (!isLive) return null

  return (
    <section className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center gap-2">
        <Icon name="Timer" size={14} className="text-salis-blue" />
        <h2 className="m-0 text-base font-bold text-heading">{t('Technician clock records')}</h2>
      </div>
      <p className="m-0 text-[12px] text-muted">
        {t('Punches from the technician time clock, matched to the staff directory through the linked login account.')}{' '}
        {report.data ? (
          <>
            {t('Last')} <span dir="ltr">{report.data.windowDays}</span> {t('days')}.
          </>
        ) : null}
      </p>
      {report.isLoading ? (
        <Loading label="Loading clock records..." />
      ) : report.isError ? (
        <ErrorState
          description={report.error instanceof Error ? report.error.message : undefined}
          onRetry={() => void report.refetch()}
        />
      ) : (
        <>
          <DataTable
            caption="Technician clock records"
            columns={clockColumns}
            rows={[...(report.data?.rows ?? [])]}
            rowKey={(r) => r.entryId}
            empty={
              <EmptyState
                icon="Timer"
                title={t('No clock records here')}
                description={t('No linked technician has punched the clock in this window.')}
              />
            }
            mobileCard={(r) => (
              <>
                <MobileCardHeader
                  leading={<span className="text-[13px] font-medium text-body">{r.employeeName}</span>}
                  trailing={<StatusPill value={r.status} />}
                />
                <MobileCardRow label={t('Date')} value={<span className="font-mono" dir="ltr">{r.workDate}</span>} />
                <MobileCardRow label={t('Clock in')} value={<span className="font-mono" dir="ltr">{r.clockIn}</span>} />
                <MobileCardRow
                  label={t('Clock out')}
                  value={<span className="font-mono" dir="ltr">{r.clockOut ?? '—'}</span>}
                />
              </>
            )}
          />
          {report.data && report.data.unlinkedEntries > 0 ? (
            <p className="m-0 text-[12px] text-salis-orange-ink">
              <span dir="ltr">{report.data.unlinkedEntries}</span>{' '}
              {t('punches in this window belong to logins no employee record carries. Link the account on the staff directory to attribute them.')}
            </p>
          ) : null}
        </>
      )}
    </section>
  )
}
