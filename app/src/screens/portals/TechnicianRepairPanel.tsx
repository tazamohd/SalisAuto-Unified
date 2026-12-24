import { useState } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Loading } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { jobTimerApi, RepositoryError } from '@/data/repository'
import { queryKeys, useWholeCollection } from '@/data/useCollection'
import type { InspectionFindingReviewStatus } from '@/data/repository/rows-inspection'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  fetchWorkLines,
  recordFinding,
  setWorkLineDone,
  transitionFailureMessage,
  transitionJob,
  type JobWorkLines,
} from '@/screens/workshop/api'
import type { JobRow } from '@/screens/workshop/stages'

/** The technician's repair bay, on the job itself (workshop flow, phase 4).
 *
 *  Everything a technician needs between "the customer approved it" and "hand
 *  it to quality control", where they were three screens apart:
 *
 *  - **The approved work** — the live lines of the card's approved estimates,
 *    each ticked off as it is done (`job_line_progress`). No prices.
 *  - **The timer on this job** — started from here; paused and stopped on the
 *    job-timer screen, which owns the pause reasons.
 *  - **Parts** — the parts-request screen.
 *  - **Something new found** — recorded as a finding and the card sent back
 *    to the estimate, so the customer approves the extra work first.
 *
 *  - **The findings on the card** — each with where it stands in the GL-06
 *    review (supervisor, then customer), beside the work on a wide screen.
 *
 *  Laid out as the workshop-floor tablet's job screen (`TechJob.dc.html`):
 *  approved lines as 64 px checkbox rows with the hand-over beneath them, the
 *  findings in the column beside. What the artboard shows and the work-lines
 *  read does not carry — a per-line part status, the customer-declined line
 *  drawn locked, a photo on a finding — is left out rather than simulated.
 *
 *  "Mark repair complete" says what it is waiting for. The server's gate
 *  (D-216) is the rule; the list here only spares a refused request. */
export function TechnicianRepairPanel({ job, mayEdit }: { job: JobRow; mayEdit: boolean }) {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const jobRef = job._id ?? job.id

  const lines = useQuery<JobWorkLines, RepositoryError>({
    queryKey: ['job-work-lines', jobRef],
    queryFn: () => fetchWorkLines(jobRef),
    enabled: mayEdit || can('jobcards', 'v'),
    retry: false,
  })
  const timer = useQuery({
    queryKey: ['job-timer', 'current'],
    queryFn: () => jobTimerApi!.current(),
    enabled: jobTimerApi !== null,
  })

  const toggle = useMutation({
    mutationFn: (input: { lineId: string; done: boolean }) => setWorkLineDone(jobRef, input.lineId, input.done),
    onSuccess: (next) => client.setQueryData(['job-work-lines', jobRef], next),
    onError: (cause) =>
      toast.show({
        title: t('Could not save'),
        description: cause instanceof RepositoryError ? cause.message : t('Something went wrong. Nothing was saved.'),
        error: true,
      }),
  })
  const startTimer = useMutation({
    mutationFn: () => jobTimerApi!.start(jobRef),
    onSettled: () => void client.invalidateQueries({ queryKey: ['job-timer'] }),
    onError: (cause) =>
      toast.show({
        title: t('Could not start the timer'),
        description: cause instanceof RepositoryError ? cause.message : t('Something went wrong. Nothing was saved.'),
        error: true,
      }),
  })
  const complete = useMutation({
    mutationFn: () => transitionJob(jobRef, 'qc', 'repair complete — handed to quality control'),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queryKeys.all('jobs') })
      toast.show({ title: t('Sent to quality check'), description: job.id })
    },
    onError: (cause) =>
      toast.show({ title: t('Job Detail'), description: transitionFailureMessage(cause, t('The stage could not be changed.')), error: true }),
  })

  const rows = lines.data?.rows ?? []
  const remaining = rows.filter((row) => !row.done).length
  const entry = timer.data?.entry ?? null
  const timerHere = entry !== null && (entry.jobCardId === job._id || entry.jobCode === job.id)
  const timerElsewhere = entry !== null && !timerHere

  const blockers: string[] = []
  if (remaining > 0) blockers.push(t('%n approved line(s) not marked done').replace('%n', String(remaining)))
  if (timerHere) blockers.push(t('Stop the timer on this job first'))

  return (
    <div className="flex flex-wrap items-start gap-6">
      <section aria-label={t('Approved work')} className="flex min-w-0 flex-[999_1_560px] flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="m-0 flex items-center gap-2 font-display text-xl font-bold text-heading">
            <Icon name="ListChecks" size={20} className="text-salis-blue" />
            <Bilingual en="Approved work" inline subClassName="text-sm" />
          </h2>
          {rows.length > 0 ? (
            <span className="font-mono text-sm font-semibold text-heading" dir="ltr">
              {rows.length - remaining} / {rows.length}
            </span>
          ) : null}
        </div>
        {lines.isLoading ? (
          <p className="m-0 text-sm text-muted">{t('Loading...')}</p>
        ) : lines.isError ? (
          <p className="m-0 text-sm text-muted">{lines.error.message}</p>
        ) : rows.length === 0 ? (
          <p className="m-0 rounded-xl border border-dashed border-border p-4 text-sm text-muted">
            {t('No approved lines on this job card.')}
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {rows.map((row) => (
              <li key={row.lineId}>
                {/* A 64 px row the whole of which ticks the line (MASTER §11). */}
                <label
                  className={cn(
                    'flex min-h-16 cursor-pointer items-center gap-4 rounded-xl border px-4 py-3',
                    row.done ? 'border-blue-tint-border bg-blue-tint' : 'border-border bg-card',
                  )}
                >
                  <input
                    type="checkbox"
                    className="size-7 shrink-0 accent-salis-blue"
                    checked={row.done}
                    disabled={!mayEdit || toggle.isPending}
                    onChange={(e) => toggle.mutate({ lineId: row.lineId, done: e.target.checked })}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-semibold text-heading">
                      {rtl && row.descriptionAr ? row.descriptionAr : row.description}
                    </span>
                    <span className="text-xs text-muted">
                      {t(row.kind === 'labour' ? 'Labor' : 'Part')} · {row.qty} · <span dir="ltr">{row.estimateCode}</span>
                    </span>
                  </span>
                  {row.done ? <StatusChip tone="done">{t('Done')}</StatusChip> : null}
                </label>
              </li>
            ))}
          </ul>
        )}

        {jobTimerApi !== null ? (
          <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="m-0 flex items-center gap-2 text-sm text-heading">
              <Icon name="Clock" size={16} className="text-salis-blue" />
              {timerHere
                ? t(entry?.status === 'paused' ? 'Timer paused on this job' : 'Timer running on this job')
                : timerElsewhere
                  ? t('Your timer is running on %code').replace('%code', entry?.jobCode ?? '')
                  : t('No timer running')}
            </p>
            {timerHere || timerElsewhere ? (
              <Link to="/technician-portal-job-timer" className="inline-flex min-h-14 items-center font-action text-sm font-semibold text-link">
                {t('Open the job timer')}
              </Link>
            ) : can('timeclock', 'c') ? (
              <Button variant="outline" className="min-h-14" onClick={() => startTimer.mutate()} disabled={startTimer.isPending}>
                <Icon name="Play" size={16} />
                {t('Start timer on this job')}
              </Button>
            ) : null}
          </Card>
        ) : null}

        {blockers.length > 0 ? (
          <Card tint="orange" className="flex items-start gap-2 p-4 text-sm text-orange-ink">
            <Icon name="Info" size={16} className="mt-0.5 flex-shrink-0" />
            <ul className="m-0 list-none p-0">
              {blockers.map((blocker) => (
                <li key={blocker}>{blocker}</li>
              ))}
            </ul>
          </Card>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <Link
            to="/technician-portal-parts"
            className="flex min-h-16 flex-[1_1_200px] items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 font-action text-base font-semibold text-heading no-underline hover:no-underline"
          >
            <Icon name="Package" size={18} />
            {t('Request parts')}
          </Link>
          <Button
            size="lg"
            className="min-h-16 flex-[2_1_280px] text-base"
            disabled={!mayEdit || blockers.length > 0 || complete.isPending}
            onClick={() => complete.mutate()}
          >
            <Icon name="CheckCircle" size={18} />
            {t(complete.isPending ? 'Saving...' : 'Mark Repair Complete')}
          </Button>
        </div>
      </section>

      <section aria-label={t('Findings')} className="flex min-w-0 flex-[1_1_320px] flex-col gap-3">
        {mayEdit ? <NewFindingButton job={job} /> : null}
        <RepairFindings jobRef={jobRef} />
      </section>
    </div>
  )
}

/** Where a finding stands in the GL-06 review, in the technician's terms:
 *  who has it now, and whether it is part of the work yet. */
const REVIEW_STATUS: Readonly<Record<InspectionFindingReviewStatus, { label: string; tone: StatusTone }>> = {
  recorded: { label: 'Recorded', tone: 'neutral' },
  check_requested: { label: 'Awaiting supervisor', tone: 'attention' },
  supervisor_approved: { label: 'Supervisor approved', tone: 'progress' },
  supervisor_declined: { label: 'Supervisor declined', tone: 'neutral' },
  advisor_released: { label: 'Awaiting customer', tone: 'attention' },
  customer_approved: { label: 'Customer approved', tone: 'done' },
  customer_declined: { label: 'Customer declined', tone: 'neutral' },
}

/** The findings recorded on this card (`GET /inspection-findings`, the same
 *  read the inspection screen makes), each with its review status — the
 *  artboard's supervisor and customer chips. No prices: a technician works
 *  the lines, the advisor prices them. */
function RepairFindings({ jobRef }: { jobRef: string }) {
  const { t, rtl } = usePreferences()
  const findings = useWholeCollection('inspectionFindings', { filter: { jobCardId: jobRef } })
  /* A check that does not apply to the car found nothing to repair. */
  const rows = (findings.data ?? []).filter((finding) => finding.severity !== 'na')

  if (findings.isLoading) return <Loading inline label="Loading..." />
  if (findings.isError) return <p className="m-0 text-sm text-muted">{findings.error?.message}</p>
  if (rows.length === 0) {
    return <p className="m-0 text-sm text-muted">{t('No findings recorded on this job card.')}</p>
  }
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {rows.map((finding) => {
        const status = REVIEW_STATUS[finding.reviewStatus] ?? REVIEW_STATUS.recorded
        const pendingReview = finding.reviewStatus === 'recorded' || finding.reviewStatus === 'check_requested'
        return (
          <li key={finding._id ?? finding.item}>
            <Card tint={status.tone === 'attention' ? 'orange' : undefined} className="flex flex-col gap-2 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <span className="min-w-0 flex-1 text-base font-semibold text-heading">
                  {rtl && finding.itemAr ? finding.itemAr : finding.item}
                </span>
                <StatusChip tone={status.tone}>{t(status.label)}</StatusChip>
              </div>
              <span className="text-xs text-muted">
                {rtl && finding.categoryAr ? finding.categoryAr : t(finding.category)}
                {finding.severity !== 'ok' && finding.severity !== 'na' ? ` · ${t(SEVERITY_LABEL[finding.severity])}` : ''}
              </span>
              {pendingReview ? (
                <span className="text-xs text-muted">{t('Not added to the estimate until a supervisor approves it.')}</span>
              ) : finding.reviewStatus === 'customer_approved' ? (
                <span className="text-xs text-muted">{t('Added to the approved work.')}</span>
              ) : null}
            </Card>
          </li>
        )
      })}
    </ul>
  )
}

const SEVERITIES = ['monitor', 'attention', 'urgent', 'unsafe'] as const
const SEVERITY_LABEL: Record<(typeof SEVERITIES)[number], string> = {
  monitor: 'Monitor',
  attention: 'Needs attention',
  urgent: 'Urgent',
  unsafe: 'Unsafe',
}

/** Something found mid-repair that the customer did not approve. It is
 *  recorded as a finding (it then follows the GL-06 review like any other) and
 *  the card goes back to the estimate, where repair waits for the new estimate
 *  to be approved and signed (D-215). */
function NewFindingButton({ job }: { job: JobRow }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [item, setItem] = useState('')
  const [severity, setSeverity] = useState<(typeof SEVERITIES)[number]>('attention')
  const [note, setNote] = useState('')
  const jobRef = job._id ?? job.id

  const send = useMutation({
    mutationFn: async () => {
      await recordFinding(jobRef, {
        category: 'Found during repair',
        item: item.trim(),
        severity,
        ...(note.trim() ? { internalNote: note.trim() } : {}),
      })
      await transitionJob(jobRef, 'estimate', `new finding during repair: ${item.trim()}`.slice(0, 500))
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queryKeys.all('jobs') })
      setOpen(false)
      toast.show({ title: t('Sent back for an estimate'), description: job.id })
    },
    onError: (cause) =>
      toast.show({
        title: t('Could not send it back'),
        description: transitionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      }),
  })

  if (!open) {
    return (
      <Button variant="outline" className="min-h-16 w-full border-dashed text-base" onClick={() => setOpen(true)}>
        <Icon name="AlertTriangle" size={18} />
        {t('Found something new')}
      </Button>
    )
  }
  return (
    <Card className="flex flex-col gap-2.5 p-4">
      <label className="flex flex-col gap-1 text-[12.5px] font-medium text-heading">
        {t('What did you find?')}
        <Input value={item} onChange={(e) => setItem(e.target.value)} maxLength={120} />
      </label>
      <label className="flex flex-col gap-1 text-[12.5px] font-medium text-heading">
        {t('How serious is it?')}
        <Select value={severity} onChange={(e) => setSeverity(e.target.value as (typeof SEVERITIES)[number])}>
          {SEVERITIES.map((value) => (
            <option key={value} value={value}>
              {t(SEVERITY_LABEL[value])}
            </option>
          ))}
        </Select>
      </label>
      <label className="flex flex-col gap-1 text-[12.5px] font-medium text-heading">
        {t('Note for the advisor')}
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} rows={2} />
      </label>
      <p className="m-0 text-[12px] text-muted">
        {t('The job card goes back to the estimate. Repair continues once the customer approves the extra work.')}
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
          {t('Cancel')}
        </Button>
        <Button size="sm" disabled={!item.trim() || send.isPending} onClick={() => send.mutate()}>
          {t(send.isPending ? 'Saving...' : 'Send back for an estimate')}
        </Button>
      </div>
    </Card>
  )
}
