import { useEffect, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Loading } from '@/components/ui/States'
import { RepositoryError } from '@/data/repository/types'
import { ownSignInApi, type TwoStepEnrolment, type TwoStepStatus } from '@/data/repository/apis-own-sign-in'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** Two-step sign-in: the signed-in person's own authenticator app, on their
 *  profile page (A3).
 *
 *  The server decides everything; this shows its state and asks for what each
 *  step needs. Turning on takes a code from the app that just scanned the key,
 *  new recovery codes take one too, and turning off takes either kind.
 *
 *  The key and the recovery codes live in this component's state while they are
 *  on the screen and nowhere else, which is also why these calls are not
 *  mutations: a mutation's result stays in the query client. */

const STATUS_KEY = ['own-sign-in', 'two-step'] as const

const NOT_CONFIGURED =
  'This server has no encryption key set up, so two-step sign-in cannot be used yet. Ask whoever runs the server to add it.'

/** The server's sentences that carry no Arabic half of their own. */
const SERVER_REASONS = [
  'That code is not correct. Check the time on your phone and try again.',
  'That code is not correct.',
  'Enter a current code from your authenticator app.',
  'There is no enrolment waiting for a code. Start again.',
  'Two-factor authentication is already on. Turn it off first to enrol a new device.',
  'Two-factor authentication is not on.',
]

function reason(cause: unknown, t: (source: string) => string, rtl: boolean): string {
  if (cause instanceof RepositoryError) {
    if (cause.code === 'external_dependency_unavailable') return t(NOT_CONFIGURED)
    if (SERVER_REASONS.includes(cause.message)) return t(cause.message)
  }
  return refusalText(cause, t, rtl)
}

type Step =
  | { name: 'idle' }
  | { name: 'enrol'; enrolment: TwoStepEnrolment }
  | { name: 'codes'; codes: string[] }
  | { name: 'renew' }
  | { name: 'disable' }

function EnrolmentQr({ uri }: { uri: string }) {
  const { t } = usePreferences()
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let current = true
    setSrc(null)
    void import('qrcode')
      .then((qr) => qr.toDataURL(uri, { errorCorrectionLevel: 'M', margin: 2, width: 360 }))
      .then((url) => {
        if (current) setSrc(url)
      })
      /* The key is on the screen as text as well. */
      .catch(() => undefined)
    return () => {
      current = false
    }
  }, [uri])
  if (!src) return null
  return (
    <img
      src={src}
      alt={t('QR code for your authenticator app')}
      width={180}
      height={180}
      className="self-center rounded border border-border bg-white"
    />
  )
}

/** One code and the button that spends it. A refusal is shown on the field and
 *  the code is cleared, so the next one is typed into an empty box. */
function CodeForm({
  id,
  label,
  submitLabel,
  numeric = true,
  destructive = false,
  submit,
  onCancel,
}: {
  id: string
  label: string
  submitLabel: string
  numeric?: boolean
  destructive?: boolean
  submit: (code: string) => Promise<void>
  onCancel: () => void
}) {
  const { t, rtl } = usePreferences()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy || code.trim().length < 6) return
    setBusy(true)
    setError(null)
    try {
      await submit(code.trim())
    } catch (cause) {
      setError(reason(cause, t, rtl))
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-2.5">
      <label htmlFor={id} className="font-action text-xs font-medium text-body">{t(label)}</label>
      <Input
        id={id}
        dir="ltr"
        className="font-mono"
        inputMode={numeric ? 'numeric' : 'text'}
        autoComplete="one-time-code"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={32}
        value={code}
        onChange={(event) => setCode(event.target.value)}
        invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error ? <p id={`${id}-error`} role="alert" className="m-0 text-sm text-orange-ink">{error}</p> : null}
      <div className="flex flex-wrap gap-2.5">
        <Button
          type="submit"
          className={destructive ? 'bg-salis-orange shadow-none hover:bg-salis-orange-hover hover:shadow-none' : undefined}
          disabled={busy || code.trim().length < 6}
        >
          {t(submitLabel)}
        </Button>
        <Button variant="subtle" onClick={onCancel} disabled={busy}>{t('Cancel')}</Button>
      </div>
    </form>
  )
}

function RecoveryCodes({ codes, onSaved }: { codes: string[]; onSaved: () => void }) {
  const { t } = usePreferences()
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)

  async function copy() {
    try {
      await navigator.clipboard.writeText(codes.join('\n'))
      setCopied('yes')
    } catch {
      setCopied('no')
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg bg-inset p-3">
      <h3 className="m-0 text-sm font-semibold text-heading">{t('Your recovery codes')}</h3>
      <p className="m-0 text-sm text-body">
        {t('Each code signs you in once if you lose your phone. They are shown only now. Keep them somewhere safe, away from your phone.')}
      </p>
      <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0" dir="ltr">
        {codes.map((code) => (
          <li key={code} className="select-all break-all rounded border border-border px-2 py-1.5 text-center font-mono text-sm text-heading">
            {code}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2.5">
        <Button variant="outline" onClick={() => void copy()}>
          <Icon name="Copy" size={14} />
          {t('Copy the codes')}
        </Button>
        <Button onClick={onSaved}>{t('I have saved them')}</Button>
      </div>
      {copied ? (
        <p role={copied === 'yes' ? 'status' : 'alert'} className={`m-0 text-sm ${copied === 'yes' ? 'text-blue-ink' : 'text-orange-ink'}`}>
          {copied === 'yes' ? t('Recovery codes copied.') : t('The codes could not be copied. Select them and copy them yourself.')}
        </p>
      ) : null}
    </div>
  )
}

function TwoStep({ api }: { api: NonNullable<typeof ownSignInApi> }) {
  const { t, rtl } = usePreferences()
  const [step, setStep] = useState<Step>({ name: 'idle' })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const status = useQuery<TwoStepStatus>({ queryKey: STATUS_KEY, queryFn: () => api.twoStep(), retry: false })

  async function start() {
    setBusy(true)
    setMessage(null)
    try {
      setStep({ name: 'enrol', enrolment: await api.enrolTwoStep() })
    } catch (cause) {
      setMessage({ text: reason(cause, t, rtl), error: true })
    } finally {
      setBusy(false)
    }
  }
  const open = (next: Step) => {
    setMessage(null)
    setStep(next)
  }
  const close = () => setStep({ name: 'idle' })

  if (status.isLoading) return <Loading inline label="Loading..." />
  if (!status.data) {
    return (
      <div className="flex flex-col items-start gap-2.5">
        <p role="alert" className="m-0 text-sm text-orange-ink">{reason(status.error, t, rtl)}</p>
        <Button variant="outline" onClick={() => void status.refetch()}>{t('Try again')}</Button>
      </div>
    )
  }
  const { configured, enabled, recoveryCodesLeft } = status.data

  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-body">
        {t('After your password or a texted code, signing in also asks for a code from an authenticator app on your phone.')}
      </p>
      <p className="m-0 text-sm font-semibold text-heading">
        {enabled ? t('Two-step sign-in is on.') : t('Two-step sign-in is off.')}
      </p>
      {enabled ? (
        <p className="m-0 text-sm text-muted">
          {t('Recovery codes left: {count}').replace('{count}', String(recoveryCodesLeft))}
        </p>
      ) : null}

      {!configured ? (
        <p role="note" className="m-0 text-sm text-orange-ink">{t(NOT_CONFIGURED)}</p>
      ) : step.name === 'enrol' ? (
        <div className="flex flex-col gap-3 rounded-lg bg-inset p-3">
          <p className="m-0 text-sm text-body">
            {t('Scan this with an authenticator app. If the app is on this phone, type the key into it instead.')}
          </p>
          <EnrolmentQr uri={step.enrolment.otpauthUri} />
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted">{t('Key')}</span>
            <code dir="ltr" className="select-all break-all font-mono text-sm text-heading">{step.enrolment.secret}</code>
          </div>
          <CodeForm
            id="two-step-confirm"
            label="Code from the authenticator app"
            submitLabel="Confirm and turn on"
            submit={async (code) => {
              const codes = await api.confirmTwoStep(code)
              setStep({ name: 'codes', codes })
              void status.refetch()
            }}
            onCancel={close}
          />
        </div>
      ) : step.name === 'codes' ? (
        <RecoveryCodes codes={step.codes} onSaved={close} />
      ) : step.name === 'renew' ? (
        <div className="flex flex-col gap-3 rounded-lg bg-inset p-3">
          <p className="m-0 text-sm text-body">{t('New recovery codes replace the old ones, which stop working.')}</p>
          <CodeForm
            id="two-step-renew"
            label="Code from the authenticator app"
            submitLabel="Get new codes"
            submit={async (code) => {
              const codes = await api.newRecoveryCodes(code)
              setStep({ name: 'codes', codes })
              void status.refetch()
            }}
            onCancel={close}
          />
        </div>
      ) : step.name === 'disable' ? (
        <div className="flex flex-col gap-3 rounded-lg bg-inset p-3">
          <p className="m-0 text-sm text-body">
            {t('Signing in will no longer ask for a second code, and your recovery codes stop working.')}
          </p>
          <CodeForm
            id="two-step-disable"
            label="Code from the authenticator app, or a recovery code"
            submitLabel="Turn off two-step sign-in"
            numeric={false}
            destructive
            submit={async (code) => {
              await api.disableTwoStep(code)
              setStep({ name: 'idle' })
              setMessage({ text: t('Two-step sign-in was turned off.'), error: false })
              void status.refetch()
            }}
            onCancel={close}
          />
        </div>
      ) : (
        <div className="flex flex-wrap gap-2.5">
          {enabled ? (
            <>
              <Button variant="outline" onClick={() => open({ name: 'renew' })}>{t('New recovery codes')}</Button>
              <Button variant="subtle" onClick={() => open({ name: 'disable' })}>{t('Turn off')}</Button>
            </>
          ) : (
            <Button onClick={() => void start()} disabled={busy}>
              <Icon name="ShieldCheck" size={16} />
              {t('Turn on two-step sign-in')}
            </Button>
          )}
        </div>
      )}

      {message ? (
        <p role={message.error ? 'alert' : 'status'} className={`m-0 text-sm ${message.error ? 'text-orange-ink' : 'text-blue-ink'}`}>
          {message.text}
        </p>
      ) : null}
    </div>
  )
}

/** The card. Nothing on a build with no API, which has no account to protect,
 *  and nothing for a customer, whose sign-in has its own page. */
export function TwoStepSignInCard({ compact = false }: { compact?: boolean }) {
  const { t } = usePreferences()
  const { role } = useSession()
  if (!ownSignInApi || role === 'customer') return null
  return (
    <Card className={compact ? 'rounded-2xl p-4' : 'rounded-2xl p-6'}>
      <section aria-labelledby="two-step-title">
        <h2 id="two-step-title" className="mb-3 text-base font-bold text-heading">{t('Two-step sign-in')}</h2>
        <TwoStep api={ownSignInApi} />
      </section>
    </Card>
  )
}
