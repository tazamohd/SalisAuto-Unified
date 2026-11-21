import { useState } from 'react'
import { Link } from 'react-router'
import { AuthLayout } from '@/components/shell/AuthLayout'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/cn'
import { enrolPasskey, PasskeyDeviceError, passkeysSupported } from '@/lib/passkeyEnrolment'
import { refusalText } from '@/lib/refusal-text'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

const PIN_LENGTH = 4
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'] as const

type PinStage = 'enter' | 'confirm' | 'unavailable'

/** Device PIN entry with an on-screen keypad (`CreatePIN.dc.html`).
 *
 *  The PIN is entered twice and the two entries must match. The server has no
 *  PIN credential — no table, no route and no PIN sign-in — so a matched PIN
 *  is not stored anywhere, and the screen says so instead of reporting it as
 *  set. Sign-in on a device uses the password or a passkey (next screen). The
 *  digits never leave component state and are cleared on every outcome. */
export function CreatePIN() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [stage, setStage] = useState<PinStage>('enter')
  const [first, setFirst] = useState('')
  const [pin, setPin] = useState('')
  const [mismatch, setMismatch] = useState(false)

  const complete = (entered: string) => {
    if (stage === 'enter') {
      setFirst(entered)
      setPin('')
      setStage('confirm')
      return
    }
    const matched = entered === first
    setFirst('')
    setPin('')
    if (!matched) {
      setMismatch(true)
      setStage('enter')
      return
    }
    setStage('unavailable')
  }

  const press = (key: string) => {
    if (key === '⌫') {
      setPin((p) => p.slice(0, -1))
      return
    }
    if (pin.length >= PIN_LENGTH) return
    const next = pin + key
    setMismatch(false)
    setPin(next)
    if (next.length === PIN_LENGTH) complete(next)
  }

  if (stage === 'unavailable') {
    return (
      <AuthLayout controls={false} className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[360px]'}>
        <div className="flex flex-col items-center gap-4 text-center">
          <h1 className={`font-display font-bold text-heading ${isMobile ? 'text-lg' : 'text-xl'}`}>{t('Create PIN')}</h1>
          <NotAvailable
            title="PIN sign-in"
            reason="This deployment has no PIN sign-in, so your PIN was not saved. Sign in with your password, or set up biometric sign-in next."
            className="w-full"
          />
          <Link
            to="/biometric-setup"
            className="box-border inline-flex h-12 w-full items-center justify-center rounded-lg bg-salis-orange text-sm font-semibold text-on-orange no-underline hover:text-on-orange hover:no-underline focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
          >
            {t('Continue to biometric setup')}
          </Link>
        </div>
      </AuthLayout>
    )
  }

  const heading = stage === 'enter' ? t('Create PIN') : t('Confirm PIN')
  const hint = stage === 'enter' ? t('Choose a 4-digit PIN') : t('Enter the same 4 digits again')

  return (
    <AuthLayout controls={false} className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[340px]'}>
      <div className="flex flex-col items-center gap-5">
        <h1 className={`font-display font-bold text-heading ${isMobile ? 'text-lg' : 'text-xl'}`}>{heading}</h1>
        <p className="font-action text-sm text-muted">{hint}</p>

        <div className="flex gap-3" dir="ltr" role="status" aria-label={`${t('Digits entered')}: ${pin.length}/${PIN_LENGTH}`}>
          {Array.from({ length: PIN_LENGTH }, (_, i) => (
            <span
              key={i}
              className={cn('h-4 w-4 rounded-full border border-border', i < pin.length ? 'bg-salis-gradient' : 'bg-inset')}
            />
          ))}
        </div>

        {mismatch ? (
          <p role="alert" className="flex items-center gap-1.5 text-sm font-semibold text-salis-orange">
            <Icon name="AlertTriangle" size={16} />
            {t('The PINs did not match. Start again.')}
          </p>
        ) : null}

        <div className={`grid gap-3 ${isMobile ? 'grid-cols-[repeat(3,56px)]' : 'grid-cols-[repeat(3,64px)]'}`} dir="ltr">
          {KEYS.map((key, index) =>
            key ? (
              <button
                key={key}
                type="button"
                onClick={() => press(key)}
                aria-label={key === '⌫' ? t('Delete') : key}
                className={`cursor-pointer rounded-full border border-border bg-card font-display font-bold text-heading transition-colors duration-150 hover:bg-inset ${isMobile ? 'h-14 w-14 text-lg' : 'h-16 w-16 text-xl'} focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2`}
              >
                {key}
              </button>
            ) : (
              <span key={`gap-${index}`} />
            )
          )}
        </div>
      </div>
    </AuthLayout>
  )
}

type EnrolState =
  | { kind: 'idle' }
  | { kind: 'working' }
  | { kind: 'enrolled' }
  | { kind: 'refused'; message: string }

/** Biometric (passkey) enrolment (`BiometricSetup.dc.html`). Skippable.
 *
 *  "Set up" runs the server's WebAuthn registration for the signed-in person
 *  (`lib/passkeyEnrolment.ts`); success is the server's 201, nothing less. A
 *  deployment without WEBAUTHN_RP_ID / WEBAUTHN_ORIGIN answers 503 and the
 *  server's bilingual reason is shown. A build with no API has nothing to
 *  enrol against and says so. */
export function BiometricSetup() {
  const { t, rtl } = usePreferences()
  const { live } = useSession()
  const isMobile = useIsMobile()
  const [state, setState] = useState<EnrolState>({ kind: 'idle' })
  const supported = passkeysSupported()

  async function enrol() {
    setState({ kind: 'working' })
    try {
      await enrolPasskey(t('This device'))
      setState({ kind: 'enrolled' })
    } catch (cause) {
      const message =
        cause instanceof PasskeyDeviceError
          ? cause.reason === 'unsupported'
            ? t('This device or browser cannot use biometric sign-in.')
            : t('Biometric setup was cancelled or not confirmed on this device. Try again.')
          : refusalText(cause, t, rtl)
      setState({ kind: 'refused', message })
    }
  }

  const blocked = !live
    ? 'Biometric enrolment needs the live server, and this build has none.'
    : !supported
      ? 'This device or browser cannot use biometric sign-in.'
      : null

  return (
    <AuthLayout controls={false} className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[360px]'}>
      <div className={`flex flex-col items-center text-center ${isMobile ? 'gap-3' : 'gap-4'}`}>
        <span className={`inline-flex rounded-full bg-tint-blue text-salis-blue ${isMobile ? 'p-4' : 'p-[22px]'}`}>
          <Icon name="Fingerprint" size={isMobile ? 32 : 40} />
        </span>
        <h1 className={`font-display font-extrabold text-heading ${isMobile ? 'text-lg' : 'text-xl'}`}>{t('Biometric Setup')}</h1>
        <p className="font-action text-sm text-muted">{t('Use your fingerprint or face to sign in faster')}</p>

        {blocked ? <NotAvailable title="Biometric sign-in" reason={blocked} className="w-full" /> : null}

        {state.kind === 'enrolled' ? (
          <>
            <p role="status" className="flex items-center gap-1.5 text-sm font-semibold text-salis-blue">
              <Icon name="CheckCircle2" size={16} />
              {t('Biometric sign-in is set up on this device.')}
            </p>
            <Link
              to="/dashboard"
              className="mt-2 box-border inline-flex h-12 w-full items-center justify-center whitespace-nowrap rounded-lg bg-salis-orange text-sm font-semibold text-on-orange no-underline hover:text-on-orange hover:no-underline focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
            >
              {t('Continue')}
            </Link>
          </>
        ) : (
          <>
            {state.kind === 'refused' ? (
              <p role="alert" className="flex items-center gap-1.5 text-sm font-semibold text-salis-orange">
                <Icon name="AlertTriangle" size={16} />
                {state.message}
              </p>
            ) : null}
            {blocked ? null : (
              <Button size="lg" className="mt-2 w-full" onClick={enrol} disabled={state.kind === 'working'}>
                {state.kind === 'working'
                  ? t('Waiting for your device…')
                  : state.kind === 'refused'
                    ? t('Try again')
                    : t('Set up biometric sign-in')}
              </Button>
            )}
            <Link
              to="/dashboard"
              className="inline-flex min-h-11 items-center whitespace-nowrap font-action text-[13px] text-muted no-underline hover:no-underline focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
            >
              {t('Skip for now')}
            </Link>
          </>
        )}
      </div>
    </AuthLayout>
  )
}
