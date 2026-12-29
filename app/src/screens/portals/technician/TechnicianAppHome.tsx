import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { StatusChip } from '@/components/ui/StatusChip'
import { DatePill } from '@/components/ui/DatePill'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection } from '@/data/useCollection'
import { portalApi, timeClockApi, type TechnicianParts } from '@/data/repository'
import { isTimedJob, useRunningTimer } from '@/data/running-timer'
import { WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { railIndexFor, type JobRow } from '@/screens/workshop/stages'
import { StageBadge } from '@/screens/workshop/StageBadge'
import { isDone, isStillOpen } from '../portal-data'
import { TIME_CLOCK_KEYS, formatHm, localDate } from './time-clock-parts'
import { assignedFigure, useTechnicianJobSummary } from './technician-job-summary'

/** Stages a technician is working in — the same set `TechnicianPortalMyJobs`
 *  treats as active. A job that is booked, awaiting delivery or closed is
 *  assigned to them but not "in progress". */
const ACTIVE_STAGES = new Set(['inspection', 'estimate', 'repair', 'qc'])
const STAGE_ORDER = ['inspection', 'estimate', 'repair', 'qc'] as const

/** Position on the six-stage workshop rail, as a percentage — the job's own
 *  stage, not an estimate. The same figure the My Jobs Progress column shows. */
const progressOf = (job: JobRow) =>
  Math.round(((railIndexFor(job.stage) + 1) / WORKSHOP_STAGES.length) * 100)

/** The technician's phone home, `TechnicianPortal.dc.html`.
 *
 *  The board greets the technician with their day: four figures (assigned, in
 *  progress, completed, hours logged), an "On Shift" pill, the job they are
 *  on now with its progress bar, the queue behind it, and their pending part
 *  requests. All of it is now live:
 *
 *  - **The four figures are real.** Assigned, in progress and completed come
 *    from the same `jobs` read the My Jobs list makes; hours logged is CC-05's
 *    `GET /time-clock/summary` for the server's work date — the figure this
 *    screen's old comment called impossible is exactly what the time clock
 *    landed, and "Not connected" is now only what a build without the API
 *    shows. The old first KPI, Jobs Today, came from `appointments` and the
 *    board does not draw it; the day's bookings stay on the schedule screen.
 *  - **The On Shift pill** is the live punch: `entry.status` open or on
 *    break, from `GET /time-clock/current`. A build without the clock renders
 *    nothing there rather than a status nobody recorded.
 *  - **The current job** is the one being timed, then the repair-stage job,
 *    then the earliest active one.
 *    Its progress bar is the stage rail, the same arithmetic My Jobs shows.
 *  - **Up Next** is the rest of the queue; **Parts Request** counts the
 *    technician's own requests waiting on the parts counter and links to
 *    them.
 *
 *  This screen was MOCK_ONLY (BLK-004) — every figure hardcoded, the greeting
 *  a name nobody signed in with. The honest-figure rule from that repair
 *  stays: `…` while a read loads, `—` when it fails, never a 0 the
 *  technician would plan their day around.
 *
 *  **Left on the board, with reasons.** The current job's inline checklist
 *  (no per-task source exists on a job card — its work items are the
 *  estimate/invoice lines), and the card-level Photo / Mark Complete buttons:
 *  the stage transition and the evidence live on
 *  `TechnicianPortal.JobDetail`, where the server's segregation-of-duties
 *  check runs. A home-screen button that moved a stage without those checks
 *  would be the shortcut the SOD rule exists to prevent, so the card opens
 *  the job instead. The queue rows' times come from appointments, which the
 *  presented job row does not carry, so the rows show what it does carry.
 *  The notifications gap note stays at the foot: no collection records job
 *  assignments or parts updates yet, and hiding the gap would not close it. */
export function TechnicianAppHome() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const { userName } = useSession()
  const navigate = useNavigate()

  const jobs = useCollection('jobs')
  const rows = (jobs.data ?? []) as readonly JobRow[]

  const timedEntry = useRunningTimer().data?.entry
  const liveClock = timeClockApi !== null
  const current = useQuery({
    queryKey: TIME_CLOCK_KEYS.current,
    queryFn: () => timeClockApi!.current(),
    enabled: liveClock,
    retry: false,
  })
  const workDate = current.data
    ? localDate(current.data.serverNow, current.data.policy.timeZone)
    : undefined
  const todaySummary = useQuery({
    queryKey: TIME_CLOCK_KEYS.summary({ from: workDate, to: workDate }),
    queryFn: () => timeClockApi!.summary({ from: workDate, to: workDate }),
    enabled: liveClock && workDate !== undefined,
    retry: false,
  })
  const parts = useQuery<TechnicianParts>({
    queryKey: ['portal', 'technician', 'parts'],
    queryFn: () => portalApi!.technicianParts(),
    enabled: portalApi !== null,
    retry: false,
  })

  const assigned = rows.filter(isStillOpen)
  const inProgress = assigned.filter((job) => ACTIVE_STAGES.has(job.stage ?? ''))
  const completed = rows.filter(isDone)
  /* "Assigned" is the server's figure (4.3.1): the job cards assigned to this
   * technician that are still open, counted in SQL over every row the
   * technician may see — not over the page of rows the browser is holding. */
  const summary = useTechnicianJobSummary()

  /** The job the board's blue-bordered card holds: the one the timer is on,
   *  whatever its stage, then the one in repair, then the earliest active job
   *  on the rail. */
  const currentJob = useMemo(() => {
    const timed = rows.find((job) => isTimedJob(timedEntry, job))
    if (timed) return timed
    const inRepair = inProgress.find((job) => job.stage === 'repair')
    if (inRepair) return inRepair
    return [...inProgress].sort(
      (a, b) =>
        STAGE_ORDER.indexOf((a.stage ?? '') as (typeof STAGE_ORDER)[number]) -
        STAGE_ORDER.indexOf((b.stage ?? '') as (typeof STAGE_ORDER)[number])
    )[0]
  }, [inProgress, rows, timedEntry])
  const queue = useMemo(
    () =>
      assigned
        .filter((job) => job !== currentJob && !ACTIVE_STAGES.has(job.stage ?? ''))
        .sort((a, b) => (a.id ?? '').localeCompare(b.id ?? '')),
    [assigned, currentJob]
  )
  const pendingParts = parts.data
    ? parts.data.partRequests.filter(
        (r) => r.status === 'requested' || r.status === 'approved'
      ).length
    : undefined

  const jobFigure = (value: number) =>
    jobs.isLoading ? '…' : jobs.isError ? '—' : String(value)
  const hours =
    !liveClock
      ? t('Not connected')
      : todaySummary.isLoading
        ? '…'
        : todaySummary.isError || !todaySummary.data
          ? '—'
          : formatHm(todaySummary.data.totals.workedMinutes)

  const loadError =
    jobs.isError ? (
      <Card>
        <ErrorState
          title={t('Your figures could not be loaded')}
          description={jobs.error?.message}
          onRetry={() => void jobs.refetch()}
        />
      </Card>
    ) : null

  const shiftEntry = current.data?.entry
  const openJob = (job: JobRow) =>
    navigate(`/technician-portal/job-detail?id=${encodeURIComponent(job.id)}`)

  const kpis = [
    { label: 'Assigned', value: assignedFigure(summary) },
    { label: 'In Progress', value: jobFigure(inProgress.length) },
    { label: 'Completed', value: jobFigure(completed.length) },
    { label: 'Hours Today', value: hours },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Home"
        titleEn="Home"
        subtitle={`${t(isMobile ? 'Welcome' : 'Welcome back')}${rtl ? '، ' : ', '}${userName}`}
        compact={isMobile}
      >
        {isMobile ? null : <DatePill />}
      </PageHeader>
      {loadError}

      {/* The board's On Shift pill, from the live punch. A build with no time
          clock renders nothing here — a shift nobody punched is not shown. */}
      {liveClock && !current.isError ? (
        current.isLoading ? null : shiftEntry?.status === 'open' ? (
          <StatusChip tone="done" className="self-start" icon={<Icon name="Clock" size={12} />}>
            {t('On shift')}
          </StatusChip>
        ) : shiftEntry?.status === 'on_break' ? (
          <StatusChip tone="attention" className="self-start" icon={<Icon name="Coffee" size={12} />}>
            {t('On break')}
          </StatusChip>
        ) : (
          <StatusChip tone="neutral" className="self-start">
            {t('Not on shift')}
          </StatusChip>
        )
      ) : null}

      <KpiGrid label="Key figures" className={isMobile ? 'grid-cols-2 gap-3' : 'xl:grid-cols-4'}>
        {kpis.map((k) => (
          <KpiCard
            key={k.label}
            label={t(k.label)}
            labelEn={k.label}
            value={k.value}
            mono={k.label === 'Hours Today'}
          />
        ))}
      </KpiGrid>

      {/* Current Job — the board's blue-bordered card. It opens the job rather
          than acting on it: the stage transition runs on the job card, under the
          server's checks. */}
      {currentJob ? (
        <Card className="flex flex-col gap-3 border border-solid border-salis-blue p-4">
          <div className="flex items-center gap-2.5">
            <span className="flex rounded-lg bg-salis-gradient p-1.5 text-white" aria-hidden>
              <Icon name="Wrench" size={14} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="m-0 text-sm font-bold text-heading">{t('Current Job')}</p>
              <p className="m-0 font-mono text-[11px] text-muted" dir="ltr">
                {currentJob.id}
              </p>
            </div>
            <StageBadge job={currentJob} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <span className="text-[10px] text-muted">{t('Customer')}</span>
              <p className="m-0 mt-0.5 truncate text-[13px] font-semibold text-heading">
                {currentJob.cust}
              </p>
            </div>
            <div className="min-w-0">
              <span className="text-[10px] text-muted">{t('Vehicle')}</span>
              <p className="m-0 mt-0.5 truncate text-[13px] text-body">{currentJob.veh}</p>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted">{t('Progress')}</span>
              <span className="font-mono font-bold text-salis-blue" dir="ltr">
                {progressOf(currentJob)}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={progressOf(currentJob)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t('Progress')}
              className="h-1.5 rounded-sm bg-inset"
            >
              <div
                className="h-full rounded-sm bg-salis-gradient"
                style={{ width: `${progressOf(currentJob)}%` }}
              />
            </div>
          </div>
          <Button size="md" className="w-full" onClick={() => openJob(currentJob)}>
            <Icon name="ArrowRight" size={16} className={rtl ? 'rotate-180' : undefined} />
            <Bilingual en="Open job" inline />
          </Button>
        </Card>
      ) : jobs.isSuccess ? (
        <Card className="p-4">
          <EmptyState icon="Wrench" title={t('No job in progress right now.')} />
        </Card>
      ) : null}

      {queue.length > 0 ? (
        <section aria-label={t('Up Next')} className="flex flex-col gap-2">
          <h2 className="m-0 text-[13px] font-bold text-heading">{t('Up Next')}</h2>
          {queue.map((job) => (
            <button
              key={job.id}
              type="button"
              onClick={() => openJob(job)}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-card p-3.5 text-start font-ui hover:bg-row-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
            >
              <span className="flex flex-shrink-0 rounded-lg bg-blue-tint p-1.5 text-salis-blue" aria-hidden>
                <Icon name="CircleDot" size={14} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-heading">{job.cust}</span>
                <span className="block truncate text-[11px] text-muted">
                  {job.veh} · {t((job.svc ?? '').replace(/_/g, ' '))}
                </span>
              </span>
              <Icon
                name={rtl ? 'ChevronLeft' : 'ChevronRight'}
                size={16}
                className="flex-shrink-0 text-muted"
              />
            </button>
          ))}
        </section>
      ) : null}

      {/* The technician's own requests waiting on the parts counter. */}
      <Card className="flex items-center gap-3 p-3.5">
        <span className="flex rounded-[10px] bg-orange-tint p-2 text-orange-ink" aria-hidden>
          <Icon name="Package" size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-[13px] font-semibold text-heading">{t('Parts Request')}</p>
          <p className="m-0 text-[11px] text-muted">{t('Pending parts requests')}</p>
        </div>
        {portalApi === null ? (
          <span className="font-mono text-sm text-muted" title={t('Not connected')}>
            —
          </span>
        ) : parts.isLoading ? (
          <span className="font-mono text-sm text-muted">…</span>
        ) : parts.isError ? (
          <span className="font-mono text-sm text-muted" title={parts.error?.message}>
            —
          </span>
        ) : (
          <Link
            to="/technician-portal-parts"
            className="inline-flex min-h-11 items-center rounded-full bg-orange-tint px-3 font-mono text-sm font-semibold text-orange-ink no-underline hover:no-underline"
          >
            {pendingParts ?? 0}
            <span className="sr-only">{t('Parts Request')}</span>
          </Link>
        )}
      </Card>

      <Card padded>
        <h2 className="m-0 mb-4 font-display text-base font-bold text-heading desktop:text-xl">{t('Notifications')}</h2>
        <EmptyState
          icon="Bell"
          title={t('Notifications has no data source yet')}
          description={t('Job assignments, parts updates and schedule changes are not recorded by any system this API exposes.')}
        />
      </Card>
    </div>
  )
}
