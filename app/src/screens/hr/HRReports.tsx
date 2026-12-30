import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { usePagedCollection, useWholeCollection } from '@/data/useCollection'
import type { PayrollRunRow } from '@/data/repository'
import { Pay, StatusPill } from './bits'
import { useTimesheetSummary } from './useHrReports'

/** HR Reports (`HRReports`, `/hr-reports`) - the reports HR owns.
 *
 *  Audit RH4: a role holding `reports:v` found a library of finance reports
 *  and nothing of its own, so HR was told no report was available while its
 *  own figures opened by typing the address. This is that screen - the
 *  headcount and the payroll report the build plan called for, beside the
 *  recorded time the server already totals.
 *
 *  **Every figure here is the server's.** The headcount is the employees
 *  collection's own `page.total` - the count over every row, not over the
 *  page on screen. The payroll figures are the run row's totals: the frozen
 *  totals of a posted run, and - because the collection's read hook sums a
 *  draft's live lines - the lines' own totals for a draft not yet posted.
 *  Both are redaction-aware: a role the salary rule hides pay from sees the
 *  em dash, never a zero. The recorded time is
 *  `GET /hr/reports/timesheet-summary`, because hours per employee across
 *  every timesheet entry is a cross-record aggregate the list cannot answer
 *  (§A10) - the per-employee table lives on the Productivity Tracker, which
 *  reads the same answer.
 *
 *  Provenance: no `.dc.html` design exists for this screen - it is a new
 *  capability rather than a port - so it is built to the design system, like
 *  the feature-map screens beside it.
 */

/** Minutes as hours, at the boundary - the server stores minutes. */
const hoursFrom = (minutes: number): string => (minutes / 60).toFixed(1)

export function HRReports() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  /* The headcount, one status at a time, each the server's own total. */
  const headcount = usePagedCollection('employees', { pageSize: 1 })
  const active = usePagedCollection('employees', { pageSize: 1, filter: { status: 'active' } })
  const onLeave = usePagedCollection('employees', { pageSize: 1, filter: { status: 'on_leave' } })
  const terminated = usePagedCollection('employees', { pageSize: 1, filter: { status: 'terminated' } })

  /* Every payroll run, not the first page: a report of the runs that shows
   * twenty-five of them is a page, not a report. */
  const runs = useWholeCollection('payrollRuns', { sort: 'period:desc' })
  const runRows = (runs.data ?? []) as readonly PayrollRunRow[]

  const summary = useTimesheetSummary()

  const headcountFailed = [headcount, active, onLeave, terminated].some((read) => read.isError)
  const headcountLoading = [headcount, active, onLeave, terminated].some((read) => read.isLoading)
  const headcountError = [headcount, active, onLeave, terminated].find((read) => read.isError)?.error

  const total = (read: typeof headcount): string =>
    read.isError ? '—' : read.data ? read.data.page.total.toLocaleString('en-US') : '…'

  const runColumns: Column<PayrollRunRow>[] = [
    {
      header: 'Period',
      cell: (run) => (
        <span className="font-mono text-[13px] font-bold text-heading" dir="ltr">
          {run.period}
        </span>
      ),
    },
    { header: 'Status', cell: (run) => <StatusPill value={run.status} /> },
    {
      header: 'Gross',
      align: 'end',
      cell: (run) => <Pay halalas={run.grossPayHalalas} />,
    },
    {
      header: 'Net pay',
      align: 'end',
      cell: (run) => (
        <span className="font-bold">
          <Pay halalas={run.netPayHalalas} />
        </span>
      ),
    },
  ]

  const counted = summary.data?.counted

  return (
    <div className="flex max-w-[1100px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader
        title="HR Reports"
        titleEn="HR Reports"
        subtitle="Headcount, payroll and recorded time"
      />

      {/* The headcount: four server counts, one per question. */}
      <section aria-label={t('Headcount')} className="flex flex-col gap-3">
        {headcountFailed ? (
          <Card className="p-4">
            <ErrorState description={headcountError?.message} onRetry={() => void headcount.refetch()} />
          </Card>
        ) : headcountLoading ? (
          <Loading label={t('Loading the headcount...')} />
        ) : (
          <KpiGrid label={t('Headcount')} className={isMobile ? 'grid-cols-2 gap-3' : 'grid-cols-4 gap-4'}>
            <KpiCard icon="Users" label={t('Headcount')} labelEn="Headcount" value={total(headcount)} />
            <KpiCard icon="UserCheck" label={t('Active')} labelEn="Active" value={total(active)} />
            <KpiCard icon="CalendarClock" label={t('On leave')} labelEn="On leave" value={total(onLeave)} />
            <KpiCard icon="UserMinus" label={t('Terminated')} labelEn="Terminated" value={total(terminated)} />
          </KpiGrid>
        )}
      </section>

      {/* The payroll: the runs, with the totals the server holds for each. */}
      <section aria-label={t('Payroll runs')} className="flex flex-col gap-3">
        <h2 className="m-0 font-display text-lg font-black text-heading">{t('Payroll runs')}</h2>
        {runs.isLoading ? (
          <Loading label={t('Loading payroll runs...')} />
        ) : runs.isError ? (
          <Card className="p-4">
            <ErrorState description={runs.error?.message} onRetry={() => void runs.refetch()} />
          </Card>
        ) : (
          <DataTable
            caption="Payroll runs and their totals"
            columns={runColumns}
            rows={[...runRows]}
            rowKey={(run, index) => run._id ?? `${run.period}-${index}`}
            empty={
              <EmptyState
                icon="CreditCard"
                title={t('No payroll runs yet')}
                description={t('A payroll run appears here once the month is drafted.')}
              />
            }
            mobileCard={(run) => (
              <>
                <MobileCardHeader
                  title={run.period}
                  trailing={<StatusPill value={run.status} />}
                />
                <MobileCardRow label={t('Gross')}>
                  <Pay halalas={run.grossPayHalalas} />
                </MobileCardRow>
                <MobileCardRow label={t('Net pay')}>
                  <Pay halalas={run.netPayHalalas} />
                </MobileCardRow>
              </>
            )}
          />
        )}
      </section>

      {/* The recorded time, as the server totals it. */}
      <section aria-label={t('Recorded time')} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 font-display text-lg font-black text-heading">{t('Recorded time')}</h2>
          <Link
            to="/productivity-tracker"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-salis-blue no-underline hover:underline"
          >
            <Icon name="ArrowRight" size={13} />
            {t('Open the productivity report')}
          </Link>
        </div>
        {summary.isError ? (
          <Card className="p-4">
            <ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} />
          </Card>
        ) : summary.isLoading ? (
          <Loading label={t('Loading recorded time...')} />
        ) : counted ? (
          <KpiGrid label={t('Recorded time')} className={isMobile ? 'grid-cols-2 gap-3' : 'grid-cols-4 gap-4'}>
            <KpiCard
              icon="Users"
              label={t('Active Staff')}
              labelEn="Active Staff"
              value={String(counted.activeEmployees)}
            />
            <KpiCard
              icon="UserCheck"
              label={t('With Recorded Time')}
              labelEn="With Recorded Time"
              value={String(counted.employeesWithRecordedTime)}
            />
            <KpiCard
              icon="CalendarDays"
              label={t('Days Recorded')}
              labelEn="Days Recorded"
              value={String(counted.daysRecorded)}
            />
            <KpiCard
              icon="Clock"
              label={t('Hours Recorded')}
              labelEn="Hours Recorded"
              value={hoursFrom(counted.minutes)}
              mono
            />
          </KpiGrid>
        ) : null}
      </section>
    </div>
  )
}
