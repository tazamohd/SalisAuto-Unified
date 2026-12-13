import { useId, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useT } from '@/providers/PreferencesProvider'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { API_URL } from '@/data/repository'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePageMeta } from './usePageMeta'
import { SectionIntro } from './sections/SectionIntro'
import {
  LeadSubmitBar,
  normalizeLeadPhone,
  PHONE_CONTROL,
  PHONE_ERROR,
  PHONE_TAP,
  usePhoneSubmitFeedback,
} from './sections/PhoneLeadForm'

/** PublicPortal.BookDemo — Tier C lead-capture page.
 *
 *  Previously fired a fake "Demo booked successfully" toast and reset the
 *  form without ever calling a backend — its own comment admitted "No
 *  backend endpoint exists yet." Its siblings Contact.tsx and RequestDemo.tsx
 *  already submit to the real, tested `POST /public/leads` endpoint (F-025);
 *  this screen now does the same, folding the date/time slot this page
 *  collects (which the lead contract doesn't model) into the bounded
 *  `message` field, exactly as RequestDemo.tsx folds its own extra
 *  qualification fields. Same two honest non-success outcomes: fixture
 *  build says messaging hasn't launched yet, a live error shows the mapped
 *  server message.
 *
 *  Phone layout (inside `PublicShell`, which keeps its own header): 48px
 *  controls at 16px, a submit bar pinned to the bottom edge, and the first
 *  invalid field or the outcome scrolled into view. */
const LIVE = API_URL !== ''

type Status = 'idle' | 'sending' | 'sent' | 'unavailable' | 'error'

const TIME_OPTIONS = ['Morning', 'Afternoon', 'Evening'] as const

interface Values {
  name: string
  email: string
  phone: string
  company: string
  date: string
  time: string
  message: string
  /** The visitor's agreement to be contacted about this request. */
  consent: boolean
}

const INITIAL_VALUES: Values = {
  name: '',
  email: '',
  phone: '',
  company: '',
  date: '',
  time: '',
  message: '',
  consent: false,
}

interface FieldErrors {
  name?: string
  email?: string
  phone?: string
  company?: string
  date?: string
  time?: string
  consent?: string
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateBookDemo(
  values: Pick<Values, 'name' | 'email' | 'company' | 'date' | 'time' | 'consent'> & { phone?: string }
): FieldErrors {
  const errors: FieldErrors = {}
  if (!values.name.trim()) errors.name = 'Please enter your full name.'
  if (!values.email.trim()) errors.email = 'Please enter your email address.'
  else if (!EMAIL_RE.test(values.email.trim())) errors.email = 'Please enter a valid email address.'
  if (values.phone?.trim() && !normalizeLeadPhone(values.phone)) errors.phone = PHONE_ERROR
  if (!values.company.trim()) errors.company = 'Please enter your company name.'
  if (!values.date.trim()) errors.date = 'Please choose a preferred date.'
  if (!values.time.trim()) errors.time = 'Please choose a preferred time.'
  /* Consent is a required answer: the server refuses a submission without
   * it, so the form says so before anything is sent. */
  if (!values.consent) errors.consent = 'Please confirm you agree to be contacted about this request.'
  return errors
}

function composeMessage(values: Values): string {
  const lines: string[] = []
  if (values.date.trim()) lines.push(`Preferred date: ${values.date.trim()}`)
  if (values.time) lines.push(`Preferred time: ${values.time}`)
  const details = lines.join('\n')
  const message = values.message.trim()
  const composed = [details, message].filter(Boolean).join('\n\n')
  return composed.slice(0, 2000)
}

export function PublicBookDemo() {
  const t = useT()
  const isMobile = useIsMobile()
  const formRef = useRef<HTMLFormElement>(null)
  usePageMeta({
    title: t('Book a Demo — SALIS AUTO'),
    description: t('Schedule a personalised demo of SALIS AUTO at a time that suits you'),
  })

  const ids = {
    name: useId(),
    email: useId(),
    phone: useId(),
    company: useId(),
    date: useId(),
    time: useId(),
    message: useId(),
    consent: useId(),
  } as const

  const [values, setValues] = useState<Values>(INITIAL_VALUES)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [status, setStatus] = useState<Status>('idle')
  const [errorMessage, setErrorMessage] = useState('')

  usePhoneSubmitFeedback(isMobile, formRef, errors, status)

  const controlSize = isMobile ? 'lg' : 'sm'
  const controlClass = isMobile ? PHONE_CONTROL : undefined
  const selectClass = isMobile ? cn('w-full', PHONE_CONTROL) : 'h-10 w-full text-[13px]'
  const checkboxClass = cn('accent-salis-blue', isMobile ? 'h-5 w-5 flex-shrink-0' : 'h-4 w-4')
  const consentClass = cn(
    'flex items-start gap-2 text-body',
    isMobile ? 'min-h-[44px] text-sm' : 'text-[13px]',
  )
  const linkClass = isMobile ? PHONE_TAP : undefined

  const set = <K extends keyof Values>(key: K, value: Values[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const found = validateBookDemo(values)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      setStatus('idle')
      return
    }

    if (!LIVE) {
      setStatus('unavailable')
      return
    }

    setStatus('sending')
    try {
      const response = await fetch(`${API_URL.replace(/\/$/, '')}/public/leads`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          name: values.name.trim(),
          email: values.email.trim(),
          phone: normalizeLeadPhone(values.phone) ?? undefined,
          company: values.company.trim(),
          message: composeMessage(values) || undefined,
          source: 'Website — Book a Demo',
          /* The agreement to be contacted. The server refuses the
           * submission without it, and it is never pre-selected. */
          consent: values.consent,
        }),
      })

      if (response.status === 202) {
        setValues(INITIAL_VALUES)
        setStatus('sent')
        return
      }

      if (response.status === 429) {
        setErrorMessage(t('Too many requests from this address. Please wait a minute and try again.'))
      } else {
        const body = (await response.json().catch(() => null)) as {
          error?: { message?: string }
        } | null
        setErrorMessage(body?.error?.message ?? t('We could not send your request. Please try again.'))
      }
      setStatus('error')
    } catch {
      setErrorMessage(t('We could not reach the server. Please try again, or contact us directly.'))
      setStatus('error')
    }
  }

  const field = (
    id: string,
    label: string,
    required: boolean,
    error: string | undefined,
    control: (invalid: boolean, describedBy: string | undefined) => JSX.Element
  ) => {
    const errorId = `${id}-error`
    return (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-xs font-medium text-heading">
          {t(label)}
          {required ? <span aria-hidden="true"> *</span> : null}
        </label>
        {control(!!error, error ? errorId : undefined)}
        {error ? (
          <p id={errorId} className="m-0 text-xs text-salis-orange">
            {t(error)}
          </p>
        ) : null}
      </div>
    )
  }

  const submitButton = (
    <button
      type="submit"
      disabled={status === 'sending'}
      className={cn(
        'cursor-pointer rounded-lg border-none bg-salis-gradient font-action text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70 focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2',
        isMobile ? 'h-12' : 'mt-2 h-11'
      )}
    >
      {status === 'sending' ? t('Sending…') : t('Book Demo')}
    </button>
  )

  return (
    <div
      data-layout={isMobile ? 'phone' : 'desktop'}
      className={cn(
        'mx-auto max-w-[1100px] animate-fade-up motion-reduce:animate-none',
        isMobile ? 'px-4 py-6' : 'px-5 py-10 md:px-10 md:py-[60px]'
      )}
    >
      <SectionIntro
        centered
        title="Book a Demo"
        subtitle="Pick a date and time and we will walk you through the platform live"
      />
      <form
        ref={formRef}
        noValidate
        onSubmit={submit}
        aria-label={t('Book a demo form')}
        className={cn(
          'mx-auto flex max-w-[560px] flex-col gap-4 rounded-2xl border border-default bg-card',
          isMobile ? 'p-4' : 'p-6'
        )}
      >
        {Object.keys(errors).length > 0 ? (
          <div
            role="alert"
            className="rounded-[14px] border border-salis-orange bg-salis-orange/[.06] p-4 text-[13px] text-heading"
          >
            <p className="m-0 font-semibold">{t('Please fix the following before submitting:')}</p>
            <ul className="mb-0 mt-1.5 ps-5">
              {Object.entries(errors).map(([key, message]) => (
                <li key={key}>{t(message ?? '')}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {field(ids.name, 'Name', true, errors.name, (invalid, describedBy) => (
          <Input
            id={ids.name}
            required
            autoComplete="name"
            value={values.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder={t('Your full name')}
            invalid={invalid}
            aria-describedby={describedBy}
            inputSize={controlSize}
            className={controlClass}
          />
        ))}
        {field(ids.email, 'Email', true, errors.email, (invalid, describedBy) => (
          <Input
            id={ids.email}
            required
            type="email"
            dir="ltr"
            autoComplete="email"
            value={values.email}
            onChange={(e) => set('email', e.target.value)}
            placeholder="your@email.com"
            invalid={invalid}
            aria-describedby={describedBy}
            inputSize={controlSize}
            className={controlClass}
          />
        ))}
        {field(ids.phone, 'Phone', false, errors.phone, (invalid, describedBy) => (
          <Input
            id={ids.phone}
            type="tel"
            inputMode="tel"
            dir="ltr"
            autoComplete="tel"
            value={values.phone}
            onChange={(e) => set('phone', e.target.value)}
            placeholder="+966 5x xxx xxxx"
            invalid={invalid}
            aria-describedby={describedBy}
            inputSize={controlSize}
            className={controlClass}
          />
        ))}
        {field(ids.company, 'Company Name', true, errors.company, (invalid, describedBy) => (
          <Input
            id={ids.company}
            required
            autoComplete="organization"
            value={values.company}
            onChange={(e) => set('company', e.target.value)}
            placeholder={t('Your company')}
            invalid={invalid}
            aria-describedby={describedBy}
            inputSize={controlSize}
            className={controlClass}
          />
        ))}
        {field(ids.date, 'Preferred Date', true, errors.date, (invalid, describedBy) => (
          <Input
            id={ids.date}
            required
            type="date"
            value={values.date}
            onChange={(e) => set('date', e.target.value)}
            invalid={invalid}
            aria-describedby={describedBy}
            inputSize={controlSize}
            className={controlClass}
          />
        ))}
        {field(ids.time, 'Preferred Time', true, errors.time, (invalid, describedBy) => (
          <Select
            id={ids.time}
            required
            value={values.time}
            onChange={(e) => set('time', e.target.value)}
            size={isMobile ? 'lg' : 'md'}
            className={selectClass}
            aria-invalid={invalid}
            aria-describedby={describedBy}
          >
            <option value="" disabled>
              {t('Select a time slot')}
            </option>
            {TIME_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {t(opt)}
              </option>
            ))}
          </Select>
        ))}
        {field(ids.message, 'Message', false, undefined, () => (
          <Textarea
            id={ids.message}
            className={controlClass}
            rows={4}
            value={values.message}
            onChange={(e) => set('message', e.target.value)}
            placeholder={t('Anything specific you would like to see?')}
          />
        ))}

        {/* The agreement to be contacted, last on the form: the server
            refuses a submission that arrives without it, and the box is
            never pre-selected. It follows the other fields so the first
            invalid control on an empty submit is still the first field a
            visitor missed. */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor={ids.consent} className={consentClass}>
            <input
              id={ids.consent}
              type="checkbox"
              required
              checked={values.consent}
              onChange={(e) => set('consent', e.target.checked)}
              aria-describedby={errors.consent ? `${ids.consent}-error` : undefined}
              aria-invalid={!!errors.consent}
              className={cn('mt-0.5', checkboxClass)}
            />
            <span>
              {t('I agree to be contacted about this request, in line with the')}{' '}
              <Link to="/privacy-policy" className="text-salis-blue underline">
                {t('Privacy Policy')}
              </Link>
              .
            </span>
          </label>
          {errors.consent ? (
            <p id={`${ids.consent}-error`} className="m-0 text-xs text-salis-orange">
              {t(errors.consent)}
            </p>
          ) : null}
        </div>

        {status === 'sent' ? (
          <div
            role="status"
            data-lead-outcome
            className="rounded-[14px] border border-salis-blue bg-salis-blue/[.06] p-4 text-[13px] leading-relaxed text-heading"
          >
            <p className="m-0 font-semibold">{t('Demo request submitted.')}</p>
            <p className="mb-0 mt-1">
              {t('Thank you — a member of our sales team will confirm your demo time shortly.')}
            </p>
          </div>
        ) : null}

        {status === 'unavailable' || status === 'error' ? (
          <div
            role="alert"
            data-lead-outcome
            className="rounded-[14px] border border-salis-orange bg-salis-orange/[.06] p-4 text-[13px] leading-relaxed text-heading"
          >
            <p className="m-0 font-semibold">
              {status === 'unavailable'
                ? t('We could not send your request.')
                : t('Your request did not go through.')}
            </p>
            <p className="mb-0 mt-1">
              {status === 'unavailable'
                ? t('Online requests have not launched for this site yet. Reach us directly at')
                : `${errorMessage} ${t('You can also reach us directly at')}`}{' '}
              <a href="mailto:info@salisauto.sa" dir="ltr" className={linkClass}>
                info@salisauto.sa
              </a>{' '}
              {t('or')}{' '}
              <a href="tel:+966112345678" dir="ltr" className={linkClass}>
                +966 11 234 5678
              </a>
              {' — '}
              {t('we answer both.')}
            </p>
          </div>
        ) : null}

        {isMobile ? <LeadSubmitBar>{submitButton}</LeadSubmitBar> : submitButton}
      </form>
    </div>
  )
}
