import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { workshopFloorApi, type BlockedWorkItem, type JobHoldReason, type StuckJobItem } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { railLabelFor } from '@/screens/workshop/stages'
import { ApiRequiredNotice } from '@/screens/marketing/crm-loyalty-ui'
import { JobSelect, KpiGrid, Labeled, OpsPage, Section, useOpsAction, when } from './OpsKit'
import { ageLabel } from './floor-time'

export const BLOCKED_WORK_KEY = ['workshop-floor', 'blocked-work'] as const
export const STUCK_JOBS_KEY = ['workshop-floor', 'stuck-jobs'] as const

const REASON_LABEL: Record<JobHoldReason, string> = {
  parts: 'Waiting on parts',
  approval: 'Waiting on approval',
}

/** Blocked work (CC-10) — the supervisor's list of jobs that are not moving.
 *
 *  Two kinds of row, and the screen says which each one is:
 *
 *  - **A recorded hold** — "waiting on parts" or an approval no other record
 *    holds (an insurer, a fleet manager). Nothing in the system ties a job card
 *    to the parts it needs, so the supervisor records the hold and who is
 *    chasing it; releasing it is the supervisor's call too.
 *  - **An estimate out with the customer** — derived by the server from the
 *    job's `sent` estimate, so this list cannot disagree with the estimate. It
 *    has no release button: the customer's answer, or the advisor revising the
 *    estimate, is what clears it.
 *
 *  Age is the server's, counted from the hold or from the estimate's last
 *  change, in whole minutes at read time; the list is oldest first. */
export function BlockedWork() {
  const { t } = usePreferences()
  const { can } = useSession()
  const mayEdit = can('jobcards', 'e')

  const blocked = useQuery({
    queryKey: BLOCKED_WORK_KEY,
    queryFn: () => workshopFloorApi!.blockedWork(),
    enabled: workshopFloorApi !== null,
    refetchInterval: 60_000,
  })

  const page = (children: ReactNode) => (
    <OpsPage icon="Hourglass" title={t('Blocked Work')} subtitle={t('Jobs waiting on parts or approval')}>
      {children}
    </OpsPage>
  )

  if (workshopFloorApi === null) {
    return page(
      <ApiRequiredNotice
        icon="Hourglass"
        title="Blocked work needs the live API"
        description="A hold and its age are recorded in the database beside the job card, so they cannot be listed from fixtures without inventing the one number that matters."
        endpoint="workshop/blocked-work"
      />,
    )
  }
  if (blocked.isLoading) return page(<Card className="p-6"><Loading label={t('Reading the blocked work…')} /></Card>)
  if (blocked.isError || !blocked.data) {
    return page(
      <Card className="p-6">
        <ErrorState
          title={t('Could not read the blocked work')}
          description={blocked.error?.message}
          onRetry={() => void blocked.refetch()}
        />
      </Card>,
    )
  }

  const rows = blocked.data.rows
  const oldest = rows[0]
  return page(
    <>
      <KpiGrid
        kpis={[
          { label: t('Blocked jobs'), value: String(new Set(rows.map((r) => r.jobCardId)).size), icon: 'Hourglass', attention: rows.length > 0 },
          { label: t('Waiting on parts'), value: String(rows.filter((r) => r.reason === 'parts').length), icon: 'Package' },
          { label: t('Waiting on approval'), value: String(rows.filter((r) => r.reason === 'approval').length), icon: 'FileCheck' },
          { label: t('Longest wait'), value: oldest ? ageLabel(oldest.ageMinutes, t) : '—', icon: 'Clock' },
        ]}
      />
      <StuckJobs />
      <BlockedList rows={rows} mayEdit={mayEdit} />
      {mayEdit ? <HoldForm /> : null}
    </>,
  )
}

/** Jobs that have stayed at one stage longer than the garage allows
 *  (`workshop.stuck*Minutes`, with the contract's defaults where it set
 *  none). The server judges and sorts them, longest overdue first, and says
 *  whether managers have been told yet; this only shows it. A failure here
 *  is shown in this section alone, so the holds below still read. */
function StuckJobs() {
  const { t } = usePreferences()
  const stuck = useQuery({
    queryKey: STUCK_JOBS_KEY,
    queryFn: () => workshopFloorApi!.stuckJobs(),
    enabled: workshopFloorApi !== null,
    refetchInterval: 60_000,
  })
  if (stuck.isLoading) return <Card className="p-6"><Loading label={t('Reading the stuck jobs…')} /></Card>
  if (stuck.isError || !stuck.data) {
    return (
      <Card className="p-6">
        <ErrorState
          title={t('Could not read the stuck jobs')}
          description={stuck.error?.message}
          onRetry={() => void stuck.refetch()}
        />
      </Card>
    )
  }
  const rows = stuck.data.rows
  if (rows.length === 0) {
    return (
      <Card className="p-6">
        <EmptyState icon="CheckCircle" title={t('No job is stuck')} description={t('Every job is within the time allowed at its stage.')} />
      </Card>
    )
  }
  return (
    <Section title={t('Stuck at a stage, most overdue first')}>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {rows.map((row) => (
          <StuckRow key={row.jobCardId} row={row} />
        ))}
      </ul>
    </Section>
  )
}

function StuckRow({ row }: { row: StuckJobItem }) {
  const { t, language } = usePreferences()
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span dir="ltr" className="font-mono text-sm font-semibold text-heading">{row.jobCode}</span>
          <Badge background="var(--tint-orange)" color="var(--salis-orange)">
            <Icon name="AlertTriangle" size={12} aria-hidden /> {t('Stuck')}
          </Badge>
          <span className="text-xs text-muted">{t(railLabelFor(row.stage))}</span>
        </div>
        <p className="m-0 mt-1 text-[12.5px] text-body">
          {row.customerName} · {row.vehicleLabel}
        </p>
        <p className="m-0 mt-1 text-[12.5px] text-muted">
          {row.escalatedAt ? `${t('Managers told')} ${when(row.escalatedAt, language)}` : t('Managers not told yet')}
        </p>
      </div>
      <div className="flex flex-col items-start gap-1 text-[12.5px] sm:items-end">
        <span className="font-semibold text-heading">
          <Icon name="Clock" size={12} aria-hidden /> {ageLabel(row.ageMinutes, t)}
        </span>
        <span className="text-muted">
          {t('Time allowed')}: {ageLabel(row.thresholdMinutes, t)}
        </span>
        <span className="text-muted">{t('At this stage since')} {when(row.stageEnteredAt, language)}</span>
      </div>
    </li>
  )
}

function BlockedList({ rows, mayEdit }: { rows: readonly BlockedWorkItem[]; mayEdit: boolean }) {
  const { t } = usePreferences()
  if (rows.length === 0) {
    return (
      <Card className="p-6">
        <EmptyState icon="CheckCircle" title={t('Nothing is blocked')} description={t('No job is waiting on parts or approval right now.')} />
      </Card>
    )
  }
  return (
    <Section title={t('Waiting, oldest first')}>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {rows.map((row) => (
          <BlockedRow key={row.holdId ?? `${row.jobCardId}:${row.estimateId}`} row={row} mayEdit={mayEdit} />
        ))}
      </ul>
    </Section>
  )
}

function BlockedRow({ row, mayEdit }: { row: BlockedWorkItem; mayEdit: boolean }) {
  const { t, language } = usePreferences()
  const { run, busy } = useOpsAction(['workshop-floor'])
  const parts = row.reason === 'parts'
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span dir="ltr" className="font-mono text-sm font-semibold text-heading">{row.jobCode}</span>
          <Badge background={parts ? 'var(--tint-orange)' : 'var(--tint-blue)'} color={parts ? 'var(--salis-orange)' : 'var(--salis-blue)'}>
            <Icon name={parts ? 'Package' : 'FileCheck'} size={12} aria-hidden /> {t(REASON_LABEL[row.reason])}
          </Badge>
          <span className="text-xs text-muted">{t(railLabelFor(row.stage))}</span>
        </div>
        <p className="m-0 mt-1 text-[12.5px] text-body">
          {row.customerName} · {row.vehicleLabel}
        </p>
        <p className="m-0 mt-1 text-[12.5px] text-muted">
          {row.source === 'estimate' ? (
            <>
              {t('Estimate with the customer')}: <span dir="ltr" className="font-mono">{row.estimateCode}</span>
            </>
          ) : (
            row.note ?? t('No note recorded')
          )}
        </p>
      </div>
      <div className="flex flex-col items-start gap-1 text-[12.5px] sm:items-end">
        <span className="font-semibold text-heading">
          <Icon name="Clock" size={12} aria-hidden /> {ageLabel(row.ageMinutes, t)}
        </span>
        <span className="text-muted">{t('Since')} {when(row.since, language)}</span>
        <span className="text-muted">
          {t('Owner')}: {row.ownerName ?? t('Not recorded')}
        </span>
        {mayEdit && row.holdId ? (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void run(() => workshopFloorApi!.releaseHold(row.holdId as string), 'Hold released')}
          >
            <Icon name="Play" size={13} aria-hidden />
            {t('Release hold')}
          </Button>
        ) : null}
      </div>
    </li>
  )
}

function HoldForm() {
  const { t } = usePreferences()
  const { run, busy } = useOpsAction(['workshop-floor'])
  const [jobId, setJobId] = useState('')
  const [reason, setReason] = useState<JobHoldReason>('parts')
  const [note, setNote] = useState('')

  async function submit() {
    const done = await run(() => workshopFloorApi!.holdJob(jobId, { reason, ...(note.trim() ? { note: note.trim() } : {}) }), 'Job put on hold')
    if (done) {
      setJobId('')
      setNote('')
    }
  }

  return (
    <Section title={t('Put a job on hold')}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Labeled label={t('Job Card')}>
          <JobSelect value={jobId} onChange={setJobId} onFloorOnly />
        </Labeled>
        <Labeled label={t('Reason')}>
          <Select value={reason} onChange={(e) => setReason(e.target.value as JobHoldReason)} aria-label={t('Reason')}>
            <option value="parts">{t('Waiting on parts')}</option>
            <option value="approval">{t('Waiting on approval')}</option>
          </Select>
        </Labeled>
        <Labeled label={t('What it is waiting for')}>
          <Input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} aria-label={t('What it is waiting for')} />
        </Labeled>
      </div>
      <div className="mt-3 flex justify-end">
        <Button disabled={busy || !jobId} onClick={() => void submit()}>
          <Icon name="Hourglass" size={14} aria-hidden />
          {t('Put on hold')}
        </Button>
      </div>
    </Section>
  )
}
