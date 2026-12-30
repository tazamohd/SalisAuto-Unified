import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  INSURANCE_STAGE_LABELS,
  insurancePolicyType,
  rules,
  type InsuranceClaimLine,
  type InsuranceJobClaimUpsert,
  type InsuranceJobClaimView,
  type InsurancePolicyType,
} from '@contract'
import { AiSuggestionCard } from '@/components/ui/AiSuggestionCard'
import { Alert } from '@/components/ui/Alert'
import { BiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { DatePill } from '@/components/ui/DatePill'
import { GateChecklist, type Gate } from '@/components/ui/GateChecklist'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { LineDecisionTable, type DecisionLine } from '@/components/ui/LineDecisionTable'
import { Money } from '@/components/ui/Money'
import { MoneySummary } from '@/components/ui/MoneySummary'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { insuranceFlowApi } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import { useSession } from '@/providers/SessionProvider'
import { usePreferences } from '@/providers/PreferencesProvider'
import { fromHalalas, toHalalas } from '@/screens/finance/money'
import { ReadError, useErrorText } from '@/screens/parts/partsFlowBits'
import { DeductibleDesk } from './DeductibleDesk'
import { ClaimPhotos, retryUnlessAnswered, FactRow, InsuranceFlowUnavailable, Stamp, useInsuranceMessage, useLocalized } from './insuranceFlowBits'

/** I1 · Garage claim on the job card (`/insurance-claim?job=`) — HANDOFF §6,
 *  `screens/insurance/Garage-Claim.html`.
 *
 *  The garage enters the claim (policy, Najm number, liability, accident date,
 *  the policyholder's deductible), reviews the estimate lines and their photos,
 *  and submits it to the insurer, whose 24 h clock starts at submission.
 *
 *  What this screen never does:
 *  - decide a line. The insurer's assessor decides; once the claim is sent the
 *    decisions are shown read-only (`LineDecisionTable`).
 *  - call a Najm number «verified». The Najm port is not configured, so the
 *    number is stored as entered and shown as unverified.
 *  - apply the missing-photo hint. It is a suggestion only.
 *  - edit or bill rework. Rework is never billed; extra work after the
 *    insurer's decision goes in as a supplementary estimate that needs a new
 *    insurer decision.
 *
 *  Totals, the coverage split and the SLA are the server's; the insurer is the
 *  job card's payer (`GET /jobs/:id/payer`). */

export function InsuranceJobClaim() {
  const [params] = useSearchParams()
  const job = params.get('job')
  if (!insuranceFlowApi) return <InsuranceFlowUnavailable />
  if (job) return <JobClaim jobId={job} key={job} />
  return <JobPicker />
}

/** The way up to the claims workspace, a link only for a role that may open
 *  it: an advisor files claims from the job card without it. */
function useWorkspaceCrumb() {
  const { canScreen } = useSession()
  return { label: 'Insurance claims', to: canScreen('Insurance-Claims') ? '/insurance-claims' : undefined }
}

function JobPicker() {
  const { t } = usePreferences()
  const workspaceCrumb = useWorkspaceCrumb()
  const jobs = useCollection('jobs', { pageSize: 50 })
  const rows = (jobs.data ?? []).filter((row) => typeof row._id === 'string')
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Insurance claim"
        titleEn="Insurance claim"
        breadcrumb={[workspaceCrumb, { label: 'Insurance claim' }]}
        subtitle="Choose the job card whose insurance claim you are filing."
      />
      <Card padded className="flex flex-col gap-3">
        {jobs.isLoading ? (
          <Loading label="Loading job cards" />
        ) : jobs.isError ? (
          <ReadError error={jobs.error} onRetry={() => void jobs.refetch()} title="Couldn't load the job cards" />
        ) : rows.length === 0 ? (
          <EmptyState icon="Wrench" title="No job cards" description="Job cards appear here once the workshop has opened one." />
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t('Job cards')}>
            {rows.map((row) => (
              <li key={String(row._id)}>
                <Link
                  to={`/insurance-claim?job=${encodeURIComponent(String(row._id))}`}
                  className="flex min-h-11 flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card px-4 py-3 no-underline hover:bg-row-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
                >
                  <MonoId id={String(row.id ?? row._id)} />
                  <span className="text-sm text-body">{String(row.veh ?? '')}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

/* ───────────────────────────────────────────────────────────── the form */

const COVERAGE_LABEL: Record<InsurancePolicyType, string> = {
  comprehensive: 'Comprehensive',
  third_party: 'Third party',
  own_damage: 'Own damage',
}

interface Draft {
  policyNumber: string
  najmNumber: string
  liability: string
  coverageType: InsurancePolicyType
  accidentDate: string
  deductible: string
  note: string
}

function draftOf(view: InsuranceJobClaimView): Draft {
  const claim = view.claim
  return {
    policyNumber: claim?.policyNumber ?? '',
    najmNumber: claim?.najmNumber ?? '',
    liability: claim ? String(claim.liabilityPct) : '100',
    coverageType: claim?.coverageType ?? 'comprehensive',
    accidentDate: claim?.accidentDate ?? '',
    deductible: claim ? fromHalalas(claim.deductibleHalalas).toFixed(2) : '',
    note: view.noteToAssessor ?? '',
  }
}

/** The body the server wants, or the names of the fields that are not ready. */
function bodyOf(draft: Draft, insurerPartnerId: string): { body: InsuranceJobClaimUpsert } | { missing: Set<keyof Draft> } {
  const missing = new Set<keyof Draft>()
  const liability = Number(draft.liability)
  const deductible = draft.deductible.trim() === '' ? 0 : toHalalas(draft.deductible)
  if (draft.policyNumber.trim() === '') missing.add('policyNumber')
  if (draft.najmNumber.trim() === '') missing.add('najmNumber')
  if (draft.liability.trim() === '' || !Number.isInteger(liability) || liability < 0 || liability > 100) missing.add('liability')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.accidentDate)) missing.add('accidentDate')
  if (deductible === null || deductible < 0) missing.add('deductible')
  if (missing.size > 0 || deductible === null) return { missing }
  return {
    body: {
      insurerPartnerId,
      policyNumber: draft.policyNumber.trim(),
      najmNumber: draft.najmNumber.trim(),
      liabilityPct: liability,
      coverageType: draft.coverageType,
      accidentDate: draft.accidentDate,
      deductibleHalalas: deductible,
      ...(draft.note.trim() ? { noteToAssessor: draft.note.trim() } : {}),
    },
  }
}

function JobClaim({ jobId }: { jobId: string }) {
  const key = ['insurance-job-claim', jobId] as const
  const view = useQuery({ queryKey: key, queryFn: () => insuranceFlowApi!.getJobClaim(jobId), retry: retryUnlessAnswered })
  /* The insurer is the job card's payer; once a claim exists it carries its own. */
  const payer = useQuery({
    queryKey: ['job-payer', jobId],
    queryFn: () => insuranceFlowApi!.jobPayer(jobId),
    retry: retryUnlessAnswered,
    enabled: view.isSuccess && view.data.claim === null,
  })
  if (view.isLoading) return <Loading label="Loading the insurance claim" />
  if (view.isError || !view.data) {
    return <ReadError error={view.error} onRetry={() => void view.refetch()} title="Couldn't load the insurance claim" />
  }
  if (view.data.claim === null && payer.isLoading) return <Loading label="Loading the insurance claim" />
  if (view.data.claim === null && payer.isError) {
    return <ReadError error={payer.error} onRetry={() => void payer.refetch()} title="Couldn't load the job card's payer" />
  }
  const insurerPartnerId =
    view.data.claim?.insurerPartnerId ??
    (payer.data?.payerType === 'insurance' ? payer.data.payerPartnerId : null)
  return <ClaimView jobId={jobId} view={view.data} insurerPartnerId={insurerPartnerId} queryKey={key} />
}

function ClaimView({
  jobId,
  view,
  insurerPartnerId,
  queryKey,
}: {
  jobId: string
  view: InsuranceJobClaimView
  insurerPartnerId: string | null
  queryKey: readonly string[]
}) {
  const workspaceCrumb = useWorkspaceCrumb()
  const { t } = usePreferences()
  const errorText = useErrorText()
  const message = useInsuranceMessage()
  const localized = useLocalized()
  const toast = useToast()
  const client = useQueryClient()
  const [draft, setDraft] = useState<Draft>(() => draftOf(view))
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [hintDismissed, setHintDismissed] = useState(false)

  const submitted = view.sla.submittedAt !== null
  const saved = draftOf(view)
  const dirty = (Object.keys(saved) as (keyof Draft)[]).some((field) => saved[field] !== draft[field])
  const deductibleHalalas = draft.deductible.trim() === '' ? 0 : toHalalas(draft.deductible)
  const notInvoiceable = deductibleHalalas !== null && deductibleHalalas >= 0 && !rules.deductibleIsInvoiceable(deductibleHalalas)
  const checked = insurerPartnerId ? bodyOf(draft, insurerPartnerId) : null
  const missing = touched && checked && 'missing' in checked ? checked.missing : new Set<keyof Draft>()
  const set = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }))

  const save = useMutation({
    mutationFn: (body: InsuranceJobClaimUpsert) => insuranceFlowApi!.saveJobClaim(jobId, body),
    onSuccess: (next) => {
      setError(null)
      client.setQueryData(queryKey, next)
      setDraft(draftOf(next))
      toast.show({ title: t('Claim saved') })
    },
    onError: (cause) => setError(cause),
  })
  const submit = useMutation({
    mutationFn: () => insuranceFlowApi!.submitJobClaim(jobId, draft.note.trim() ? { noteToAssessor: draft.note.trim() } : {}),
    onSuccess: (next) => {
      setError(null)
      client.setQueryData(queryKey, next)
      toast.show({ title: t('Claim sent to the insurer') })
    },
    onError: (cause) => {
      setError(cause)
      void client.invalidateQueries({ queryKey })
    },
  })

  const onSave = () => {
    setTouched(true)
    if (!insurerPartnerId || notInvoiceable) return
    const result = bodyOf(draft, insurerPartnerId)
    if ('body' in result) save.mutate(result.body)
  }

  const claim = view.claim
  const stageLabels = Object.values(INSURANCE_STAGE_LABELS).map((label) => label.en)
  const gates: Gate[] = view.repairChecks.map((check) => ({
    key: check.key,
    ok: check.ok,
    blockingReason: check.ok ? null : localized({ en: check.blockingReason ?? '', ar: check.blockingReasonAr ?? check.blockingReason ?? '' }),
    label: check.key === 'insurer_authorization' ? 'Insurer authorization issued' : check.key === 'deductible_paid' ? 'Deductible paid' : undefined,
  }))
  const decided = view.lines.some((line) => line.decision !== 'pending')
  const missingPhotoIds = new Set(rules.linesWithoutPhoto(view.lines))
  const submitBlockedWhy = !claim
    ? t('Save the claim details first.')
    : dirty
      ? t('Save your changes first.')
      : view.lines.length === 0
        ? t('The job card has no estimate lines yet.')
        : null

  return (
    <div className="flex flex-col gap-4" data-testid="insurance-job-claim">
      <PageHeader
        title="Insurance claim"
        titleEn="Insurance claim"
        breadcrumb={[workspaceCrumb, { label: claim?.code ?? 'Insurance claim', code: Boolean(claim) }]}
        meta={[
          ...(claim ? [{ label: 'Claim', value: claim.code, code: true }] : []),
          { label: 'Job card', value: claim?.jobCode ?? jobId, code: Boolean(claim) },
          { label: 'Vehicle', value: `${view.vehicle.label} · ${view.vehicle.plate}` },
        ]}
        secondaryActions={
          <>
            {submitted ? (
              <StatusChip variant="positive" icon={<Icon name="Send" size={12} />}>
                {t(view.supplementary ? 'Supplementary estimate sent' : 'Sent to the insurer')}
              </StatusChip>
            ) : view.canSubmit && !dirty ? (
              <StatusChip variant="attention" icon={<Icon name="Clock" size={12} />}>
                {t('Ready to submit')}
              </StatusChip>
            ) : (
              <StatusChip variant="neutral">{t('Draft')}</StatusChip>
            )}
            {!submitted ? (
              <Button variant="outline" icon="Save" loading={save.isPending} disabled={!insurerPartnerId} onClick={onSave}>
                <BiLabel label="Save draft" size="sm" inline />
              </Button>
            ) : null}
          </>
        }
        primaryAction={
          !submitted ? (
            <Button
              icon="Send"
              loading={submit.isPending}
              disabled={!view.canSubmit || dirty || !claim}
              onClick={() => submit.mutate()}
            >
              <BiLabel label="Submit for approval" size="sm" inline className="[&>span]:text-inherit" />
            </Button>
          ) : undefined
        }
      />

      <WorkflowStepper
        stages={stageLabels}
        current={INSURANCE_STAGE_LABELS[view.stage].en}
        label="Claim stages"
      />

      {!submitted && submitBlockedWhy ? (
        <p className="m-0 text-xs text-muted" data-testid="submit-blocked-why">{submitBlockedWhy}</p>
      ) : null}

      {!insurerPartnerId ? (
        <div data-testid="insurance-no-insurer">
          <Alert variant="warning" title={t('This job card is not paid by an insurer')}>
            {t('Set the insurance payer on the job card before filing a claim.')}
          </Alert>
        </div>
      ) : null}
      {error ? (
        <div data-testid="insurance-claim-error">
          <Alert variant="error" title={t('The claim was not saved')}>
            {errorText(error)}
          </Alert>
        </div>
      ) : null}
      {view.supplementary ? (
        <Alert variant="info" title={t('Supplementary estimate')}>
          {t('Extra work is a new version of the estimate. The insurer must decide it again before the work goes ahead.')}
        </Alert>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card padded className="flex flex-col gap-4">
            <h2 className="m-0"><BiLabel label="Claim details" size="lg" /></h2>
            {submitted && claim ? (
              <dl className="m-0 flex flex-col">
                <FactRow label="Insurer"><span>{claim.insurerName}</span></FactRow>
                <FactRow label="Policy number"><MonoId id={claim.policyNumber} /></FactRow>
                <FactRow label="Najm number">
                  <span className="flex flex-wrap items-center justify-end gap-2">
                    <MonoId id={claim.najmNumber} />
                    <StatusChip variant="neutral" icon={<Icon name="HelpCircle" size={12} />}>{t('Najm not verified')}</StatusChip>
                  </span>
                </FactRow>
                <FactRow label="Liability and cover">
                  <span><span dir="ltr" className="font-mono">{claim.liabilityPct}%</span> · {t(COVERAGE_LABEL[claim.coverageType])}</span>
                </FactRow>
                <FactRow label="Accident date"><DatePill date={claim.accidentDate} /></FactRow>
                <FactRow label="Deductible"><Money halalas={claim.deductibleHalalas} className="text-orange-ink" /></FactRow>
              </dl>
            ) : (
              <form
                className="grid gap-3 sm:grid-cols-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  onSave()
                }}
              >
                {claim ? (
                  <div className="sm:col-span-2">
                    <FactRow label="Insurer"><span>{claim.insurerName}</span></FactRow>
                  </div>
                ) : null}
                <Field label="Policy number" invalid={missing.has('policyNumber')}>
                  <Input dir="ltr" className="font-mono" value={draft.policyNumber} maxLength={40} invalid={missing.has('policyNumber')} onChange={(e) => set({ policyNumber: e.target.value })} />
                </Field>
                <Field label="Najm number" invalid={missing.has('najmNumber')}>
                  <Input dir="ltr" className="font-mono" value={draft.najmNumber} maxLength={40} invalid={missing.has('najmNumber')} onChange={(e) => set({ najmNumber: e.target.value })} />
                  <span className="flex items-start gap-1.5 text-xs text-muted" data-testid="najm-unverified">
                    <Icon name="HelpCircle" size={14} className="mt-0.5 flex-shrink-0" />
                    {message('najmNotConfigured')}
                  </span>
                </Field>
                <Field label="Liability %" invalid={missing.has('liability')}>
                  <Input dir="ltr" inputMode="numeric" className="font-mono" value={draft.liability} invalid={missing.has('liability')} onChange={(e) => set({ liability: e.target.value })} />
                </Field>
                <Field label="Coverage type">
                  <Select value={draft.coverageType} onChange={(e) => set({ coverageType: e.target.value as InsurancePolicyType })}>
                    {insurancePolicyType.options.map((option) => (
                      <option key={option} value={option}>{t(COVERAGE_LABEL[option])}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Accident date" invalid={missing.has('accidentDate')}>
                  <Input type="date" dir="ltr" value={draft.accidentDate} invalid={missing.has('accidentDate')} onChange={(e) => set({ accidentDate: e.target.value })} />
                  {draft.accidentDate ? <DatePill date={draft.accidentDate} /> : null}
                </Field>
                <Field label="Deductible (SAR, incl. VAT)" invalid={missing.has('deductible')}>
                  <Input dir="ltr" inputMode="decimal" className="font-mono" value={draft.deductible} invalid={missing.has('deductible') || notInvoiceable} onChange={(e) => set({ deductible: e.target.value })} />
                  {notInvoiceable ? (
                    <span role="alert" className="flex items-start gap-1.5 text-xs text-orange-ink">
                      <Icon name="AlertTriangle" size={14} className="mt-0.5 flex-shrink-0" />
                      {message('deductibleNotInvoiceable')}
                    </span>
                  ) : null}
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Note to the insurer assessor">
                    <Textarea rows={2} maxLength={2000} value={draft.note} onChange={(e) => set({ note: e.target.value })} />
                  </Field>
                </div>
                {touched && missing.size > 0 ? (
                  <p role="alert" className="m-0 flex items-center gap-2 text-sm text-orange-ink sm:col-span-2">
                    <Icon name="AlertTriangle" size={16} />
                    {t('Complete the highlighted fields.')}
                  </p>
                ) : null}
                <button type="submit" className="sr-only" tabIndex={-1}>{t('Save draft')}</button>
              </form>
            )}
            {submitted && view.noteToAssessor ? (
              <p className="m-0 text-sm text-body"><span className="text-muted">{t('Note to the insurer assessor')}: </span>{view.noteToAssessor}</p>
            ) : null}
          </Card>

          <Card padded className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="m-0"><BiLabel label="Estimate lines" size="lg" /></h2>
              <span className="text-sm text-muted">
                {t('Photos')}: <span dir="ltr" className="font-mono">{view.photoCount}</span>
              </span>
            </div>
            {view.lines.length === 0 ? (
              <EmptyState icon="FileText" title="No estimate lines" description="Add the estimate lines on the job card; they appear here." />
            ) : submitted || decided ? (
              <LineDecisionTable lines={view.lines.map(toDecisionLine)} readOnly />
            ) : (
              <DataTable
                caption="Estimate lines"
                columns={lineColumns(t, missingPhotoIds)}
                rows={view.lines}
                rowKey={(line) => line.lineId}
                mobileCard={(line) => <LineCard line={line} missingPhoto={missingPhotoIds.has(line.lineId)} />}
              />
            )}
            <p className="m-0 flex items-start gap-2 text-xs text-muted" data-testid="rework-never-billed">
              <Icon name="RotateCcw" size={14} className="mt-0.5 flex-shrink-0" />
              {t('Rework after a failed quality check is never billed and is not part of this claim.')}
            </p>
            <MoneySummary lines={[]} serverTotals={view.totals.requested} />
            {decided ? (
              <section aria-label={t('Approved by the insurer')} className="flex flex-col gap-2" data-testid="claim-approved-totals">
                <BiLabel label="Approved by the insurer" size="md" />
                <MoneySummary lines={[]} serverTotals={view.totals.approved} />
              </section>
            ) : null}
          </Card>
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          <Card padded className="flex flex-col gap-3" data-testid="coverage-split">
            <h2 className="m-0"><BiLabel label="Coverage" size="lg" /></h2>
            <dl className="m-0 flex flex-col">
              <FactRow label="Estimate total (incl. VAT)"><Money halalas={view.coverage.totalHalalas} /></FactRow>
              <FactRow label="Deductible"><Money halalas={view.coverage.deductibleHalalas} className="text-orange-ink" /></FactRow>
              <FactRow label="Insurer share"><Money halalas={view.coverage.insurerShareHalalas} className="font-bold text-heading" /></FactRow>
            </dl>
            <p className="m-0 text-xs text-muted">
              {t('The insurer answers within 24 hours of submission.')}{' '}
              {submitted ? (
                <>
                  {t('Sent')}: <Stamp at={view.sla.submittedAt} className="inline-block align-top" />
                </>
              ) : null}
            </p>
          </Card>

          {view.suggestion && !hintDismissed && !submitted ? (
            <AiSuggestionCard onDismiss={() => setHintDismissed(true)}>
              <p className="m-0" data-testid="missing-photo-suggestion">{localized(view.suggestion.message)}</p>
            </AiSuggestionCard>
          ) : null}

          {claim?.authorizationCode ? (
            <Card padded tint="blue" className="flex flex-col gap-2" data-testid="claim-authorization">
              <BiLabel label="Authorization" size="md" />
              <MonoId id={claim.authorizationCode} />
              {claim.conditions ? (
                <p className="m-0 text-sm text-body"><span className="text-muted">{t('Conditions')}: </span>{claim.conditions}</p>
              ) : null}
            </Card>
          ) : null}

          {submitted ? <GateChecklist gates={gates} /> : null}
          {submitted ? <DeductibleDesk jobId={jobId} view={view} queryKey={queryKey} /> : null}
          <ClaimPhotos mediaIds={view.lines.flatMap((line) => line.photoMediaIds)} />

          <Card padded className="flex flex-col gap-3">
            <h2 className="m-0"><BiLabel label="Activity" size="lg" /></h2>
            {view.activity.length === 0 ? (
              <p className="m-0 text-sm text-muted">{t('No activity yet.')}</p>
            ) : (
              <ol className="m-0 flex list-none flex-col gap-3 p-0">
                {view.activity.map((entry, index) => (
                  <li key={`${entry.at}-${index}`} className="flex flex-col gap-0.5 border-b border-border pb-3 last:border-b-0 last:pb-0">
                    <span className="text-sm font-semibold text-heading">{localized({ en: entry.action, ar: entry.actionAr })}</span>
                    <Stamp at={entry.at} />
                    {entry.actorName ? <span className="text-xs text-muted">{entry.actorName}</span> : null}
                    {entry.note ? <span className="text-xs text-body">{entry.note}</span> : null}
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </aside>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; invalid?: boolean; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <BiLabel label={label} size="sm" />
      {children}
    </label>
  )
}

function toDecisionLine(line: InsuranceClaimLine): DecisionLine {
  return {
    id: line.lineId,
    type: line.type,
    description: line.description,
    descriptionAr: line.descriptionAr,
    qty: line.qty,
    unitHalalas: line.unitHalalas,
    totalHalalas: line.totalHalalas,
    decision: line.decision,
    approvedHalalas: line.approvedHalalas,
    reason: line.reason,
    photoCount: line.photoCount,
  }
}

const TYPE_LABEL = { part: 'Part', labour: 'Labour', paint: 'Paint' } as const

/** The photo count of a line: blue when it has evidence, orange with the word
 *  «required» when it has none, so the gap is never told by colour alone. */
function PhotoChip({ count, missing }: { count: number; missing: boolean }) {
  const { t } = usePreferences()
  if (missing) {
    return (
      <StatusChip variant="attention" icon={<Icon name="Camera" size={12} />}>
        <span dir="ltr" className="font-mono">0</span> · {t('required')}
      </StatusChip>
    )
  }
  return (
    <StatusChip variant="positive" icon={<Icon name="Camera" size={12} />}>
      <span dir="ltr" className="font-mono">{count}</span>
    </StatusChip>
  )
}

function lineColumns(t: (key: string) => string, missingPhotoIds: ReadonlySet<string>): Column<InsuranceClaimLine>[] {
  return [
    {
      header: 'Description',
      key: 'description',
      cell: (line) => (
        <span className="flex flex-col">
          {line.descriptionAr && line.descriptionAr !== line.description ? (
            <>
              <span lang="ar">{line.descriptionAr}</span>
              <span lang="en" className="text-xs text-muted">{line.description}</span>
            </>
          ) : (
            <span>{line.description}</span>
          )}
        </span>
      ),
    },
    { header: 'Type', key: 'type', cell: (line) => <StatusChip variant="neutral">{t(TYPE_LABEL[line.type])}</StatusChip> },
    { header: 'Qty', key: 'qty', numeric: true, code: true, cell: (line) => String(line.qty) },
    { header: 'Unit price', key: 'unit', kind: 'money', cell: (line) => <Money halalas={line.unitHalalas} bare /> },
    { header: 'Total', key: 'total', kind: 'money', cell: (line) => <Money halalas={line.totalHalalas} bare /> },
    { header: 'Photos', key: 'photos', cell: (line) => <PhotoChip count={line.photoCount} missing={missingPhotoIds.has(line.lineId)} /> },
  ]
}

function LineCard({ line, missingPhoto }: { line: InsuranceClaimLine; missingPhoto: boolean }) {
  const { t, rtl } = usePreferences()
  const name = rtl && line.descriptionAr ? line.descriptionAr : line.description
  return (
    <div className="flex flex-col gap-2 p-1">
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 text-sm font-semibold text-heading">{name}</span>
        <Money halalas={line.totalHalalas} className="text-sm text-body" />
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <StatusChip variant="neutral">{t(TYPE_LABEL[line.type])}</StatusChip>
        <span dir="ltr" className="font-mono">{line.qty} × </span>
        <Money halalas={line.unitHalalas} bare />
        <PhotoChip count={line.photoCount} missing={missingPhoto} />
      </div>
    </div>
  )
}
