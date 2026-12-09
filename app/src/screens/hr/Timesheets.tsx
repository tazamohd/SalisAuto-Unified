import { Link } from 'react-router'
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { Input } from '@/components/ui/Input'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { FilterSheet } from '@/components/shell/FilterSheet'
import { useIsMobile } from '@/lib/useMediaQuery'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { refusalText } from '@/lib/refusal-text'
import { refusalMessage } from '@/screens/accounting/AccountFormModal'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { usePagedCollection, useUpdate, useWholeCollection } from '@/data/useCollection'
import { isLive, type TimesheetRow } from '@/data/repository'
import { KpiCard } from '@/components/ui/KpiCard'
import { technicianClockReport, type TechnicianClockRow } from './api'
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
 *  **The review.** A submitted sheet is approved or rejected; a rejected one
 *  goes back to submitted; an approved sheet is final. Those are the server's
 *  transitions (`TIMESHEET_STATUS_TRANSITIONS`), and the screen offers exactly
 *  them, so a decision the server would refuse is never on the table. The
 *  decision is a write on the `hr` module, so it is offered to the roles that
 *  hold `hr:e` — the owner, an HR officer and the QA account — and to nobody
 *  else: a manager, an accountant and a technician read the sheet and do not
 *  decide it.
 *
 *  **The period.** The rail's figures are the period's, so the list is the
 *  whole period rather than the API's default page of 25 rows: a sheet past
 *  row 25 was on the server and missing from the review. The row count in the
 *  foot line is the server's own total, so it stays right past the read's
 *  page cap.
 *
 *  Provenance: feature-map spec + screenshot, no `.dc.html` — design-system
 *  layout. See `./bits`.
 *
 *  Below 860px the search comes first, the status filter moves into a sheet,
 *  the figures sit two to a row and each record is one card.
 */

const STATUSES: readonly TimesheetRow['status'][] = ['submitted', 'approved', 'rejected']

/** The statuses each status may move to — the server's timesheet lifecycle,
 *  transcribed. `approved` is empty on purpose: an approved sheet is final. */
const DECISIONS: Readonly<Record<TimesheetRow['status'], readonly TimesheetRow['status'][]>> = {
  submitted: ['approved', 'rejected'],
  rejected: ['submitted'],
  approved: [],
}

/** What the button that moves a sheet to that status says. */
const DECISION_LABEL: Readonly<Record<TimesheetRow['status'], string>> = {
  approved: 'Approve',
  rejected: 'Reject',
  submitted: 'Resubmit',
}

/** What the toast says when the sheet lands in that status. */
const DECISION_NOTE: Readonly<Record<TimesheetRow['status'], string>> = {
  approved: 'Timesheet approved',
  rejected: 'Timesheet rejected',
  submitted: 'Timesheet sent back for correction',
}

/** The two HR screens this one links on to. */
const LINKS = [
  { to: '/leave-requests', label: 'Leave Requests' },
  { to: '/payroll-management', label: 'Payroll Management' },
] as const

const LINK_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-center text-sm font-semibold text-body no-underline hover:border-salis-blue hover:no-underline'

export function Timesheets() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const isMobile = useIsMobile()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | TimesheetRow['status']>('all')
  const [busyId, setBusyId] = useState<string | null>(null)

  /* The whole period, not page one: the rail's figures are the period's, and
   * a sheet past row 25 was on the server and missing from the review. */
  const sheets = useWholeCollection('timesheets', { sort: 'workDate:desc' })
  /* The server's own count for the period — read for one row, so it costs
   * nothing and stays right past the whole-list read's page cap. */
  const counted = usePagedCollection('timesheets', { pageSize: 1 })
  const update = useUpdate('timesheets')
  /* The decision is a write on `hr`. A role that may read the sheet but not
   * write it sees no decision control at all. */
  const mayDecide = can('hr', 'e')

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
  /* Awaiting review counts the whole period, not the filtered page: it is the
   * queue a reviewer has to work through, and a filter must not hide it. */
  const pending = rows.filter((r) => r.status === 'submitted').length
  const total = counted.data?.page.total

  const decide = async (row: TimesheetRow, status: TimesheetRow['status']) => {
    const id = row._id
    if (!id) return
    setBusyId(id)
    try {
      await update.mutateAsync({ id, patch: { status } })
      toast.show({ title: t(DECISION_NOTE[status]) })
    } catch (cause) {
      toast.show({
        title: t('Could not update the timesheet'),
        /* hr-timesheets.test.tsx pins the server's own sentence for a refused
         * decision, so this keeps it — through `refusalMessage`, which takes
         * the Arabic half of a bilingual refusal first (live-audit M1). */
        description: refusalMessage(cause, rtl),
        error: true,
      })
    } finally {
      setBusyId(null)
    }
  }

  /** The decision control for one sheet: the buttons the sheet's own status
   *  allows, and nothing else. An approved sheet has none — its hours are
   *  what payroll is prepared from. */
  const decisionCell = (row: TimesheetRow) => {
    const options = DECISIONS[row.status] ?? []
    if (!mayDecide || options.length === 0) return <span className="text-muted">—</span>
    const busy = busyId === row._id
    return (
      <div className="flex flex-wrap gap-2">
        {options.map((next) => (
          <Button
            key={next}
            variant="subtle"
            size="sm"
            disabled={busy}
            onClick={() => void decide(row, next)}
          >
            <Icon
              name={next === 'approved' ? 'CheckCircle' : next === 'rejected' ? 'XCircle' : 'Send'}
              size={13}
              className={next === 'rejected' ? 'text-salis-orange-ink' : 'text-salis-blue-ink'}
            />
            {t(DECISION_LABEL[next])}
          </Button>
        ))}
      </div>
    )
  }

  const timesheetColumns: Column<TimesheetRow>[] = [
    { header: 'Date', cell: (r) => r.workDate, code: true },
    { header: 'Clock in', cell: (r) => r.clockIn ?? '—', code: true },
    { header: 'Clock out', cell: (r) => r.clockOut ?? '—', code: true },
    { header: 'Hours', cell: (r) => r.hours.toFixed(2), code: true },
    { header: 'Status', cell: (r) => <StatusPill value={r.status} /> },
    ...(mayDecide ? [{ header: 'Decision', cell: decisionCell }] : []),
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
                    caption={`${t('Timesheet records for')} ${employee}`}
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
                        {mayDecide ? <div className="pt-2">{decisionCell(r)}</div> : null}
                      </>
                    )}
                  />
                </div>
              ))}
            </div>
          )}
          {/* The server's own count for the period. The rows on screen are the
              * period's too, but the count stays right past the read's page
              * cap, and it is what says the list is complete. */}
          {total !== undefined && total !== shown.length ? (
            <p className="text-xs text-muted">{`${t('Showing the first')} ${shown.length} ${t('of')} ${total} ${t('records')}`}</p>
          ) : null}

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
  const { t, rtl } = usePreferences()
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
          description={refusalText(report.error, t, rtl)}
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
