import { useId, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { zatcaBlockingSellerProblems, type ZatcaSellerProblem } from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { zatcaAdminApi, type ZatcaComplianceCheckResult, type ZatcaStatusView } from '@/data/repository/apis-zatca'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoteLine } from './taxIdentity'

/** ZATCA Phase 2 onboarding, driven from the e-invoicing settings screen.
 *
 *  It shows the one next step the server will accept for this organization's
 *  EGS unit and nothing else; the server enforces the order and refuses a
 *  skipped step (`server/src/routes/zatca.ts`), so this panel only mirrors it:
 *
 *   1. no live unit       → the branch's EGS details and national address,
 *                            then `POST /zatca/onboarding/csr`;
 *   2. `csr_generated`     → the six-digit OTP the taxpayer generates on the
 *                            Fatoora portal, then `…/compliance-csid`;
 *   3. `compliance_issued` → `…/compliance-checks` (signed samples);
 *   4. `compliance_checked`→ `…/production-csid`; the unit signs from then on.
 *
 *  The seller's VAT and CR numbers are not typed here: the server reads them
 *  from the organization's record, so the panel shows them and links to
 *  Settings while either is missing or is a published sample or demo number.
 *  The OTP lives in this component's state only until it is sent.
 *
 *  Rendered only for a role holding `admin:e`, and only when the deployment's
 *  ZATCA configuration is complete. Nothing here is a certification: a step
 *  reads "done" because the server recorded the authority's answer for this
 *  unit (`VERIFIED_CLAIMS.md` §5). */

const SELLER_PROBLEM_TEXT: Record<ZatcaSellerProblem, string> = {
  vat_missing: 'No VAT registration number is recorded for this organization.',
  vat_invalid: 'The recorded VAT registration number is not 15 digits starting and ending with 3.',
  vat_test_number: 'The recorded VAT registration number is a published sample or demo number, not a real registration.',
  cr_missing: 'No commercial registration number is recorded for this organization.',
  cr_invalid: 'The recorded commercial registration number is not 10 digits.',
  cr_test_number: 'The recorded commercial registration number is a placeholder (0000000000), not a real registration.',
}

/** Problems that stop a CSR in this deployment: a sample VAT number or
 *  the placeholder CR number is accepted only by the mock and the developer
 *  sandbox. */
export function blockingSellerProblems(status: ZatcaStatusView): ZatcaSellerProblem[] {
  return zatcaBlockingSellerProblems(status.seller.problems, status.mode)
}

export function SellerProblemNotes({ problems }: { problems: ZatcaSellerProblem[] }) {
  const { t } = usePreferences()
  if (problems.length === 0) return null
  return (
    <>
      {problems.map((p) => (
        <NoteLine key={p} tone="warn">
          {t(SELLER_PROBLEM_TEXT[p])}
        </NoteLine>
      ))}
      <Link to="/settings" className="self-start text-[13px] font-semibold text-salis-blue hover:underline">
        {t('Record the real numbers in settings')}
      </Link>
    </>
  )
}

function errorText(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause)
}

function LabeledInput({
  label,
  value,
  onChange,
  invalid,
  hint,
  ltr,
  maxLength,
  inputMode,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  invalid?: boolean
  hint?: string
  ltr?: boolean
  maxLength?: number
  inputMode?: 'numeric'
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1 text-[12px] font-medium text-muted">
      <label htmlFor={id}>{label}</label>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputSize="sm"
        dir={ltr ? 'ltr' : undefined}
        invalid={invalid}
        maxLength={maxLength}
        inputMode={inputMode}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      {hint ? (
        <span id={`${id}-hint`} className={invalid ? 'text-salis-orange-ink' : 'text-muted'}>
          {hint}
        </span>
      ) : null}
    </div>
  )
}

const FOUR_DIGITS = /^\d{4}$/
const FIVE_DIGITS = /^\d{5}$/
const EGS_SERIAL = /^1-[^|]+\|2-[^|]+\|3-[^|]+$/

function CsrForm({ onDone, legalNameDefault }: { onDone: () => Promise<void>; legalNameDefault: string }) {
  const { t } = usePreferences()
  const toast = useToast()
  const [legalName, setLegalName] = useState(legalNameDefault)
  const [commonName, setCommonName] = useState('')
  const [branch, setBranch] = useState('')
  const [serial, setSerial] = useState('1-SalisAuto|2-Server|3-')
  const [location, setLocation] = useState('')
  const [street, setStreet] = useState('')
  const [building, setBuilding] = useState('')
  const [district, setDistrict] = useState('')
  const [city, setCity] = useState('')
  const [postal, setPostal] = useState('')
  const [additional, setAdditional] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const serialValid = EGS_SERIAL.test(serial.trim())
  const buildingValid = FOUR_DIGITS.test(building.trim())
  const postalValid = FIVE_DIGITS.test(postal.trim())
  const additionalValid = additional.trim() === '' || FOUR_DIGITS.test(additional.trim())
  const ready =
    legalName.trim() !== '' &&
    commonName.trim() !== '' &&
    branch.trim() !== '' &&
    location.trim() !== '' &&
    street.trim() !== '' &&
    district.trim() !== '' &&
    city.trim() !== '' &&
    serialValid &&
    buildingValid &&
    postalValid &&
    additionalValid

  const submit = async () => {
    if (!zatcaAdminApi || !ready) return
    setBusy(true)
    setProblem(null)
    try {
      await zatcaAdminApi.generateCsr({
        commonName: commonName.trim(),
        organizationalUnit: branch.trim(),
        egsSerialNumber: serial.trim(),
        location: location.trim(),
        seller: {
          name: legalName.trim(),
          address: {
            street: street.trim(),
            buildingNumber: building.trim(),
            district: district.trim(),
            city: city.trim(),
            postalCode: postal.trim(),
            additionalNumber: additional.trim() || null,
          },
        },
      })
      toast.show({ title: t('Key and certificate request created') })
      await onDone()
    } catch (cause) {
      setProblem(errorText(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <NoteLine>
        {t('Step 1 of 4. Describe the branch and the device that issues invoices. The server creates a signing key, keeps it sealed, and prepares the certificate request.')}
      </NoteLine>
      <div className="grid gap-3 sm:grid-cols-2">
        <LabeledInput label={t('Registered legal name')} value={legalName} onChange={setLegalName} maxLength={200} />
        <LabeledInput label={t('Unit name (common name)')} value={commonName} onChange={setCommonName} maxLength={200} />
        <LabeledInput label={t('Branch name')} value={branch} onChange={setBranch} maxLength={200} />
        <LabeledInput
          label={t('EGS serial number')}
          value={serial}
          onChange={setSerial}
          ltr
          maxLength={200}
          invalid={serial.trim() !== '' && !serialValid}
          hint={t('Format: 1-solution name|2-model|3-serial')}
        />
        <LabeledInput label={t('Branch location (city or area)')} value={location} onChange={setLocation} maxLength={200} />
        <LabeledInput label={t('Street')} value={street} onChange={setStreet} maxLength={200} />
        <LabeledInput
          label={t('Building number')}
          value={building}
          onChange={setBuilding}
          ltr
          inputMode="numeric"
          maxLength={4}
          invalid={building.trim() !== '' && !buildingValid}
          hint={t('4 digits.')}
        />
        <LabeledInput label={t('District')} value={district} onChange={setDistrict} maxLength={120} />
        <LabeledInput label={t('City')} value={city} onChange={setCity} maxLength={120} />
        <LabeledInput
          label={t('Postal code')}
          value={postal}
          onChange={setPostal}
          ltr
          inputMode="numeric"
          maxLength={5}
          invalid={postal.trim() !== '' && !postalValid}
          hint={t('5 digits.')}
        />
        <LabeledInput
          label={t('Additional number (optional)')}
          value={additional}
          onChange={setAdditional}
          ltr
          inputMode="numeric"
          maxLength={4}
          invalid={!additionalValid}
          hint={t('4 digits.')}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void submit()} disabled={busy || !ready}>
          {busy ? <Loading inline label={t('Creating the request…')} /> : t('Create key and certificate request')}
        </Button>
        {problem ? (
          <span role="alert" className="text-[12px] text-salis-orange-ink">
            {problem}
          </span>
        ) : null}
      </div>
    </div>
  )
}

function OtpStep({ onDone }: { onDone: () => Promise<void> }) {
  const { t } = usePreferences()
  const toast = useToast()
  const [otp, setOtp] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const valid = /^\d{6}$/.test(otp)

  const submit = async () => {
    if (!zatcaAdminApi || !valid) return
    setBusy(true)
    setProblem(null)
    try {
      await zatcaAdminApi.requestComplianceCsid(otp)
      setOtp('')
      toast.show({ title: t('Compliance certificate received') })
      await onDone()
    } catch (cause) {
      setProblem(errorText(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <NoteLine>
        {t('Step 2 of 4. Sign in to the Fatoora portal with the organization’s account, generate a one-time code for a new solution unit, and enter it here. The code is used once and is not stored.')}
      </NoteLine>
      <div className="flex flex-wrap items-end gap-3">
        <LabeledInput
          label={t('Fatoora portal one-time code')}
          value={otp}
          onChange={(v) => setOtp(v.replace(/\D/g, '').slice(0, 6))}
          ltr
          inputMode="numeric"
          maxLength={6}
          invalid={otp !== '' && !valid}
          hint={t('6 digits.')}
        />
        <Button onClick={() => void submit()} disabled={busy || !valid}>
          {busy ? <Loading inline label={t('Requesting…')} /> : t('Request compliance certificate')}
        </Button>
      </div>
      {problem ? (
        <span role="alert" className="text-[12px] text-salis-orange-ink">
          {problem}
        </span>
      ) : null}
    </div>
  )
}

function ActionStep({
  note,
  action,
  busyLabel,
  run,
  children,
}: {
  note: string
  action: string
  busyLabel: string
  run: () => Promise<void>
  children?: ReactNode
}) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const go = async () => {
    setBusy(true)
    setProblem(null)
    try {
      await run()
    } catch (cause) {
      setProblem(errorText(cause))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <NoteLine>{note}</NoteLine>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void go()} disabled={busy}>
          {busy ? <Loading inline label={busyLabel} /> : action}
        </Button>
        {problem ? (
          <span role="alert" className="text-[12px] text-salis-orange-ink">
            {problem}
          </span>
        ) : null}
      </div>
    </div>
  )
}

function CheckResults({ checks }: { checks: ZatcaComplianceCheckResult['results'] }) {
  const { t } = usePreferences()
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[12px]">
      {checks.map((r) => (
        <li key={r.sample} className="flex flex-col gap-0.5 border-t border-border py-1.5">
          <span className="flex items-center gap-1.5 font-semibold text-heading">
            <Icon name={r.outcome === 'accepted' ? 'Check' : 'AlertTriangle'} size={12} />
            <span dir="ltr" translate="no">
              {r.sample}
            </span>
            <span className="font-normal text-muted">· {r.outcome === 'accepted' ? t('Accepted') : t('Not accepted')}</span>
          </span>
          {[...r.errors, ...r.warnings].map((m) => (
            <span key={m} dir="ltr" translate="no" className="text-muted">
              {m}
            </span>
          ))}
        </li>
      ))}
    </ul>
  )
}

export function ZatcaOnboardingPanel({ status }: { status: ZatcaStatusView }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const unit = status.unit && status.unit.status !== 'revoked' ? status.unit : null
  const refresh = async () => {
    await client.invalidateQueries({ queryKey: ['zatca'] })
  }

  if (!zatcaAdminApi || status.mode === 'off' || !status.configured) return null
  if (unit?.status === 'active') return null

  if (!unit) {
    const blocking = blockingSellerProblems(status)
    if (blocking.length > 0) {
      return (
        <div className="flex flex-col gap-2.5">
          <NoteLine tone="warn">{t('Onboarding needs the organization’s real VAT and commercial registration numbers first.')}</NoteLine>
          <SellerProblemNotes problems={blocking} />
        </div>
      )
    }
    return <CsrForm onDone={refresh} legalNameDefault={status.seller.name} />
  }

  if (unit.status === 'csr_generated') return <OtpStep onDone={refresh} />

  if (unit.status === 'compliance_issued') {
    const last = unit.complianceChecks
    return (
      <ActionStep
        note={t('Step 3 of 4. The server signs sample documents with the new key and sends them to the authority’s compliance checks.')}
        action={last ? t('Run the compliance checks again') : t('Run the compliance checks')}
        busyLabel={t('Running the checks…')}
        run={async () => {
          const result = await zatcaAdminApi!.runComplianceChecks()
          toast.show({
            title: result.passed ? t('Compliance checks passed') : t('Some samples were not accepted'),
            error: !result.passed,
          })
          await refresh()
        }}
      >
        {last && !last.passed ? (
          <>
            <NoteLine tone="warn">{t('The last run had samples that were not accepted. The messages below are the authority’s.')}</NoteLine>
            <CheckResults checks={last.results} />
          </>
        ) : null}
      </ActionStep>
    )
  }

  return (
    <ActionStep
      note={t('Step 4 of 4. Request the production certificate. From then on every invoice this organization issues is signed and sent for clearance or reporting.')}
      action={t('Request production certificate')}
      busyLabel={t('Requesting…')}
      run={async () => {
        await zatcaAdminApi!.requestProductionCsid()
        toast.show({ title: t('Production certificate received') })
        await refresh()
      }}
    />
  )
}
