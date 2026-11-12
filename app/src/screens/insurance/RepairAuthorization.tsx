import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { formatSar, parseSar } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, queryKeys } from '@/data/useCollection'
import { can } from '@/data/rbac'
import {
  isLive,
  type RepairCaseRow,
  type RepairCaseStage,
  type RepairCaseWorkspace,
} from '@/data/repository'
import { claimActionFailureMessage } from './api'
import { ConnectApi } from './bits'
import { STAGES, STAGE_EN, StageMeter, StagePill, api } from './repair-case-shared'
import { InsurerReviewPanel } from './InsurerReviewPanel'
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
      <ConnectApi
        icon="ShieldAlert"
        title="No repair cases to show"
        description="Repair authorizations live on the server: identity checks, consent OTPs, insurer decisions and the ZATCA-gated close cannot be faked. Connect a live API to work insurer-funded repairs."
        collection="repairCases"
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
        deductibleHalalas: draft.deductibleSar ? Math.round(parseSar(draft.deductibleSar) * 100) : undefined,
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

  const field = (label: string, key: keyof typeof EMPTY_DRAFT, props?: { placeholder?: string; dir?: 'ltr' }) => (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-xs font-semibold uppercase tracking-[.04em] text-muted">{t(label)}</span>
      <Input
        value={draft[key]}
        onChange={(e) => set(key)(e.target.value)}
        placeholder={props?.placeholder}
        dir={props?.dir}
        aria-label={t(label)}
      />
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
          {field('Deductible (SAR)', 'deductibleSar', { dir: 'ltr' })}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button onClick={() => void create()} disabled={busy || !complete}>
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
  const rejected = row.outcome === 'rejected'
  const voided = row.outcome === 'void'
  const idx = rejected ? STAGES.indexOf('review') : voided ? STAGES.indexOf('verify') : STAGES.indexOf(row.stage)
  return (
    <div className="flex flex-col gap-4">
      {/* stage rail */}
      <ol className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
        {STAGES.map((s, i) => (
          <li key={s} className="flex items-center gap-1.5 text-xs">
            <span
              className={
                'flex h-5 w-5 items-center justify-center rounded-full border border-solid font-mono text-[10px] ' +
                (i < idx || row.outcome === 'completed'
                  ? 'border-salis-blue bg-salis-blue text-white'
                  : i === idx
                    ? 'border-salis-orange text-salis-orange-ink'
                    : 'border-border text-muted')
              }
              aria-hidden="true"
            >
              {i < idx || row.outcome === 'completed' ? '✓' : i + 1}
            </span>
            <span className={i === idx ? 'font-semibold text-heading' : 'text-muted'}>{t(STAGE_EN[s])}</span>
          </li>
        ))}
      </ol>

      {/* references */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
        <Fact label="Claim ref." value={row.claimRef} mono />
        <Fact label="Policy no." value={row.policyNo} mono />
        <Fact label="Accident report no." value={row.najmRef ?? '—'} mono />
        <Fact label="Insurer" value={language === 'ar' ? (row.insurerNameAr ?? row.insurerName) : row.insurerName} />
        <Fact label="Loss date" value={row.lossDate} mono />
        {row.authorizationNo ? <Fact label="Authorization no." value={row.authorizationNo} mono /> : null}
        <Fact label="Vehicle" value={`${row.vehicleMake} ${row.vehicleYear} · ${row.vehiclePlate}`} />
        <Fact label="Policyholder" value={row.holderName} />
        <Fact label="ID / Iqama" value={`•••• ${row.holderIdLast4}`} mono />
      </div>

      <StageCard ws={ws} onChanged={onChanged} />
      <InsurerReviewPanel ws={ws} onChanged={onChanged} />
      {ws.decisions.length ? <DecisionHistory ws={ws} /> : null}
    </div>
  )
}

function Fact({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  const { t } = usePreferences()
  return (
    <div className="min-w-0">
      <p className="m-0 text-[10px] font-semibold uppercase tracking-[.06em] text-muted">{t(label)}</p>
      <p className={'m-0 truncate text-[13px] text-heading' + (mono ? ' font-mono' : '')} dir={mono ? 'ltr' : undefined}>
        {value}
      </p>
    </div>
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
