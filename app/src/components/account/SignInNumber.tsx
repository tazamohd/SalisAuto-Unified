import { useState, type FormEvent, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Loading } from '@/components/ui/States'
import { RepositoryError } from '@/data/repository/types'
import { ownSignInApi, type SignInNumberCodeSent, type SignInNumberStatus } from '@/data/repository/apis-own-sign-in'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** The signed-in person's own number for signing in by texted code (A2), on
 *  their profile page.
 *
 *  Adding or changing asks for the current password and the new number, then
 *  for the code sent to it; the server saves the number only after that code.
 *  Removing asks for the password alone. The number set now is shown masked,
 *  the way the server sends it, and what is typed here stays in this
 *  component's state until the step is done. */

const STATUS_KEY = ['own-sign-in', 'number'] as const

const NO_SMS = 'This server cannot send text messages yet, so a number cannot be added or changed. Nothing was saved.'

type FieldName = 'currentPassword' | 'phone' | 'code'
interface Refusal {
  text: string
  field?: FieldName
}

function refusalOf(cause: unknown, t: (source: string) => string, rtl: boolean): Refusal {
  if (cause instanceof RepositoryError) {
    if (cause.code === 'external_dependency_unavailable') return { text: t(NO_SMS) }
    if (cause.retryAfterSeconds) {
      return {
        text: t('Too many tries. Wait {count} seconds, then try again.').replace('{count}', String(cause.retryAfterSeconds)),
      }
    }
    return { text: refusalText(cause, t, rtl), field: cause.field as FieldName | undefined }
  }
  return { text: refusalText(cause, t, rtl) }
}

type Step =
  | { name: 'idle' }
  | { name: 'number' }
  | { name: 'code'; phone: string; sent: SignInNumberCodeSent }
  | { name: 'remove' }

/** A step's fields, its buttons and its refusal. The refusal belongs to the
 *  field the server named, or to the form when it named none. */
function StepForm({
  fields,
  submitLabel,
  destructive = false,
  submit,
  onCancel,
  cancelLabel = 'Cancel',
  children,
}: {
  fields: { name: FieldName; label: string; type: string; autoComplete: string; numeric?: boolean }[]
  submitLabel: string
  destructive?: boolean
  submit: (values: Record<FieldName, string>) => Promise<void>
  onCancel: () => void
  cancelLabel?: string
  children?: ReactNode
}) {
  const { t, rtl } = usePreferences()
  const [values, setValues] = useState<Record<FieldName, string>>({ currentPassword: '', phone: '', code: '' })
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const [busy, setBusy] = useState(false)
  const ready = fields.every(({ name }) => (name === 'code' ? values.code.trim().length === 6 : values[name].trim()))

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy || !ready) return
    setBusy(true)
    setRefusal(null)
    try {
      await submit(values)
    } catch (cause) {
      const next = refusalOf(cause, t, rtl)
      setRefusal(next)
      if (next.field === 'code' || next.field === 'currentPassword') {
        const { field } = next
        setValues((current) => ({ ...current, [field]: '' }))
      }
    } finally {
      setBusy(false)
    }
  }

  const named = refusal?.field && fields.some(({ name }) => name === refusal.field) ? refusal.field : null
  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-3 rounded-lg bg-inset p-3">
      {children}
      {fields.map(({ name, label, type, autoComplete, numeric }) => {
        const id = `sign-in-number-${name}`
        return (
          <div key={name} className="flex flex-col gap-1.5">
            <label htmlFor={id} className="font-action text-xs font-medium text-body">{t(label)}</label>
            <Input
              id={id}
              type={type}
              dir={name === 'currentPassword' ? undefined : 'ltr'}
              className={name === 'currentPassword' ? undefined : 'font-mono'}
              inputMode={numeric ? 'numeric' : undefined}
              maxLength={name === 'code' ? 6 : undefined}
              autoComplete={autoComplete}
              value={values[name]}
              onChange={(event) => {
                const { value } = event.target
                setValues((current) => ({ ...current, [name]: value }))
              }}
              invalid={named === name}
              aria-describedby={named === name ? `${id}-error` : undefined}
            />
            {named === name ? (
              <p id={`${id}-error`} role="alert" className="m-0 text-sm text-orange-ink">{refusal?.text}</p>
            ) : null}
          </div>
        )
      })}
      {refusal && !named ? <p role="alert" className="m-0 text-sm text-orange-ink">{refusal.text}</p> : null}
      <div className="flex flex-wrap gap-2.5">
        <Button
          type="submit"
          className={destructive ? 'bg-salis-orange shadow-none hover:bg-salis-orange-hover hover:shadow-none' : undefined}
          disabled={busy || !ready}
        >
          {t(submitLabel)}
        </Button>
        <Button variant="subtle" onClick={onCancel} disabled={busy}>{t(cancelLabel)}</Button>
      </div>
    </form>
  )
}

const PASSWORD_FIELD = {
  name: 'currentPassword',
  label: 'Your password now',
  type: 'password',
  autoComplete: 'current-password',
} as const

function SignInNumber({ api }: { api: NonNullable<typeof ownSignInApi> }) {
  const { t, rtl, language } = usePreferences()
  const [step, setStep] = useState<Step>({ name: 'idle' })
  const [saved, setSaved] = useState<string | null>(null)
  const status = useQuery<SignInNumberStatus>({ queryKey: STATUS_KEY, queryFn: () => api.signInNumber(), retry: false })

  const open = (next: Step) => {
    setSaved(null)
    setStep(next)
  }
  const done = (message: string) => {
    setStep({ name: 'idle' })
    setSaved(message)
    void status.refetch()
  }

  if (status.isLoading) return <Loading inline label="Loading..." />
  if (!status.data) {
    return (
      <div className="flex flex-col items-start gap-2.5">
        <p role="alert" className="m-0 text-sm text-orange-ink">{refusalOf(status.error, t, rtl).text}</p>
        <Button variant="outline" onClick={() => void status.refetch()}>{t('Try again')}</Button>
      </div>
    )
  }
  const { number, canSendCode } = status.data

  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-body">
        {t('With a number here, you can sign in with a code texted to it instead of your password.')}
      </p>
      <p className="m-0 text-sm font-semibold text-heading">
        {number ? (
          <>
            {t('Your number')}: <span dir="ltr" className="font-mono">{number}</span>
          </>
        ) : (
          t('No sign-in number yet.')
        )}
      </p>
      {canSendCode ? null : <p role="note" className="m-0 text-sm text-orange-ink">{t(NO_SMS)}</p>}

      {step.name === 'number' ? (
        <StepForm
          key="number"
          fields={[
            PASSWORD_FIELD,
            { name: 'phone', label: 'New mobile number', type: 'tel', autoComplete: 'tel' },
          ]}
          submitLabel="Send code"
          submit={async ({ currentPassword, phone }) => {
            const sent = await api.requestSignInNumberCode({ currentPassword, phone: phone.trim(), locale: language })
            setStep({ name: 'code', phone: phone.trim(), sent })
          }}
          onCancel={() => open({ name: 'idle' })}
        />
      ) : step.name === 'code' ? (
        <StepForm
          key="code"
          fields={[{ name: 'code', label: 'One-time code', type: 'text', autoComplete: 'one-time-code', numeric: true }]}
          submitLabel="Confirm and save the number"
          submit={async ({ code }) => {
            await api.confirmSignInNumber({ challengeId: step.sent.challengeId, phone: step.phone, code: code.trim() })
            done(t('Your sign-in number was saved.'))
          }}
          onCancel={() => open({ name: 'number' })}
          cancelLabel="Back"
        >
          <p className="m-0 text-sm text-body">
            {t('We sent a code to')} <span dir="ltr" className="font-mono">{step.sent.destination}</span>.{' '}
            {t('The number is saved only after you enter it.')}
          </p>
        </StepForm>
      ) : step.name === 'remove' ? (
        <StepForm
          key="remove"
          fields={[PASSWORD_FIELD]}
          submitLabel="Remove the number"
          destructive
          submit={async ({ currentPassword }) => {
            await api.removeSignInNumber(currentPassword)
            done(t('Your sign-in number was removed.'))
          }}
          onCancel={() => open({ name: 'idle' })}
        >
          <p className="m-0 text-sm text-body">{t('You will no longer be able to sign in with a texted code.')}</p>
        </StepForm>
      ) : (
        <div className="flex flex-wrap gap-2.5">
          {canSendCode ? (
            <Button variant={number ? 'outline' : undefined} onClick={() => open({ name: 'number' })}>
              <Icon name="Smartphone" size={16} />
              {number ? t('Change number') : t('Add a number')}
            </Button>
          ) : null}
          {number ? (
            <Button variant="subtle" onClick={() => open({ name: 'remove' })}>{t('Remove number')}</Button>
          ) : null}
        </div>
      )}

      {saved ? <p role="status" className="m-0 text-sm text-blue-ink">{saved}</p> : null}
    </div>
  )
}

/** The card. Nothing on a build with no API, and nothing for a customer: a
 *  customer account keeps the number it registered with. */
export function SignInNumberCard({ compact = false }: { compact?: boolean }) {
  const { t } = usePreferences()
  const { role } = useSession()
  if (!ownSignInApi || role === 'customer') return null
  return (
    <Card className={compact ? 'rounded-2xl p-4' : 'rounded-2xl p-6'}>
      <section aria-labelledby="sign-in-number-title">
        <h2 id="sign-in-number-title" className="mb-3 text-base font-bold text-heading">{t('Sign-in number')}</h2>
        <SignInNumber api={ownSignInApi} />
      </section>
    </Card>
  )
}
