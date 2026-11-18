import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { AuthLayout } from '@/components/shell/AuthLayout'
import { AuthCard } from '@/components/shell/AuthCard'
import { OneTimeCodeInput } from './OneTimeCodeInput'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { API_URL } from '@/data/repository'
import { destinationFor } from '@/data/rbac'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'

const CODE_LENGTH = 6
/** Resend throttle from README §6b — the server enforces the same 60 seconds
 *  and answers 429 with a `retry-after`; this is the client half of it. */
const RESEND_SECONDS = 60

/** Where the flow that sent the code says it went — a phone number or an email
 *  address, carried in router state so this screen never has to invent one. */
function destinationFrom(state: unknown): string | null {
  if (state && typeof state === 'object' && 'destination' in state) {
    const value = (state as { destination?: unknown }).destination
    if (typeof value === 'string' && value.length > 0) return value
  }
  return null
}

function maskDestination(destination: string | null): string {
  if (!destination) return '—'
  if (destination.includes('@')) {
    const [name, domain] = destination.split('@')
    return `${(name ?? '').slice(0, 2)}•••@${domain ?? ''}`
  }
  return `${destination.slice(0, 5)} •••• ${destination.slice(-3)}`
}

/** A locally-issued code for the fixture build.
 *
 *  With no API there is nothing to verify a code against, and accepting any six
 *  digits would be a screen that reports success it did not check. So the demo
 *  issues its own code, shows it under a label saying exactly what it is, and
 *  verifies against that one. The check is real; only the delivery is local. */
function issueLocalCode(): string {
  const random = new Uint32Array(1)
  crypto.getRandomValues(random)
  return String((random[0] as number) % 10 ** CODE_LENGTH).padStart(CODE_LENGTH, '0')
}

/** SMS one-time code, sent during customer self-signup. */
export function OTPVerification() {
  const { t } = usePreferences()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const { live } = useSession()
  const isMobile = useIsMobile()

  const destination = destinationFrom(location.state)
  const [code, setCode] = useState('')
  const [cooldown, setCooldown] = useState(RESEND_SECONDS)
  const [busy, setBusy] = useState(false)
  const [localCode, setLocalCode] = useState(() => (live ? null : issueLocalCode()))
  const [error, setError] = useState<string | null>(null)

  /* A rejected code is cleared so the next attempt starts empty, and the
   * reason stays on screen next to the field rather than in a toast. */
  const reject = useCallback((message: string) => {
    setCode('')
    setError(message)
  }, [])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => setCooldown((s) => s - 1), 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  const verify = useCallback(async (submitted: string) => {
    const entered = submitted.replace(/\s/g, '')
    if (entered.length < CODE_LENGTH) {
      setError(t('Enter the 6-digit code'))
      return
    }
    setError(null)

    if (!live) {
      if (entered !== localCode) {
        reject(t('That code is not correct.'))
        return
      }
      navigate('/dashboard', { replace: true })
      return
    }

    if (!destination) {
      /* Reaching this screen without knowing where the code went means the
       * flow that sent it did not pass it on. Saying so beats verifying
       * against nothing and reporting success. */
      reject(t('This link is missing the number the code was sent to. Request a new code.'))
      return
    }

    setBusy(true)
    let ok = false
    let message = t('That code is not correct.')
    try {
      const response = await fetch(`${API_URL.replace(/\/$/, '')}/auth/verify-otp`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ destination, otp: entered }),
      })
      const body = (await response.json().catch(() => null)) as {
        error?: { message?: string }
      } | null
      ok = response.ok
      if (!ok) message = body?.error?.message ?? message
    } catch {
      message = t('The server could not be reached.')
    }
    setBusy(false)

    if (!ok) {
      reject(message)
      return
    }
    navigate('/dashboard', { replace: true })
  }, [destination, live, localCode, navigate, reject, t])

  const resend = useCallback(async () => {
    setCooldown(RESEND_SECONDS)
    if (!live) {
      const next = issueLocalCode()
      setLocalCode(next)
      toast.show({ title: t('Resend Code'), description: `${t('Development code')}: ${next}` })
      return
    }
    if (!destination) {
      toast.show({
        title: t('Error'),
        description: t('This link is missing the number the code was sent to. Request a new code.'),
        error: true,
      })
      return
    }
    const response = await fetch(`${API_URL.replace(/\/$/, '')}/auth/request-otp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ channel: destination.includes('@') ? 'email' : 'sms', destination }),
    }).catch(() => null)
    if (!response || !response.ok) {
      const seconds = Number(response?.headers.get('retry-after') ?? RESEND_SECONDS)
      toast.show({
        title: t('Resend Code'),
        description: `${t('Another code can be requested in')} ${seconds}s`,
        error: true,
      })
      return
    }
    toast.show({ title: t('Resend Code'), description: t('A new code is on its way.') })
  }, [destination, live, t, toast])

  return (
    <AuthLayout className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[420px]'}>
      <AuthCard
        center
        icon="MessageSquareText"
        title={t('OTP Verification')}
        titleEn="OTP Verification"
        description={
          <>
            {t('Enter the 6-digit code sent to')}{' '}
            {/* Saudi numbers are Latin digits inside Arabic copy — pinned LTR
                so the country code doesn't jump to the wrong end. */}
            <span className="font-semibold text-heading" dir="ltr">
              {destination ? maskDestination(destination) : t('your registered number')}
            </span>
          </>
        }
        className={isMobile ? 'p-4' : undefined}
      >
        <OneTimeCodeInput
          value={code}
          onChange={(next) => {
            setCode(next)
            if (error) setError(null)
          }}
          onComplete={(entered) => void verify(entered)}
          length={CODE_LENGTH}
          autoFocus
          label={t('Verification code')}
          invalid={error !== null || undefined}
          disabled={busy}
        />
        <CodeError message={error} />
        <Button size="lg" className="w-full" onClick={() => void verify(code)} disabled={busy}>
          {busy ? t('Verifying…') : t('Verify')}
        </Button>

        {localCode ? (
          /* Labelled, not hidden. This build has no messaging provider, so the
             code was issued here and delivered nowhere — and the screen says
             so rather than implying an SMS arrived. */
          <p className="mt-3 rounded border border-border bg-inset px-3 py-2 text-[12px] text-muted">
            {t('No messaging provider is configured in this build. Code issued locally')}:{' '}
            <span data-testid="local-code" className="font-mono font-bold text-heading" dir="ltr">
              {localCode}
            </span>
          </p>
        ) : null}

        <p className="mt-4 text-[13px] text-muted">
          {t("Didn't receive a code?")}{' '}
          {/* Throttled rather than a live link that could be hammered. */}
          <Button variant="ghost" size="sm" disabled={cooldown > 0} onClick={() => void resend()}>
            {t('Resend Code')}
            {cooldown > 0 ? (
              <span data-testid="resend-countdown" dir="ltr" className="ms-1 font-mono">
                ({cooldown}s)
              </span>
            ) : null}
          </Button>
        </p>
        {/* Announced once a second would be noise; the live region carries the
            wait as a sentence a screen reader reads when it changes. */}
        <p aria-live="polite" className="sr-only">
          {cooldown > 0 ? `${t('Resend available in')} ${cooldown}s` : t('You can request a new code now.')}
        </p>
        <p className="mt-3 text-xs text-muted">{t('We never ask for this code by phone.')}</p>
      </AuthCard>
    </AuthLayout>
  )
}

/** What `Login` hands over in router state: the five-minute signed ticket
 *  `POST /auth/login` returns instead of tokens for an account with a second
 *  factor, the factors the account holds, and the address the attempt belongs
 *  to (so a lockout can carry it to the account-lock screen). */
interface MfaChallengeState {
  mfaToken: string
  methods: string[]
  email: string
}

/** Reads the challenge from router state. Absent or malformed means the screen
 *  was opened without a sign-in to complete — a direct visit, or a reload that
 *  dropped the state — which the live screen says rather than offering a form
 *  that cannot work. The server won't parse a ticket shorter than twenty
 *  characters, so a shorter one is not a challenge to attempt but no
 *  challenge. */
function challengeFrom(state: unknown): MfaChallengeState | null {
  if (state && typeof state === 'object' && 'mfaToken' in state) {
    const candidate = state as { mfaToken?: unknown; methods?: unknown; email?: unknown }
    if (typeof candidate.mfaToken === 'string' && candidate.mfaToken.length >= 20) {
      return {
        mfaToken: candidate.mfaToken,
        methods: Array.isArray(candidate.methods)
          ? candidate.methods.filter((m): m is string => typeof m === 'string')
          : [],
        email: typeof candidate.email === 'string' ? candidate.email : '',
      }
    }
  }
  return null
}

/** Authenticator-app code, for accounts with 2FA enabled.
 *
 *  Live, this is the second half of sign-in rather than a screen of its own:
 *  `POST /auth/login` answered 200 with a ticket instead of tokens, `Login`
 *  handed the ticket over in router state, and the code is redeemed at
 *  `POST /auth/2fa/verify` through the session provider. Each refusal the
 *  server has gets its own handling:
 *
 *  - a wrong code is refused beside the field, which is cleared;
 *  - an expired ticket (it lives five minutes) says the sign-in has to start
 *    again, and the link below goes back to it;
 *  - the per-user throttle answers 429 with a `retry-after`, and the
 *    account-lock screen counts that down exactly as for a password lockout;
 *  - a deployment without `AUTH_ENCRYPTION_KEY` answers 503 — the factor
 *    cannot be verified there, and the screen says the factor is unavailable
 *    rather than accepting a code nothing checked.
 *
 *  The fixture build has no server to verify against, so it verifies against a
 *  locally-issued code the same way `OTPVerification` does — labelled as
 *  exactly that. */
export function TwoFactorVerification() {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const location = useLocation()
  const { live, verifyTwoFactor } = useSession()
  const isMobile = useIsMobile()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [localCode, setLocalCode] = useState(() => (live ? null : issueLocalCode()))
  const [error, setError] = useState<string | null>(null)

  const challenge = challengeFrom(location.state)

  /* A rejected code is cleared so the next attempt starts empty, and the
   * reason stays on screen next to the field rather than in a toast. */
  const reject = useCallback((message: string) => {
    setCode('')
    setError(message)
  }, [])

  const verify = useCallback(
    async (submitted: string) => {
      const entered = submitted.replace(/\s/g, '')
      if (entered.length < CODE_LENGTH) {
        setError(t('Enter the 6-digit code'))
        return
      }
      setError(null)

      if (!live) {
        if (entered !== localCode) {
          reject(t('That code is not correct.'))
          return
        }
        navigate('/dashboard', { replace: true })
        return
      }
      if (!challenge) return

      setBusy(true)
      const result = await verifyTwoFactor(challenge.mfaToken, entered)
      setBusy(false)

      if (!result.ok) {
        if (result.lockedForSeconds) {
          /* The server's own throttle, with its remaining wait: the lockout
           * screen counts that down rather than a number of its own. */
          navigate('/account-locked', {
            state: { retryAfterSeconds: result.lockedForSeconds, email: challenge.email },
          })
          return
        }
        if (result.reason === 'expired') {
          /* The ticket lived five minutes and is spent: no code redeems it
           * now, and the recovery is to sign in again — which is what the
           * message says and where the link below goes. */
          reject(t('Your session has expired. Please sign in again.'))
          return
        }
        if (result.reason === 'unavailable') {
          reject(`${t('Two-Factor Verification')}: ${t('Not available on this deployment')}`)
          return
        }
        /* Through `t`: the server's refusals are English strings, and the one
         * this screen shows most — 'That code is not correct.' — has Arabic
         * in the catalogue. An untranslated key falls back to the English it
         * was given. */
        reject(t(result.message))
        return
      }
      if (result.mustChangePassword) {
        /* An administrator reset this password, so the session the ticket
         * just opened may go exactly one place (OC-05/T13). */
        navigate('/force-password-change', { replace: true })
        return
      }
      /* Where they land follows from the role the server returned. */
      navigate(destinationFor(result.role), { replace: true })
    },
    [challenge, live, localCode, navigate, reject, t, verifyTwoFactor],
  )

  if (live && !challenge) {
    /* Opened directly, or after a reload dropped the router state: there is
     * no sign-in in progress to verify. The honest answer is to start again,
     * not a code form with nothing behind it. */
    return (
      <AuthLayout className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[420px]'}>
        <AuthCard
          center
          icon="ShieldCheck"
          title={t('Two-Factor Verification')}
          titleEn="Two-Factor Verification"
          description={t('Your session has expired. Please sign in again.')}
          footer={
            <Link to="/login" className="mt-4 block text-center font-action text-[13px] font-medium">
              {t('Back to Sign In')}
            </Link>
          }
          className={isMobile ? 'p-4' : undefined}
        >
          {null}
        </AuthCard>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[420px]'}>
      <AuthCard
        center
        icon="ShieldCheck"
        title={t('Two-Factor Verification')}
        titleEn="Two-Factor Verification"
        description={t('Enter the code from your authenticator app')}
        footer={
          live ? (
            /* The way out of a ticket that cannot be redeemed: back to the
             * password. */
            <Link to="/login" className="mt-4 block text-center font-action text-[13px] font-medium">
              {t('Back to Sign In')}
            </Link>
          ) : undefined
        }
        className={isMobile ? 'p-4' : undefined}
      >
        <OneTimeCodeInput
          value={code}
          onChange={(next) => {
            setCode(next)
            if (error) setError(null)
          }}
          onComplete={(entered) => void verify(entered)}
          length={CODE_LENGTH}
          autoFocus
          label={t('Verification code')}
          invalid={error !== null || undefined}
          disabled={busy}
        />
        <CodeError message={error} />
        <Button size="lg" className="w-full" onClick={() => void verify(code)} disabled={busy}>
          {busy ? t('Verifying…') : t('Verify')}
        </Button>
        {localCode ? (
          <p className="mt-3 rounded border border-border bg-inset px-3 py-2 text-[12px] text-muted">
            {t('No authenticator is enrolled in this build. Code issued locally')}:{' '}
            <span data-testid="local-code" className="font-mono font-bold text-heading" dir="ltr">
              {localCode}
            </span>{' '}
            <button
              type="button"
              onClick={() => setLocalCode(issueLocalCode())}
              className="cursor-pointer border-none bg-transparent p-0 font-semibold text-salis-blue focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
            >
              {t('Refresh')}
            </button>
          </p>
        ) : null}
        <p className="mt-3.5 text-xs text-muted">
          {t('Code refreshes every 30 seconds')}
        </p>
      </AuthCard>
    </AuthLayout>
  )
}

/** The reason a code was refused, beside the field it belongs to: orange with
 *  an icon, and announced, because a toast is gone before a screen reader
 *  finishes it. */
function CodeError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="-mt-3 mb-4 flex items-center justify-center gap-1.5 text-[13px] text-orange-ink">
      <Icon name="AlertCircle" size={14} />
      {message}
    </p>
  )
}

/** Device PIN entry with an on-screen keypad.
 *
 *  **Nothing here is saved.** No product decision authorizes a device-PIN
 *  credential — there is no column for one, no route that verifies one, and
 *  no screen that navigates here — so the four dots used to advance to
 *  biometric enrolment on their own, as though a PIN had just been set. That
 *  was a success claim for work that did not happen. The screen now says the
 *  feature is not available on this deployment once four digits are in, and
 *  leaves the move to `/biometric-setup` an explicit choice rather than a
 *  silent consequence of typing. If a PIN is ever decided on, it is a
 *  server-side credential with its own verification route, and this note goes
 *  with the decision record that authorizes it. */
export function CreatePIN() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [pin, setPin] = useState('')

  const complete = pin.length === 4

  const press = (key: string) => {
    if (key === '⌫') setPin((p) => p.slice(0, -1))
    else if (key) setPin((p) => (p.length < 4 ? p + key : p))
  }

  return (
    <AuthLayout controls={false} className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[340px]'}>
      <div className="flex flex-col items-center gap-5">
        <h2 className={`font-display font-bold text-heading ${isMobile ? 'text-lg' : 'text-xl'}`}>{t('Create PIN')}</h2>

        <div className="flex gap-3" dir="ltr" role="status" aria-label={`${t('Digits entered')}: ${pin.length}/4`}>
          {Array.from({ length: 4 }, (_, i) => (
            <span
              key={i}
              className={cn(
                'h-4 w-4 rounded-full border border-border',
                i < pin.length ? 'bg-salis-gradient' : 'bg-inset'
              )}
            />
          ))}
        </div>

        <div className={`grid gap-3 ${isMobile ? 'grid-cols-[repeat(3,56px)]' : 'grid-cols-[repeat(3,64px)]'}`}>
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((key, index) =>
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

        {complete ? (
          <>
            {/* The honest state: four digits were typed and nothing was saved,
                because there is nothing that could save them. */}
            <p role="status" className="m-0 max-w-[280px] text-center text-[13px] text-muted">
              {t('Create PIN')}: {t('Not available on this deployment')}
            </p>
            <Link to="/biometric-setup" className="font-action text-[13px] font-semibold">
              {t('Continue')}
            </Link>
          </>
        ) : null}
      </div>
    </AuthLayout>
  )
}

/** Optional biometric enrolment. Skippable — the design offers both paths. */
export function BiometricSetup() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  return (
    <AuthLayout controls={false} className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[360px]'}>
      <div className={`flex flex-col items-center text-center ${isMobile ? 'gap-3' : 'gap-4'}`}>
        <span className={`inline-flex animate-pulse motion-reduce:animate-none rounded-full bg-tint-blue text-salis-blue ${isMobile ? 'p-4' : 'p-[22px]'}`}>
          <Icon name="Fingerprint" size={isMobile ? 32 : 40} />
        </span>
        <h1 className={`font-display font-extrabold text-heading ${isMobile ? 'text-lg' : 'text-xl'}`}>{t('Biometric Setup')}</h1>
        <p className="font-action text-sm text-muted">
          {t('Use your fingerprint or face to sign in faster')}
        </p>
        <Link
          to="/dashboard"
          className="mt-2 box-border inline-flex h-12 w-full items-center justify-center whitespace-nowrap rounded-lg bg-salis-orange text-sm font-semibold text-on-orange no-underline hover:text-on-orange hover:no-underline"
        >
          {t('Continue')}
        </Link>
        <Link
          to="/dashboard"
          className="whitespace-nowrap font-action text-[13px] text-muted no-underline hover:no-underline"
        >
          {t('Skip for now')}
        </Link>
      </div>
    </AuthLayout>
  )
}
