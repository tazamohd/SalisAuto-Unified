import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { FleetApprovalAction, FleetApprovalDetail, FleetApprovalKind, FleetApprovalLine, FleetApprovalQueueItem, FleetHistoryAction } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { BiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DatePill } from '@/components/ui/DatePill'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { MoneySummary } from '@/components/ui/MoneySummary'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, Loading } from '@/components/ui/States'
import { StatusChip, type StatusVariant } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { fleetFlowApi } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Field, FleetFlowUnavailable, ReadError, WriteError, fleetRetry, useErrorText, useFleetMessage } from './fleetFlowBits'

/** F2 · Fleet estimate approval (`/fleet-manager/approvals?id=<versionId>`) —
 *  the fleet manager's decision on one estimate version, a supplement found
 *  during repair, or a walk-in's ownership (HANDOFF §5,
 *  `screens/fleet/Fleet-Approval.html`).
 *
 *  Only the fleet manager decides. The fleet approves or rejects each line; it
 *  never types an amount. "Approve selected" approves the ticked lines and
 *  rejects the rest, which the garage keeps as a recommendation for the next
 *  visit. "Ask for a revision" needs a note; "Reject all" rejects every
 *  pending line. The totals come from the server for the full estimate and
 *  from the ticked lines for what this decision approves, VAT 15% apart. An
 *  estimate within the fleet's own auto-approval limit never reaches this
 *  queue: it is approved on channel `auto`. */

const KIND_LABEL: Record<FleetApprovalKind, string> = { estimate: 'Estimate', supplement: 'Extra work', walk_in: 'Walk-in' }
const HISTORY_LABEL: Record<FleetHistoryAction, string> = {
  sent: 'Sent by the garage',
  auto_approved: 'Approved automatically',
  approved: 'Approved',
  rejected: 'Rejected',
  revision_requested: 'Revision asked',
  new_version: 'New version sent',
  supplement_sent: 'Extra work sent',
  reminder_sent: 'Reminder sent',
}
const CHANNEL_LABEL = { auto: 'Channel: auto', portal: 'Channel: portal', app: 'Channel: garage app' } as const

export function FleetManagerApprovals() {
  const [params] = useSearchParams()
  const id = params.get('id')
  if (!fleetFlowApi) return <FleetFlowUnavailable />
  return (
    <div className="flex flex-col gap-4" data-testid="fleet-approvals">
      <Queue selected={id} />
      {id ? <Detail versionId={id} key={id} /> : null}
    </div>
  )
}

/* ───────────────────────────────────────────────── the queue */

function Queue({ selected }: { selected: string | null }) {
  const { t } = usePreferences()
  const query = useQuery({ queryKey: ['fleet-approvals'], retry: fleetRetry, queryFn: () => fleetFlowApi!.approvals() })
  const rows = query.data ?? []
  return (
    <>
      <PageHeader
        title="Approvals"
        titleEn="Approvals"
        subtitle={query.data ? `${rows.length} ${t('waiting for you')}` : undefined}
        back={{ to: '/fleet-manager', label: 'Fleet dashboard' }}
      />
      {query.isLoading ? (
        <Loading label="Loading your approvals" />
      ) : query.isError ? (
        <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load your approvals" />
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon="CheckCircle2" title="Nothing waits for you" description="Estimates, extra work and walk-ins that need your answer appear here." />
        </Card>
      ) : (
        <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-3" aria-label={t('Approval queue')}>
          {rows.map((row) => (
            <li key={row.versionId}>
              <QueueCard row={row} selected={row.versionId === selected} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function QueueCard({ row, selected }: { row: FleetApprovalQueueItem; selected: boolean }) {
  const { t } = usePreferences()
  const walkIn = row.kind === 'walk_in'
  return (
    <Link
      to={walkIn ? '/fleet-manager' : `/fleet-manager/approvals?id=${encodeURIComponent(row.versionId)}`}
      aria-current={selected ? 'true' : undefined}
      className={`flex min-h-11 flex-col gap-2 rounded-lg border p-4 no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue ${
        selected ? 'border-salis-blue bg-blue-tint' : 'border-border bg-card'
      }`}
    >
      <span className="flex flex-wrap items-center gap-2">
        <StatusChip variant={walkIn ? 'neutral' : 'attention'}>{t(KIND_LABEL[row.kind])}</StatusChip>
        {row.aboveLimit && row.kind === 'estimate' ? <StatusChip variant="attention">{t('Above your limit')}</StatusChip> : null}
        {row.reminderDue ? <StatusChip variant="attention">{t('Waiting 4 h or more')}</StatusChip> : null}
      </span>
      <span className="flex flex-wrap items-center gap-2">
        <MonoId id={row.jobCode} />
        <span dir="ltr" className="font-mono text-sm">{row.plate}</span>
      </span>
      <span className="text-sm text-muted">
        {row.garageName} · {t('version')} <span dir="ltr" className="font-mono">{row.versionNo}</span>
      </span>
      {walkIn ? (
        <span className="text-sm text-body">{t('Confirm the vehicle is yours')}</span>
      ) : (
        <Money halalas={row.totalHalalas} className="text-base font-bold text-heading" />
      )}
    </Link>
  )
}

/* ───────────────────────────────────────────────── one version */

function Detail({ versionId }: { versionId: string }) {
  const query = useQuery({ queryKey: ['fleet-approval', versionId], retry: fleetRetry, queryFn: () => fleetFlowApi!.approval(versionId) })
  if (query.isLoading) return <Loading label="Loading the estimate" />
  if (query.isError || !query.data) {
    return <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load the estimate" backTo="/fleet-manager/approvals" />
  }
  return <Decision detail={query.data} versionId={versionId} />
}

function lineVariant(line: FleetApprovalLine): StatusVariant {
  return line.decision === 'approved' || line.decision === 'adjusted' ? 'final' : line.decision === 'rejected' ? 'neutral' : 'attention'
}

function Decision({ detail, versionId }: { detail: FleetApprovalDetail; versionId: string }) {
  const { t, rtl } = usePreferences()
  const errorText = useErrorText()
  const message = useFleetMessage()
  const client = useQueryClient()
  const toast = useToast()
  const { item, lines } = detail
  const pending = lines.filter((line) => line.decision === 'pending')
  const [ticked, setTicked] = useState<ReadonlySet<string>>(() => new Set(pending.filter((line) => !line.recommended).map((line) => line.lineId)))
  const [note, setNote] = useState('')
  const [needNote, setNeedNote] = useState(false)
  const [confirmReject, setConfirmReject] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const decide = useMutation({
    mutationFn: (body: { action: FleetApprovalAction; lineIds: string[]; note?: string }) => fleetFlowApi!.decideApproval(versionId, body),
    onSuccess: (result) => {
      setError(null)
      setConfirmReject(false)
      toast.show({
        title: t(result.action === 'ask_revision' ? 'Revision asked' : result.action === 'reject_all' ? 'Estimate rejected' : 'Approval sent to the garage'),
      })
      void client.invalidateQueries({ queryKey: ['fleet-approval', versionId] })
      void client.invalidateQueries({ queryKey: ['fleet-approvals'] })
      void client.invalidateQueries({ queryKey: ['fleet-home'] })
    },
    onError: (cause) => {
      setError(cause)
      void client.invalidateQueries({ queryKey: ['fleet-approval', versionId] })
    },
  })

  const current = detail.versions.find((version) => version.versionId === versionId)
  const open = pending.length > 0 && (current?.status ?? 'sent') === 'sent'
  const selectedLines = pending.filter((line) => ticked.has(line.lineId))
  const decidedApproved = lines.filter((line) => line.decision === 'approved' || line.decision === 'adjusted')
  const approveLines = [...decidedApproved.map((line) => line.totalHalalas), ...selectedLines.map((line) => line.totalHalalas)]
  const limit = detail.autoApprovalLimitHalalas
  const toggle = (lineId: string, on: boolean) =>
    setTicked((previous) => {
      const next = new Set(previous)
      if (on) next.add(lineId)
      else next.delete(lineId)
      return next
    })
  const approveSelected = () => decide.mutate({ action: 'approve_selected', lineIds: selectedLines.map((line) => line.lineId), ...(note.trim() ? { note: note.trim() } : {}) })
  const askRevision = () => {
    if (note.trim() === '') {
      setNeedNote(true)
      return
    }
    setNeedNote(false)
    decide.mutate({ action: 'ask_revision', lineIds: [], note: note.trim() })
  }

  return (
    <Card padded className="flex flex-col gap-4" data-testid="fleet-approval-detail">
      <PageHeader
        variant="compact"
        title={item.kind === 'supplement' ? 'Extra work estimate' : 'Repair estimate'}
        titleEn={item.kind === 'supplement' ? 'Extra work estimate' : 'Repair estimate'}
        subtitle={`${item.plate} · ${item.vehicleLabel} · ${item.garageName}`}
        meta={[{ label: 'Job card', value: item.jobCode, code: true }]}
      />
      <div className="flex flex-wrap gap-2" aria-label={t('Versions')} role="group">
        {detail.versions.map((version) => (
          <StatusChip key={version.versionId} variant={version.versionId === versionId ? 'final' : 'neutral'}>
            {t('Version')} {version.versionNo}
            {version.supplementary ? ` · ${t('extra work')}` : ''}
          </StatusChip>
        ))}
      </div>

      {open && item.kind === 'estimate' ? (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-orange-tint-border bg-orange-tint p-3 text-sm text-orange-ink">
          <Icon name="AlertTriangle" size={18} className="mt-0.5 shrink-0" />
          <span>
            {limit === null ? (
              t('Auto-approval is off, so every estimate needs your answer.')
            ) : (
              <>
                {t('The total is above your auto-approval limit')} (<Money halalas={limit} />) {t('so it needs you. You can approve some lines and decline others.')}
              </>
            )}
          </span>
        </div>
      ) : null}
      {item.kind === 'supplement' ? (
        <Alert variant="warning">{t('Extra work found during repair always needs a new approval from you, whatever the amount.')}</Alert>
      ) : null}
      {detail.garageNote ? (
        <p className="m-0 text-sm text-body">
          <span className="font-semibold">{t('Garage note')}: </span>
          {detail.garageNote}
        </p>
      ) : null}

      <WriteError error={error} title="Couldn't send your decision" text={errorText} />

      <ul className="m-0 flex list-none flex-col divide-y divide-border rounded-lg border border-border p-0" aria-label={t('Estimate lines')}>
        {lines.map((line) => {
          const isPending = open && line.decision === 'pending'
          const name = rtl && line.descriptionAr ? line.descriptionAr : line.description
          return (
            <li key={line.lineId} className="flex flex-wrap items-center gap-3 px-4 py-3">
              {isPending ? (
                <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0"
                    checked={ticked.has(line.lineId)}
                    aria-label={`${t('Approve')} · ${name}`}
                    onChange={(event) => toggle(line.lineId, event.target.checked)}
                  />
                  <LineName line={line} name={name} />
                </label>
              ) : (
                <div className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
                  <StatusChip variant={lineVariant(line)}>
                    {t(line.decision === 'pending' ? 'Pending' : line.decision === 'rejected' ? 'Declined' : 'Approved')}
                  </StatusChip>
                  <LineName line={line} name={name} />
                </div>
              )}
              <dl className="m-0 grid grid-cols-3 gap-4 text-sm">
                <Figure label="Parts" halalas={line.partsHalalas} />
                <Figure label="Labour" halalas={line.labourHalalas} />
                <Figure label="Total" halalas={line.totalHalalas} strong />
              </dl>
            </li>
          )
        })}
      </ul>

      <div className="grid gap-3 md:grid-cols-2">
        <section aria-label={t('Full estimate')} className="flex flex-col gap-2">
          <BiLabel label="Full estimate" size="sm" />
          <MoneySummary lines={[]} serverTotals={detail.totals.requested} />
        </section>
        <section aria-label={t('You approve')} className="flex flex-col gap-2">
          <BiLabel label="You approve" size="sm" />
          <MoneySummary lines={approveLines} />
        </section>
      </div>

      {open ? (
        <>
          <Field label="Note to the garage">
            <Textarea
              value={note}
              maxLength={2000}
              invalid={needNote && note.trim() === ''}
              onChange={(event) => {
                setNote(event.target.value)
                if (event.target.value.trim() !== '') setNeedNote(false)
              }}
            />
          </Field>
          {needNote ? (
            <p role="alert" className="m-0 flex items-center gap-2 text-sm text-orange-ink">
              <Icon name="AlertTriangle" size={16} />
              {message('revisionNeedsNote')}
            </p>
          ) : null}
          {selectedLines.length === 0 ? <p className="m-0 text-sm text-muted">{message('selectAtLeastOneLine')}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button loading={decide.isPending} disabled={selectedLines.length === 0} onClick={approveSelected}>
              <span className="inline-flex items-center gap-1">
                <BiLabel label="Approve selected lines" size="sm" inline className="[&>span]:text-inherit" />
                <span dir="ltr" className="font-mono">{selectedLines.length}/{pending.length}</span>
              </span>
            </Button>
            <Button variant="secondary" loading={decide.isPending} onClick={askRevision}>
              <BiLabel label="Ask for a revision" size="sm" inline className="[&>span]:text-inherit" />
            </Button>
            {confirmReject ? (
              <span className="inline-flex flex-wrap items-center gap-2" role="group" aria-label={t('Confirm rejecting everything')}>
                <span className="text-sm text-orange-ink">{t('Reject every line of this estimate?')}</span>
                <Button variant="destructive" loading={decide.isPending} onClick={() => decide.mutate({ action: 'reject_all', lineIds: [], ...(note.trim() ? { note: note.trim() } : {}) })}>
                  {t('Yes, reject all')}
                </Button>
                <Button variant="secondary" onClick={() => setConfirmReject(false)}>
                  {t('Keep deciding')}
                </Button>
              </span>
            ) : (
              <Button variant="secondary" className="text-orange-ink" onClick={() => setConfirmReject(true)}>
                <BiLabel label="Reject all" size="sm" inline className="[&>span]:text-inherit" />
              </Button>
            )}
          </div>
          <p className="m-0 text-xs text-muted">{t('Approval is recorded under your name and sent to the garage at once.')}</p>
        </>
      ) : (
        <p role="status" className="m-0 flex items-center gap-2 text-sm text-blue-ink">
          <Icon name="CheckCircle2" size={16} />
          {t('This version has been answered.')}
        </p>
      )}

      <section aria-label={t('History')} className="flex flex-col gap-2">
        <BiLabel label="History" size="md" />
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {detail.history.map((entry, index) => (
            <li key={`${entry.at}-${index}`} className="flex flex-wrap items-center gap-3 text-sm">
              <DatePill date={entry.at} className="px-3 py-1" />
              <span dir="ltr" className="font-mono text-xs text-muted">{entry.at.slice(11, 16)}</span>
              <span className="text-body">
                {t(HISTORY_LABEL[entry.action])} · {t('version')} <span dir="ltr" className="font-mono">{entry.versionNo}</span>
              </span>
              {entry.channel ? <StatusChip variant={entry.channel === 'auto' ? 'positive' : 'neutral'}>{t(CHANNEL_LABEL[entry.channel])}</StatusChip> : null}
              {entry.note ? <span className="text-muted">«{entry.note}»</span> : null}
            </li>
          ))}
        </ol>
      </section>
    </Card>
  )
}

function LineName({ line, name }: { line: FleetApprovalLine; name: string }) {
  const { t } = usePreferences()
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="text-sm text-body">
        {name}
        {line.qty !== 1 ? <span dir="ltr" className="font-mono"> × {line.qty}</span> : null}
      </span>
      <span className="flex flex-wrap items-center gap-2">
        {line.recommended ? <StatusChip variant="neutral">{t('Recommended')}</StatusChip> : null}
        {line.photoMediaIds.length > 0 ? (
          <span className="text-xs text-muted">
            {t('Photos')}: <span dir="ltr" className="font-mono">{line.photoMediaIds.length}</span>
          </span>
        ) : null}
        {line.reason ? <span className="text-xs text-muted">{line.reason}</span> : null}
      </span>
    </span>
  )
}

function Figure({ label, halalas, strong }: { label: string; halalas: number; strong?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted">
        <BiLabel label={label} size="sm" />
      </dt>
      <dd className="m-0">
        <Money halalas={halalas} bare className={strong ? 'font-bold text-heading' : 'text-body'} />
      </dd>
    </div>
  )
}
