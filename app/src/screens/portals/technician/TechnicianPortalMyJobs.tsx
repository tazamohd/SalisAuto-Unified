// Design: project/workshop-flow/TechMyJobs.dc.html
import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { StatusChip } from '@/components/ui/StatusChip'
import { Card } from '@/components/ui/Card'
import { BoardPage } from '@/components/shell/BoardPage'
import { isLive, jobTimerApi } from '@/data/repository'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { formatDualDate } from '@/lib/format'
import { useIsMobile } from '@/lib/useMediaQuery'
import type { JobRow } from '@/screens/workshop/stages'
import { isDone } from '../portal-data'
import { useRepairWork } from '../repair-work'
import { assignedFigure, useTechnicianJobSummary } from './technician-job-summary'
import { JobList, SendAction, SentCard, TasksCard, TimerCard, VehicleCard, type SentJob } from './my-jobs-parts'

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

/** My Jobs — the technician's own work, laid out as the workshop floor's
 *  «مهامي» board (`TechMyJobs.dc.html`): the vehicle in hand, the timer on it,
 *  its approved work ticked off, the hand-over to quality control, and what
 *  comes next.
 *
 *  `useCollection('jobs')` needs no client-side filter to "my" jobs: the
 *  server's row-level security narrows a `technician`-scoped principal
 *  (`ROLE_META.technician.scope === 'own'`) to the job cards whose
 *  `assigned_tech_id` is theirs before the row ever reaches this screen
 *  (`0002_own_scope_tech.sql`).
 *
 *  Which job is where comes from the card's own stage, nothing inferred:
 *  inspection and repair are in the technician's hands, estimate (the customer
 *  is deciding) and QC (the inspector has it) wait on somebody else, and the
 *  rest are up next. The board draws one job; a technician with several sees
 *  the others behind it, and the one their timer is on is always the one in
 *  hand.
 *
 *  This is the technician's one job list. `/technician-app-jobs` and
 *  `/technician-mobile` were retired into it and redirect here; the counts at
 *  the end are what those offered. */
export function TechnicianPortalMyJobs() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const { userName } = useSession()
  const [sent, setSent] = useState<SentJob | null>(null)
  const [movedOn, setMovedOn] = useState(false)
  /* RLS (`r_own`) narrows this to the caller's jobs; the page ceiling keeps
   * open jobs from being pushed off a 25-row default page by finished ones. */
  const { data, isLoading, isError, error, refetch } = useCollection('jobs', { pageSize: MAX_PAGE_SIZE })
  const jobs = (data ?? []) as readonly JobRow[]
  const timer = useQuery({
    queryKey: ['job-timer', 'current'],
    queryFn: () => jobTimerApi!.current(),
    enabled: jobTimerApi !== null,
  })
  const entry = timer.data?.entry ?? null
  const today = formatDualDate(new Date())

  const open = jobs.filter((j) => !isDone(j) && j.st !== 'cancelled')
  const inHand = open.filter((j) => NOW_STAGES.has(j.stage ?? ''))
  const waiting = open.filter((j) => WAITING_LABEL[j.stage ?? ''])
  const upcoming = open.filter((j) => !NOW_STAGES.has(j.stage ?? '') && !WAITING_LABEL[j.stage ?? ''])

  const focus =
    inHand.find((job) => entry !== null && (entry.jobCardId === job._id || entry.jobCode === job.id)) ??
    inHand.find((job) => job.stage === 'repair') ??
    inHand[0] ??
    null

  /* The sent job may still read as in hand until the list is read again. */
  const behind = sent ? inHand.filter((job) => job.id !== sent.job.id) : inHand.filter((job) => job !== focus)
  const queue = (
    <>
      <JobList
        title="Up next"
        jobs={[...behind, ...upcoming]}
        chip={(job) =>
          NOW_STAGES.has(job.stage ?? '') ? <StatusChip tone="progress">{t('Also in hand')}</StatusChip> : null
        }
        empty={
          <>
            <span className="text-sm font-semibold text-heading">{t('No other jobs assigned')}</span>
            <span className="text-xs text-muted">{t('A job shows up here as soon as it is assigned to you.')}</span>
          </>
        }
      />
      {waiting.length > 0 ? (
        <JobList
          title="Waiting"
          jobs={waiting}
          chip={(job) => <StatusChip tone="attention">{t(WAITING_LABEL[job.stage ?? ''] ?? '')}</StatusChip>}
        />
      ) : null}
    </>
  )

  return (
    <BoardPage
      crumbs={[{ label: 'Technicians & bays', to: '/service-bay-dashboard' }]}
      title="My jobs"
      subtitle={isMobile || !today ? userName : `${userName} · ${rtl ? today.hijri : today.gregorian}`}
      backTo="/service-bay-dashboard"
      ownsChrome={false}
    >
      {isError ? (
        <Card>
          <ErrorState title={t("Couldn't load this")} description={error?.message} onRetry={() => void refetch()} />
        </Card>
      ) : isLoading ? (
        <Card>
          <Loading label="Loading job cards..." />
        </Card>
      ) : (
        <div className="flex flex-col gap-3 pb-6 desktop:gap-6 desktop:pb-0">
          {sent ? (
            <>
              <SentCard
                sent={sent}
                onNext={
                  behind.length > 0
                    ? () => {
                        setSent(null)
                        setMovedOn(true)
                      }
                    : null
                }
              />
              {queue}
            </>
          ) : jobs.length === 0 ? (
            <Card>
              <EmptyState
                icon="Clipboard"
                title={t('No jobs assigned')}
                description={t('Work assigned to you shows up here as soon as an advisor hands it to your bay.')}
              />
            </Card>
          ) : focus ? (
            <JobInHand
              key={focus._id ?? focus.id}
              job={focus}
              queue={queue}
              takeFocus={movedOn}
              onSent={(minutes) => setSent({ job: focus, minutes })}
            />
          ) : (
            <div className="grid grid-cols-1 items-start gap-3 desktop:grid-cols-2 desktop:gap-6">{queue}</div>
          )}
          {jobs.length > 0 ? <Counts jobs={jobs} /> : null}
        </div>
      )}
    </BoardPage>
  )
}

/** The job in hand and everything the board draws for it. A phone reads the
 *  timer before the tasks; a desk has it in the column beside them. */
function JobInHand({
  job,
  queue,
  takeFocus,
  onSent,
}: {
  job: JobRow
  queue: ReactNode
  takeFocus: boolean
  onSent: (minutes: number) => void
}) {
  const isMobile = useIsMobile()
  const { can } = useSession()
  const mayEdit = can('jobcards', 'e') && isLive
  const work = useRepairWork(job, mayEdit, onSent)
  const repairing = job.stage === 'repair'

  const vehicle = <VehicleCard job={job} declined={work.lines.data?.declined ?? []} takeFocus={takeFocus} />
  const timer = <TimerCard job={job} work={work} />
  const tasks = repairing ? <TasksCard job={job} work={work} mayEdit={mayEdit} /> : null
  const send = repairing ? <SendAction work={work} mayEdit={mayEdit} /> : null

  if (isMobile) {
    return (
      <>
        {vehicle}
        {timer}
        {tasks}
        {queue}
        {send}
      </>
    )
  }
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">
        {vehicle}
        {tasks}
        {send}
      </div>
      <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-4">
        {timer}
        {queue}
      </div>
    </div>
  )
}

/** The three totals the retired job lists showed, as a quiet line.
 *
 *  "Assigned" is the server's figure (4.3.1), the same one every technician
 *  board shows. The two beside it are this board's own rows. */
function Counts({ jobs }: { jobs: readonly JobRow[] }) {
  const { t } = usePreferences()
  const summary = useTechnicianJobSummary()
  const counts = [
    { label: 'Active Jobs', value: jobs.filter((j) => ACTIVE_STAGES.has(j.stage ?? '')).length },
    { label: 'Assigned Jobs', value: assignedFigure(summary) },
    { label: 'Completed', value: jobs.filter(isDone).length },
  ]
  return (
    <dl className="m-0 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted" aria-label={t('Key figures')}>
      {counts.map((c) => (
        <div key={c.label} className="flex items-baseline gap-1.5">
          <dt>{t(c.label)}</dt>
          <dd dir="ltr" className="m-0 font-mono font-semibold text-heading">
            {c.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
