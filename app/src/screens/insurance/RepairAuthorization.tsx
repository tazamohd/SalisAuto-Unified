import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { SummaryRow, formatSar } from '@/components/ui/Money'
import { typedHalalas } from '@/screens/finance/money'
import { PlateTag } from '@/components/ui/PlateTag'
import { StatusChip } from '@/components/ui/StatusChip'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, queryKeys } from '@/data/useCollection'
import { can } from '@/data/rbac'
import { DATE_TIME, formatDate } from '@/lib/format'
import {
  isLive,
  type RepairCaseLineRow,
  type RepairCaseRow,
  type RepairCaseStage,
  type RepairCaseWorkspace,
} from '@/data/repository'
import { claimActionFailureMessage } from './api'
import { STAGES, STAGE_EN, StageMeter, StagePill, api } from './repair-case-shared'
import { StageCard } from './RepairCaseStages'

/** The repair-authorization workspace tab — the garage's side of an
 *  insurer-funded repair, stage by stage (server:
 *  `routes/repair-cases.ts`, contract: `entities/repair-case.ts`).
 *
 *  Eight stages with a rail across the top of the detail; each stage renders
 *  one action card whose gates mirror the server's (which re-checks all of
 *  them: RLS, `insurance` RBAC, the OTP-before-consent rule, segregation of
 *  duties on the decision, the approval ceiling, and the ZATCA/payment
 *  blockers on close). Live only — a stage move cannot be faked on fixtures,
 *  so the fixture build shows the honest connect notice instead. */

// ── the tab panel ────────────────────────────────────────────────────────────

export function RepairAuthorizationPanel() {
  const { t, language } = usePreferences()
  const { role } = useSession()
  const cases = useCollection('repairCases')
  const [filter, setFilter] = useState<'all' | RepairCaseStage>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const rows = (cases.data ?? []) as readonly RepairCaseRow[]
  const shown = useMemo(() => (filter === 'all' ? rows : rows.filter((r) => r.stage === filter)), [rows, filter])
  const canCreate = can('insurance', 'c', role)

  if (!isLive) {
    return (
      <NotAvailable
        title="Repair authorization"
        reason="Insurance records are kept on the workshop's server, which this build is not connected to."
      />
    )
  }
  if (cases.isLoading) return <Loading label="Loading repair cases..." />
  if (cases.isError) {
    return <ErrorState description={cases.error?.message} onRetry={() => void cases.refetch()} />
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ChipGroup label={t('Filter by stage')}>
          {(['all', ...STAGES] as const).map((key) => (
            <Chip
              key={key}
              label={key === 'all' ? t('All') : t(STAGE_EN[key])}
              selected={filter === key}
              onToggle={() => setFilter(key)}
            />
          ))}
        </ChipGroup>
        <Button
          size="sm"
          onClick={() => setCreating(true)}
          disabled={!canCreate}
          title={canCreate ? undefined : t('Your role cannot open repair cases')}
        >
          <Icon name="Plus" size={14} />
          {t('New repair case')}
        </Button>
      </div>

      {shown.length === 0 ? (
        <Card className="p-4">
          <EmptyState
            icon="ShieldCheck"
            title={t('No repair cases here')}
            description={
              filter === 'all'
                ? t('No insurer-funded repairs are on file yet. Open one to start the workflow.')
                : t('No repair cases are at this stage.')
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <ul className="m-0 flex list-none flex-col p-0">
            {shown.map((row, index) => (
              <li
                key={row._id ?? `${row.caseNumber}-${index}`}
                className={
                  'flex flex-wrap items-start gap-3 p-3.5 sm:flex-nowrap ' +
                  (index ? 'border-0 border-t border-solid border-border' : '')
                }
              >
                <span className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-tint-blue text-salis-blue">
                  <Icon name="ShieldAlert" size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[13px] font-bold text-heading" dir="ltr">
                      {row.claimRef}
                    </span>
                    <StagePill row={row} />
                  </div>
                  <p className="mt-1 text-[13px] font-semibold text-heading">
                    <span dir="ltr">
                      {row.vehicleMake} {row.vehicleYear} · {row.vehiclePlate}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {language === 'ar' ? (row.insurerNameAr ?? row.insurerName) : row.insurerName}
                  </p>
                  <StageMeter stage={row.stage} />
                </div>
                <div className="flex flex-shrink-0 items-center">
                  <Button variant="outline" size="sm" onClick={() => setSelectedId(row._id ?? row.caseNumber)}>
                    {t('Open')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {selectedId ? <RepairCaseDetail id={selectedId} onClose={() => setSelectedId(null)} /> : null}
      {creating ? <NewRepairCase onClose={() => setCreating(false)} onCreated={(id) => setSelectedId(id)} /> : null}
    </div>
  )
}


// ── new case ─────────────────────────────────────────────────────────────────

const EMPTY_DRAFT = {
  insurerName: '',
  insurerNameAr: '',
  policyNo: '',
  claimRef: '',
  najmRef: '',
  lossDate: '',
  vehicleMake: '',
  vehicleYear: '',
  vehiclePlate: '',
  vehicleVin: '',
  policyVin: '',
  policyPlate: '',
  holderName: '',
  holderIdLast4: '',
  holderPhone: '',
  deductibleSar: '',
}

function NewRepairCase({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const [busy, setBusy] = useState(false)

  const set = (key: keyof typeof EMPTY_DRAFT) => (value: string) => setDraft((d) => ({ ...d, [key]: value }))
  const required = [
    draft.insurerName,
    draft.policyNo,
    draft.claimRef,
    draft.lossDate,
    draft.vehicleMake,
    draft.vehicleYear,
    draft.vehiclePlate,
    draft.vehicleVin,
    draft.policyVin,
    draft.policyPlate,
    draft.holderName,
    draft.holderIdLast4,
    draft.holderPhone,
  ]
  const complete = required.every((v) => v.trim().length > 0)
  const deductibleHalalas = typedHalalas(draft.deductibleSar)
  const deductibleUnreadable = draft.deductibleSar.trim() !== '' && deductibleHalalas === null

  async function create() {
    setBusy(true)
    try {
      const row = await api().create({
        insurerName: draft.insurerName.trim(),
        insurerNameAr: draft.insurerNameAr.trim() || undefined,
        policyNo: draft.policyNo.trim().toUpperCase(),
        claimRef: draft.claimRef.trim().toUpperCase(),
        najmRef: draft.najmRef.trim().toUpperCase() || undefined,
        lossDate: draft.lossDate,
        vehicleMake: draft.vehicleMake.trim(),
        vehicleYear: Number(draft.vehicleYear),
        vehiclePlate: draft.vehiclePlate.trim(),
        vehicleVin: draft.vehicleVin.trim().toUpperCase(),
        policyVin: draft.policyVin.trim().toUpperCase(),
        policyPlate: draft.policyPlate.trim(),
        holderName: draft.holderName.trim(),
        holderIdLast4: draft.holderIdLast4.trim(),
        holderPhone: draft.holderPhone.trim(),
        deductibleHalalas: deductibleHalalas ?? undefined,
      })
      void client.invalidateQueries({ queryKey: queryKeys.all('repairCases') })
      toast.show({ title: t('Repair case opened'), description: row.caseNumber })
      onClose()
      if (row._id) onCreated(row._id)
    } catch (cause) {
      toast.show({
        title: t('Could not open the case'),
        description: claimActionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  const field = (label: string, key: keyof typeof EMPTY_DRAFT, props?: { placeholder?: string; dir?: 'ltr'; error?: string }) => (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-xs font-semibold uppercase tracking-[.04em] text-muted">{t(label)}</span>
      <Input
        value={draft[key]}
        onChange={(e) => set(key)(e.target.value)}
        placeholder={props?.placeholder}
        dir={props?.dir}
        invalid={Boolean(props?.error)}
        aria-label={t(label)}
        aria-describedby={props?.error ? `repair-case-${key}-error` : undefined}
      />
      {props?.error ? (
        <span id={`repair-case-${key}-error`} role="alert" className="text-xs text-orange-ink">
          {t(props.error)}
        </span>
      ) : null}
    </label>
  )

  return (
    <Modal open onClose={onClose} variant="lifecycle" icon="FilePlus" title={t('New repair case')} dismissible={!busy}>
      <div className="flex flex-col gap-4">
        <p className="text-[12px] text-muted">
          {t('Capture the references exactly as printed on the policy schedule and the accident report. The server checks formats and duplicates before the case can move on.')}
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {field('Insurer', 'insurerName')}
          {field('Insurer (Arabic)', 'insurerNameAr')}
          {field('Policy no.', 'policyNo', { placeholder: 'MTR-1048821', dir: 'ltr' })}
          {field('Claim ref.', 'claimRef', { placeholder: 'CLM-2026-004812', dir: 'ltr' })}
          {field('Accident report no.', 'najmRef', { placeholder: 'RD26104455', dir: 'ltr' })}
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-[.04em] text-muted">{t('Loss date')}</span>
            <Input
              type="date"
              value={draft.lossDate}
              onChange={(e) => set('lossDate')(e.target.value)}
              aria-label={t('Loss date')}
            />
          </label>
          {field('Vehicle make', 'vehicleMake')}
          {field('Vehicle year', 'vehicleYear', { dir: 'ltr' })}
          {field('Plate', 'vehiclePlate', { dir: 'ltr' })}
          {field('VIN on vehicle', 'vehicleVin', { dir: 'ltr' })}
          {field('VIN on policy', 'policyVin', { dir: 'ltr' })}
          {field('Plate on policy', 'policyPlate', { dir: 'ltr' })}
          {field('Policyholder', 'holderName')}
          {field('Last 4 digits of ID / Iqama', 'holderIdLast4', { dir: 'ltr' })}
          {field('Policyholder phone', 'holderPhone', { dir: 'ltr' })}
          {field('Deductible (SAR)', 'deductibleSar', {
            dir: 'ltr',
            error: deductibleUnreadable ? 'Enter an amount such as 450 or 450.00, or leave it empty.' : undefined,
          })}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button onClick={() => void create()} disabled={busy || !complete || deductibleUnreadable}>
            {t('Open repair case')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ── detail ───────────────────────────────────────────────────────────────────

function RepairCaseDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = usePreferences()
  const client = useQueryClient()
  const workspace = useQuery({
    queryKey: ['repairCases', 'workspace', id],
    queryFn: () => api().workspace(id),
    enabled: isLive,
    retry: false,
  })
  const ws = workspace.data as RepairCaseWorkspace | undefined

  function refresh() {
    void client.invalidateQueries({ queryKey: queryKeys.all('repairCases') })
    void client.invalidateQueries({ queryKey: ['repairCases', 'workspace', id] })
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="lifecycle"
      icon="ShieldAlert"
      title={ws ? ws.case.caseNumber : t('Repair case')}
      meta={ws ? <StagePill row={ws.case} /> : undefined}
      dismissible
      className="max-w-[1040px]"
    >
      {workspace.isLoading ? <Loading label="Loading repair case..." /> : null}
      {workspace.isError ? (
        <ErrorState
          description={claimActionFailureMessage(workspace.error, t('The repair case could not be loaded.'))}
          onRetry={() => void workspace.refetch()}
        />
      ) : null}
      {ws ? <RepairCaseBody ws={ws} onChanged={refresh} /> : null}
    </Modal>
  )
}

function RepairCaseBody({ ws, onChanged }: { ws: RepairCaseWorkspace; onChanged: () => void }) {
  const { t, language } = usePreferences()
  const row = ws.case
  /* A rejection closes the file straight from review, and a void straight
   * from intake or verify, so the rail must not paint the stages either one
   * skipped as done. */
  const railStage: RepairCaseStage =
    row.outcome === 'rejected' ? 'review' : row.outcome === 'void' ? 'verify' : row.stage
  const insurer = language === 'ar' ? (row.insurerNameAr ?? row.insurerName) : row.insurerName
  return (
    <div className="flex flex-col gap-6">
      {/* claim card header: what the car is and every reference the file carries */}
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip tone="progress">{t('Repair case')}</StatusChip>
          <span className="font-mono text-sm font-semibold text-heading" dir="ltr">
            {row.caseNumber}
          </span>
          <PlateTag plate={row.vehiclePlate} />
        </div>
        <h3 className="m-0 font-display text-2xl font-bold text-heading">
          {row.vehicleMake}{' '}
          <span dir="ltr" className="font-mono">
            {row.vehicleYear}
          </span>
        </h3>
        <dl className="m-0 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted">
          <Ref label="Insurer" value={insurer} />
          <Ref label="Policy no." value={row.policyNo} mono />
          <Ref label="Claim ref." value={row.claimRef} mono />
          <Ref label="Accident report no." value={row.najmRef ?? '—'} mono />
          <Ref label="Loss date" value={row.lossDate} mono />
          {row.authorizationNo ? <Ref label="Authorization no." value={row.authorizationNo} mono /> : null}
        </dl>
      </header>

      {row.stage === 'review' && row.submittedAt ? (
        <Alert variant="warning" title={t('Awaiting the insurer decision')}>
          {t('Submitted to the insurer on')}{' '}
          <span dir="ltr">{formatDate(row.submittedAt, language, DATE_TIME)}</span>.{' '}
          {t('The repair does not start until the insurer decides.')}
        </Alert>
      ) : null}

      <WorkflowStepper stages={STAGES.map((s) => STAGE_EN[s])} current={STAGE_EN[railStage]} />

      <div className="flex flex-wrap items-start gap-6">
        <EstimateSection ws={ws} />
        <aside aria-label={t('Who pays what')} className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <PaySplit ws={ws} />
          <VerificationChecks row={row} />
        </aside>
      </div>

      <StageCard ws={ws} onChanged={onChanged} />
      {ws.decisions.length ? <DecisionHistory ws={ws} /> : null}
    </div>
  )
}

function Ref({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-baseline gap-1.5">
      <dt>{t(label)}</dt>
      <dd className={'m-0 font-semibold text-heading' + (mono ? ' font-mono' : '')} dir={mono ? 'ltr' : undefined}>
        {value}
      </dd>
    </div>
  )
}

/** Where the insurer's answer stands. The decision is recorded on the whole
 *  estimate revision (`repair_case_decisions`), so it is one chip for the
 *  table, never a per-line verdict the server does not hold. */
function DecisionChip({ row }: { row: RepairCaseRow }) {
  const { t } = usePreferences()
  if (row.outcome === 'void') return <StatusChip tone="neutral">{t('Voided')}</StatusChip>
  if (row.outcome === 'rejected') return <StatusChip tone="attention">{t('Rejected by insurer')}</StatusChip>
  // A supplement bumps the revision and reopens evidence without clearing the
  // earlier approved amount, so the open revision's state is read first; the
  // approval is shown only once no newer revision is pending.
  if (row.stage === 'review') return <StatusChip tone="attention">{t('Awaiting the insurer decision')}</StatusChip>
  if (row.amendmentNote) {
    return (
      <StatusChip tone="attention">
        {t(row.approvedHalalas != null ? 'Supplement requested' : 'Amendment requested')}
      </StatusChip>
    )
  }
  if (row.approvedHalalas != null) return <StatusChip tone="done">{t('Approved by insurer')}</StatusChip>
  return <StatusChip tone="neutral">{t('Not sent to the insurer')}</StatusChip>
}

const LINE_KIND_LABEL: Record<RepairCaseLineRow['kind'], string> = { part: 'Part', labour: 'Labour', paint: 'Paint' }

function LineKindLabel({ kind }: { kind: RepairCaseLineRow['kind'] }) {
  const { t } = usePreferences()
  return <>{t(LINE_KIND_LABEL[kind])}</>
}

const ESTIMATE_COLUMNS: readonly Column<RepairCaseLineRow>[] = [
  { header: 'Item', cell: (l) => l.description },
  { header: 'Line type', cell: (l) => <LineKindLabel kind={l.kind} /> },
  { header: 'Quantity', cell: (l) => String(l.quantity), code: true },
  { header: 'Requested amount', cell: (l) => l.amountHalalas, kind: 'money' },
]

function EstimateSection({ ws }: { ws: RepairCaseWorkspace }) {
  const { t } = usePreferences()
  const row = ws.case
  const damage = ws.photos.filter((p) => p.phase === 'damage').length
  return (
    <section aria-label={t('Estimate lines')} className="flex min-w-0 flex-[999_1_560px] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 font-display text-xl font-bold text-heading">
          {row.submittedAt ? t('Estimate sent') : t('Estimate')}{' '}
          <span className="text-sm font-semibold text-muted">
            · {t('rev')} {row.estimateRev}
          </span>
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] text-muted">
            {damage} {t('damage photos attached')}
          </span>
          <DecisionChip row={row} />
        </div>
      </div>
      <DataTable
        caption="Estimate lines"
        columns={ESTIMATE_COLUMNS}
        rows={ws.lines}
        rowKey={(l) => l._id ?? String(l.lineNo)}
        emptyState={{ title: 'No estimate lines yet', description: 'The estimate is built at the damage evidence stage.' }}
      />
      {ws.lines.length ? (
        <div className="flex w-full max-w-64 flex-col gap-1 self-end">
          <SummaryRow label={t('Subtotal')} halalas={ws.estimateSubtotalHalalas} />
          <SummaryRow label={t('VAT 15%')} halalas={ws.estimateVatHalalas} muted />
        </div>
      ) : null}
    </section>
  )
}

/** The deductible is the customer's; the insurer carries the rest of what it
 *  approved (the server refuses an approval at or below the deductible). Until
 *  a decision exists the insurer share is read off the submitted estimate and
 *  labelled as estimated. */
function PaySplit({ ws }: { ws: RepairCaseWorkspace }) {
  const { t } = usePreferences()
  const row = ws.case
  const approved = row.approvedHalalas
  const base = approved ?? ws.estimateSubtotalHalalas
  const insurerShare = Math.max(0, base - row.deductibleHalalas)
  return (
    <Card padded className="flex flex-col gap-3">
      <h3 className="m-0 font-display text-xl font-bold text-heading">{t('Who pays what')}</h3>
      <SummaryRow label={t('Deductible on the customer')} halalas={row.deductibleHalalas} />
      <SummaryRow
        label={approved != null ? t('Insurer share (excl. VAT)') : t('Insurer share, estimated (excl. VAT)')}
        halalas={insurerShare}
      />
      <p className="m-0 text-xs text-muted">
        {t('Two invoices at settlement: the customer is invoiced for the deductible and the insurer for the rest.')}
      </p>
    </Card>
  )
}

function VerificationChecks({ row }: { row: RepairCaseRow }) {
  const { t } = usePreferences()
  const checks: readonly [boolean, string, string][] = [
    [row.vehicleVin === row.policyVin, 'VIN matches the policy', 'VIN does not match the policy'],
    [row.vehiclePlate === row.policyPlate, 'Plate matches the policy', 'Plate does not match the policy'],
    [Boolean(row.holderVerifiedAt), 'Policyholder ID verified', 'Policyholder ID not verified yet'],
    [Boolean(row.otpVerifiedAt), 'Policyholder OTP verified', 'Policyholder OTP not verified yet'],
    [
      Boolean(row.consentShareAt && row.consentUseAt),
      'Customer consent recorded',
      'Customer consent not recorded',
    ],
  ]
  return (
    <Card padded className="flex flex-col gap-3">
      <h3 className="m-0 font-display text-xl font-bold text-heading">{t('Verification')}</h3>
      <p className="m-0 text-[13px] text-body">
        {row.holderName} ·{' '}
        <span className="font-mono" dir="ltr">
          •••• {row.holderIdLast4}
        </span>
      </p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {checks.map(([ok, okLabel, badLabel]) => (
          <li key={okLabel} className="flex items-center gap-2 text-[13px]">
            <Icon
              name={ok ? 'Check' : 'AlertTriangle'}
              size={16}
              className={ok ? 'flex-shrink-0 text-salis-blue' : 'flex-shrink-0 text-orange-ink'}
            />
            <span className={ok ? 'text-heading' : 'font-semibold text-orange-ink'}>{t(ok ? okLabel : badLabel)}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function DecisionHistory({ ws }: { ws: RepairCaseWorkspace }) {
  const { t } = usePreferences()
  const label: Record<string, string> = {
    approve: 'Approved',
    amend: 'Amendment requested',
    reject: 'Rejected',
    supplement: 'Supplement requested',
  }
  return (
    <Card className="p-3.5">
      <h3 className="m-0 text-xs font-semibold uppercase tracking-[.04em] text-muted">{t('Decision history')}</h3>
      <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
        {ws.decisions
          .slice()
          .reverse()
          .map((d, i) => (
            <li key={d._id ?? i} className="text-[12.5px] text-body">
              <span className="font-semibold text-heading">{t(label[d.decisionType] ?? d.decisionType)}</span>
              {d.amountHalalas != null ? (
                <span className="font-mono" dir="ltr">
                  {' '}
                  {formatSar(d.amountHalalas / 100)}
                </span>
              ) : null}
              {d.authorizationNo ? (
                <span className="font-mono text-muted" dir="ltr">
                  {' '}
                  · {d.authorizationNo}
                </span>
              ) : null}
              <span className="text-muted"> · {t('rev')} {d.rev}</span>
              {d.note ? <p className="m-0 mt-0.5 text-[12px] text-muted">{d.note}</p> : null}
            </li>
          ))}
      </ul>
    </Card>
  )
}
