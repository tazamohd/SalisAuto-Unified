import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { RepositoryError } from '@/data/repository'
import { isPasskeyUnavailable, signingApi, type PinOtpRequested } from '@/lib/customerSigning'
import { enrolPasskey, PasskeyDeviceError } from '@/lib/passkeyEnrolment'
import { usePreferences } from '@/providers/PreferencesProvider'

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
          <Button type="submit" size="lg" className="self-start" disabled={busy || code.trim().length < 4}>
            <Icon name="Fingerprint" size={18} />
            {t(busy ? 'Waiting for your device...' : 'Verify and add passkey')}
          </Button>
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
