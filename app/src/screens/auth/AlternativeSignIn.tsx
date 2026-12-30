import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { destinationFor, isRoleId } from '@/data/rbac'
import { PIN_PATTERN, forgetPinDevice, passkeyAssertionSupported, readPinDevice } from '@/lib/customerSigning'
import { REFUSAL_FALLBACK } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { signInWithPasskey, signInWithPin, type AlternativeSignInResult } from '@/providers/alternative-sign-in'
import { useSession } from '@/providers/SessionProvider'

/** Sign-in without a texted code, offered under the code and password forms:
 *  a passkey (anyone who enrolled one, staff or customer) and, on a device a
 *  customer already trusted with a code, their PIN. The code and password
 *  forms above are untouched and always available.
 *
 *  Both calls end in the same token pair as every sign-in, adopted through
 *  `useSession().adoptSession`; the role in the answer picks the landing page,
 *  as it does for the other forms. */

const REFUSAL: Readonly<Record<string, string>> = {
  network: 'The server could not be reached.',
  unsupported: 'This browser or device cannot use a passkey.',
  cancelled: 'The passkey check was cancelled or did not match. You were not signed in.',
  external_dependency_unavailable: 'Passkey sign-in is not available on this service. Use a code or your password.',
  rate_limited: 'Too many attempts. Wait a minute and try again.',
}

export function AlternativeSignIn({ returnTo }: { returnTo?: string | null }) {
  const { t } = usePreferences()
  const { live, adoptSession } = useSession()
  const navigate = useNavigate()
  const [busy, setBusy] = useState<'passkey' | 'pin' | null>(null)
  const [pinOpen, setPinOpen] = useState(false)
  const [pin, setPin] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [device, setDevice] = useState(() => readPinDevice())

  const passkeyOffered = live && passkeyAssertionSupported()
  const pinOffered = live && device !== null
  if (!passkeyOffered && !pinOffered) return null

  function finish(result: AlternativeSignInResult, kind: 'passkey' | 'pin') {
    if (!result.ok) {
      setMessage(
        REFUSAL[result.code] ??
          (kind === 'pin' ? 'That PIN is not correct, or this device is no longer trusted. Sign in with a code.' : REFUSAL_FALLBACK),
      )
      if (kind === 'pin') setPin('')
      return
    }
    adoptSession(result.tokens)
    const role = result.tokens.user?.role
    navigate(returnTo ?? destinationFor(isRoleId(role) ? role : 'customer'), { replace: true })
  }

  async function signInPasskey() {
    setMessage(null)
    setBusy('passkey')
    const result = await signInWithPasskey()
    setBusy(null)
    finish(result, 'passkey')
  }

  async function submitPin(event: FormEvent) {
    event.preventDefault()
    if (!device || !PIN_PATTERN.test(pin)) return
    setMessage(null)
    setBusy('pin')
    const result = await signInWithPin(device.deviceToken, pin)
    setBusy(null)
    finish(result, 'pin')
  }

  return (
    <section aria-label={t('Other ways to sign in')} className="flex flex-col gap-3 border-0 border-t border-solid border-border pt-4">
      <p className="m-0 text-sm font-semibold text-heading">{t('Other ways to sign in')}</p>
      <div className="flex flex-wrap gap-2.5">
        {passkeyOffered ? (
          <Button variant="outline" size="lg" onClick={() => void signInPasskey()} disabled={busy !== null}>
            <Icon name="Fingerprint" size={18} />
            {t(busy === 'passkey' ? 'Waiting for your device...' : 'Sign in with passkey')}
          </Button>
        ) : null}
        {pinOffered ? (
          <Button
            variant="outline"
            size="lg"
            onClick={() => setPinOpen((open) => !open)}
            aria-expanded={pinOpen}
            disabled={busy !== null}
          >
            <Icon name="Lock" size={18} />
            {t('Sign in with PIN')}
          </Button>
        ) : null}
      </div>

      {pinOffered && pinOpen ? (
        <form onSubmit={(event) => void submitPin(event)} className="flex flex-col gap-2">
          <label htmlFor="signin-pin" className="text-sm font-semibold text-heading">
            {t('Your PIN')}
          </label>
          <Input
            id="signin-pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            size="lg"
            dir="ltr"
            className="font-mono"
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 6))}
            invalid={pin.length > 0 && !PIN_PATTERN.test(pin)}
          />
          <p className="m-0 text-xs text-muted">
            {t('This device was trusted for PIN sign-in. A PIN is 4 to 6 digits.')}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="lg" disabled={!PIN_PATTERN.test(pin) || busy !== null}>
              {t(busy === 'pin' ? 'Signing in…' : 'Sign In')}
            </Button>
            <button
              type="button"
              onClick={() => {
                forgetPinDevice()
                setDevice(null)
                setPinOpen(false)
                setPin('')
              }}
              className="cursor-pointer border-none bg-transparent p-0 text-sm font-semibold text-salis-blue"
            >
              {t('Forget this device')}
            </button>
          </div>
        </form>
      ) : null}

      {message ? (
        <p role="alert" className="m-0 text-sm text-orange-ink">
          {t(message)}
        </p>
      ) : null}
    </section>
  )
}
