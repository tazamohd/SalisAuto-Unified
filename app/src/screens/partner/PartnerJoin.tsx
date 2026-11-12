import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { PartnerDocumentType, PartnerKind } from '@contract'
import { cn } from '@/lib/cn'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { AuthLayout, BrandMark } from '@/components/shell/AuthLayout'
import { PartnerField } from '@/components/partner/PartnerField'
import { PartnerError, PartnerLoading, PartnerUnavailable } from '@/components/partner/PartnerStates'
import { PARTNER_DOCUMENT_LABEL, PARTNER_KIND_LABEL } from '@/data/partner-vocabulary'
import {
  partnerPublicApi,
  type PartnerApplication,
  type PartnerApplicationCreate,
  type PartnerRegistryLookupResult,
} from '@/data/repository/apis-partner'
import { RepositoryError } from '@/data/repository/types'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Registering a partner organisation (PartnerJoin.dc.html), at
 *  `/partner/join` — public, no account needed.
 *
 *  Three steps — kind, details, documents — then the «received» page, which
 *  is also where the page lands when the application is already past
 *  submission. The application is created when the details step is done; the
 *  server returns a bearer token for it that is never shown, only kept in
 *  `sessionStorage` so a refresh during the document step resumes instead of
 *  starting a second application (the server allows one open application per
 *  registration number).
 *
 *  **Fetching the registry record.** The «fetch data» button asks the
 *  commercial-registry port. That port is not connected to the Ministry of
 *  Commerce: until it is, the server answers 503 with an explanation in both
 *  languages, and this page shows that explanation as it was written and lets
 *  the person type the details instead. It never fills a name from anywhere
 *  but a real answer, and a typed name is never presented as verified. */

const SESSION_KEY = 'salis.partner.application'

const DOCUMENT_ACCEPT = 'application/pdf,image/png,image/jpeg'

const KIND_COPY: Readonly<Record<PartnerKind, { icon: string; en: string; ar: string }>> = {
  insurer: {
    icon: 'ShieldCheck',
    en: 'Review and settle vehicle claims from the workshop network.',
    ar: 'راجع مطالبات المركبات من شبكة الورش وسوّها.',
  },
  fleet: {
    icon: 'Car',
    en: 'Request service, approve estimates and pay for your vehicles.',
    ar: 'اطلب الخدمة ووافق على التقديرات وادفع عن مركباتك.',
  },
  supplier: {
    icon: 'Truck',
    en: 'Quote and deliver parts to the workshops that buy from you.',
    ar: 'قدّم أسعار القطع وسلّمها للورش التي تشتري منك.',
  },
}

const KINDS: readonly PartnerKind[] = ['insurer', 'fleet', 'supplier']

const STANDING_LABEL = {
  active: 'Active',
  expired: 'Expired',
  suspended: 'Suspended',
  cancelled: 'Cancelled',
} as const

type Step = 'kind' | 'details' | 'documents' | 'received'

interface Saved {
  id: string
  token: string
}

function readSaved(): Saved | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Saved>
    return typeof parsed.id === 'string' && typeof parsed.token === 'string' ? { id: parsed.id, token: parsed.token } : null
  } catch {
    return null
  }
}

function writeSaved(value: Saved | null): void {
  try {
    if (value) sessionStorage.setItem(SESSION_KEY, JSON.stringify(value))
    else sessionStorage.removeItem(SESSION_KEY)
  } catch {
    /* Private mode: the application still works, it just cannot resume. */
  }
}

const EMPTY_DETAILS = {
  name: '',
  nameAr: '',
  crNumber: '',
  vatNumber: '',
  city: '',
  address: '',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
}
type Details = typeof EMPTY_DETAILS

export function PartnerJoin() {
  const { t, rtl } = usePreferences()
  const [step, setStep] = useState<Step>('kind')
  const [kind, setKind] = useState<PartnerKind | null>(null)
  const [details, setDetails] = useState<Details>(EMPTY_DETAILS)
  const [errors, setErrors] = useState<Partial<Record<keyof Details | 'form', string>>>({})
  const [application, setApplication] = useState<PartnerApplication | null>(null)
  const [saved, setSaved] = useState<Saved | null>(() => readSaved())
  const [resuming, setResuming] = useState<boolean>(() => readSaved() !== null && partnerPublicApi !== null)
  const [resumeFailed, setResumeFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  const resume = useCallback(async () => {
    const current = readSaved()
    if (!partnerPublicApi || !current) {
      setResuming(false)
      return
    }
    setResuming(true)
    setResumeFailed(false)
    try {
      const found = await partnerPublicApi.getApplication(current.id, current.token)
      setApplication(found)
      setKind(found.kind)
      setSaved(current)
      setStep(found.status === 'draft' ? 'documents' : 'received')
    } catch (cause) {
      // The token is dead (or the server forgot it): start clean. A network
      // failure is not that, so it keeps the token and offers a retry.
      if (cause instanceof RepositoryError && cause.status !== 0 && cause.status !== 500) {
        writeSaved(null)
        setSaved(null)
      } else {
        setResumeFailed(true)
      }
    } finally {
      setResuming(false)
    }
  }, [])

  useEffect(() => {
    void resume()
  }, [resume])

  if (!partnerPublicApi) {
    return (
      <AuthLayout className="mx-auto max-w-[640px]">
        <PartnerUnavailable />
      </AuthLayout>
    )
  }
  const api = partnerPublicApi

  if (resuming) {
    return (
      <AuthLayout className="mx-auto max-w-[640px]">
        <PartnerLoading />
      </AuthLayout>
    )
  }
  if (resumeFailed) {
    return (
      <AuthLayout className="mx-auto max-w-[640px]">
        <PartnerError onRetry={() => void resume()} />
      </AuthLayout>
    )
  }

  function set<K extends keyof Details>(key: K, value: string) {
    setDetails((current) => ({ ...current, [key]: value }))
  }

  function validate(): boolean {
    const next: typeof errors = {}
    if (details.name.trim().length < 2) next.name = t('Enter the organisation name.')
    if (!/^\d{10}$/.test(details.crNumber.trim())) next.crNumber = t('A commercial registration number is ten digits.')
    if (details.vatNumber.trim() && !/^3\d{14}$/.test(details.vatNumber.trim())) {
      next.vatNumber = t('A VAT number is fifteen digits starting with 3.')
    }
    if (!details.contactName.trim()) next.contactName = t('Please enter your name.')
    if (!/^\S+@\S+\.\S+$/.test(details.contactEmail.trim())) next.contactEmail = t('Please enter a valid email address.')
    if (!/^\+?[0-9 ]{9,16}$/.test(details.contactPhone.trim())) next.contactPhone = t('Enter a valid mobile number.')
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function createApplication(event: FormEvent) {
    event.preventDefault()
    if (!kind || !validate()) return
    setBusy(true)
    setErrors({})
    const body: PartnerApplicationCreate = {
      kind,
      name: details.name.trim(),
      crNumber: details.crNumber.trim(),
      contactName: details.contactName.trim(),
      contactEmail: details.contactEmail.trim().toLowerCase(),
      contactPhone: details.contactPhone.trim(),
      ...(details.nameAr.trim() ? { nameAr: details.nameAr.trim() } : {}),
      ...(details.vatNumber.trim() ? { vatNumber: details.vatNumber.trim() } : {}),
      ...(details.city.trim() ? { city: details.city.trim() } : {}),
      ...(details.address.trim() ? { address: details.address.trim() } : {}),
    }
    try {
      const created = await api.createApplication(body)
      const keep = { id: created.application.id, token: created.accessToken }
      writeSaved(keep)
      setSaved(keep)
      setApplication(created.application)
      setStep('documents')
    } catch (cause) {
      if (cause instanceof RepositoryError && cause.field && cause.field in EMPTY_DETAILS) {
        setErrors({ [cause.field]: t(cause.message) })
      } else if (cause instanceof RepositoryError && cause.status !== 0) {
        setErrors({ form: t(cause.message) })
      } else {
        setErrors({ form: t('The server could not be reached.') })
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout className="mx-auto max-w-[640px]">
      <div className="rounded-lg border border-border bg-card">
        <div className="flex flex-col gap-4 p-6 pb-0">
          <div className="flex justify-center">
            <BrandMark />
          </div>
          <div className="text-center">
            <h1 className="m-0 font-display text-2xl font-bold leading-8 text-heading">
              {step === 'received' ? t('We received your application') : t('Register your organisation on SALIS')}
            </h1>
            <p className="mt-2 text-sm text-muted">
              {step === 'received'
                ? t('SALIS reviews your documents and the decision reaches you by email.')
                : t('One account works with every workshop on the platform.')}
            </p>
          </div>
          {step !== 'received' ? <Stepper step={step} /> : null}
        </div>

        {step === 'kind' ? (
          <div className="flex flex-col gap-3 p-6">
            <fieldset className="m-0 flex flex-col gap-3 border-none p-0">
              <legend className="sr-only">{t('What kind of organisation is it?')}</legend>
              {KINDS.map((option) => {
                const copy = KIND_COPY[option]
                const selected = kind === option
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setKind(option)}
                    className={cn(
                      'flex min-h-16 cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-start',
                      'transition-colors duration-150 motion-reduce:transition-none',
                      'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright',
                      selected ? 'border-salis-blue bg-blue-tint' : 'border-border bg-card hover:border-salis-blue',
                    )}
                  >
                    <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-md bg-tint-blue text-salis-blue">
                      <Icon name={copy.icon} size={20} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm font-semibold text-heading">
                        {rtl ? PARTNER_KIND_LABEL[option].ar : PARTNER_KIND_LABEL[option].en}
                      </span>
                      <span className="text-[13px] text-muted">{rtl ? copy.ar : copy.en}</span>
                    </span>
                    {selected ? <Icon name="Check" size={18} className="flex-shrink-0 text-salis-blue" /> : null}
                  </button>
                )
              })}
            </fieldset>
            <Button size="lg" className="w-full" disabled={!kind} onClick={() => setStep('details')}>
              {t('Next')}
            </Button>
            <p className="text-center font-action text-sm text-muted">
              {t('Already registered?')}{' '}
              <Link to="/partner/sign-in" className="font-semibold">
                {t('Sign In')}
              </Link>
            </p>
          </div>
        ) : null}

        {step === 'details' && kind ? (
          <form onSubmit={createApplication} className="flex flex-col gap-5 p-6" noValidate>
            <RegistryFetch
              crNumber={details.crNumber}
              legalName={details.name}
              onCr={(value) => set('crNumber', value)}
              error={errors.crNumber}
              onUseName={(name) => set('name', name)}
            />
            <PartnerField label={t('Organisation name')} error={errors.name}>
              {(props) => <Input {...props} value={details.name} onChange={(e) => set('name', e.target.value)} autoComplete="organization" />}
            </PartnerField>
            <PartnerField label={t('Organisation name in Arabic')} error={errors.nameAr}>
              {(props) => <Input {...props} lang="ar" dir="rtl" value={details.nameAr} onChange={(e) => set('nameAr', e.target.value)} />}
            </PartnerField>
            <PartnerField label={t('VAT number')} hint={t('Optional. Fifteen digits.')} error={errors.vatNumber}>
              {(props) => <Input {...props} inputMode="numeric" dir="ltr" maxLength={15} value={details.vatNumber} onChange={(e) => set('vatNumber', e.target.value)} />}
            </PartnerField>
            <div className="grid gap-5 sm:grid-cols-2">
              <PartnerField label={t('City')} error={errors.city}>
                {(props) => <Input {...props} value={details.city} onChange={(e) => set('city', e.target.value)} autoComplete="address-level2" />}
              </PartnerField>
              <PartnerField label={t('Address')} error={errors.address}>
                {(props) => <Input {...props} value={details.address} onChange={(e) => set('address', e.target.value)} autoComplete="street-address" />}
              </PartnerField>
            </div>

            <h2 className="m-0 font-display text-base font-bold text-heading">{t('Main user')}</h2>
            <PartnerField label={t('Name')} error={errors.contactName}>
              {(props) => <Input {...props} value={details.contactName} onChange={(e) => set('contactName', e.target.value)} autoComplete="name" />}
            </PartnerField>
            <div className="grid gap-5 sm:grid-cols-2">
              <PartnerField label={t('Work email')} error={errors.contactEmail}>
                {(props) => <Input {...props} type="email" dir="ltr" value={details.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} autoComplete="email" />}
              </PartnerField>
              <PartnerField label={t('Mobile')} error={errors.contactPhone}>
                {(props) => <Input {...props} type="tel" dir="ltr" value={details.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} autoComplete="tel" />}
              </PartnerField>
            </div>

            {errors.form ? (
              <p role="alert" className="flex items-start gap-2 text-[13px] font-medium text-orange-ink">
                <Icon name="AlertCircle" size={16} className="mt-px flex-shrink-0" />
                <span>{errors.form}</span>
              </p>
            ) : null}
            <div className="flex gap-3">
              <Button type="button" variant="ghost" onClick={() => setStep('kind')}>
                {t('Back')}
              </Button>
              <Button type="submit" size="lg" className="flex-1" loading={busy}>
                {t('Next: documents')}
              </Button>
            </div>
          </form>
        ) : null}

        {step === 'documents' && application && saved ? (
          <Documents
            application={application}
            token={saved.token}
            onChange={setApplication}
            onSubmitted={(next) => {
              setApplication(next)
              setStep('received')
            }}
          />
        ) : null}

        {step === 'received' && application && saved ? (
          <Received
            application={application}
            token={saved.token}
            onChange={setApplication}
            onEdit={() => setStep('documents')}
            onDone={() => {
              writeSaved(null)
              setSaved(null)
            }}
          />
        ) : null}
      </div>
    </AuthLayout>
  )
}

const STEPS: readonly { key: Step; label: string }[] = [
  { key: 'kind', label: 'Kind' },
  { key: 'details', label: 'Details' },
  { key: 'documents', label: 'Documents' },
]

function Stepper({ step }: { step: Step }) {
  const { t } = usePreferences()
  const index = STEPS.findIndex((item) => item.key === step)
  return (
    <ol className="m-0 flex list-none items-center justify-center gap-2 p-0" aria-label={t('Registration steps')}>
      {STEPS.map((item, i) => (
        <li
          key={item.key}
          aria-current={i === index ? 'step' : undefined}
          className={cn(
            'flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold',
            i === index ? 'bg-salis-blue text-white' : i < index ? 'bg-tint-blue text-link' : 'bg-chip text-muted',
          )}
        >
          <span dir="ltr">{i + 1}</span>
          <span>{t(item.label)}</span>
        </li>
      ))}
    </ol>
  )
}

/** The CR field and its «fetch data» button, with the registry's answer or refusal. */
function RegistryFetch({
  crNumber,
  legalName,
  onCr,
  error,
  onUseName,
}: {
  crNumber: string
  legalName: string
  onCr: (value: string) => void
  error?: string
  onUseName: (name: string) => void
}) {
  const { t, rtl, language } = usePreferences()
  const [busy, setBusy] = useState(false)
  const [record, setRecord] = useState<PartnerRegistryLookupResult | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)

  async function fetchRecord() {
    if (!partnerPublicApi) return
    setRecord(null)
    setRefusal(null)
    if (!/^\d{10}$/.test(crNumber.trim())) {
      setRefusal(t('A commercial registration number is ten digits.'))
      return
    }
    setBusy(true)
    try {
      setRecord(
        await partnerPublicApi.registryLookup({ crNumber: crNumber.trim(), ...(legalName.trim() ? { name: legalName.trim() } : {}) }),
      )
    } catch (cause) {
      if (cause instanceof RepositoryError && cause.messages) setRefusal(rtl ? cause.messages.ar : cause.messages.en)
      else if (cause instanceof RepositoryError && cause.status !== 0) setRefusal(t(cause.message))
      else setRefusal(t('The server could not be reached.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <PartnerField label={t('Commercial registration number')} error={error}>
        {(props) => (
          <div className="flex gap-2">
            <Input {...props} inputMode="numeric" dir="ltr" maxLength={10} value={crNumber} onChange={(e) => onCr(e.target.value)} />
            <Button type="button" variant="outline" className="flex-shrink-0" loading={busy} onClick={() => void fetchRecord()}>
              {t('Fetch data')}
            </Button>
          </div>
        )}
      </PartnerField>
      {refusal ? (
        <Alert variant="warning" title={t('The registry could not be checked')}>
          {refusal} {t('You can type the details instead; SALIS checks them against your documents.')}
        </Alert>
      ) : null}
      {record ? (
        <Alert variant="info" title={t('Registry record')}>
          <dl className="m-0 flex flex-col gap-1">
            {record.registeredName ? <div>{record.registeredName}</div> : null}
            {record.standing ? <div>{t('Standing')}: {t(STANDING_LABEL[record.standing])}</div> : null}
            {record.expiresOn ? <div>{t('Expires')} {formatDate(record.expiresOn, language)}</div> : null}
          </dl>
          {record.registeredName ? (
            <Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => onUseName(record.registeredName ?? '')}>
              {t('Use this name')}
            </Button>
          ) : null}
        </Alert>
      ) : null}
    </div>
  )
}

/** One required document per row; the application is submittable when all are in. */
function Documents({
  application,
  token,
  onChange,
  onSubmitted,
}: {
  application: PartnerApplication
  token: string
  onChange: (next: PartnerApplication) => void
  onSubmitted: (next: PartnerApplication) => void
}) {
  const { t, rtl } = usePreferences()
  const [uploading, setUploading] = useState<PartnerDocumentType | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputs = useRef<Partial<Record<PartnerDocumentType, HTMLInputElement | null>>>({})
  const api = partnerPublicApi

  const have = new Set(application.documents.map((doc) => doc.type))
  const complete = application.requiredDocuments.every((type) => have.has(type))

  async function pick(type: PartnerDocumentType, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !api) return
    setError(null)
    setUploading(type)
    try {
      onChange(await api.uploadDocument(application.id, token, type, file))
    } catch (cause) {
      setError(cause instanceof RepositoryError && cause.status !== 0 ? t(cause.message) : t('The server could not be reached.'))
    } finally {
      setUploading(null)
    }
  }

  async function submit() {
    if (!api) return
    setError(null)
    setSubmitting(true)
    try {
      onSubmitted(await api.submitApplication(application.id, token))
    } catch (cause) {
      setError(cause instanceof RepositoryError && cause.status !== 0 ? t(cause.message) : t('The server could not be reached.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 p-6">
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {application.requiredDocuments.map((type) => {
          const done = application.documents.find((doc) => doc.type === type)
          const label = PARTNER_DOCUMENT_LABEL[type]
          return (
            <li key={type} className="flex items-center gap-3 rounded-lg border border-border px-4 py-3">
              <span
                className={cn(
                  'flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full',
                  done ? 'bg-tint-blue text-link' : 'bg-chip text-muted',
                )}
              >
                <Icon name={done ? 'Check' : 'FileText'} size={18} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-semibold text-heading">{rtl ? label.ar : label.en}</span>
                <span className="truncate text-[13px] text-muted" dir="auto">
                  {done ? done.fileName : t('Not uploaded yet')}
                </span>
              </span>
              <input
                ref={(node) => {
                  inputs.current[type] = node
                }}
                type="file"
                accept={DOCUMENT_ACCEPT}
                className="sr-only"
                tabIndex={-1}
                aria-label={rtl ? label.ar : label.en}
                onChange={(event) => void pick(type, event)}
              />
              <Button
                type="button"
                variant={done ? 'ghost' : 'outline'}
                size="sm"
                loading={uploading === type}
                onClick={() => inputs.current[type]?.click()}
              >
                {done ? t('Replace') : t('Upload')}
              </Button>
            </li>
          )
        })}
      </ul>
      <p className="text-[13px] text-muted">{t('PDF, PNG or JPEG. You send the application once every document is uploaded.')}</p>
      {error ? (
        <p role="alert" className="flex items-start gap-2 text-[13px] font-medium text-orange-ink">
          <Icon name="AlertCircle" size={16} className="mt-px flex-shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
      <div className="flex gap-3">
        <Button size="lg" className="flex-1" disabled={!complete} loading={submitting} onClick={() => void submit()}>
          {t('Send for review')}
        </Button>
      </div>
    </div>
  )
}

/** After submission: where the application stands, and what happens next. */
function Received({
  application,
  token,
  onChange,
  onEdit,
  onDone,
}: {
  application: PartnerApplication
  token: string
  onChange: (next: PartnerApplication) => void
  onEdit: () => void
  onDone: () => void
}) {
  const { t, language } = usePreferences()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function refresh() {
    if (!partnerPublicApi) return
    setBusy(true)
    setFailed(false)
    try {
      onChange(await partnerPublicApi.getApplication(application.id, token))
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  const status = application.status
  const heading: Record<string, string> = {
    submitted: t('Under review'),
    needs_info: t('More information needed'),
    approved: t('Approved'),
    rejected: t('Not approved'),
    draft: t('Not sent yet'),
  }
  const next = [
    t('Register the organisation'),
    t('SALIS review'),
    t('Invite your team'),
    t('Link your workshops'),
  ]

  return (
    <div className="flex flex-col gap-4 p-6">
      <div role="status" className="flex flex-col gap-1 rounded-lg border border-border bg-inset p-4">
        <span className="text-xs font-semibold text-muted">{t('Application status')}</span>
        <span className="text-base font-semibold text-heading">{heading[status] ?? status}</span>
        {application.submittedAt ? (
          <span className="text-[13px] text-muted">
            {t('Sent')} {formatDate(application.submittedAt, language)}
          </span>
        ) : null}
        {application.decisionNote ? (
          <p className="mt-1 text-sm text-body" dir="auto">
            {application.decisionNote}
          </p>
        ) : null}
      </div>

      {status === 'approved' ? (
        <Alert variant="info">{t('Your account owner receives an invitation email. Accept it to set a password and sign in.')}</Alert>
      ) : null}

      <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t('What happens next')}>
        {next.map((label, i) => (
          <li key={label} className="flex items-center gap-3 text-sm text-body">
            <span dir="ltr" className="flex h-6 w-6 items-center justify-center rounded-full bg-chip text-xs font-semibold text-muted">
              {i + 1}
            </span>
            {label}
          </li>
        ))}
      </ol>

      {failed ? (
        <p role="alert" className="text-[13px] font-medium text-orange-ink">
          {t('We could not check the status.')}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        {status === 'needs_info' ? (
          <Button size="lg" className="flex-1" onClick={onEdit}>
            {t('Update documents')}
          </Button>
        ) : null}
        {status === 'submitted' || status === 'needs_info' ? (
          <Button variant="outline" size="lg" loading={busy} onClick={() => void refresh()}>
            {t('Check application status')}
          </Button>
        ) : null}
        {status === 'approved' || status === 'rejected' ? (
          <Link
            to="/partner/sign-in"
            onClick={onDone}
            className="inline-flex h-13 flex-1 items-center justify-center rounded-md bg-salis-orange px-6 font-action text-[15px] font-semibold text-on-orange no-underline"
          >
            {t('Go to sign-in')}
          </Link>
        ) : null}
      </div>
    </div>
  )
}
