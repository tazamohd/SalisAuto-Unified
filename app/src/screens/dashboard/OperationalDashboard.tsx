import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { PlateTag } from '@/components/ui/PlateTag'
import { AiSuggestionCard } from '@/components/ui/AiSuggestionCard'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, usePagedCollection, type RowOf } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { cn } from '@/lib/cn'
import { useRevenueMetric, useJobStatusCounts } from './kpis'
import { jobStatusFor } from '@/screens/workshop/stages'
import { RoleHeader, SectionTitle } from '@/components/dashboard/DashboardCards'
import { ExpiryAlertsCard } from './ExpiryAlertsCard'

type Job = RowOf<'jobs'>
type Appointment = RowOf<'appointments'>

/** Retained earlier implementation. `Dashboard.tsx` dispatches unrestricted
 *  roles to `MainDashboard.tsx`, which owns the routed desktop/mobile board;
 *  this file is deliberately not routed and remains reference only. */

/** How many active job cards the dashboard lists before «الكل · All». */
const ACTIVE_ROWS = 6

/** Owner / Super Admin / Test — the Workshop Flow "Main" screen
 *  (Main.dc.html, Dashboard.Mobile.dc.html): greeting and date, four KPI
 *  tiles, the pipeline strip, the active job cards beside an aside of
 *  attention cards, and the scheduled appointments.
 *
 *  Every figure is read from a real collection. Where the design draws a
 *  figure this build has no source for, the tile is not drawn rather than
 *  filled in: there is no daily revenue target anywhere in the settings, so
 *  the revenue tile carries no target bar, and the `jobs` list rows carry no
 *  plate or ETA, so the active table shows the columns the rows do carry. */
export function OperationalDashboard() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const { data: jobs = [], isLoading, isError, error, refetch } = useCollection('jobs')
  const { data: parts = [] } = useCollection('parts')
  const { data: estimates = [] } = useCollection('estimates')
  const { data: appointments = [] } = useCollection('appointments')
  const customers = usePagedCollection('customers', { pageSize: 1 })
  const revenue = useRevenueMetric()
  const [suggestionDismissed, setSuggestionDismissed] = useState(false)

  const statusCounts = useJobStatusCounts(jobs)
  /* One definition of "active", shared with the job queue and the job card
   * (SAL-08): the canonical status of every card, from `jobStatusFor`, so the
   * dashboard's figure counts exactly the cards the queue calls active. */
  const active = jobs.filter((job) => {
    const { key } = jobStatusFor(job)
    return key !== 'delivered' && key !== 'cancelled'
  })
  const inProgressCount = statusCounts.find((s) => s.st === 'in_progress')?.count ?? 0
  const awaitingApproval = estimates.filter((e) => e.status === 'sent').length
  const customerCount = customers.data?.page.total
  const inStockParts = parts.filter((p) => p.stock > p.reorder).length
  const lowStock = parts.length - inStockParts

  const primary = can('jobcards', 'c') ? (
    <Button onClick={() => navigate('/workshop-check-in')}>
      <Icon name="Plus" size={18} />
      {t('New check-in')}
    </Button>
  ) : undefined

  if (isError) {
    return (
      <>
        <RoleHeader />
        <Card>
          <ErrorState description={error?.message} onRetry={() => void refetch()} />
        </Card>
      </>
    )
  }

  if (isLoading) {
    return (
      <>
        <RoleHeader />
        <Card>
          <Loading label="Loading dashboard..." />
        </Card>
      </>
    )
  }

  const jobColumns: Column<Job>[] = [
    { header: 'Job #', kind: 'id', cell: (job) => job.id, to: (job) => `/job-detail?id=${job.id}` },
    {
      header: 'Customer · Vehicle',
      cell: (job) => (
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-semibold text-heading">{job.cust}</span>
          <span className="truncate text-xs text-muted">{job.veh}</span>
        </span>
      ),
    },
    { header: 'Service', cell: (job) => t((job.svc ?? '').replace(/_/g, ' ')) },
    { header: 'Status', cell: (job) => <JobStatus job={job} /> },
  ]

  return (
    <>
      <RoleHeader primaryAction={primary} />

      <KpiGrid label="Key figures" className={isMobile ? 'grid-cols-2 gap-3' : undefined}>
        <KpiCard
          label={t('Active Jobs')}
          labelEn="Active Jobs"
          value={String(active.length)}
          context={`${inProgressCount} ${t('in progress')}`}
          to="/job-cards"
        />
        <KpiCard
          label={t('Awaiting customer approval')}
          labelEn="Awaiting customer approval"
          value={String(awaitingApproval)}
          context={t('Estimates sent to the customer')}
          tone={awaitingApproval > 0 ? 'attention' : 'default'}
          to="/approval-inbox"
        />
        <KpiCard
          label={t('Customers')}
          labelEn="Customers"
          value={customerCount !== undefined ? String(customerCount) : '—'}
          to="/customers"
        />
        <KpiCard label={t('Total Revenue')} labelEn="Total Revenue" value={revenue.value} context={revenue.footer} />
      </KpiGrid>

      <Pipeline counts={statusCounts} max={Math.max(1, ...statusCounts.map((s) => s.count))} />

      <div className="flex flex-wrap items-start gap-6">
        <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-3" aria-labelledby="dash-active">
          <div className="flex items-center justify-between gap-3">
            <span id="dash-active">
              <SectionTitle title={t('Active job cards')} titleEn={rtl ? 'Active job cards' : undefined} />
            </span>
            <ViewAll to="/job-cards" />
          </div>
          <DataTable
            caption="Active job cards"
            columns={jobColumns}
            rows={active.slice(0, ACTIVE_ROWS)}
            rowKey={(job) => job.id}
            emptyState={{ title: 'No job cards yet', description: 'Check a vehicle in to open the first job card.' }}
            mobileCard={(job) => (
              <>
                <MobileCardHeader title={job.id} code trailing={<JobStatus job={job} />} />
                <MobileCardRow>{job.cust}</MobileCardRow>
                <MobileCardRow>{job.veh}</MobileCardRow>
              </>
            )}
            onRowClick={(job) => navigate(`/job-detail?id=${job.id}`)}
          />
        </section>

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4" aria-label={t('Needs attention')}>
          {awaitingApproval > 0 && !suggestionDismissed ? (
            <AiSuggestionCard
              action={{ label: 'Review list', onClick: () => navigate('/approval-inbox') }}
              onDismiss={() => setSuggestionDismissed(true)}
            >
              <p className="m-0">
                <span dir="ltr" className="font-mono font-semibold">{awaitingApproval}</span>{' '}
                {t('estimates are waiting on a customer decision. Send a reminder.')}
              </p>
            </AiSuggestionCard>
          ) : null}
          <KpiCard
            label={t('Inventory')}
            labelEn="Inventory"
            value={parts.length > 0 ? `${inStockParts}/${parts.length}` : '—'}
            context={parts.length > 0 ? `${lowStock} ${t('at or below reorder level')}` : undefined}
            tone={lowStock > 0 ? 'attention' : 'default'}
            to="/inventory"
          />
          <ExpiryAlertsCard />
        </aside>
      </div>

      <Appointments rows={appointments} />
    </>
  )
}

/** A job's status as the design's chip: tone by meaning, text translated. The
 *  status is the canonical one (`jobStatusFor`), the same word the job queue
 *  and the job card print for the card. */
function JobStatus({ job }: { job: { st?: string; stage?: string } }) {
  const { t } = usePreferences()
  const { key, label } = jobStatusFor(job)
  return <StatusChip tone={toneOf(key)}>{t(label)}</StatusChip>
}

function ViewAll({ to }: { to: string }) {
  const { t } = usePreferences()
  return (
    <Link
      to={to}
      className="inline-flex min-h-11 items-center gap-1 rounded px-2 text-sm font-semibold text-link no-underline hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
    >
      {t('View All')}
    </Link>
  )
}

/** «مسار الورشة · Workshop pipeline»: one tile per job status the `jobs` rows
 *  carry, with its count and a bar against the busiest status. The design
 *  draws six stages; the list rows report five statuses, not the stage
 *  (`kpis.tsx`), so five are drawn. Each tile opens the job cards list on
 *  that status's tab. On a phone the tiles become stacked rows. */
function Pipeline({ counts, max }: { counts: ReturnType<typeof useJobStatusCounts>; max: number }) {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  return (
    <Card padded={!isMobile} dense={isMobile} className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle title={t('Workshop pipeline')} titleEn={rtl ? 'Workshop pipeline' : undefined} />
        {isMobile ? null : <ViewAll to="/job-cards" />}
      </div>
      <ul
        className={cn(
          'm-0 grid list-none gap-3 p-0',
          isMobile ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-5',
        )}
      >
        {counts.map((stage) => {
          const attention = toneOf(stage.st) === 'attention'
          const pct = Math.round((stage.count / max) * 100)
          return (
            <li key={stage.st} className="min-w-0">
              <Link
                to={`/job-cards?status=${stage.st}`}
                className={cn(
                  'flex min-h-11 rounded-lg border no-underline transition-[filter] duration-200 hover:no-underline hover:brightness-[.96] motion-reduce:transition-none',
                  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                  isMobile ? 'items-center gap-3 px-4 py-2' : 'flex-col gap-1 p-4',
                  attention ? 'border-orange-tint-border bg-orange-tint text-orange-ink' : 'border-border bg-page text-heading',
                )}
              >
                <span className={cn('flex min-w-0 flex-col', isMobile && 'w-28 flex-shrink-0')}>
                  <span className="truncate text-sm font-semibold">{t(stage.label)}</span>
                  {rtl ? (
                    <span lang="en" className="truncate text-xs text-muted">
                      {stage.label}
                    </span>
                  ) : null}
                </span>
                {isMobile ? null : (
                  <span dir="ltr" className="text-start font-mono text-[26px] font-semibold leading-8">
                    {stage.count}
                  </span>
                )}
                <span aria-hidden="true" className={cn('block h-1.5 rounded-full bg-chip', isMobile && 'flex-1')}>
                  <span
                    className={cn('block h-full rounded-full', attention ? 'bg-salis-orange' : 'bg-salis-blue')}
                    style={{ width: `${pct}%` }}
                  />
                </span>
                {isMobile ? (
                  <span dir="ltr" className="w-8 text-end font-mono text-sm font-semibold">
                    {stage.count}
                  </span>
                ) : null}
              </Link>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

/** The appointments the calendar holds, in the design's row form: time in
 *  mono, customer, vehicle and plate, status chip. */
function Appointments({ rows }: { rows: readonly Appointment[] }) {
  const { t, rtl } = usePreferences()
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border px-6 py-4">
        <SectionTitle title={t('Scheduled Appointments')} titleEn={rtl ? 'Scheduled Appointments' : undefined} />
        <Link
          to="/appointment-calendar"
          className="inline-flex min-h-11 items-center rounded px-2 text-sm font-semibold text-link no-underline hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
        >
          {t('Calendar')}
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="m-0 px-6 py-6 text-sm text-muted">{t('No appointments scheduled')}</p>
      ) : (
        <ul className="m-0 grid list-none grid-cols-1 gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
          {rows.slice(0, 8).map((appt, index) => (
            <li key={`${appt.time}-${index}`} className="flex min-w-0 flex-col gap-1 rounded-lg border border-border p-4">
              <span dir="ltr" className="text-start font-mono text-sm font-semibold text-heading">
                {appt.time}
              </span>
              <span className="truncate text-sm font-semibold text-heading">{appt.cust}</span>
              <span className="flex min-w-0 items-center gap-2 text-xs text-muted">
                <span className="truncate">{appt.veh}</span>
                {appt.plate ? <PlateTag plate={appt.plate} /> : null}
              </span>
              <span className="mt-1">
                <StatusChip tone={toneOf(appt.status)}>{t(appt.status)}</StatusChip>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
