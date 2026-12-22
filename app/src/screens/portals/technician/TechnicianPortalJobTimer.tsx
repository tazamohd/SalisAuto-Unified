import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useWholeCollection } from '@/data/useCollection'
import {
  jobTimerApi,
  type JobPauseReasonRow,
  type JobTimerEntryRow,
} from '@/data/repository'
import { errorText, formatHm, useServerClock } from './time-clock-parts'
import type { JobRow } from '@/screens/workshop/stages'
import { isOpen } from '../portal-data'
import { assignedFigure, useTechnicianJobSummary } from './technician-job-summary'

/** Technician Portal · Job Timer (CC-01, checklist W12).
 *
 *  A technician starts one timer on one assigned job, pauses it with a reason
 *  (a note where the reason requires one), resumes and stops it. Net time is the
 *  server's clocked time minus approved pauses; a pending pause waits on the
 *  supervisor queue. With no live API the screen says so and offers no buttons —
 *  it never invents a running timer.
 *
 *  The jobs on offer are the technician's own cards, taken from the whole set
 *  the server holds and kept by one shared rule (isOpen: not finished, not
 *  cancelled), and the count above them is the server's assigned count (4.3.1)
 *  — the same number every other technician board shows. This screen used to
 *  work both out in the browser, with a rule the API's own status vocabulary
 *  did not match, so a finished card was still offered for a timer. */
export function TechnicianPortalJobTimer() {
  const { t } = usePreferences()
  const { can } = useSession()
  const queryClient = useQueryClient()
  const live = jobTimerApi !== null
  const canPunch = can('timeclock', 'c')

  const current = useQuery({
    queryKey: ['job-timer', 'current'],
    queryFn: () => jobTimerApi!.current(),
    enabled: live,
  })
  const reasons = useQuery({
    queryKey: ['job-timer', 'reasons'],
    queryFn: () => jobTimerApi!.reasons(),
    enabled: live,
  })
  /* Every job card this technician holds, not the first page: the
   * server's row-level scope keeps the collection to their own cards, and a
   * card past row 25 was on the server and missing from the picker - a job
   * they could not start a timer on. */
  const jobs = useWholeCollection('jobs')

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['job-timer'] })
  }
  const start = useMutation({
    mutationFn: (jobCardId: string) => jobTimerApi!.start(jobCardId),
    onSettled: refresh,
  })
  const pause = useMutation({
    mutationFn: (input: { reasonCode: string; note?: string }) => jobTimerApi!.pause(input),
    onSettled: refresh,
  })
  const resume = useMutation({
    mutationFn: () => jobTimerApi!.resume(),
    onSettled: refresh,
  })
  const stop = useMutation({
    mutationFn: () => jobTimerApi!.stop(),
    onSettled: refresh,
  })

  const entry = current.data?.entry ?? null
  const nowMs = useServerClock(current.data?.serverNow)
  const elapsed = entry ? Math.max(0, Math.floor((nowMs - Date.parse(entry.startedAt)) / 60_000)) : 0
  const net = entry ? Math.max(0, elapsed - entry.pausedMinutes) : 0

  /* The cards a timer may be started on: the technician's own, not
   * finished and not cancelled - the one shared rule (isOpen), which is the
   * server's assigned rule (4.3.1) with the finished cards left out. The
   * count beside it is the server's own, so the number on this screen and the
   * number on every other technician board are the same number. */
  const assignedJobs = useMemo(() => {
    const rows = (jobs.data ?? []) as unknown as JobRow[]
    return rows
      .filter(isOpen)
      .map((job) => ({ _id: job._id ?? job.id, id: job.id, cust: job.cust, veh: job.veh }))
  }, [jobs.data])

  const summary = useTechnicianJobSummary()

  if (live && current.isError) {
    return <ErrorState onRetry={() => void current.refetch()} />
  }
  /* Until `GET /job-timer/current` answers, this screen does not know whether a
   * timer is already running. Falling through would render the start form —
   * telling a technician whose timer is live that they have none, and inviting
   * a second start the one-live index then refuses. Wait for the answer. */
  if (live && current.isLoading) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="Clock" title={t('Job Timer')} subtitle={t('Track time on an assigned job')} />
        <Loading label={t('Loading job timer...')} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Clock" title={t('Job Timer')} subtitle={t('Track time on an assigned job')} />

      {/* The queue size, from the server's one answer: the job cards assigned
          to this technician that are not cancelled. */}
      <p className="m-0 text-[13px] text-muted">
        {t('Assigned Jobs')}:{' '}
        <span dir="ltr" className="font-mono font-semibold text-heading">
          {assignedFigure(summary)}
        </span>
      </p>

      {!live ? <ReadOnlyNotice message={t('The job timer needs a live server')} /> : null}

      {entry ? (
        <JobTimerCard
          entry={entry}
          elapsed={elapsed}
          net={net}
          activePause={current.data?.activePause ?? null}
          busy={start.isPending || pause.isPending || resume.isPending || stop.isPending}
          error={pause.error ?? resume.error ?? stop.error}
          onResume={() => resume.mutate()}
          onStop={() => stop.mutate()}
        />
      ) : canPunch && live ? (
        <Card className="p-4">
          <StartCard
            jobs={assignedJobs}
            busy={start.isPending}
            error={start.error}
            onStart={(id) => start.mutate(id)}
          />
        </Card>
      ) : null}

      {live && entry?.status === 'running' ? (
        <PauseCard
          reasons={reasons.data?.reasons ?? []}
          busy={pause.isPending}
          error={pause.error}
          onPause={(input) => pause.mutate(input)}
        />
      ) : null}

      {live && !entry && jobs.data && assignedJobs.length === 0 ? (
        <EmptyState icon="Wrench" title={t('No assigned jobs')} description={t('Jobs assigned to you appear here.')} />
      ) : null}
    </div>
  )
}

function JobTimerCard({
  entry,
  elapsed,
  net,
  activePause,
  busy,
  error,
  onResume,
  onStop,
}: {
  entry: JobTimerEntryRow
  elapsed: number
  net: number
  activePause: { reasonLabelEn: string; reasonLabelAr: string; status: string } | null
  busy: boolean
  error: unknown
  onResume: () => void
  onStop: () => void
}) {
  const { t, rtl } = usePreferences()
  const failure = errorText(error)
  const label = activePause ? (rtl ? activePause.reasonLabelAr : activePause.reasonLabelEn) : null
  return (
    <Card className="rounded-2xl p-6 shadow-sm">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-full bg-tint-blue text-salis-blue">
            <Icon name="Clock" size={22} />
          </span>
          <div>
            <p className="text-[15px] font-bold text-heading" role="status" aria-live="polite">
              {entry.status === 'paused' ? t('Paused') : t('Running')}
            </p>
            <p className="text-[13px] text-muted">
              {t('Job')} <span dir="ltr" className="font-mono">{entry.jobCode}</span>
              {' · '}
              <span dir="ltr" className="font-mono">{formatHm(elapsed)}</span>
              {' · '}
              {t('Net')} <span dir="ltr" className="font-mono">{formatHm(net)}</span>
            </p>
            {label ? (
              <p className="mt-1 text-[12.5px] font-semibold text-salis-orange-ink">
                {t('Paused for')}: {label}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {entry.status === 'paused' ? (
            <Button variant="outline" size="lg" disabled={busy} onClick={onResume}>
              <Icon name="Play" size={16} />
              {t('Resume')}
            </Button>
          ) : null}
          <Button size="lg" disabled={busy} onClick={onStop}>
            <Icon name="LogOut" size={16} />
            {t('Stop')}
          </Button>
        </div>
      </div>
      {failure ? (
        <p role="alert" className="mt-3 text-[13px] font-medium text-salis-orange-ink">
          {failure.message}
        </p>
      ) : null}
    </Card>
  )
}

function StartCard({
  jobs,
  busy,
  error,
  onStart,
}: {
  jobs: Array<{ _id: string; id: string; cust: string; veh: string }>
  busy: boolean
  error: unknown
  onStart: (jobCardId: string) => void
}) {
  const { t } = usePreferences()
  const [selected, setSelected] = useState('')
  const failure = errorText(error)
  return (
    <div className="flex flex-col gap-3">
      <label htmlFor="job-timer-job" className="text-[12.5px] font-semibold text-heading">
        {t('Job')}
      </label>
      <Select id="job-timer-job" aria-label={t('Job')} value={selected} onChange={(e) => setSelected(e.target.value)}>
        <option value="">{t('Choose a job')}</option>
        {jobs.map((job) => (
          <option key={job._id} value={job._id}>
            {job.id} · {job.cust} · {job.veh}
          </option>
        ))}
      </Select>
      <Button size="lg" disabled={busy || selected.length === 0} onClick={() => onStart(selected)}>
        <Icon name="Play" size={16} />
        {t('Start')}
      </Button>
      {failure ? (
        <p role="alert" className="text-[13px] font-medium text-salis-orange-ink">
          {failure.message}
        </p>
      ) : null}
    </div>
  )
}

function PauseCard({
  reasons,
  busy,
  error,
  onPause,
}: {
  reasons: JobPauseReasonRow[]
  busy: boolean
  error: unknown
  onPause: (input: { reasonCode: string; note?: string }) => void
}) {
  const { t, rtl } = usePreferences()
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  const chosen = reasons.find((r) => r.code === code)
  const failure = errorText(error)
  return (
    <Card className="p-4">
      <div className="flex flex-col gap-3">
        <label htmlFor="job-timer-reason" className="text-[12.5px] font-semibold text-heading">
          {t('Pause reason')}
        </label>
        <Select id="job-timer-reason" aria-label={t('Pause reason')} value={code} onChange={(e) => setCode(e.target.value)}>
          <option value="">{t('Choose a reason')}</option>
          {reasons.map((reason) => (
            <option key={reason.code} value={reason.code}>
              {rtl ? reason.labelAr : reason.labelEn}
            </option>
          ))}
        </Select>
        {chosen?.requiresNote ? (
          <>
            <label htmlFor="job-timer-note" className="text-[12.5px] font-semibold text-heading">
              {t('Note')}
            </label>
            <Textarea id="job-timer-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
          </>
        ) : null}
        <Button variant="outline" size="lg" disabled={busy || code.length === 0 || (chosen?.requiresNote && note.trim().length === 0)} onClick={() => onPause({ reasonCode: code, ...(note.trim() ? { note: note.trim() } : {}) })}>
          <Icon name="Coffee" size={16} />
          {t('Pause')}
        </Button>
        {failure ? (
          <p role="alert" className="text-[13px] font-medium text-salis-orange-ink">
            {failure.message}
          </p>
        ) : null}
      </div>
    </Card>
  )
}
