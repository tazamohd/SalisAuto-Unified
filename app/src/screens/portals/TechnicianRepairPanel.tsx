import { useState } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { jobTimerApi, RepositoryError } from '@/data/repository'
import { queryKeys } from '@/data/useCollection'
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
    <div className="flex flex-col gap-3.5">
      <Card className="flex flex-col gap-2.5 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="m-0 flex items-center gap-1.5 text-sm font-bold text-heading">
            <Icon name="ListChecks" size={14} className="text-salis-blue" />
            {t('Approved work')}
          </h2>
          {rows.length > 0 ? (
            <span className="text-xs text-muted">
              {rows.length - remaining} / {rows.length} {t('done')}
            </span>
          ) : null}
        </div>
        {lines.isLoading ? (
          <p className="m-0 text-xs text-muted">{t('Loading...')}</p>
        ) : lines.isError ? (
          <p className="m-0 text-xs text-muted">{lines.error.message}</p>
        ) : rows.length === 0 ? (
          <p className="m-0 text-xs text-muted">{t('No approved lines on this job card.')}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {rows.map((row) => (
              <li key={row.lineId}>
                <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-lg border border-border px-3 py-2">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-salis-blue"
                    checked={row.done}
                    disabled={!mayEdit || toggle.isPending}
                    onChange={(e) => toggle.mutate({ lineId: row.lineId, done: e.target.checked })}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-heading">
                      {rtl && row.descriptionAr ? row.descriptionAr : row.description}
                    </span>
                    <span className="text-[11px] text-muted">
                      {t(row.kind === 'labour' ? 'Labor' : 'Part')} · {row.qty} · <span dir="ltr">{row.estimateCode}</span>
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {jobTimerApi !== null ? (
        <Card className="flex flex-wrap items-center justify-between gap-2 p-3.5">
          <p className="m-0 flex items-center gap-1.5 text-[13px] text-heading">
            <Icon name="Clock" size={14} className="text-salis-blue" />
            {timerHere
              ? t(entry?.status === 'paused' ? 'Timer paused on this job' : 'Timer running on this job')
              : timerElsewhere
                ? t('Your timer is running on %code').replace('%code', entry?.jobCode ?? '')
                : t('No timer running')}
          </p>
          {timerHere || timerElsewhere ? (
            <Link to="/technician-portal-job-timer" className="font-action text-[13px] font-medium text-salis-blue">
              {t('Open the job timer')}
            </Link>
          ) : can('timeclock', 'c') ? (
            <Button size="sm" variant="outline" onClick={() => startTimer.mutate()} disabled={startTimer.isPending}>
              <Icon name="Play" size={13} />
              {t('Start timer on this job')}
            </Button>
          ) : null}
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Link
          to="/technician-portal-parts"
          className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-lg border border-border bg-card font-action text-[13px] font-semibold text-heading no-underline"
        >
          <Icon name="Package" size={15} />
          {t('Request parts')}
        </Link>
        {mayEdit ? <NewFindingButton job={job} /> : null}
      </div>

      {blockers.length > 0 ? (
        <Card className="flex items-start gap-2 p-3 text-[12.5px] text-salis-orange-ink">
          <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0" />
          <ul className="m-0 list-none p-0">
            {blockers.map((blocker) => (
              <li key={blocker}>{blocker}</li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Button
        size="lg"
        className="w-full"
        disabled={!mayEdit || blockers.length > 0 || complete.isPending}
        onClick={() => complete.mutate()}
      >
        <Icon name="CheckCircle" size={16} />
        {t(complete.isPending ? 'Saving...' : 'Mark Repair Complete')}
      </Button>
    </div>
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
      <Button variant="outline" className="min-h-[48px]" onClick={() => setOpen(true)}>
        <Icon name="AlertTriangle" size={15} />
        {t('Found something new')}
      </Button>
    )
  }
  return (
    <Card className="flex flex-col gap-2.5 p-3.5 sm:col-span-2">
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
