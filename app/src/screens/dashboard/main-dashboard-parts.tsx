import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Icon } from '@/components/ui/Icon'
import { StatusBadge } from '@/components/ui/Badge'
import { formatSar } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { cn } from '@/lib/cn'
import { formatTime } from '@/lib/format'
import { isLive, workshopReports, type RepositoryError, type WorkshopReport } from '@/data/repository'
import { useCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useInvoicesSummary } from '@/screens/accounting/useFinanceReports'
import { netInvoiced } from '@/screens/dashboard-metrics'
import { fromHalalas } from '@/screens/finance/money'
import { useWorkshopTimeZone, workshopToday } from '@/lib/workshopTimeZone'
import { isJobStage, jobBadgeFor, type JobRow } from '@/screens/workshop/stages'
import { useStuckJobs } from '@/screens/workshop/StageBadge'
import { useBayBoard } from '@/screens/workshop-ops/useWorkshopOps'
import { useJobsInStatus, WORKING_STATUSES, WORKSHOP_REPORT_KEY } from '@/screens/dashboard/role-counts'

/** The data behind `Main.dc.html` and `Dashboard.Mobile.dc.html`.
 *
 *  Every figure the board draws as a count is a count over the whole tenant
 *  scope, so it comes from a server aggregate and never from the page of rows
 *  a list read returns (§A10 — `useCollection('jobs')` is page 1 of 25), and the
 *  active cards are asked for by status for the same reason:
 *
 *   - open, in repair, ready, and the six pipeline tiles — `GET /reports/workshop`
 *     `jobs.byStage`, the same aggregate Live Service Tracking reads;
 *   - at the estimate stage — that stage's own count, split by who the cards
 *     wait for (`jobs.atEstimate`), so the tile and the job cards list agree;
 *   - stuck — the rows of `GET /workshop/stuck-jobs`, which Blocked work lists;
 *   - today's revenue — `GET /invoices/summary` for today, `period.netInvoicedHalalas`,
 *     which is the VAT-inclusive invoiced total;
 *   - bays — `GET /workshop/bays/board`, which derives occupancy from the job
 *     cards and says so when a reader cannot see them all.
 *
 *  A build with no API has none of these aggregates. It says so once, in the
 *  same words the operational screens use, and shows a dash rather than a
 *  figure counted from the fixture page. */

/** The six steps the board draws, as the stage machine names them. `invoiced`
 *  and `closed` are past the workshop floor and appear on no tile. */
export const PIPELINE = ['checkin', 'inspection', 'estimate', 'repair', 'qc', 'delivery'] as const

/** Where each pipeline tile goes — the board links each to its stage board.
 *  Repair has no staff screen of its own (see `STAGE_SCREEN`), so it opens the
 *  job cards, which is where a card in repair is worked from. */
const PIPELINE_ROUTE: Readonly<Record<(typeof PIPELINE)[number], string>> = {
  checkin: '/workshop-check-in',
  inspection: '/workshop-inspection',
  estimate: '/workshop-estimate',
  repair: '/job-cards',
  qc: '/workshop-qc',
  delivery: '/workshop-delivery',
}

const FLOOR: readonly string[] = PIPELINE

function stageCount(report: WorkshopReport | undefined, stages: readonly string[]): number | null {
  if (!report) return null
  return report.jobs.byStage.filter((row) => stages.includes(row.stage)).reduce((sum, row) => sum + row.count, 0)
}

export const JOB_CARD_ROUTE = (id: string) => `/job-card-detail?id=${encodeURIComponent(id)}`

export function useMainDashboard() {
  const today = workshopToday(useWorkshopTimeZone())
  const report = useQuery<WorkshopReport, RepositoryError>({
    queryKey: WORKSHOP_REPORT_KEY,
    queryFn: () => workshopReports!.workshop(),
    enabled: workshopReports !== null,
  })
  const stuck = useStuckJobs()
  const revenue = useInvoicesSummary({ from: today, to: today })
  const jobs = useJobsInStatus(WORKING_STATUSES, ACTIVE_ROWS)
  const appointments = useCollection('appointments', {
    filter: { scheduledDate: today },
    sort: 'startMinute:asc',
  })
  const bays = useBayBoard()

  const data = report.data
  return {
    live: isLive,
    report,
    open: stageCount(data, FLOOR),
    inRepair: stageCount(data, ['repair']),
    ready: stageCount(data, ['delivery']),
    atEstimate: stageCount(data, ['estimate']),
    estimateSplit: data?.jobs.atEstimate ?? null,
    stuck: stuck.count,
    stages: PIPELINE.map((stage, index) => ({
      stage,
      label: WORKSHOP_STAGES[index] ?? stage,
      count: stageCount(data, [stage]),
      route: PIPELINE_ROUTE[stage],
      /* The board tints the estimate tile orange: those cards are waiting on
       * the customer, not on the floor. */
      attention: stage === 'estimate',
    })),
    revenue,
    jobs,
    activeJobs: jobs.rows as readonly JobRow[],
    appointments,
    bays,
  }
}

export type MainDashboardData = ReturnType<typeof useMainDashboard>

/** A count, or a dash when the aggregate behind it is not available. */
const figure = (value: number | null | undefined) => (value === null || value === undefined ? '—' : String(value))

const TILE = 'flex min-w-0 flex-col gap-2 rounded-xl border p-6 no-underline'

export function KpiTiles({ data, compact = false }: { data: MainDashboardData; compact?: boolean }) {
  const { t } = usePreferences()
  const { canScreen } = useSession()
  const split = data.estimateSplit
  const revenueValue = !data.live
    ? '—'
    : data.revenue.isLoading
      ? '…'
      : data.revenue.data
        ? formatSar(fromHalalas(netInvoiced(data.revenue.data)))
        : '—'
  const pad = compact ? 'p-4' : 'p-6'
  return (
    <section
      aria-label={t('Key figures')}
      className={cn('grid gap-4', compact ? 'grid-cols-2 gap-3' : 'grid-cols-2 xl:grid-cols-5')}
    >
      <div className={cn(TILE, pad, 'border-border bg-card')}>
        <span className="text-label font-semibold text-heading">{t('Open job cards')}</span>
        <span dir="ltr" className="font-display text-title-xl text-heading">{figure(data.open)}</span>
        {data.inRepair !== null ? (
          <span className="text-caption text-muted">
            <span dir="ltr">{data.inRepair}</span> {t('in repair')}
          </span>
        ) : null}
      </div>
      <Link
        to="/job-cards?stage=estimate"
        className={cn(TILE, pad, 'border-salis-orange/40 bg-tint-orange text-salis-orange-ink')}
      >
        <span className="text-label font-semibold">{t('At the estimate stage')}</span>
        <span dir="ltr" className="font-display text-title-xl">{figure(data.atEstimate)}</span>
        {split ? (
          <span className="flex flex-col gap-0.5 text-caption">
            {(
              [
                [split.notSent, 'Not sent yet'],
                [split.withCustomer, 'Waiting for the customer'],
                [split.withShop, 'Waiting for the shop'],
              ] as const
            ).map(([count, label]) => (
              <span key={label}>
                <span dir="ltr">{count}</span> {t(label)}
              </span>
            ))}
          </span>
        ) : null}
      </Link>
      <div className={cn(TILE, pad, 'border-border bg-card')}>
        <span className="text-label font-semibold text-heading">{t('Ready for delivery')}</span>
        <span dir="ltr" className="font-display text-title-xl text-heading">{figure(data.ready)}</span>
      </div>
      {canScreen('Blocked-Work') ? (
        <Link to="/blocked-work" className={cn(TILE, pad, 'border-salis-orange/40 bg-tint-orange text-salis-orange-ink')}>
          <span className="text-label font-semibold">{t('Stuck jobs')}</span>
          <span dir="ltr" className="font-display text-title-xl">{figure(data.stuck)}</span>
        </Link>
      ) : null}
      <div className={cn(TILE, pad, 'col-span-2 border-border bg-card xl:col-span-1')}>
        <span className="text-label font-semibold text-heading">{t('Today’s revenue (incl. VAT)')}</span>
        <span dir="ltr" className="font-display text-title-xl text-heading">{revenueValue}</span>
        <span className="text-caption text-muted">{t('Net of credit notes')}</span>
        {data.live && data.revenue.isError ? (
          <span className="flex items-center gap-1 text-caption text-salis-orange-ink">
            <Icon name="AlertTriangle" size={14} />
            {t('Could not load revenue')}
          </span>
        ) : null}
      </div>
    </section>
  )
}

/** The note a build with no API shows once, above the figures it cannot fill. */
export function ServerFiguresNote() {
  const { t } = usePreferences()
  return (
    <p className="m-0 flex items-start gap-2 rounded-lg border border-border bg-tint-blue px-4 py-3 text-caption text-body">
      <Icon name="Info" size={16} className="mt-0.5 flex-shrink-0 text-salis-blue" />
      <span>{t('The workshop’s counts, revenue and bays are computed on the workshop’s server, which this build is not connected to.')}</span>
    </p>
  )
}

function PanelTitle({ title, action }: { title: string; action?: ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="m-0 font-display text-title-sm text-heading">{t(title)}</h2>
      {action}
    </div>
  )
}

function PanelLink({ to, label }: { to: string; label: string }) {
  const { t } = usePreferences()
  return (
    <Link to={to} className="inline-flex min-h-11 min-w-11 items-center justify-center text-label font-semibold text-salis-blue">
      {t(label)}
    </Link>
  )
}

export function PipelinePanel({ data, compact = false }: { data: MainDashboardData; compact?: boolean }) {
  const { t } = usePreferences()
  const max = Math.max(1, ...data.stages.map((s) => s.count ?? 0))
  return (
    <section className={cn('flex flex-col gap-4 rounded-xl border border-border bg-card', compact ? 'p-4' : 'p-6')}>
      <PanelTitle title="Workshop pipeline" action={compact ? null : <PanelLink to="/job-cards" label="View all" />} />
      {data.report.isError ? (
        <ErrorState description={data.report.error?.message} onRetry={() => void data.report.refetch()} />
      ) : data.live && data.report.isLoading ? (
        <Loading label={t('Loading the workshop pipeline...')} />
      ) : (
        compact ? (
          /* The phone board draws the six steps as rows — a fixed-width label,
             the bar, the count — rather than the desktop's tiles. */
          <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
            {data.stages.map((stage) => (
              <li key={stage.stage}>
                <Link
                  to={stage.route}
                  className={cn(
                    'flex min-h-11 items-center gap-2.5 no-underline',
                    stage.attention ? 'text-salis-orange-ink' : 'text-heading',
                  )}
                >
                  <span className="w-24 flex-shrink-0 truncate text-[13px] font-semibold">{t(stage.label)}</span>
                  <span aria-hidden className="block h-1.5 flex-1 overflow-hidden rounded-full bg-chip">
                    {stage.count !== null ? (
                      <span
                        className={cn('block h-full rounded-full', stage.attention ? 'bg-salis-orange' : 'bg-salis-blue')}
                        style={{ width: `${Math.round((stage.count / max) * 100)}%` }}
                      />
                    ) : null}
                  </span>
                  <span dir="ltr" className="font-display min-w-6 text-end text-label font-semibold">{figure(stage.count)}</span>
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <ol className="m-0 grid list-none grid-cols-3 gap-3 p-0 xl:grid-cols-6">
            {data.stages.map((stage) => (
              <li key={stage.stage} className="min-w-0">
                <Link
                  to={stage.route}
                  className={cn(
                    'flex h-full flex-col gap-1 rounded-xl border p-4 no-underline',
                    stage.attention
                      ? 'border-salis-orange/40 bg-tint-orange text-salis-orange-ink'
                      : 'border-border bg-inset text-heading',
                  )}
                >
                  <span className="truncate text-label font-semibold">{t(stage.label)}</span>
                  <span dir="ltr" className="font-display text-title-md">{figure(stage.count)}</span>
                  {stage.count !== null ? (
                    <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-chip">
                      <span
                        className={cn('block h-full rounded-full', stage.attention ? 'bg-salis-orange' : 'bg-salis-blue')}
                        style={{ width: `${Math.round((stage.count / max) * 100)}%` }}
                      />
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ol>
        )
      )}
    </section>
  )
}

/** The board's status chip for a job card: the shared badge's words
 *  (`jobBadgeFor`) in the tones the board draws. A card that records no stage
 *  says its board status instead (SAL-08). */
function StageChip({ job }: { job: JobRow }) {
  const { t } = usePreferences()
  const badge = jobBadgeFor(job)
  if (!isJobStage(badge.key)) return <StatusBadge value={badge.key} label={t(badge.label)} />
  const tone =
    badge.key === 'estimate'
      ? 'bg-tint-orange text-salis-orange-ink'
      : badge.key === 'delivery'
        ? 'bg-salis-blue text-white'
        : badge.key === 'checkin'
          ? 'bg-chip text-body'
          : 'bg-tint-blue text-salis-blue'
  return (
    <span className={cn('inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5 text-caption font-semibold', tone)}>
      {t(badge.label)}
    </span>
  )
}

function eta(job: JobRow, language: 'en' | 'ar'): string {
  if (job.etaPaused || !job.etaAt) return '—'
  return formatTime(job.etaAt, language)
}

const ACTIVE_ROWS = 6

export function ActiveJobsPanel({ data, compact = false }: { data: MainDashboardData; compact?: boolean }) {
  const { t, language } = usePreferences()
  const rows = data.activeJobs.slice(0, compact ? 3 : ACTIVE_ROWS)
  const body = data.jobs.isError ? (
    <ErrorState description={data.jobs.error?.message} onRetry={data.jobs.refetch} />
  ) : data.jobs.isLoading ? (
    <Loading label={t('Loading job cards...')} />
  ) : rows.length === 0 ? (
    <EmptyState icon="ClipboardList" title="No active job cards" description="Check a vehicle in to open the first job card." />
  ) : compact ? (
    <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
      {rows.map((job) => (
        <li key={job.id}>
          <Link
            to={JOB_CARD_ROUTE(job.id)}
            className="flex flex-col gap-1 rounded-xl border border-border bg-card p-4 text-body no-underline"
          >
            <span className="flex items-center justify-between gap-2">
              <span dir="ltr" className="font-mono text-id text-heading">{job.id}</span>
              <StageChip job={job} />
            </span>
            <span className="text-[15px] font-semibold text-heading">{job.cust}</span>
            <span className="truncate text-caption text-muted">{job.veh}</span>
          </Link>
        </li>
      ))}
    </ul>
  ) : (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-start text-label">
        <thead>
          <tr className="border-b border-border text-caption text-muted">
            <th scope="col" className="px-6 py-3 text-start font-semibold">{t('Job #')}</th>
            <th scope="col" className="px-6 py-3 text-start font-semibold">{t('Customer · Vehicle')}</th>
            <th scope="col" className="px-6 py-3 text-start font-semibold">{t('Status')}</th>
            <th scope="col" className="px-6 py-3 text-start font-semibold">{t('ETA')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((job) => (
            <tr key={job.id} className="border-b border-border last:border-b-0 hover:bg-row-hover">
              <td className="px-6 py-3">
                <Link to={JOB_CARD_ROUTE(job.id)} dir="ltr" className="-my-3 inline-flex min-h-11 items-center font-mono text-id text-salis-blue">
                  {job.id}
                </Link>
              </td>
              <td className="px-6 py-3">
                <span className="block font-semibold text-heading">{job.cust}</span>
                <span className="block text-caption text-muted">{job.veh}</span>
              </td>
              <td className="px-6 py-3"><StageChip job={job} /></td>
              <td className="px-6 py-3 text-muted" dir="ltr">{eta(job, language)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  return (
    <section
      className={cn(
        'flex min-w-0 flex-col rounded-xl border border-border bg-card',
        compact ? 'gap-3 border-0 bg-transparent' : '',
      )}
    >
      <div className={compact ? '' : 'px-6 pt-6 pb-3'}>
        <PanelTitle title="Active job cards" action={<PanelLink to="/job-cards" label="All" />} />
      </div>
      <div className={compact ? '' : 'pb-3'}>{body}</div>
    </section>
  )
}

export function BaysPanel({ data }: { data: MainDashboardData }) {
  const { t, rtl } = usePreferences()
  const board = data.bays
  const totals = board.data?.totals
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-6">
      <PanelTitle
        title="Bays"
        action={
          totals ? (
            <span className="text-caption text-muted">
              <span dir="ltr">{totals.occupied} / {totals.bays}</span> {t('occupied')}
            </span>
          ) : null
        }
      />
      {!data.live ? null : board.isError ? (
        <ErrorState description={board.error?.message} onRetry={() => void board.refetch()} />
      ) : board.isLoading ? (
        <Loading label={t('Loading bays...')} />
      ) : !board.data || board.data.bays.length === 0 ? (
        <EmptyState icon="Warehouse" title="No service bays yet" description="Add the bays of this workshop to see which car is in each." />
      ) : (
        <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0">
          {board.data.bays.map((bay) => {
            const busy = bay.occupancy === 'occupied'
            return (
              <li
                key={bay.id}
                className={cn(
                  'flex min-w-0 flex-col gap-0.5 rounded-lg p-3',
                  busy ? 'bg-tint-blue text-salis-blue' : 'border border-dashed border-border bg-inset text-muted',
                )}
              >
                <span className="truncate text-caption font-semibold">{rtl && bay.nameAr ? bay.nameAr : bay.name}</span>
                <span className="truncate text-label font-semibold">
                  {bay.job ? bay.job.vehicle ?? bay.job.code : t(BAY_STATE[bay.occupancy])}
                </span>
                <span className="truncate text-caption">{busy ? bay.technician?.name ?? t('Unassigned') : '—'}</span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

const BAY_STATE: Record<string, string> = {
  free: 'Free',
  occupied: 'Occupied',
  blocked: 'Out of service',
  unknown: 'Not visible to you',
}

type Appointment = RowOf<'appointments'>

/** The appointment lifecycle's words, as the contract spells the states. */
const APPT_STATUS: Record<string, string> = {
  confirmed: 'confirmed',
  awaiting: 'awaiting',
  'no-show': 'no show',
  cancelled: 'cancelled',
  completed: 'completed',
}

export function AppointmentsPanel({ data }: { data: MainDashboardData }) {
  const { t } = usePreferences()
  const rows = (data.appointments.data ?? []) as readonly Appointment[]
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-6">
      <PanelTitle title="Today’s appointments" action={<PanelLink to="/appointment-calendar" label="Calendar" />} />
      {data.appointments.isError ? (
        <ErrorState description={data.appointments.error?.message} onRetry={() => void data.appointments.refetch()} />
      ) : data.appointments.isLoading ? (
        <Loading label={t('Loading appointments...')} />
      ) : rows.length === 0 ? (
        <EmptyState icon="Calendar" title="No appointments today" />
      ) : (
        <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 xl:grid-cols-4">
          {rows.map((appt, index) => (
            <li key={appt._id ?? `${appt.time}-${index}`} className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-border p-4">
              <span dir="ltr" className="self-start font-mono text-label font-semibold text-heading">{appt.time}</span>
              <span className="truncate font-semibold text-heading">{appt.cust}</span>
              <span className="truncate text-caption text-muted">
                {appt.veh} · {t(appt.svc)}
              </span>
              <span className="self-start">
                <StatusBadge value={appt.status} label={t(APPT_STATUS[appt.status] ?? appt.status)} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
