import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { hrReports, type StaffTime } from '@/data/repository'
import { useTimesheetSummary } from './useHrReports'

/** Productivity (BLK-013). Rendered invented rows and figures from local
 *  constants until BLK-004 bucket C turned it into an honest GAP state, on the
 *  basis that no collection served it.
 *
 *  `timesheets` does: an employee, a work date, a clock in and out, the minutes,
 *  and whether the entry was approved. This screen is that recorded time per
 *  employee, read from `GET /hr/reports/timesheet-summary`.
 *
 *  **Why an endpoint and not a sum here.** Hours per employee across every entry
 *  is a cross-record aggregate and the list caps `pageSize` at 200 — one row per
 *  employee per working day reaches that in a fortnight, so a screen adding up
 *  the page it holds would report a fortnight as the year (§A10). Minutes are
 *  what the server returns; the one division into hours happens here, at the
 *  boundary, the same rule the seed and `timesheets`' own `present()` follow.
 *
 *  **What it does not claim.** No efficiency, utilisation or billable-vs-paid
 *  figure: that needs labour booked against a job with an expected duration, and
 *  no timesheet row references a job. The endpoint says `utilisationTracked:
 *  false` and the screen states it, because an efficiency of 0% would read as
 *  "this workshop wastes every hour" rather than "nothing measures it".
 *
 *  Distinct from `Technician-Leaderboards`, which ranks technicians by jobs
 *  completed and invoiced value. This counts recorded time for all staff and
 *  never money. */
const hoursFrom = (minutes: number): string => (minutes / 60).toFixed(1)

/** Why the figures are absent rather than summed in the browser. */
function TotalsNote() {
  const { t } = usePreferences()
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-salis-blue/[.05] px-4 py-3">
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name="Info" size={16} />
      </span>
      <div className="min-w-0 text-[13px]">
        <p className="font-semibold text-heading">{t('Recorded time is totalled by the server')}</p>
        <p className="mt-0.5 text-muted">
          {t(
            'Hours per employee cover every timesheet entry, so they need a server aggregate this build has no API for:',
          )}{' '}
          <span dir="ltr" translate="no" className="font-mono text-[11px] text-body">hr/reports/timesheet-summary</span>
        </p>
      </div>
    </div>
  )
}

export function ProductivityTracker() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const summary = useTimesheetSummary()

  if (summary.isError) {
    return (
      <Card className="p-6">
        <ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} />
      </Card>
    )
  }

  const columns: Column<StaffTime>[] = [
    { header: 'Employee', cell: (p) => p.name },
    /* `title` is genuinely nullable on the employees row, so this is a null
     * check and not a truthiness one standing in for it. */
    { header: 'Title', cell: (p) => p.title ?? <span className="text-muted">—</span> },
    { header: 'Days Recorded', cell: (p) => p.daysRecorded },
    {
      header: 'Hours',
      cell: (p) => (
        <span className="font-mono text-[13px]" dir="ltr">{hoursFrom(p.minutes)}</span>
      ),
    },
    { header: 'Approved Days', cell: (p) => p.approvedDays },
  ]

  const counted = summary.data?.counted

  const kpis = counted
    ? [
        { label: t('Active Staff'), value: String(counted.activeEmployees), icon: 'Users' },
        {
          label: t('With Recorded Time'),
          value: String(counted.employeesWithRecordedTime),
          icon: 'UserCheck',
        },
        { label: t('Days Recorded'), value: String(counted.daysRecorded), icon: 'CalendarDays' },
        { label: t('Hours Recorded'), value: hoursFrom(counted.minutes), icon: 'Clock', mono: true },
      ]
    : []

  /* Non-zero means time is recorded against staff who are no longer active, so
   * the Hours tile is larger than the column adds up to. Said plainly rather
   * than letting a reader find the discrepancy themselves. */
  const unattributed =
    counted && counted.minutesNotShown > 0 ? (
      <p className="m-0 text-[12.5px] text-muted">
        {t('Some recorded time belongs to staff who are no longer active, so it is counted in the totals above but not in the table below:')}{' '}
        <span dir="ltr" translate="no" className="font-mono text-body">{hoursFrom(counted.minutesNotShown)}</span>{' '}
        {t('hours')}
      </p>
    ) : null

  const utilisationNote = summary.data && !summary.data.utilisationTracked ? (
    <p className="m-0 text-[12.5px] text-muted">
      {t('No efficiency or utilisation figure is shown: no timesheet entry references a job, so billable time against recorded time is not measured anywhere.')}
    </p>
  ) : null

  const table = summary.isLoading ? (
    <Loading />
  ) : !summary.data ? null : (
    <DataTable
      caption="Recorded time per employee"
      columns={columns}
      rows={summary.data.staff}
      rowKey={(p) => p.employeeId}
      /* The table is roster-first: every active employee has a row, so an
       * empty table means there are no active staff at all. */
      empty={<EmptyState icon="Users" title={t('No employees yet')} description={t('No employees have been added yet.')} />}
      mobileCard={(p) => (
        <>
          <MobileCardHeader
            title={p.name}
            trailing={
              <span className="font-mono text-[13px]" dir="ltr">{hoursFrom(p.minutes)}</span>
            }
          />
          {p.title ? <MobileCardRow label={t('Title')} value={p.title} /> : null}
          <MobileCardRow label={t('Days Recorded')} value={String(p.daysRecorded)} />
          <MobileCardRow label={t('Approved Days')} value={String(p.approvedDays)} />
        </>
      )}
    />
  )

  const totals = hrReports === null ? <TotalsNote /> : null

  const body = (
    <>
      {totals}
      {kpis.length > 0 ? (
        <div className={isMobile ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4'}>
          {kpis.map((k) => (
            <KpiCard
              key={k.label}
              label={k.label}
              value={k.value}
              icon={k.icon}
              bg="var(--tint-blue)"
              fg="var(--salis-blue)"
              mono={'mono' in k ? k.mono : undefined}
            />
          ))}
        </div>
      ) : null}
      {unattributed}
      {utilisationNote}
      {table}
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Activity" title={t('Productivity')} subtitle={t('Staff Productivity Tracker')} />
        {body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Activity" title={t('Productivity')} subtitle={t('Staff Productivity Tracker')} />
      {body}
    </div>
  )
}
