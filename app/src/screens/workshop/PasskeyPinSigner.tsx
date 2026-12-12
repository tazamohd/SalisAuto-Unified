import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { RepositoryError } from '@/data/repository'
import {
  PIN_PATTERN,
  isPasskeyUnavailable,
  passkeyAssertionSupported,
  signingApi,
  type PinSignRefusal,
  type SignatureResult,
} from '@/lib/customerSigning'
import { PasskeyDeviceError } from '@/lib/passkeyEnrolment'
import { usePreferences } from '@/providers/PreferencesProvider'

/** How the signed-in customer signs an estimate besides the texted code. The
 *  public approval link never mounts this: the server accepts a one-time code
 *  only there. Each action answers with the server's signature or its refusal;
 *  nothing here marks the estimate signed, the caller re-reads it. */

type Verdict =
  | { kind: 'idle' }
  | { kind: 'working' }
  | { kind: 'refused'; text: string }

const isRefusal = (value: SignatureResult | PinSignRefusal): value is PinSignRefusal => value.signed === false

function refusalText(refusal: PinSignRefusal, t: (key: string) => string): string {
  switch (refusal.reason) {
    case 'wrong_pin':
      return refusal.attemptsLeft != null
        ? `${t('That PIN is not correct.')} ${t('Attempts left')}: ${refusal.attemptsLeft}`
        : t('That PIN is not correct.')
    case 'locked': {
      const minutes = refusal.retryAfterSeconds ? Math.max(1, Math.ceil(refusal.retryAfterSeconds / 60)) : null
      return minutes
        ? `${t('Too many wrong PINs. Try again in')} ${minutes} ${t('min')}.`
        : t('Too many wrong PINs. Try again later.')
    }
    case 'reset_required':
      return t('Your PIN is switched off after too many wrong tries. Reset it in your profile with a new code.')
    case 'no_pin':
      return t('You have not set a PIN. Set one in your profile, or use a one-time code.')
  }
}

export function PasskeySigner({
  estimateId,
  totalHalalas,
  version,
  onSigned,
}: {
  estimateId: string
  /** The total and version the customer is looking at. The server binds the
   *  passkey challenge to these and refuses (409) once the estimate has moved
   *  on, so without them there is nothing to sign against. */
  totalHalalas: number | undefined
  version: number | undefined
  onSigned: () => void
}) {
  const { t } = usePreferences()
  const [verdict, setVerdict] = useState<Verdict>({ kind: 'idle' })
  const supported = passkeyAssertionSupported()
  const loaded = totalHalalas !== undefined && version !== undefined

  async function sign() {
    if (!signingApi || totalHalalas === undefined || version === undefined) return
    setVerdict({ kind: 'working' })
    try {
      await signingApi.signWithPasskey(estimateId, { version, totalHalalas })
      setVerdict({ kind: 'idle' })
      onSigned()
    } catch (cause) {
      if (cause instanceof PasskeyDeviceError) {
        setVerdict({
          kind: 'refused',
          text: t(
            cause.reason === 'unsupported'
              ? 'This browser or device cannot use a passkey.'
              : 'The passkey check was cancelled or did not match. Nothing was signed.',
          ),
        })
      } else if (isPasskeyUnavailable(cause)) {
        setVerdict({ kind: 'refused', text: t('Passkeys are not available on this service. Use a one-time code.') })
      } else if (cause instanceof RepositoryError && cause.status === 400) {
        setVerdict({
          kind: 'refused',
          text: t('No passkey is saved on your account, or it was not accepted. Add one in your profile, or use a one-time code.'),
        })
      } else if (cause instanceof RepositoryError && cause.status === 409) {
        setVerdict({ kind: 'refused', text: t('The estimate changed or is already signed. Refresh it and try again.') })
        onSigned()
      } else {
        setVerdict({
          kind: 'refused',
          text: cause instanceof RepositoryError ? cause.message : t('Something went wrong. Nothing was signed.'),
        })
      }
    }
  }

  return (
    <div className="flex flex-col gap-2.5">
      <p className="m-0 text-xs leading-relaxed text-muted">
        {t('Confirm with your fingerprint, face or device lock to sign this estimate.')}
      </p>
      {supported && !loaded ? (
        <p role="note" className="m-0 text-xs text-muted">
          {t('The estimate has not loaded, so a passkey cannot sign it yet.')}
        </p>
      ) : null}
      {supported ? (
        <Button size="sm" onClick={() => void sign()} disabled={!loaded || verdict.kind === 'working'}>
          <Icon name="Fingerprint" size={13} />
          {t(verdict.kind === 'working' ? 'Waiting for your device...' : 'Sign with passkey')}
        </Button>
      ) : (
        <p role="note" className="m-0 text-xs text-muted">
          {t('This browser or device cannot use a passkey.')}
        </p>
      )}
      {verdict.kind === 'refused' ? (
        <p role="alert" className="m-0 text-xs text-salis-orange-ink">
          {verdict.text}
        </p>
      ) : null}
    </div>
  )
}

export function PinSigner({
  estimateId,
  totalHalalas,
  version,
  onSigned,
}: {
  estimateId: string
  /** The total the customer is looking at. The server refuses a PIN typed
   *  against a total that has since changed, so without one there is nothing
   *  to sign against. */
  totalHalalas: number | undefined
  /** The estimate version the customer is looking at. */
  version?: number
  onSigned: () => void
}) {
  const { t } = usePreferences()
  const [pin, setPin] = useState('')
  const [verdict, setVerdict] = useState<Verdict>({ kind: 'idle' })
  const valid = PIN_PATTERN.test(pin) && version !== undefined

  async function sign() {
    if (!signingApi || totalHalalas === undefined || !valid) return
    setVerdict({ kind: 'working' })
    try {
      const result = await signingApi.signWithPin(estimateId, pin, totalHalalas, version)
      setPin('')
      if (isRefusal(result)) {
        setVerdict({ kind: 'refused', text: refusalText(result, t) })
        return
      }
      setVerdict({ kind: 'idle' })
      onSigned()
    } catch (cause) {
      setPin('')
      if (cause instanceof RepositoryError && cause.status === 409) {
        setVerdict({ kind: 'refused', text: t('The estimate changed or is already signed. Refresh it and try again.') })
        onSigned()
      } else {
        setVerdict({
          kind: 'refused',
          text: cause instanceof RepositoryError ? cause.message : t('Something went wrong. Nothing was signed.'),
        })
      }
    }
  }

  const showFormatHint = pin.length > 0 && !valid
  return (
    <form
      className="flex flex-col gap-2.5"
      onSubmit={(event) => {
        event.preventDefault()
        void sign()
      }}
    >
      <p className="m-0 text-xs leading-relaxed text-muted">{t('Enter your 4 to 6 digit PIN to sign this estimate.')}</p>
      <Input
        value={pin}
        onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 6))}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        aria-label={t('PIN')}
        placeholder={t('PIN')}
        inputSize="sm"
        className="font-mono"
        dir="ltr"
        invalid={showFormatHint}
      />
      {showFormatHint ? (
        <p role="alert" className="m-0 text-xs text-salis-orange-ink">
          {t('A PIN is 4 to 6 digits.')}
        </p>
      ) : null}
      {totalHalalas === undefined ? (
        <p role="note" className="m-0 text-xs text-muted">
          {t('The estimate total has not loaded, so a PIN cannot sign it yet.')}
        </p>
      ) : null}
      <Button
        size="sm"
        type="submit"
        disabled={!valid || totalHalalas === undefined || verdict.kind === 'working'}
      >
        <Icon name="Lock" size={13} />
        {t(verdict.kind === 'working' ? 'Signing...' : 'Sign with PIN')}
      </Button>
      {verdict.kind === 'refused' ? (
        <p role="alert" className="m-0 text-xs text-salis-orange-ink">
          {verdict.text}
        </p>
      ) : null}
    </form>
  )
}

export type SigningMethod = 'otp' | 'passkey' | 'pin'

const SIGNING_METHODS = [
  { key: 'otp', label: 'One-time code', icon: 'Smartphone' },
  { key: 'passkey', label: 'Passkey', icon: 'Fingerprint' },
  { key: 'pin', label: 'PIN', icon: 'Lock' },
] as const

/** The signed-in customer's choice of how to sign: the texted code (always
 *  offered), a passkey or a PIN. */
export function SigningMethodPicker({ method, onChange }: { method: SigningMethod; onChange: (next: SigningMethod) => void }) {
  const { t } = usePreferences()
  return (
    <div role="radiogroup" aria-label={t('How to sign')} className="flex flex-wrap gap-2">
      {SIGNING_METHODS.map((entry) => (
        <button
          key={entry.key}
          type="button"
          role="radio"
          aria-checked={method === entry.key}
          onClick={() => onChange(entry.key)}
          className={
            'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold focus-visible:ring-2 focus-visible:ring-salis-blue ' +
            (method === entry.key ? 'border-salis-blue bg-blue-tint text-blue-ink' : 'border-border bg-card text-body')
          }
        >
          <Icon name={entry.icon} size={13} />
          {t(entry.label)}
        </button>
      ))}
    </div>
  )
}
