// Design: project/workshop-flow/TechMyJobs.dc.html
// Design (phone): project/workshop-flow/TechMyJobs.Mobile.dc.html
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { Card } from '@/components/ui/Card'
import { Bilingual } from '@/components/ui/Bilingual'
import { PageHeader } from '@/components/ui/PageHeader'
import { TechnicianRepairPanel } from '../TechnicianRepairPanel'
import { isLive } from '@/data/repository'
import { formatDate } from '@/lib/format'
import { useIsMobile } from '@/lib/useMediaQuery'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { useCollection } from '@/data/useCollection'
import { jobTimerApi } from '@/data/repository'
import { cn } from '@/lib/cn'
import { railIndexFor, type JobRow } from '@/screens/workshop/stages'
import { isDone } from '../portal-data'
import { formatHm, useServerClock } from './time-clock-parts'

type Job = JobRow

/** Stages a technician is working in. A job that is booked, awaiting delivery
 *  or closed is assigned to them but not "active". */
const ACTIVE_STAGES = new Set(['inspection', 'estimate', 'repair', 'qc'])

/** Hands on the vehicle now: the inspection walk-round and the repair itself. */
const NOW_STAGES = new Set(['inspection', 'repair'])
/** Out of the technician's hands until someone else moves it: the customer
 *  deciding on the estimate, or the QC inspector checking the work. */
const WAITING_LABEL: Readonly<Record<string, string>> = {
  estimate: 'Awaiting customer approval',
  qc: 'With quality control',
}

/** Position on the six-stage workshop rail, as a percentage — the job's own
 *  stage, not an estimate. */
const progressOf = (job: Job) => Math.round(((railIndexFor(job.stage) + 1) / WORKSHOP_STAGES.length) * 100)

/** My Jobs — a technician's own work, laid out as the TechMyJobs artboard
 *  («مهامي»): the job in their hands now with its approved work to tick off and
 *  the hand-over to quality control, and beside it the live timer, the jobs
 *  that are next and the jobs waiting on someone else.
 *
 *  `useCollection('jobs')` needs no client-side filter to "my" jobs: the
 *  server's row-level security narrows a `technician`-scoped principal
 *  (`ROLE_META.technician.scope === 'own'`) to the job cards whose
 *  `assigned_tech_id` is theirs before the row ever reaches this screen
 *  (`0002_own_scope_tech.sql`).
 *
 *  The sections are drawn from the card's own stage, nothing inferred:
 *  inspection and repair are Now, check-in is Next, and estimate (the customer
 *  is deciding) and QC (the inspector has it) are Waiting. The first Now job is
 *  the current job; at repair it carries `TechnicianRepairPanel` — the real
 *  approved lines, the timer start, parts and "Mark repair complete" (the move
 *  to QC), which the artboard's task list, parts button and "send to quality
 *  control" are. Pausing needs a reason a supervisor reviews, so the timer card
 *  opens the job-timer screen that owns the reasons; the artboard's inline
 *  pause-reason chips are not drawn. Also left out because nothing carries
 *  them: the bay, the delivery time, the customer-declined warning, the
 *  estimated hours and the "up next" notification line.
 *
 *  This is the technician's one job list. `/technician-app-jobs` and
 *  `/technician-mobile` were retired into it and redirect here; the Active and
 *  Assigned counts and the per-job stage progress are what those offered. */
export function TechnicianPortalMyJobs() {
  const { t, language } = usePreferences()
  const { userName, roleMeta, can } = useSession()
  const isMobile = useIsMobile()
  const { data, isLoading, isError, error, refetch } = useCollection('jobs')
  const jobs = (data ?? []) as readonly JobRow[]
  const timer = useQuery({
    queryKey: ['job-timer', 'current'],
    queryFn: () => jobTimerApi!.current(),
    enabled: jobTimerApi !== null,
  })
  const entry = timer.data?.entry ?? null
  const nowMs = useServerClock(timer.data?.serverNow)
  const timerMinutes = entry ? Math.max(0, Math.floor((nowMs - Date.parse(entry.startedAt)) / 60_000) - entry.pausedMinutes) : 0

  const open = jobs.filter((j) => !isDone(j) && j.st !== 'cancelled')
  const active = jobs.filter((j) => ACTIVE_STAGES.has(j.stage ?? ''))
  const now = open.filter((j) => NOW_STAGES.has(j.stage ?? ''))
  const waiting = open.filter((j) => WAITING_LABEL[j.stage ?? ''])
  const next = open.filter((j) => !NOW_STAGES.has(j.stage ?? '') && !WAITING_LABEL[j.stage ?? ''])
  const done = jobs.filter(isDone)
  const current = now[0] ?? null
  const alsoNow = now.slice(1)
  const mayEdit = can('jobcards', 'e') && isLive

  const counts = [
    { label: 'Active Jobs', value: active.length },
    { label: 'Assigned Jobs', value: jobs.length },
    { label: 'Completed', value: done.length },
  ]

  const today = formatDate(new Date(), language, { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="My Jobs"
        subtitle={`${userName} · ${t(roleMeta.label)} · ${today}`}
        compact={isMobile}
        breadcrumb={isMobile ? undefined : [{ label: 'Technician Portal', to: '/technician-portal' }, { label: 'My jobs' }]}
      />
      {!isError && !isLoading ? (
        <dl className="m-0 flex flex-wrap gap-6" aria-label={t('Key figures')}>
          {counts.map((c) => (
            <div key={c.label} className="flex flex-col-reverse items-start">
              <dt className="text-xs text-muted">{t(c.label)}</dt>
              <dd dir="ltr" className="m-0 font-mono text-2xl font-bold text-heading">
                {c.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {isError ? (
        <Card>
          <ErrorState title={t("Couldn't load this")} description={error?.message} onRetry={() => void refetch()} />
        </Card>
      ) : isLoading ? (
        <Card>
          <Loading label={t('Loading job cards...')} />
        </Card>
      ) : jobs.length === 0 ? (
        <Card>
          <EmptyState
            icon="Clipboard"
            title={t('No jobs assigned')}
            description={t('Work assigned to you shows up here as soon as an advisor hands it to your bay.')}
          />
        </Card>
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-6">
            <section aria-label={t('Current job')} className="flex flex-col gap-3">
              <h2 className="m-0 font-display text-xl font-bold text-heading">
                <Bilingual en="Current job" inline subClassName="text-sm" />
              </h2>
              {current ? (
                <>
                  <JobCardLink job={current} emphasis={current.stage !== 'repair'} extra={null} />
                  {current.stage === 'repair' ? <TechnicianRepairPanel job={current} mayEdit={mayEdit} /> : null}
                </>
              ) : (
                <p className="m-0 rounded-xl border border-dashed border-border p-4 text-sm text-muted">
                  {t('No job is in your hands right now.')}
                </p>
              )}
            </section>
            {alsoNow.length > 0 ? <JobSection title="Also in your hands" jobs={alsoNow} /> : null}
          </div>
          <aside className="flex min-w-0 flex-[1_1_340px] flex-col gap-6">
            {entry ? (
              <Card className="flex flex-col items-center gap-2 p-4" aria-label={t('Time on job')}>
                <span className="text-xs font-semibold text-muted">
                  {t(entry.status === 'paused' ? 'Paused' : 'Running')}
                  {entry.jobCode ? ` · ${entry.jobCode}` : ''}
                </span>
                <span dir="ltr" role="timer" aria-label={t('Time on job')} className="font-mono text-4xl font-semibold text-heading">
                  {formatHm(timerMinutes)}
                </span>
                <Link to="/technician-portal-job-timer" className="inline-flex min-h-11 items-center font-action text-sm font-semibold text-link">
                  {t('Open the job timer')}
                </Link>
              </Card>
            ) : null}
            <JobSection title="Next" jobs={next} />
            <JobSection title="Waiting" jobs={waiting} />
          </aside>
        </div>
      )}
    </div>
  )
}

/** One of the board's three columns: a bilingual heading and its job cards,
 *  or a quiet line when it has none. */
function JobSection({
  title,
  jobs,
  emphasis = false,
  className,
  children,
}: {
  title: string
  jobs: readonly Job[]
  emphasis?: boolean
  className?: string
  /** Extra line under a card's work — the live timer on a Now card. */
  children?: (job: Job) => ReactNode
}) {
  const { t } = usePreferences()
  return (
    <section aria-label={t(title)} className={cn('flex min-w-0 flex-col gap-3', className)}>
      <h2 className="m-0 font-display text-xl font-bold text-heading">
        <Bilingual en={title} inline subClassName="text-sm" />
      </h2>
      {jobs.length === 0 ? (
        <p className="m-0 rounded-xl border border-dashed border-border p-4 text-sm text-muted">
          {t('No jobs here right now.')}
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {jobs.map((job) => (
            <li key={job.id}>
              <JobCardLink job={job} emphasis={emphasis} extra={children?.(job)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** A whole job card as one link to the technician's job screen — a 60 px+
 *  touch target (MASTER §11), never a row the glove has to hit precisely. */
function JobCardLink({ job, emphasis, extra }: { job: Job; emphasis: boolean; extra: ReactNode }) {
  const { t } = usePreferences()
  const waiting = WAITING_LABEL[job.stage ?? '']
  return (
    <Link
      to={`/technician-portal/job-detail?id=${encodeURIComponent(job.id)}`}
      className={cn(
        'flex min-h-[60px] flex-col gap-2 rounded-xl border bg-card p-4 text-body no-underline hover:no-underline',
        'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
        emphasis ? 'border-2 border-salis-blue p-5' : waiting ? 'border-orange-tint-border' : 'border-border',
      )}
    >
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span dir="ltr" className="font-mono text-base font-bold text-heading">
          {job.id}
        </span>
        {waiting ? (
          <StatusChip tone="attention">{t(waiting)}</StatusChip>
        ) : (
          <StatusChip tone={toneOf(job.stage ?? job.st)}>{t((job.st ?? '').replace(/_/g, ' '))}</StatusChip>
        )}
      </span>
      <span className={cn('font-semibold text-heading', emphasis ? 'text-xl' : 'text-base')}>{job.veh}</span>
      <span className="text-sm text-muted">
        {job.cust}
        {job.svc ? ` · ${t(job.svc.replace(/_/g, ' '))}` : ''}
      </span>
      {extra}
      <span className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted">{t('Progress')}</span>
        <Progress pct={progressOf(job)} />
      </span>
      {emphasis ? (
        <span className="inline-flex min-h-14 items-center justify-center gap-2 rounded-lg bg-salis-blue px-5 font-action text-base font-bold text-white">
          {t('Open the job')}
        </span>
      ) : null}
    </Link>
  )
}

/** Position on the six-stage rail as a short bar and its figure. */
function Progress({ pct }: { pct: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className="block h-1.5 w-24 overflow-hidden rounded-full bg-chip">
        <span className="block h-full rounded-full bg-salis-blue" style={{ width: `${pct}%` }} />
      </span>
      <span dir="ltr" className="font-mono text-xs font-semibold text-heading">{`${pct}%`}</span>
    </span>
  )
}
