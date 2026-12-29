import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { REPAIR_PHOTOS, isRepairPhotos } from '@contract'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { PhotoCaptureButton } from '@/components/ui/CameraCapture'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { isLive, jobTimerApi, type JobPauseReasonRow } from '@/data/repository'
import { MAX_PAGE_SIZE, queryKeys, useCollection } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { transitionFailureMessage, type JobWorkLines } from '@/screens/workshop/api'
import { createInspectionFinding, uploadInspectionMedia } from '@/screens/workshop/inspection-api'
import type { JobRow } from '@/screens/workshop/stages'
import { StageBadge } from '@/screens/workshop/StageBadge'
import type { RepairWork } from '../repair-work'
import { errorText, formatHm, useServerClock } from './time-clock-parts'

/** The cards of My jobs (`TechMyJobs.dc.html`): the vehicle in hand, its
 *  timer, its approved work, the hand-over, and the jobs behind it. */

export const jobDetailRoute = (job: JobRow) => `/technician-portal/job-detail?id=${encodeURIComponent(job.id)}`

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'
const PANEL = 'rounded-lg border border-border bg-card'
const OUTLINE_ACTION = cn(
  'inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-border bg-card px-3 font-action text-sm font-semibold text-heading no-underline hover:border-salis-blue hover:no-underline',
  FOCUS_RING,
)

const TIME_ONLY = { hour: 'numeric', minute: '2-digit' } as const
const DAY_AND_TIME = { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' } as const

/** `H:MM:SS`, the board's running figure. */
function formatHms(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  const two = (n: number) => String(n).padStart(2, '0')
  return `${Math.floor(seconds / 3600)}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`
}

/* ---------------------------------------------------------------- vehicle */

export function VehicleCard({
  job,
  declined,
  takeFocus,
}: {
  job: JobRow
  declined: JobWorkLines['declined']
  /** The technician just moved on to this job from the one they sent. */
  takeFocus: boolean
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (takeFocus) heading.current?.focus()
  }, [takeFocus])
  const { t, rtl, language } = usePreferences()
  const promised = job.promisedAt ? new Date(job.promisedAt) : null
  const today = promised?.toDateString() === new Date().toDateString()
  const bay = rtl && job.bayNameAr ? job.bayNameAr : job.bayName
  return (
    <section aria-label={t('Now')} className={cn(PANEL, 'flex flex-col gap-2.5 p-4')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 basis-36 flex-col gap-0.5">
          <h2 ref={heading} tabIndex={-1} className="m-0 font-display text-[17px] font-bold text-heading outline-none">
            {job.veh}
          </h2>
          <p className="m-0 text-[13px] text-muted">
            {job.plate ? (
              <>
                <span dir="ltr" className="font-mono">
                  {job.plate}
                </span>
                {' · '}
              </>
            ) : null}
            <span dir="ltr" className="font-mono">
              {job.id}
            </span>
            {bay ? ` · ${bay}` : ''}
          </p>
          <p className="m-0 text-[13px] text-muted">
            {job.cust}
            {job.svc ? ` · ${t(job.svc.replace(/_/g, ' '))}` : ''}
          </p>
        </div>
        <span className="flex flex-wrap items-center gap-1.5">
          <StageBadge job={job} />
          {promised ? (
            <StatusChip tone="progress">
              {t('Delivery %time').replace('%time', formatDate(promised, language, today ? TIME_ONLY : DAY_AND_TIME))}
            </StatusChip>
          ) : null}
        </span>
      </div>
      {declined.length > 0 ? (
        <div
          role="note"
          className="flex gap-2 rounded-md border border-orange-tint-border bg-orange-tint px-3 py-2.5 text-[13px] font-semibold text-orange-ink"
        >
          <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
          <span>
            {t('Customer declined %work. Do not fit.').replace(
              '%work',
              declined.map((row) => (rtl && row.descriptionAr ? row.descriptionAr : row.description)).join(rtl ? '، ' : ', '),
            )}
          </span>
        </div>
      ) : null}
      <Link to={jobDetailRoute(job)} className={cn(OUTLINE_ACTION, 'flex-none', job.stage !== 'repair' && 'min-h-14')}>
        {t('Open the job')}
      </Link>
    </section>
  )
}

/* ------------------------------------------------------------------ timer */

/** The technician's timer on this job, paused with a reason and resumed here.
 *
 *  The figure is the time on the job: the timers already stopped on it plus
 *  the live one, held still while paused. A pause a supervisor has yet to
 *  approve counts as work until they do, which the card says. */
export function TimerCard({ job, work }: { job: JobRow; work: RepairWork }) {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const { timer, timerHere, timerElsewhere } = work
  const entry = timerHere ? work.entry : null
  const pause = entry?.status === 'paused' ? (timer.data?.activePause ?? null) : null
  const nowMs = useServerClock(timer.data?.serverNow, 1000)
  const mayPunch = can('timeclock', 'c')

  const doPause = useMutation({
    mutationFn: (input: { reasonCode: string; note?: string }) => jobTimerApi!.pause(input),
    onSettled: work.refreshTimer,
  })
  const doResume = useMutation({ mutationFn: () => jobTimerApi!.resume(), onSettled: work.refreshTimer })
  const failure = errorText(doPause.error ?? doResume.error)

  const logged = (work.lines.data?.loggedMinutes ?? 0) * 60_000
  const until = pause ? Date.parse(pause.startedAt) : nowMs
  const live = entry ? Math.max(0, until - Date.parse(entry.startedAt) - entry.pausedMinutes * 60_000) : 0
  const estimated = job.expectedMinutes
    ? ` · ${t('of %time h estimated').replace('%time', formatHm(job.expectedMinutes))}`
    : ''

  let body: ReactNode
  if (jobTimerApi === null) {
    body = <p className="m-0 text-center text-sm text-muted">{t('The job timer needs a live server')}</p>
  } else if (timer.isLoading) {
    body = <Loading inline label="Loading job timer..." />
  } else if (timer.isError) {
    body = <ErrorState title={t("Couldn't load this")} onRetry={() => void timer.refetch()} />
  } else {
    body = (
      <>
        <p className="m-0 text-center text-xs font-semibold text-muted" role="status">
          {entry
            ? t(entry.status === 'paused' ? 'Paused' : 'Running')
            : timerElsewhere
              ? t('Your timer is running on %code').replace('%code', `\u2066${work.entry?.jobCode ?? ''}\u2069`)
              : t('No timer running')}
          {estimated}
        </p>
        <span
          dir="ltr"
          role="timer"
          aria-label={t('Time on job')}
          className={cn(
            'font-mono text-[40px] font-semibold leading-tight',
            pause ? 'text-orange-ink' : entry ? 'text-heading' : 'text-muted',
          )}
        >
          {formatHms(logged + live)}
        </span>
        {pause ? (
          <>
            <p className="m-0 text-center text-[13px] text-muted">
              {t('Paused for')}: {rtl ? pause.reasonLabelAr : pause.reasonLabelEn}
              {pause.status === 'pending' ? ` · ${t('counted as work until a supervisor approves it')}` : ''}
            </p>
            {mayPunch ? (
              <Button variant="blue" className="h-12 px-6" loading={doResume.isPending} onClick={() => doResume.mutate()}>
                <Icon name="Play" size={16} />
                {t('Resume')}
              </Button>
            ) : null}
          </>
        ) : entry && mayPunch ? (
          <PauseReasons busy={doPause.isPending} onPause={(input) => doPause.mutate(input)} />
        ) : !entry && !timerElsewhere && mayPunch ? (
          <Button variant="blue" className="h-12 px-6" loading={work.start.isPending} onClick={() => work.start.mutate()}>
            <Icon name="Play" size={16} />
            {t('Start timer on this job')}
          </Button>
        ) : null}
        {failure ? (
          <p role="alert" className="m-0 text-center text-[13px] font-medium text-orange-ink">
            {failure.message}
          </p>
        ) : null}
        {work.entry ? (
          <Link
            to="/technician-portal-job-timer"
            className={cn('inline-flex min-h-11 items-center font-action text-sm font-semibold text-link', FOCUS_RING)}
          >
            {t('Open the job timer')}
          </Link>
        ) : null}
      </>
    )
  }
  return (
    <section aria-label={t('Job Timer')} className={cn(PANEL, 'flex flex-col items-center gap-2 px-4 py-[18px]')}>
      {body}
    </section>
  )
}

/** The garage's pause reasons as one-tap buttons. A reason the garage wants
 *  explained opens a note first, because the server refuses it without one. */
function PauseReasons({
  busy,
  onPause,
}: {
  busy: boolean
  onPause: (input: { reasonCode: string; note?: string }) => void
}) {
  const { t, rtl } = usePreferences()
  const [explain, setExplain] = useState<JobPauseReasonRow | null>(null)
  const [note, setNote] = useState('')
  const noteId = useId()
  const reasons = useQuery({ queryKey: ['job-timer', 'reasons'], queryFn: () => jobTimerApi!.reasons() })

  if (reasons.isLoading) return <Loading inline label="Loading..." />
  if (reasons.isError) return <ErrorState title={t("Couldn't load this")} onRetry={() => void reasons.refetch()} />
  return (
    <>
      <p className="m-0 text-[13px] text-muted">{t('Pausing? Pick a reason')}</p>
      <div role="group" aria-label={t('Pause reason')} className="flex flex-wrap justify-center gap-1.5">
        {(reasons.data?.reasons ?? []).map((reason) => {
          const on = explain?.code === reason.code
          return (
            <button
              key={reason.code}
              type="button"
              disabled={busy}
              aria-expanded={reason.requiresNote ? on : undefined}
              onClick={() => {
                if (reason.requiresNote) setExplain(on ? null : reason)
                else onPause({ reasonCode: reason.code })
              }}
              className={cn(
                'min-h-11 cursor-pointer rounded-full border px-3.5 font-ui text-[13px] font-semibold disabled:cursor-not-allowed disabled:text-muted',
                FOCUS_RING,
                on ? 'border-salis-blue bg-blue-tint text-blue-ink' : 'border-border bg-card text-heading hover:border-salis-blue',
              )}
            >
              {rtl ? reason.labelAr : reason.labelEn}
            </button>
          )
        })}
      </div>
      {explain ? (
        <form
          className="flex w-full flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (note.trim()) onPause({ reasonCode: explain.code, note: note.trim() })
          }}
        >
          <label htmlFor={noteId} className="text-[13px] font-semibold text-heading">
            {t('Note')}
          </label>
          <Textarea
            id={noteId}
            autoFocus
            rows={2}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <Button type="submit" variant="outline" disabled={!note.trim()} loading={busy}>
            <Icon name="Pause" size={16} />
            {t('Pause')}
          </Button>
        </form>
      ) : null}
    </>
  )
}

/* ------------------------------------------------------------------ tasks */

export function TasksCard({ job, work, mayEdit }: { job: JobRow; work: RepairWork; mayEdit: boolean }) {
  const { t, rtl } = usePreferences()
  const { lines, rows, remaining, toggle } = work
  const done = rows.length - remaining
  return (
    <section aria-label={t('Tasks')} className={cn(PANEL, 'flex flex-col gap-2 p-4')}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 font-display text-base font-bold text-heading">
          <Bilingual en="Tasks" inline subClassName="text-xs font-normal" />
        </h2>
        {rows.length > 0 ? (
          <span dir="ltr" className="font-mono text-sm font-semibold text-heading">
            {done} / {rows.length}
          </span>
        ) : null}
      </div>
      {rows.length > 0 ? (
        <span aria-hidden="true" className="block h-2 overflow-hidden rounded-full bg-chip">
          <span className="block h-full rounded-full bg-salis-blue" style={{ width: `${Math.round((done / rows.length) * 100)}%` }} />
        </span>
      ) : null}
      {lines.isLoading ? (
        <Loading inline label="Loading..." />
      ) : lines.isError ? (
        isLive ? (
          <ErrorState title={t("Couldn't load this")} description={lines.error.message} onRetry={() => void lines.refetch()} />
        ) : (
          <p className="m-0 text-sm text-muted">{lines.error.message}</p>
        )
      ) : rows.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t('No approved lines on this job card.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {rows.map((row) => (
            <li key={row.lineId}>
              <label
                className={cn(
                  'flex min-h-[60px] cursor-pointer items-center gap-3 rounded-[10px] border px-3.5 py-2',
                  'has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-salis-blue dark:has-[:focus-visible]:outline-salis-bright',
                  row.done ? 'border-blue-tint-border bg-blue-tint text-blue-ink' : 'border-border bg-card text-heading',
                )}
              >
                <span className="relative size-[26px] shrink-0">
                  <input
                    type="checkbox"
                    className="peer m-0 block size-full cursor-pointer appearance-none rounded-[6px] border-2 border-muted bg-card outline-none checked:border-salis-blue checked:bg-salis-blue disabled:cursor-not-allowed"
                    checked={row.done}
                    disabled={!mayEdit}
                    onChange={(event) => toggle.mutate({ lineId: row.lineId, done: event.target.checked })}
                  />
                  <Icon
                    name="Check"
                    size={18}
                    className="pointer-events-none absolute inset-0 m-auto hidden text-white peer-checked:block"
                  />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-[15px] font-semibold">
                    {rtl && row.descriptionAr ? row.descriptionAr : row.description}
                  </span>
                  <span className={cn('text-xs font-normal', row.done ? '' : 'text-muted')}>
                    {t(row.kind === 'labour' ? 'Labor' : 'Part')} · <span dir="ltr">× {row.qty}</span>
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-1 flex gap-2">
        {mayEdit ? <PhotoAction jobRef={work.jobRef} /> : null}
        <Link to={`/technician-portal-parts?job=${encodeURIComponent(job.id)}`} className={OUTLINE_ACTION}>
          {t('Request a part')}
        </Link>
      </div>
    </section>
  )
}

/** A photo of the work, kept with the card's other photos. The first one
 *  records the card's "Photos of the work" entry (`REPAIR_PHOTOS`) and the
 *  rest join it, because a photo's bytes are only taken on an entry. */
function PhotoAction({ jobRef }: { jobRef: string }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const findings = useCollection('inspectionFindings', { filter: { jobCardId: jobRef }, pageSize: MAX_PAGE_SIZE })
  const held = (findings.data ?? []).find(isRepairPhotos)

  async function save(file: File) {
    try {
      const target = held ?? (await createInspectionFinding(jobRef, { ...REPAIR_PHOTOS, severity: 'ok' }))
      if (!target._id) throw new Error(t('Something went wrong. Nothing was saved.'))
      await uploadInspectionMedia(target._id, file, 'after')
      toast.show({ title: t('Photo saved'), description: t('It is with the photos on this job card.') })
    } catch (cause) {
      toast.show({
        title: t('Upload failed'),
        description: transitionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      /* Also after a failure: the entry may already be on the card, and a
       * retry that does not know it would record a second one. */
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.all('inspectionFindings') }),
        client.invalidateQueries({ queryKey: queryKeys.all('inspectionMedia') }),
      ])
    }
  }

  return (
    <PhotoButton disabled={!findings.data} onFile={save}>
      {t('Photo')}
    </PhotoButton>
  )
}

function PhotoButton({
  disabled,
  onFile,
  children,
}: {
  disabled: boolean
  onFile: (file: File) => Promise<void>
  children: ReactNode
}) {
  const [saving, setSaving] = useState(false)
  return (
    <PhotoCaptureButton
      label="Photo"
      busy={saving}
      disabled={disabled}
      onFile={async (file) => {
        setSaving(true)
        await onFile(file)
        setSaving(false)
      }}
      className={cn(OUTLINE_ACTION, 'border-solid text-heading')}
    >
      {children}
    </PhotoCaptureButton>
  )
}

/* -------------------------------------------------------------- hand-over */

/** "Done · send to quality check": orange once every task is ticked, and until
 *  then it says how many are left. The technician's own timer on the job is
 *  stopped with it; the server takes no card whose timer is still live. */
export function SendAction({ work, mayEdit }: { work: RepairWork; mayEdit: boolean }) {
  const { t } = usePreferences()
  const { lines, remaining, timerHere, toggle, complete } = work
  const noteId = useId()
  const unread = !lines.data
  /* A tick is drawn before the server has it; the card is sent after. */
  const blocked = unread || remaining > 0 || toggle.isPending
  if (!mayEdit) return null
  const note = unread ? (
      <span className="text-muted">{t(lines.isError ? 'The approved work could not be read.' : 'Loading...')}</span>
    ) : remaining > 0 ? (
      <span className="text-orange-ink">
        {t('Complete all items before handover · %n left').replace('%n', String(remaining))}
      </span>
    ) : timerHere ? (
      <span className="text-muted">{t('Sending stops your timer.')}</span>
    ) : null
  return (
    <BottomActionBar note={note ? <span id={noteId}>{note}</span> : null}>
      <Button
        size="lg"
        className={cn('w-full desktop:w-auto', blocked && 'cursor-not-allowed border border-solid border-border bg-chip text-muted hover:brightness-100 desktop:bg-card')}
        aria-disabled={blocked || undefined}
        aria-describedby={note ? noteId : undefined}
        loading={complete.isPending}
        onClick={() => {
          if (!blocked) complete.mutate({ stopTimer: true })
        }}
      >
        {t('Done · Send to quality check')}
      </Button>
    </BottomActionBar>
  )
}

export interface SentJob {
  job: JobRow
  minutes: number
}

/** What the hand-over leaves behind: the job, and its time against the
 *  estimate. It takes the focus, since the button that had it is gone, and it
 *  stays until the technician goes on (`onNext`, when a job is in hand): the
 *  next job must not appear with its own send button under the same thumb. */
export function SentCard({ sent, onNext }: { sent: SentJob; onNext: (() => void) | null }) {
  const { t } = usePreferences()
  const { canScreen } = useSession()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [sent])
  const { job, minutes } = sent
  const time = job.expectedMinutes
    ? t('Time %time of %estimate estimated')
        .replace('%time', formatHm(minutes))
        .replace('%estimate', formatHm(job.expectedMinutes))
    : t('Time %time').replace('%time', formatHm(minutes))
  return (
    <Card role="status" className="flex flex-col items-center gap-2.5 px-5 py-8 text-center">
      <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-full bg-salis-blue text-white">
        <Icon name="Check" size={28} />
      </span>
      <h2 ref={heading} tabIndex={-1} className="m-0 font-display text-[19px] font-bold text-heading outline-none">
        {t('Sent to quality check')}
      </h2>
      <p className="m-0 text-sm text-muted">
        {job.veh} · <span dir="ltr" className="font-mono">{job.id}</span>
      </p>
      <p className="m-0 text-sm text-muted">{time}</p>
      {canScreen('WorkshopQC') ? (
        <Link to={`/workshop-qc?id=${encodeURIComponent(job.id)}`} className={cn(OUTLINE_ACTION, 'flex-none')}>
          {t('Open quality check')}
        </Link>
      ) : null}
      {onNext ? (
        <Button variant="blue" className="h-12 px-6" onClick={onNext}>
          {t('Go to the next job')}
        </Button>
      ) : null}
    </Card>
  )
}

/* ------------------------------------------------------------- the others */

/** A list of the technician's other jobs, each a touch row that opens it. */
export function JobList({
  title,
  jobs,
  chip,
  empty,
}: {
  title: string
  jobs: readonly JobRow[]
  chip?: (job: JobRow) => ReactNode
  empty?: ReactNode
}) {
  const { t } = usePreferences()
  return (
    <section aria-label={t(title)} className={cn(PANEL, 'flex flex-col px-4 py-2')}>
      <h2 className="mb-1 mt-2 font-display text-[15px] font-bold text-heading">
        <Bilingual en={title} inline subClassName="text-xs font-normal" />
      </h2>
      {jobs.length === 0 ? (
        <div className="flex flex-col gap-0.5 border-t border-border py-2.5">{empty}</div>
      ) : (
        <ul className="m-0 list-none p-0">
          {jobs.map((job) => (
            <li key={job.id} className="border-t border-border">
              <Link
                to={jobDetailRoute(job)}
                className={cn(
                  'flex min-h-[60px] flex-wrap items-center justify-between gap-2 py-2.5 text-body no-underline hover:bg-row-hover hover:no-underline',
                  FOCUS_RING,
                )}
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-semibold text-heading">{job.veh}</span>
                  <span className="text-xs text-muted">
                    <span dir="ltr" className="font-mono">{job.id}</span>
                    {' · '}
                    <span>
                      {job.cust}
                      {job.svc ? ` · ${t(job.svc.replace(/_/g, ' '))}` : ''}
                    </span>
                  </span>
                </span>
                {chip?.(job)}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
