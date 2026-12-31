// Design: project/workshop-flow/ClaimSubmit.dc.html
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { typedHalalas } from '@/screens/finance/money'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading, SuccessState } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MAX_PAGE_SIZE, queryKeys, useCollection } from '@/data/useCollection'
import { can } from '@/data/rbac'
import { isLive, type InsuranceClaimRow, type InsuranceIncidentRow, type InsurancePolicyRow } from '@/data/repository'
import { lifecycle, claimActionFailureMessage } from './api'
import { insuranceEn } from './en-labels'
import { ClaimsCrumbs, LINK_BUTTON, claimHref } from './claims-shared'

/** A new insurance claim (`ClaimSubmit`, `/claims/new`), ported from the
 *  workshop-flow board `ClaimSubmit{,.Mobile}.dc.html`.
 *
 *  Carved out of the «File a claim» modal that used to open inside
 *  `Insurance-Claims` (PLAN.md §2, class B′), with the same request:
 *  `POST /insurance-claims` against a policy, optionally joined to a recorded
 *  incident, for one claimed amount in halalas.
 *
 *  THE INSURER BOUNDARY. The board's primary is «Submit to insurer» and its
 *  success panel says the claim was sent. No insurer integration exists in
 *  this repository (the Integration Center lists every insurer as not
 *  connected, docs/gov-access/REGISTER.md G-02), so this screen records the
 *  claim in the workshop's books and says, in the success panel, that
 *  electronic submission to the insurer is not connected. It never claims the
 *  insurer received anything.
 *
 *  THE NAJM NUMBER (G-09) is typed from the printed report and only its shape
 *  is checked — two letters and eight digits, the same rule as
 *  `repairCaseNajmRef` in the contract. Nothing calls Najm and nothing marks
 *  the number verified. It is optional, as the server has it: a theft or a
 *  glass claim may have no Najm report at all.
 *
 *  What the board draws and this screen does NOT, recorded in WAVE-0:
 *  - «Save draft»: the server has no draft claim; a claim is created submitted.
 *  - the eight mandatory damage-photo angles: a claim row holds no media and
 *    no route attaches a photo to a claim.
 *  - the estimate lines with VAT and «Edit lines»: a claim carries one claimed
 *    figure, and no estimate is joined to it.
 *  - a pre-issued claim number in the header: the number is the server's,
 *    assigned on create, so it appears in the success panel.
 */

/** `repairCaseNajmRef` in `packages/contract/src/entities/repair-case.ts`. The
 *  app does not import the contract package, so the rule is restated here. */
const NAJM_REF = /^[A-Z]{2}\d{8}$/

export function ClaimSubmit() {
  const { t } = usePreferences()
  const { role } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const policies = useCollection('insurancePolicies', { pageSize: MAX_PAGE_SIZE })
  const incidents = useCollection('insuranceIncidents', { pageSize: MAX_PAGE_SIZE })

  const [policyId, setPolicyId] = useState('')
  const [incidentId, setIncidentId] = useState('')
  const [najm, setNajm] = useState('')
  const [amount, setAmount] = useState('')
  const [incidentDate, setIncidentDate] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [filed, setFiled] = useState<InsuranceClaimRow | null>(null)

  const policyRows = (policies.data ?? []) as readonly InsurancePolicyRow[]
  const incidentRows = (incidents.data ?? []) as readonly InsuranceIncidentRow[]
  const chosen = policyRows.find((p) => (p._id ?? p.policyNumber) === policyId)
  const chosenIncident = incidentRows.find((i) => (i._id ?? i.incidentNumber) === incidentId)
  const amountHalalas = typedHalalas(amount) ?? 0
  const amountUnreadable = amount.trim() !== '' && typedHalalas(amount) === null
  const najmRef = najm.replace(/\s/g, '').toUpperCase()
  const najmOk = NAJM_REF.test(najmRef)
  const mayCreate = can('insurance', 'c', role)

  /* Why the primary is off — said next to it, not only in a tooltip. */
  const why = !mayCreate
    ? t('Your role cannot file claims')
    : !policyId
      ? t('Choose the policy the claim is against')
      : najmRef && !najmOk
        ? t('The accident report number is two letters and eight digits')
        : !(amountHalalas > 0)
          ? t(amountUnreadable ? 'Enter an amount such as 6500.00.' : 'Enter the amount claimed')
          : !incidentDate
            ? t('Enter the incident date')
            : !description.trim()
              ? t('Describe what happened')
              : null

  /** Choosing a recorded incident fills the claim's own fields from it — the
   *  date, and the NS7 case fields the server keeps consistent with the
   *  incident. The description stays editable. */
  function pickIncident(nextId: string) {
    setIncidentId(nextId)
    const inc = incidentRows.find((i) => (i._id ?? i.incidentNumber) === nextId)
    if (!inc) return
    setIncidentDate(inc.occurredAt.slice(0, 10))
    setDescription((prev) => (prev.trim() ? prev : inc.description))
  }

  async function submit() {
    if (why) return
    setBusy(true)
    try {
      /* A typed Najm number is the report this claim rests on; without one, the
       * linked incident's own report fields go as they were recorded. */
      const report = najmRef
        ? { reportSource: 'najm', reportReference: najmRef }
        : { reportSource: chosenIncident?.reportSource, reportReference: chosenIncident?.reportReference ?? undefined }
      const row = await lifecycle.submit({
        policyId,
        vehicleId: chosen?.vehicleId ?? undefined,
        vehicleLabel: chosen?.vehicleLabel,
        amountClaimedHalalas: amountHalalas,
        incidentDate,
        description: description.trim(),
        incidentId: chosenIncident?._id ?? chosenIncident?.incidentNumber ?? undefined,
        incidentType: chosenIncident?.incidentType,
        faultStatus: chosenIncident?.faultStatus,
        ...report,
      })
      void client.invalidateQueries({ queryKey: queryKeys.all('insuranceClaims') })
      void client.invalidateQueries({ queryKey: ['insurance', 'claims', 'summary'] })
      setFiled(row)
    } catch (cause) {
      toast.show({
        title: t('Could not file the claim'),
        description: claimActionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  const primary = (
    <Button
      size="lg"
      className={isMobile ? 'w-full' : undefined}
      loading={busy}
      disabled={Boolean(why) || busy}
      onClick={() => void submit()}
    >
      {t(busy ? 'Filing...' : 'File claim')}
    </Button>
  )
  const whyLine = why ? (
    <span className="text-xs font-semibold text-salis-orange-ink" role="note">
      {why}
    </span>
  ) : null

  let content: ReactNode
  if (!isLive) {
    content = (
      <NotAvailable
        title="Claim details"
        reason="Claims are filed on the workshop's server, which this build is not connected to."
      />
    )
  } else if (policies.isLoading) {
    content = <Loading label="Loading policies..." />
  } else if (policies.isError) {
    content = <ErrorState description={policies.error?.message} onRetry={() => void policies.refetch()} />
  } else if (filed) {
    content = <Filed claim={filed} />
  } else if (policyRows.length === 0) {
    /* A claim is filed against a policy, so with none on record there is
     * nothing to fill in: say so instead of drawing a form that cannot submit. */
    content = (
      <Card className="p-6">
        <EmptyState
          icon="ShieldAlert"
          title={t('No insurance policies yet')}
          description={t('A claim is filed against a policy. Add the policy on the Policies tab of Insurance claims, then come back to file.')}
          action={
            <Link to="/insurance-claims" className={LINK_BUTTON}>
              {t('Back to insurance claims')}
            </Link>
          }
        />
      </Card>
    )
  } else {
    content = (
      <div className="flex flex-col gap-4">
        <Card className="grid grid-cols-1 gap-4 px-5 py-4 desktop:grid-cols-3">
          <Summary label="Customer · vehicle">
            {chosen ? (
              <>
                <span className="font-semibold text-heading">{chosen.holder}</span>
                <span dir="ltr" className="text-xs text-muted">
                  {chosen.vehicleLabel}
                </span>
              </>
            ) : (
              <span className="text-muted">—</span>
            )}
          </Summary>
          <Summary label="Insurer · policy">
            {chosen ? (
              <>
                <span className="font-semibold text-heading">{chosen.insurer}</span>
                <span dir="ltr" className="font-mono text-xs text-muted">
                  {chosen.policyNumber}
                </span>
              </>
            ) : (
              <span className="text-muted">—</span>
            )}
          </Summary>
          <Summary label="Accident">
            {chosenIncident ? (
              <>
                <span className="font-semibold text-heading">{t(insuranceEn(chosenIncident.incidentType))}</span>
                <span className="text-xs text-muted">
                  <span dir="ltr">{chosenIncident.occurredAt.slice(0, 10)}</span> ·{' '}
                  {t(insuranceEn(chosenIncident.faultStatus))}
                </span>
              </>
            ) : (
              <span className="text-muted">—</span>
            )}
          </Summary>
        </Card>

        <Card className="flex flex-col gap-3 px-5 py-4">
          <h2 className="m-0 text-base font-bold text-heading">{t('1. Policy and accident report')}</h2>
          <Field id="claim-policy" label="Policy">
            <Select
              id="claim-policy"
              value={policyId}
              disabled={busy || policyRows.length === 0}
              onChange={(e) => setPolicyId(e.target.value)}
              className="h-11 w-full bg-inset px-3.5 font-action text-sm"
            >
              <option value="">{t('Select a policy')}</option>
              {policyRows.map((p) => (
                <option key={p._id ?? p.policyNumber} value={p._id ?? p.policyNumber}>
                  {p.policyNumber} — {p.holder} ({p.vehicleLabel})
                </option>
              ))}
            </Select>
          </Field>
          <Field id="claim-najm" label="Najm report no.">
            <Input
              id="claim-najm"
              inputSize="md"
              dir="ltr"
              autoCapitalize="characters"
              value={najm}
              invalid={Boolean(najmRef) && !najmOk}
              disabled={busy}
              onChange={(e) => setNajm(e.target.value)}
              placeholder="RD24518873"
              aria-describedby="claim-najm-msg"
              className="font-mono"
            />
            <span
              id="claim-najm-msg"
              className={najmRef && !najmOk ? 'text-xs text-salis-orange-ink' : 'text-xs text-muted'}
            >
              {najmRef && najmOk
                ? t('Valid format. Typed from the printed report; not checked with Najm.')
                : t('Two letters, then eight digits, from the printed report. Optional.')}
            </span>
          </Field>
          <Field id="claim-incident-ref" label="Incident (optional)">
            <Select
              id="claim-incident-ref"
              value={incidentId}
              disabled={busy}
              onChange={(e) => pickIncident(e.target.value)}
              className="h-11 w-full bg-inset px-3.5 font-action text-sm"
            >
              <option value="">{t('No linked incident')}</option>
              {incidentRows.map((i) => (
                <option key={i._id ?? i.incidentNumber} value={i._id ?? i.incidentNumber}>
                  {i.incidentNumber} — {t(insuranceEn(i.incidentType))} · {i.occurredAt.slice(0, 10)}
                </option>
              ))}
            </Select>
            {incidentRows.length === 0 ? (
              <span className="text-xs text-muted">
                {t('No incidents are recorded. File without a link, or record one on the Incidents tab.')}
              </span>
            ) : null}
          </Field>
          <div className="grid grid-cols-1 gap-3 desktop:grid-cols-2">
            <Field id="claim-incident" label="Incident date">
              <Input
                id="claim-incident"
                type="date"
                inputSize="md"
                dir="ltr"
                value={incidentDate}
                disabled={busy}
                onChange={(e) => setIncidentDate(e.target.value)}
              />
            </Field>
            <Field id="claim-amount" label="Amount claimed (SAR)">
              <Input
                id="claim-amount"
                inputSize="md"
                inputMode="decimal"
                dir="ltr"
                value={amount}
                invalid={amountUnreadable}
                disabled={busy}
                aria-describedby={amountUnreadable ? 'claim-amount-error' : undefined}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
              />
              {amountUnreadable ? (
                <span id="claim-amount-error" role="alert" className="text-xs text-salis-orange-ink">
                  {t('Enter an amount such as 6500.00.')}
                </span>
              ) : null}
            </Field>
          </div>
          <Field id="claim-desc" label="Description">
            <Textarea
              id="claim-desc"
              rows={3}
              value={description}
              disabled={busy}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('What happened')}
            />
          </Field>
        </Card>

        <Card className="flex flex-col gap-1 px-5 py-4">
          <h2 className="m-0 text-base font-bold text-heading">{t('2. Amount requested')}</h2>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm text-body">{t('Amount claimed')}</span>
            <Money halalas={amountHalalas > 0 ? amountHalalas : 0} className="text-lg font-semibold text-heading" />
          </div>
          <span className="text-xs text-muted">
            {t('The insurer decides the approved amount; it is recorded on the claim when it arrives.')}
          </span>
        </Card>

        {!isMobile ? (
          <div className="flex flex-wrap items-center justify-end gap-3">
            {whyLine}
            {primary}
          </div>
        ) : null}
      </div>
    )
  }

  const actionBar =
    isMobile && isLive && !filed && !policies.isLoading && !policies.isError && policyRows.length > 0 ? (
      <div className="flex flex-col gap-1.5">
        {whyLine}
        {primary}
      </div>
    ) : undefined

  if (isMobile) {
    return (
      <PhoneBoard title="New claim" subtitle={chosen?.holder} actionBar={actionBar}>
        {content}
      </PhoneBoard>
    )
  }

  return (
    <div className="flex w-full max-w-[1040px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <ClaimsCrumbs trail={[['/insurance-claims', 'Insurance claims']]} current={t('New claim')} />
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-[34px] font-bold leading-10 text-heading">{t('New claim')}</h1>
        <span className="text-[15px] text-muted">{t('New insurance claim')}</span>
      </div>
      {content}
    </div>
  )
}

function Summary({ label, children }: { label: string; children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-xs font-semibold text-muted">{t(label)}</span>
      {children}
    </div>
  )
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-muted">
        {t(label)}
      </label>
      {children}
    </div>
  )
}

/** The success panel. It says what happened — the claim is in the workshop's
 *  books — and what did not: nothing was sent to the insurer, because no
 *  insurer integration is connected. */
function Filed({ claim }: { claim: InsuranceClaimRow }) {
  const { t } = usePreferences()
  return (
    <SuccessState>
      <Card className="flex flex-col items-center gap-3 px-6 py-8 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-tint-blue text-salis-blue">
          <Icon name="Check" size={28} />
        </span>
        <h2 className="m-0 text-xl font-bold text-heading">{t('Claim recorded')}</h2>
        <span dir="ltr" className="font-mono text-base font-semibold text-heading">
          {claim.claimNumber}
        </span>
        <p
          role="note"
          className="m-0 flex max-w-[560px] items-start gap-2 rounded-lg border border-salis-orange/[.28] bg-salis-orange/[.07] p-3 text-start text-[13px] leading-relaxed text-body"
        >
          <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" />
          <span>
            {t(
              'Electronic submission to the insurer is not connected. Nothing was sent; send the claim to the insurer through your usual channel and record their decision here.',
            )}
          </span>
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link to={claimHref(claim)} className={LINK_BUTTON}>
            {t('Open claim')}
          </Link>
          <Link to="/insurance-claims" className={LINK_BUTTON}>
            {t('All claims')}
          </Link>
        </div>
      </Card>
    </SuccessState>
  )
}
