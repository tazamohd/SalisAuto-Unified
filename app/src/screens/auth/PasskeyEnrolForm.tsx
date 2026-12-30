import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { RepositoryError } from '@/data/repository'
import { isPasskeyUnavailable, signingApi, type PinOtpRequested } from '@/lib/customerSigning'
import { enrolPasskey, PasskeyDeviceError } from '@/lib/passkeyEnrolment'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Seconds before another code can be sent; the server holds a resend
 *  cooldown too, this only keeps the button honest about it. */
const RESEND_COOLDOWN_SECONDS = 30

/** Adding a passkey to a customer account: a fresh code texted to the phone on
 *  record is verified first, then the device creates the key. Right after
 *  sign-up it is one short step: send the code, type it, touch the sensor.
 *  `onSaved` runs only on the server's 201. */
export function PasskeyEnrolForm({ onSaved }: { onSaved: () => void }) {
  const { t } = usePreferences()
  const [challenge, setChallenge] = useState<PinOtpRequested | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [resendAfter, setResendAfter] = useState(0)

  useEffect(() => {
    if (resendAfter <= 0) return
    const timer = window.setInterval(() => setResendAfter((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [resendAfter])

  function describe(cause: unknown): string {
    if (cause instanceof PasskeyDeviceError) {
      return cause.reason === 'unsupported'
        ? t('This browser or device cannot use a passkey.')
        : t('The passkey was not saved. You can try again, or skip this and add one later in your profile.')
    }
    if (isPasskeyUnavailable(cause)) return t('Passkeys are not available on this service. You can sign in with a code.')
    if (cause instanceof RepositoryError && cause.status === 401) return t('That code is not correct, or it has expired.')
    if (cause instanceof RepositoryError && cause.status === 429) return t('Too many attempts. Wait a minute and try again.')
    return cause instanceof RepositoryError ? cause.message : t('Something went wrong. Nothing was saved.')
  }

  async function sendCode() {
    if (!signingApi) return
    setBusy(true)
    setMessage(null)
    try {
      setChallenge(await signingApi.requestEnrolCode())
      /* A new code replaces the old one: clear what was typed for it. */
      setCode('')
      setResendAfter(RESEND_COOLDOWN_SECONDS)
    } catch (cause) {
      setMessage(describe(cause))
    } finally {
      setBusy(false)
    }
  }

  async function add(event: FormEvent) {
    event.preventDefault()
    if (!challenge || code.trim().length < 4) return
    setBusy(true)
    setMessage(null)
    try {
      await enrolPasskey(t('This device'), { challengeId: challenge.challengeId, code: code.trim() })
      onSaved()
    } catch (cause) {
      setMessage(describe(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(event) => void add(event)} className="flex flex-col gap-2.5">
      {challenge ? (
        <>
          <p className="m-0 text-sm text-body">
            {t('We sent a code to')} <span dir="ltr" className="font-mono">{challenge.destination}</span>
          </p>
          <label htmlFor="passkey-code" className="text-sm font-semibold text-heading">{t('One-time code')}</label>
          <Input
            id="passkey-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            dir="ltr"
            className="font-mono"
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="lg" disabled={busy || code.trim().length < 4}>
              <Icon name="Fingerprint" size={18} />
              {t(busy ? 'Waiting for your device...' : 'Verify and add passkey')}
            </Button>
            {/* The code expires or never arrives: ask for another without
             *  starting over. */}
            <button
              type="button"
              onClick={() => void sendCode()}
              disabled={busy || resendAfter > 0}
              className="min-h-11 border-none bg-transparent p-0 text-sm font-semibold text-salis-blue disabled:cursor-not-allowed disabled:text-muted"
            >
              {resendAfter > 0 ? `${t('Resend code')} (${resendAfter}s)` : t('Resend code')}
            </button>
          </div>
        </>
      ) : (
        <Button size="lg" className="self-start" onClick={() => void sendCode()} disabled={busy}>
          <Icon name="Fingerprint" size={18} />
          {t(busy ? 'Sending...' : 'Add a passkey')}
        </Button>
      )}
      {message ? (
        <p role="alert" className="m-0 text-sm text-orange-ink">
          {message}
        </p>
      ) : null}
    </form>
  )
}
