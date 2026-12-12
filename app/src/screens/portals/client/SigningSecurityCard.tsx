import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useModal } from '@/components/ui/Modal'
import { Loading } from '@/components/ui/States'
import { RepositoryError } from '@/data/repository'
import {
  forgetPinDevice,
  passkeyConfigured,
  pinProblem,
  readPinDevice,
  rememberPinDevice,
  signingApi,
  type PasskeyCredential,
  type PinDeviceRow,
  type PinOtpRequested,
  type PinStatus,
} from '@/lib/customerSigning'
import { passkeysSupported } from '@/lib/passkeyEnrolment'
import { PasskeyEnrolForm } from '@/screens/auth/PasskeyEnrolForm'
import { formatDate, DATE_TIME } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The customer's own sign-in and signing methods, on the profile page.
 *
 *  - **PIN.** Setting or changing it always needs a fresh code texted to the
 *    phone on the customer record (`request-otp`); removing it needs none.
 *    Setting it revokes every trusted device and trusts this one.
 *  - **Trusted devices.** Listed from `GET /auth/customer/pin/devices`, each
 *    revocable on its own; removing the PIN revokes them all. Whether *this*
 *    browser holds a device token is kept locally and can be forgotten here.
 *  - **Passkeys.** Listed and removable from `/auth/biometric/credentials`, and
 *    added through the same enrolment the staff screens use. */

type Flow = { mode: 'set' | 'trust'; challenge: PinOtpRequested } | null

const PIN_KEY = ['signing', 'pin'] as const
const DEVICES_KEY = ['signing', 'pin-devices'] as const
const PASSKEY_KEY = ['signing', 'passkeys'] as const

function failure(cause: unknown, t: (key: string) => string): string {
  if (cause instanceof RepositoryError) {
    if (cause.status === 429) return t('Too many attempts. Wait a minute and try again.')
    if (cause.status === 503) return t('Messaging is not set up on this service, so a code cannot be sent.')
    if (cause.status === 401) return t('That code is not correct, or it has expired.')
    return cause.message
  }
  return t('Something went wrong. Nothing was saved.')
}

function TrustedDevices({ onRevoked }: { onRevoked: () => void }) {
  const { t, language } = usePreferences()
  const client = useQueryClient()
  const { confirm } = useModal()
  const [message, setMessage] = useState<string | null>(null)
  const list = useQuery<PinDeviceRow[], RepositoryError>({
    queryKey: DEVICES_KEY,
    queryFn: () => signingApi!.listPinDevices(),
    retry: false,
  })
  const revoke = useMutation({
    mutationFn: (id: string) => signingApi!.revokePinDevice(id),
    onSuccess: () => {
      setMessage(t('Device removed'))
      void client.invalidateQueries({ queryKey: DEVICES_KEY })
      onRevoked()
    },
    onError: (cause) => setMessage(failure(cause, t)),
  })
  async function ask(device: PinDeviceRow) {
    const ok = await confirm({
      title: 'Remove this device?',
      description: 'It will need a code before it can sign in with your PIN again.',
      confirmLabel: 'Remove device',
      destructive: true,
      subject: device.label,
    })
    if (ok) revoke.mutate(device.id)
  }
  if (list.isLoading) return <Loading inline label="Loading..." />
  if (list.isError) return <p role="alert" className="m-0 text-sm text-orange-ink">{failure(list.error, t)}</p>
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-sm font-semibold text-heading">{t('Trusted devices')}</p>
      {list.data && list.data.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {list.data.map((device) => (
            <li key={device.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-2.5">
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold text-heading">{device.label}</span>
                <span className="text-xs text-muted">
                  {t('Added')} <span dir="ltr">{formatDate(device.createdAt, language)}</span>
                  {device.lastUsedAt ? (
                    <>
                      {' · '}
                      {t('Last used')} <span dir="ltr">{formatDate(device.lastUsedAt, language)}</span>
                    </>
                  ) : null}
                </span>
              </span>
              <Button
                variant="subtle"
                size="sm"
                onClick={() => void ask(device)}
                disabled={revoke.isPending}
                aria-label={`${t('Remove device')} ${device.label}`}
              >
                <Icon name="Trash2" size={14} />
                {t('Remove')}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted">{t('No trusted devices.')}</p>
      )}
      {message ? <p role="status" className="m-0 text-sm text-body">{message}</p> : null}
    </div>
  )
}

function PinSection() {
  const { t, language } = usePreferences()
  const client = useQueryClient()
  const { confirm } = useModal()
  const [flow, setFlow] = useState<Flow>(null)
  const [code, setCode] = useState('')
  const [pin, setPin] = useState('')
  const [pinAgain, setPinAgain] = useState('')
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [device, setDevice] = useState(() => readPinDevice())

  const status = useQuery<PinStatus, RepositoryError>({
    queryKey: PIN_KEY,
    queryFn: () => signingApi!.pinStatus(),
    retry: false,
  })

  const refresh = () => {
    void client.invalidateQueries({ queryKey: DEVICES_KEY })
    return client.invalidateQueries({ queryKey: PIN_KEY })
  }
  const reset = () => {
    setFlow(null)
    setCode('')
    setPin('')
    setPinAgain('')
  }

  const sendCode = useMutation({
    mutationFn: (mode: 'set' | 'trust') => signingApi!.requestPinOtp().then((challenge) => ({ mode, challenge })),
    onSuccess: (next) => {
      setMessage(null)
      setFlow(next)
    },
    onError: (cause) => setMessage({ text: failure(cause, t), error: true }),
  })

  const save = useMutation({
    mutationFn: async () => {
      if (!flow) throw new Error('no flow')
      return flow.mode === 'set'
        ? signingApi!.setPin({ pin, challengeId: flow.challenge.challengeId, code: code.trim() })
        : signingApi!.trustDevice({ challengeId: flow.challenge.challengeId, code: code.trim() })
    },
    onSuccess: (next) => {
      const trustedOnly = flow?.mode === 'trust'
      rememberPinDevice(next)
      setDevice(readPinDevice())
      reset()
      setMessage({
        text: t(trustedOnly ? 'This device now signs in with your PIN.' : 'Your PIN is saved. This device is trusted; other devices were signed out of PIN sign-in.'),
        error: false,
      })
      void refresh()
    },
    onError: (cause) => setMessage({ text: failure(cause, t), error: true }),
  })

  const remove = useMutation({
    mutationFn: () => signingApi!.removePin(),
    onSuccess: () => {
      forgetPinDevice()
      setDevice(null)
      reset()
      setMessage({ text: t('Your PIN is removed and every trusted device was signed out of PIN sign-in.'), error: false })
      void refresh()
    },
    onError: (cause) => setMessage({ text: failure(cause, t), error: true }),
  })

  async function askRemove() {
    const ok = await confirm({
      title: 'Remove your PIN?',
      description: 'You will sign in with a code or a passkey. Every device you trusted for PIN sign-in is signed out of it.',
      confirmLabel: 'Remove PIN',
      destructive: true,
    })
    if (ok) remove.mutate()
  }

  const problem =
    flow?.mode === 'set'
      ? pinProblem(pin)
        ? pinProblem(pin)
        : pin !== pinAgain
          ? 'The two PINs do not match.'
          : null
      : null
  const canSave = Boolean(flow) && code.trim().length >= 4 && !problem && !save.isPending

  function submit(event: FormEvent) {
    event.preventDefault()
    if (canSave) save.mutate()
  }

  if (status.isLoading) return <Loading inline label="Loading..." />
  if (status.isError || !status.data) {
    return (
      <p role="alert" className="m-0 text-sm text-orange-ink">
        {status.error ? failure(status.error, t) : t('Something went wrong. Nothing was saved.')}
      </p>
    )
  }
  const { hasPin, lockedUntil, resetRequired } = status.data

  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-body">
        {hasPin
          ? t('You have a PIN. It can sign an estimate, and sign you in on a device you trusted.')
          : t('Set a 4 to 6 digit PIN to sign estimates and sign in without waiting for a code.')}
      </p>
      {resetRequired ? (
        <p role="note" className="m-0 text-sm text-orange-ink">
          {t('Your PIN is switched off after too many wrong tries. Reset it with a new code: choose Change PIN.')}
        </p>
      ) : null}
      {lockedUntil ? (
        <p role="note" className="m-0 text-sm text-orange-ink">
          {t('Too many wrong PINs. The PIN is locked until')} <span dir="ltr">{formatDate(lockedUntil, language, DATE_TIME)}</span>.
        </p>
      ) : null}
      {hasPin ? (
        <dl className="m-0 grid gap-2 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">{t('This device')}</dt>
            <dd className="m-0 font-semibold text-heading">{device ? t('Trusted for PIN sign-in') : t('Not trusted')}</dd>
          </div>
        </dl>
      ) : null}
      {hasPin ? <TrustedDevices onRevoked={() => void refresh()} /> : null}

      {flow ? (
        <form onSubmit={submit} className="flex flex-col gap-2.5 rounded-lg bg-inset p-3">
          <p className="m-0 text-sm text-body">
            {t('We sent a code to')} <span dir="ltr" className="font-mono">{flow.challenge.destination}</span>
          </p>
          <label htmlFor="pin-code" className="text-sm font-semibold text-heading">{t('One-time code')}</label>
          <Input
            id="pin-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            dir="ltr"
            className="font-mono"
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
          {flow.mode === 'set' ? (
            <>
              <label htmlFor="pin-new" className="text-sm font-semibold text-heading">{t('New PIN')}</label>
              <Input
                id="pin-new"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                dir="ltr"
                className="font-mono"
                value={pin}
                onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 6))}
                invalid={pin.length > 0 && pinProblem(pin) !== null}
              />
              <label htmlFor="pin-again" className="text-sm font-semibold text-heading">{t('Confirm PIN')}</label>
              <Input
                id="pin-again"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                dir="ltr"
                className="font-mono"
                value={pinAgain}
                onChange={(event) => setPinAgain(event.target.value.replace(/\D/g, '').slice(0, 6))}
                invalid={pinAgain.length > 0 && pin !== pinAgain}
              />
              {problem && (pin.length > 0 || pinAgain.length > 0) ? (
                <p role="alert" className="m-0 text-xs text-orange-ink">{t(problem)}</p>
              ) : null}
            </>
          ) : null}
          <div className="flex flex-wrap gap-2.5">
            <Button type="submit" disabled={!canSave}>
              {t(save.isPending ? 'Saving...' : flow.mode === 'set' ? 'Save PIN' : 'Trust this device')}
            </Button>
            <Button variant="subtle" onClick={reset} disabled={save.isPending}>{t('Cancel')}</Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2.5">
          <Button variant="outline" onClick={() => sendCode.mutate('set')} disabled={sendCode.isPending}>
            <Icon name="Lock" size={14} />
            {t(sendCode.isPending ? 'Sending...' : hasPin ? 'Change PIN' : 'Set a PIN')}
          </Button>
          {hasPin && !device ? (
            <Button variant="outline" onClick={() => sendCode.mutate('trust')} disabled={sendCode.isPending}>
              <Icon name="Smartphone" size={14} />
              {t('Trust this device')}
            </Button>
          ) : null}
          {hasPin && device ? (
            <Button
              variant="subtle"
              onClick={() => {
                forgetPinDevice()
                setDevice(null)
              }}
            >
              {t('Forget this device here')}
            </Button>
          ) : null}
          {hasPin ? (
            <Button variant="subtle" onClick={() => void askRemove()} disabled={remove.isPending}>
              <Icon name="Trash2" size={14} />
              {t('Remove PIN and sign out all trusted devices')}
            </Button>
          ) : null}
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

function PasskeySection() {
  const { t, language } = usePreferences()
  const client = useQueryClient()
  const { confirm } = useModal()
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const configured = useQuery({ queryKey: ['signing', 'passkey-configured'], queryFn: passkeyConfigured, retry: false })

  const list = useQuery<PasskeyCredential[], RepositoryError>({
    queryKey: PASSKEY_KEY,
    queryFn: () => signingApi!.listPasskeys(),
    retry: false,
  })

  const remove = useMutation({
    mutationFn: (id: string) => signingApi!.removePasskey(id),
    onSuccess: () => {
      setMessage({ text: t('Passkey removed'), error: false })
      void client.invalidateQueries({ queryKey: PASSKEY_KEY })
    },
    onError: (cause) => setMessage({ text: failure(cause, t), error: true }),
  })

  async function askRemove(credential: PasskeyCredential) {
    const ok = await confirm({
      title: 'Remove this passkey?',
      description: 'You will no longer be able to sign in or sign estimates with it.',
      confirmLabel: 'Remove passkey',
      destructive: true,
      subject: credential.name ?? undefined,
    })
    if (ok) remove.mutate(credential.id)
  }

  const canAdd = passkeysSupported() && configured.data !== false

  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-body">
        {t('A passkey signs you in, and signs an estimate, with your fingerprint, face or device lock.')}
      </p>
      {list.isLoading ? (
        <Loading inline label="Loading..." />
      ) : list.isError ? (
        <p role="alert" className="m-0 text-sm text-orange-ink">{failure(list.error, t)}</p>
      ) : list.data && list.data.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {list.data.map((credential) => (
            <li key={credential.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-2.5">
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold text-heading">{credential.name || t('Passkey')}</span>
                {credential.createdAt ? (
                  <span className="text-xs text-muted">
                    {t('Added')} <span dir="ltr">{formatDate(credential.createdAt, language)}</span>
                  </span>
                ) : null}
              </span>
              <Button
                variant="subtle"
                size="sm"
                onClick={() => void askRemove(credential)}
                disabled={remove.isPending}
                aria-label={`${t('Remove passkey')} ${credential.name ?? ''}`.trim()}
              >
                <Icon name="Trash2" size={14} />
                {t('Remove')}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted">{t('No passkeys saved yet.')}</p>
      )}
      {canAdd ? (
        <PasskeyEnrolForm
          onSaved={() => {
            setMessage({ text: t('Passkey saved'), error: false })
            void client.invalidateQueries({ queryKey: PASSKEY_KEY })
          }}
        />
      ) : (
        <p role="note" className="m-0 text-xs text-muted">
          {passkeysSupported()
            ? t('Passkeys are not available on this service.')
            : t('This browser or device cannot use a passkey.')}
        </p>
      )}
      {message ? (
        <p role={message.error ? 'alert' : 'status'} className={`m-0 text-sm ${message.error ? 'text-orange-ink' : 'text-blue-ink'}`}>
          {message.text}
        </p>
      ) : null}
    </div>
  )
}

/** Both sections in a card. Renders nothing in a build with no API: there is
 *  no account to keep a PIN or a passkey on. */
export function SigningSecurityCard({ compact = false }: { compact?: boolean }) {
  const { t } = usePreferences()
  if (signingApi === null) return null
  return (
    <Card className={compact ? 'p-4' : 'p-6'}>
      <div className="mb-4 flex items-center gap-2">
        <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
          <Icon name="ShieldCheck" size={16} />
        </span>
        <h2 className="text-sm font-semibold text-heading">{t('Sign-in and signing')}</h2>
      </div>
      <p className="mb-4 mt-0 text-xs text-muted">
        {t('A one-time code always works. A PIN or a passkey are extra ways to sign in and to sign an estimate.')}
      </p>
      <h3 className="m-0 mb-2 text-sm font-semibold text-heading">{t('PIN')}</h3>
      <PinSection />
      <h3 className="m-0 mb-2 mt-5 border-0 border-t border-solid border-border pt-4 text-sm font-semibold text-heading">
        {t('Passkeys')}
      </h3>
      <PasskeySection />
    </Card>
  )
}
