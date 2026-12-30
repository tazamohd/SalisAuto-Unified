import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { MobileCard, MobileCardHeader, MobileList } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Icon } from '@/components/ui/Icon'
import { StatusBadge } from '@/components/ui/Badge'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useRecord, queryKeys } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { isTimedJob, useRunningTimer } from '@/data/running-timer'
import { formatDate } from '@/lib/format'
import { formatHm, useServerClock } from './technician/time-clock-parts'
import { sodRuleFor } from '@/data/rbac'
import {
  isRefusal,
  transitionFailureMessage,
  transitionJob,
} from '@/screens/workshop/api'
import { railIndexFor, type JobRow } from '@/screens/workshop/stages'
import { IssuedPartRows, issuedPartsFailure, useIssuedParts } from '@/screens/workshop/issued-parts'
/* ── CC-03: accept, reject or ask for a change on the offer ── */
import { TechnicianAssignmentActions } from '@/screens/workshop/AssignmentOffer'
import { bilingualReason } from '@/lib/refusal-text'
import { TechnicianRepairPanel } from './TechnicianRepairPanel'
/* ── end CC-03 ── */

/** One job, from the technician's side — `TechnicianPortal.JobDetail.dc.html`.
 *
 *  What the design invents, this screen refuses to: the ticking elapsed-time
 *  counter, the photo strip and the per-task time estimates have no backing
 *  collection, so they are absent rather than simulated. The task list is the
 *  job's real stage rail — each workshop stage done, current or ahead — and the
 *  progress figure is derived from the record, not component state.
 *
 *  Stage moves go through `POST /jobs/:id/transition`, never a PATCH: the
 *  server runs the stage machine, re-checks `jobcards:e`, and on the move into
 *  `delivery` reads the audit trail for the segregation-of-duties check. The
 *  two moves a technician meets here are drawn honestly:
 *
 *  - `repair → qc` — the design's "Complete": offered to any role holding
 *    `jobcards:e`.
 *  - `qc → delivery` — passing quality. A technician may not pass their own
 *    QC. The button stays visible and disabled with the rule spelled out,
 *    because a control that silently vanishes teaches nobody why. The role
 *    check (`jobcards:a`, which technician does not hold) and the server's
 *    audit-trail check both stand behind it (§36).
 *
 *  Phone: the same card, the same rail and the same parts — the rail and the
 *  parts as a stack of cards — and the quality move in the action bar at the
 *  foot of the screen.
 */
export function TechnicianPortalJobDetail() {
  const { t, rtl, language } = usePreferences()
  const { role, can } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const [params] = useSearchParams()

  /* Fetched by the id the link carries, under the technician's RLS scope (an
   * unassigned card is a 404, shown as not found) — not found in page 1 of
   * the job list, where a card past row 25 vanished on reload (DEF-002). With
   * no id there is no card, except the demo build's first one (API-043). */
  const requested = params.get('id')
  const jobs = useRecord('jobs', requested, { orFirst: !isLive })
  const job = jobs.data as JobRow | undefined

  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<{ message: string; refused: boolean } | null>(null)

  const mayEdit = can('jobcards', 'e') && isLive
  const mayPassQc = can('jobcards', 'a')
  const sodRule = sodRuleFor('Pass quality check')
  /* A role proxy, and labelled as one (see the SOD note in `data/rbac.ts`): the
   * record-level check runs server-side over the audit trail. This only decides
   * what the screen *says* — the server decides what happens. */
  const sodConflict = role === 'technician'

  async function advance(to: 'delivery', reason: string) {
    if (!job) return
    setSaving(true)
    setFailure(null)
    try {
      await transitionJob(job._id ?? job.id, to, reason)
    } catch (cause) {
      const message = bilingualReason(cause, rtl) ?? transitionFailureMessage(cause, t('The stage could not be changed.'))
      setFailure({ message, refused: isRefusal(cause) })
      toast.show({ title: t('Job Detail'), description: message, error: true })
      setSaving(false)
      return
    }
    await client.invalidateQueries({ queryKey: queryKeys.all('jobs') })
    setSaving(false)
    toast.show({ title: t('Job Detail'), description: job.id })
  }

  if (jobs.isLoading) return <Loading label={t('Loading job card...')} />

  if (jobs.isError) {
    return (
      <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} />
    )
  }

  if (!job) {
    return (
      <Card className="p-6">
        <EmptyState
          icon="FileQuestion"
          title={t(requested ? 'Job card not found' : 'No job card chosen')}
          description={t(
            requested
              ? 'It may have been deleted, or the link is out of date.'
              : 'Open one of your jobs from the home page to work on it.',
          )}
          action={
            <Link to="/technician-portal" className="font-action text-[13px] font-medium">
              {t('Back to Home')}
            </Link>
          }
        />
      </Card>
    )
  }

  const reached = railIndexFor(job.stage)
  const doneCount = reached + 1
  const total = WORKSHOP_STAGES.length

  const atRepair = job.stage === 'repair'
  const atQc = job.stage === 'qc'
  const finished = job.stage === 'delivery' || job.stage === 'invoiced' || job.stage === 'closed'

  /* The record's own stage rail — the task list the design draws — and the
   * parts billed to the job, shared by the wide panels and the phone cards. */
  const stageRail = (
    <>
      <div
        role="progressbar"
        aria-valuenow={doneCount}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label={t('Tasks')}
        className="h-1 rounded-sm bg-inset"
      >
        <div
          className="h-full rounded-sm bg-salis-gradient transition-[width] duration-300"
          style={{ width: `${Math.round((doneCount / total) * 100)}%` }}
        />
      </div>
      <ul className="m-0 flex list-none flex-col p-0">
        {WORKSHOP_STAGES.map((label, index) => {
          const done = index < reached
          const currentStep = index === reached
          return (
            <li
              key={label}
              className="flex items-center gap-2.5 border-b border-border py-2 last:border-b-0"
              aria-current={currentStep ? 'step' : undefined}
            >
              <span
                aria-hidden
                className={
                  done
                    ? 'flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded bg-salis-gradient text-white'
                    : currentStep
                      ? 'flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded border-[1.5px] border-salis-blue bg-inset'
                      : 'flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded border-[1.5px] border-border bg-inset'
                }
              >
                {done ? <Icon name="Check" size={10} strokeWidth={3} /> : null}
              </span>
              {done ? <span className="sr-only">{t('Completed')}</span> : null}
              <span
                className={
                  done
                    ? 'flex-1 text-sm text-muted line-through'
                    : currentStep
                      ? 'flex-1 text-sm font-semibold text-heading'
                      : 'flex-1 text-sm text-body'
                }
              >
                {t(label)}
              </span>
              {currentStep ? (
                <span className="rounded-full bg-tint-blue px-2.5 py-0.5 text-xs font-semibold text-salis-blue">
                  {t('Current')}
                </span>
              ) : null}
            </li>
          )
        })}
      </ul>
    </>
  )

  /* The parts the workshop was issued for this job — the requests the
   * storekeeper handed over. Not the invoice's lines: an invoice line is what
   * was *billed*, and the technician role may not read the invoice at all. A
   * part request carries no price, so there is nothing here to withhold. */
  const partsBody = <IssuedParts jobRef={job._id ?? job.id ?? ''} />

  return (
    <div className="flex animate-fade-up motion-reduce:animate-none flex-col gap-4">
      {/* The floor tablet's navy bar (TechJob.dc.html): back, vehicle and
          card, the finish estimate, and the live timer with its pause. */}
      <header
        className={
          isMobile
            ? 'flex flex-col items-stretch gap-3 rounded-xl bg-salis-navy px-4 py-3 text-white'
            : 'flex flex-wrap items-center justify-between gap-4 rounded-xl bg-salis-navy px-4 py-3 text-white'
        }
      >
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/technician-portal-my-jobs"
            aria-label={t('Back to My Jobs')}
            className="flex size-14 shrink-0 items-center justify-center rounded-lg text-white no-underline hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-salis-bright"
          >
            <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={24} />
          </Link>
          <div className="flex min-w-0 flex-col">
            <h1 className="m-0 flex flex-wrap items-baseline gap-x-2 font-display text-lg font-bold text-white">
              <span className="truncate">{job.veh}</span>
              <span className="font-mono text-base" dir="ltr">
                {job.id}
              </span>
            </h1>
            <span className="flex flex-wrap gap-x-2 text-sm opacity-80">
              <span className="truncate">{job.cust}</span>
              <span>
                {t('Expected done')}
                {': '}
                {job.etaPaused ? t('Paused') : job.etaAt ? formatDate(job.etaAt, language, SHORT_STAMP) : t('No estimate yet')}
              </span>
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <HeaderTimer job={job} />
          <StatusBadge value={job.st} label={t(job.st.replace(/_/g, ' '))} />
        </div>
      </header>

      {/* CC-03: the offer comes before the work. Accept it, reject it with a
          reason (it goes back to the pool), or ask the assigner for a change.
          Absent once answered, and absent for a job that was never offered. */}
      <TechnicianAssignmentActions jobRef={job._id ?? job.id} />

      <CustomerComplaint complaint={job.complaint} reportedIssues={job.reportedIssues} />

      {/* What went wrong, when something did. */}
      {failure ? (
        <Card role="alert" className="flex items-start gap-3 border-salis-orange/40 p-3.5">
          <span className="flex flex-shrink-0 rounded bg-salis-orange/[.12] p-2 text-salis-orange-ink">
            <Icon name={failure.refused ? 'ShieldAlert' : 'CloudOff'} size={16} />
          </span>
          <div className="min-w-0">
            <p className="font-action text-[13px] font-semibold text-heading">
              {t(failure.refused ? 'The server refused this' : "Couldn't save this")}
            </p>
            <p className="mt-0.5 text-xs text-muted">{failure.message}</p>
          </div>
        </Card>
      ) : null}

      {/* Why the button below cannot be pressed, before it is pressed. */}
      {atQc && sodConflict ? (
        <Card className="flex items-start gap-3 border-salis-orange/40 p-3.5">
          <span className="flex flex-shrink-0 rounded bg-salis-orange/[.12] p-2 text-salis-orange-ink">
            <Icon name="AlertTriangle" size={16} />
          </span>
          <div className="min-w-0">
            <p className="font-action text-[13px] font-semibold text-heading">
              {t('Segregation of duties')}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {sodRule
                ? t('%a and %b must not be done by the same person.')
                    .replace('%a', t(sodRule.a))
                    .replace('%b', t(sodRule.b))
                : t('The technician who performed the repair cannot pass its quality check.')}{' '}
              {t('Ask a QC inspector or the branch manager to sign off.')}
            </p>
          </div>
        </Card>
      ) : null}

      {!mayEdit && (atRepair || atQc) ? (
        <ReadOnlyNotice
          message={t(
            'This stage cannot be saved from this build: your role does not hold edit on job cards, or no API is configured.'
          )}
        />
      ) : null}

      {/* The one stage action this job offers right now. At repair that is the
          whole bay: the approved work, the timer, parts, a new finding, and
          the hand-over to quality control (workshop flow, phase 4). */}
      {atRepair ? (
        <TechnicianRepairPanel job={job} mayEdit={mayEdit} />
      ) : atQc ? (
        isMobile ? null : (
          <Button
            size="lg"
            className="min-h-16 w-full text-base"
            disabled={sodConflict || !mayPassQc || !mayEdit || saving}
            onClick={() => void advance('delivery', 'quality check passed')}
          >
            <Icon name="ShieldCheck" size={16} />
            {t(saving ? 'Saving...' : 'Pass Quality Check')}
          </Button>
        )
      ) : finished ? (
        <Card className="flex items-center gap-2.5 p-3.5">
          <Icon name="CheckCircle" size={16} className="flex-shrink-0 text-salis-blue" />
          <p className="text-xs text-muted">
            {t('This job is through quality control. Delivery and invoicing happen at the front desk.')}
          </p>
        </Card>
      ) : job.stage === 'inspection' ? (
        <Card className="flex flex-wrap items-center gap-2.5 p-3.5">
          <Icon name="ClipboardCheck" size={16} className="flex-shrink-0 text-salis-blue" />
          <p className="min-w-0 flex-1 text-xs text-muted">{t('This job is waiting for its inspection.')}</p>
          {can('jobcards', 'e') ? (
            <Link
              to={`/workshop-inspection?id=${encodeURIComponent(job.id)}`}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-salis-blue px-5 font-action text-sm font-semibold text-white no-underline hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
            >
              {t('Continue inspection')}
            </Link>
          ) : null}
        </Card>
      ) : (
        <Card className="flex items-center gap-2.5 p-3.5">
          <Icon name="Clock" size={16} className="flex-shrink-0 text-muted" />
          <p className="text-xs text-muted">
            {t('This job has not reached the repair bay yet — check-in and the estimate are handled at the service desk.')}
          </p>
        </Card>
      )}
      {/* Where the card is on the six-stage rail, and the parts billed to it —
          reference beneath the work, not in its way. On a phone they are a
          stack of cards; on a wide screen, the two panels side by side. */}
      {isMobile ? (
        <MobileList>
          <MobileCard>
            <MobileCardHeader
              leading={
                <div className="flex items-center gap-1.5">
                  <Icon name="ClipboardCheck" size={14} className="text-salis-blue" />
                  <span className="text-[13px] font-bold text-heading">{t('Tasks')}</span>
                </div>
              }
              trailing={
                <span className="font-mono text-[11px] text-muted" dir="ltr">
                  {doneCount}/{total}
                </span>
              }
            />
            {stageRail}
          </MobileCard>
          <MobileCard>
            <MobileCardHeader
              leading={
                <div className="flex items-center gap-1.5">
                  <Icon name="Package" size={14} className="text-salis-blue" />
                  <span className="text-[13px] font-bold text-heading">{t('Parts Used')}</span>
                </div>
              }
            />
            {partsBody}
          </MobileCard>
        </MobileList>
      ) : (
      <div className="flex flex-wrap items-start gap-4">
        {/* Stage checklist — the record's own rail as the design's task list. */}
        <Card className="flex min-w-0 flex-[1_1_320px] flex-col gap-2.5 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Icon name="ClipboardCheck" size={14} className="text-salis-blue" />
              <h2 className="text-[13px] font-bold text-heading">{t('Tasks')}</h2>
            </div>
            <span className="font-mono text-[11px] text-muted" dir="ltr">
              {doneCount}/{total}
            </span>
          </div>
          {stageRail}
        </Card>

        {/* Parts billed to the job — or the honest reason there are none shown. */}
        <Card className="flex min-w-0 flex-[1_1_320px] flex-col gap-2.5 p-4">
          <div className="flex items-center gap-1.5">
            <Icon name="Package" size={14} className="text-salis-blue" />
            <h2 className="text-[13px] font-bold text-heading">{t('Parts Used')}</h2>
          </div>
          {partsBody}
        </Card>

      </div>
      )}

      {/* The one stage action, on a phone in the action bar at the foot of
          the screen. */}
      {isMobile && atQc ? (
        <BottomActionBar>
          <Button
            size="lg"
            className="flex-1"
            disabled={sodConflict || !mayPassQc || !mayEdit || saving}
            onClick={() => void advance('delivery', 'quality check passed')}
          >
            <Icon name="ShieldCheck" size={16} />
            {t(saving ? 'Saving...' : 'Pass Quality Check')}
          </Button>
        </BottomActionBar>
      ) : null}
    </div>
  )
}

/** The parts the workshop was issued for this job — the part requests the
 *  storekeeper issued to the workshop, read from the job card itself.
 *
 *  Not the invoice's lines. An invoice line is what was *billed* — it may
 *  carry a markup and it may sit on another job — while an issued request is
 *  what was handed over. A part request carries no price, so the technician
 *  may read this without reading the invoice. */
function IssuedParts({ jobRef }: { jobRef: string }) {
  const { t } = usePreferences()
  const issued = useIssuedParts(jobRef)

  if (issued.isLoading) return <Loading inline label="Loading parts..." />
  const failure = issuedPartsFailure(issued)
  if (failure) return failure
  if ((issued.data?.rows.length ?? 0) === 0) {
    return (
      <p className="text-xs text-muted">
        {t('Parts appear here once they are issued to this job card.')}
      </p>
    )
  }
  return <IssuedPartRows rows={issued.data?.rows ?? []} />
}

const SHORT_STAMP: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }

/** The customer's own words, from check-in. The two fields often hold the same
 *  text, which is then shown once. */
function CustomerComplaint({ complaint, reportedIssues }: Pick<JobRow, 'complaint' | 'reportedIssues'>) {
  const { t } = usePreferences()
  const said = complaint?.trim() ?? ''
  const also = reportedIssues?.trim() ?? ''
  const main = said || also
  if (!main) return null
  return (
    <Card className="flex flex-col gap-1.5 p-4">
      <h2 className="m-0 flex items-center gap-1.5 text-[13px] font-bold text-heading">
        <Icon name="MessageSquare" size={14} className="text-salis-blue" />
        {t('What the customer reported')}
      </h2>
      <p dir="auto" className="m-0 whitespace-pre-line text-sm text-body">
        {main}
      </p>
      {also && also !== main ? (
        <>
          <h3 className="m-0 mt-1 text-xs font-semibold text-muted">{t('Also reported')}</h3>
          <p dir="auto" className="m-0 whitespace-pre-line text-sm text-body">
            {also}
          </p>
        </>
      ) : null}
    </Card>
  )
}

/** The header's mono timer: the technician's live `GET /job-timer/current`
 *  entry, net of approved pauses, only when it is on this job. Pausing needs a
 *  reason the supervisor reviews, so «Pause» opens the job-timer screen that
 *  owns the reasons rather than pausing blind. No live API, or no timer on
 *  this job: nothing is drawn — never a clock at zero. */
function HeaderTimer({ job }: { job: JobRow }) {
  const { t } = usePreferences()
  const timer = useRunningTimer()
  const nowMs = useServerClock(timer.data?.serverNow)
  const entry = timer.data?.entry ?? null
  if (!entry || !isTimedJob(entry, job)) return null
  const net = Math.max(0, Math.floor((nowMs - Date.parse(entry.startedAt)) / 60_000) - entry.pausedMinutes)
  const paused = entry.status === 'paused'
  return (
    <>
      <span className="flex flex-col items-end">
        <span dir="ltr" className="font-mono text-2xl font-bold" role="timer">
          {formatHm(net)}
        </span>
        <span className="text-xs opacity-80">{t(paused ? 'Paused' : 'Running')}</span>
      </span>
      <Link
        to="/technician-portal-job-timer"
        className="inline-flex min-h-14 items-center justify-center gap-2 rounded-lg border border-white/40 px-5 font-action text-base font-semibold text-white no-underline hover:no-underline"
      >
        <Icon name={paused ? 'Play' : 'Pause'} size={18} />
        {t(paused ? 'Resume' : 'Pause')}
      </Link>
    </>
  )
}
