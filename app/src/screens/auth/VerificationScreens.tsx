// Design: project/workshop-flow/VerifyCode.dc.html
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { AuthLayout } from '@/components/shell/AuthLayout'
import { AuthCard } from '@/components/shell/AuthCard'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Icon } from '@/components/ui/Icon'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { API_URL } from '@/data/repository'
import { destinationFor } from '@/data/rbac'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { AuthBrandPanel } from './AuthBrandPanel'
import { EnglishPair } from './EnglishPair'
import { formatCountdown } from './firstRun'
import { OneTimeCodeInput } from './OneTimeCodeInput'
import { resendRefusal, twoFactorRefusal, verifyRefusal, type CodeRefusal } from './otpRefusal'

const CODE_LENGTH = 6
/** Letters and digits in a recovery code, without its dash (`generateRecoveryCodes`). */
const RECOVERY_CODE_LENGTH = 10
/** Resend throttle from README §6b — the server enforces the same 60 seconds
 *  and answers 429 with a `retry-after`; this is the client half of it. */
const RESEND_SECONDS = 60

/** English lines the board draws under its Arabic ones; Arabic session only. */
const EN = {
  code: 'Enter the 6-digit code',
  branch: 'Welcome back — choose a branch',
} as const

/** Where the flow that sent the code says it went — a phone number or an email
 *  address, carried in router state so this screen never has to invent one. */
function destinationFrom(state: unknown): string | null {
  if (state && typeof state === 'object' && 'destination' in state) {
    const value = (state as { destination?: unknown }).destination
    if (typeof value === 'string' && value.length > 0) return value
  }
  return null
}

function maskDestination(destination: string): string {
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

/** A refusal in the reading language, with the attempts count kept as a
 *  left-to-right value rather than spliced into a translated sentence. */
function RefusalText({ refusal }: { refusal: CodeRefusal }) {
  const { t } = usePreferences()
  return (
    <>
      {t(refusal.key)}
      {refusal.attemptsLeft !== undefined ? (
        <>
          {' '}
          {t('Attempts left')}:{' '}
          <span dir="ltr" className="font-mono">
            {refusal.attemptsLeft}
          </span>
        </>
      ) : null}
    </>
  )
}

const postJson = (path: string, body: unknown) =>
  fetch(`${API_URL.replace(/\/$/, '')}/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
  })

/** The six-digit code check (`VerifyCode.dc.html` and its Dark and Mobile
 *  boards), then the board's second state.
 *
 *  The code goes to `POST /auth/verify-otp`. A refusal is shown under the
 *  field in the reading language (`otpRefusal.ts`), never as the server's
 *  English sentence, and the field is cleared for the next attempt.
 *
 *  After a verified code the board greets the person by name and offers their
 *  branches. Neither exists here: verifying a code answers `{ verified: true }`
 *  and opens no session, so there is no name to greet and no membership list
 *  to read — the server has no branch-choice route at all; a branch comes with
 *  the account. The second state keeps the board's heading and shows the
 *  branch region as not available, then continues where it always did.
 *
 *  The board's "Send via WhatsApp" and "last sign-in" panels are drawn the
 *  same way: no WhatsApp provider is configured, and the last sign-in is read
 *  from a session this visitor does not have. */
export function OTPVerification() {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const { live } = useSession()

  const destination = destinationFrom(location.state)
  const [code, setCode] = useState('')
  const [cooldown, setCooldown] = useState(RESEND_SECONDS)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<CodeRefusal | null>(null)
  const [verified, setVerified] = useState(false)
  const [localCode, setLocalCode] = useState(() => (live ? null : issueLocalCode()))
  const inFlight = useRef(false)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => setCooldown((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  const refuse = useCallback((next: CodeRefusal) => {
    setRefusal(next)
    setCode('')
  }, [])

  const verify = useCallback(
    async (entered: string) => {
      if (inFlight.current) return
      if (entered.length < CODE_LENGTH) {
        setRefusal({ key: 'Enter the 6-digit code' })
        return
      }
      if (!live) {
        if (entered !== localCode) refuse({ key: 'That code is not correct.' })
        else setVerified(true)
        return
      }
      if (!destination) {
        /* Reaching this screen without knowing where the code went means the
         * flow that sent it did not pass it on. Saying so beats verifying
         * against nothing and reporting success. */
        refuse({ key: 'This link is missing the number the code was sent to. Request a new code.' })
        return
      }

      inFlight.current = true
      setBusy(true)
      let outcome: CodeRefusal | null = null
      try {
        const response = await postJson('auth/verify-otp', { destination, otp: entered })
        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null
          outcome = verifyRefusal(response.status, body?.error?.message)
        }
      } catch {
        outcome = verifyRefusal(0, undefined)
      } finally {
        inFlight.current = false
        setBusy(false)
      }
      if (outcome) refuse(outcome)
      else setVerified(true)
    },
    [destination, live, localCode, refuse]
  )

  const resend = useCallback(async () => {
    setRefusal(null)
    if (!live) {
      const next = issueLocalCode()
      setLocalCode(next)
      setCooldown(RESEND_SECONDS)
      toast.show({ title: t('Resend Code'), description: t('A new code was issued in this build.') })
      return
    }
    if (!destination) {
      setRefusal({ key: 'This link is missing the number the code was sent to. Request a new code.' })
      return
    }
    const response = await postJson('auth/request-otp', {
      channel: destination.includes('@') ? 'email' : 'sms',
      destination,
    }).catch(() => null)
    if (!response || !response.ok) {
      const retry = Number(response?.headers.get('retry-after'))
      setCooldown(Number.isFinite(retry) && retry > 0 ? retry : RESEND_SECONDS)
      toast.show({
        title: t('Resend Code'),
        description: t(resendRefusal(response?.status ?? 0).key),
        error: true,
      })
      return
    }
    setCooldown(RESEND_SECONDS)
    toast.show({ title: t('Resend Code'), description: t('A new code is on its way.') })
  }, [destination, live, t, toast])

  const back = (
    <Link to="/login" className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-semibold">
      <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={18} aria-hidden />
      {t('Change number')}
    </Link>
  )

  return (
    <div className="flex min-h-viewport flex-wrap bg-page font-ui text-body">
      <main
        id="main-content"
        className="flex flex-[1_1_560px] flex-col items-center justify-center px-4 pb-[calc(2rem+var(--safe-bottom))] pt-[calc(2rem+var(--safe-top))] desktop:px-6 desktop:py-12"
      >
        <div className="flex w-full max-w-[440px] flex-col gap-6">
          {back}
          {verified ? (
            <>
              <span
                role="status"
                className="inline-flex items-center gap-2 self-start rounded-full bg-blue-tint px-3 py-1.5 text-sm font-semibold text-salis-blue-ink"
              >
                <Icon name="Check" size={16} strokeWidth={3} aria-hidden />
                {t('Verified')}
              </span>
              <div className="flex flex-col gap-1">
                <h1 className="m-0 font-display text-[28px] font-bold leading-9 text-heading">{t('Choose a branch')}</h1>
                <EnglishPair text={EN.branch} className="text-[15px] leading-6" />
              </div>
              <NotAvailable
                title="Branch"
                reason="Verifying a code does not open a session, and the server has no branch choice before sign-in. The branch comes with the account."
              />
              {/* The verify opened no session, so the button says only
                  "Continue": it goes where the route guard sends a reader
                  with no session (sign-in) rather than promising a signed-in
                  dashboard. Whether verify-otp should open a session is an
                  open owner decision. */}
              <Button size="lg" className="w-full" onClick={() => navigate('/dashboard', { replace: true })}>
                {t('Continue')}
              </Button>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-1">
                <h1 className="m-0 font-display text-[28px] font-bold leading-9 text-heading">{t('OTP Verification')}</h1>
                <EnglishPair text={EN.code} className="text-[15px] leading-6" />
                <p className="m-0 mt-1 text-[15px] text-muted">
                  {t('Enter the 6-digit code sent to')}{' '}
                  {/* Saudi numbers are Latin digits inside Arabic copy — pinned
                      LTR so the country code doesn't jump to the wrong end. */}
                  <span className="font-semibold text-heading" dir="ltr">
                    {destination ? maskDestination(destination) : t('your registered number')}
                  </span>
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <OneTimeCodeInput
                  id="otp-code"
                  value={code}
                  onChange={(next) => {
                    setCode(next)
                    if (next) setRefusal(null)
                  }}
                  onComplete={(entered) => void verify(entered)}
                  length={CODE_LENGTH}
                  label={t('Verification code')}
                  invalid={Boolean(refusal)}
                  disabled={busy}
                  autoFocus
                />
                <p
                  id="otp-code-message"
                  role="status"
                  className={cn('m-0 -mt-3 text-center text-[13px]', refusal ? 'text-orange-ink' : 'text-muted')}
                >
                  {refusal ? (
                    <RefusalText refusal={refusal} />
                  ) : (
                    <span dir="ltr" className="font-mono">{`${code.length} / ${CODE_LENGTH}`}</span>
                  )}
                </p>
              </div>

              <Button size="lg" className="w-full" onClick={() => void verify(code)} disabled={busy}>
                {busy ? t('Verifying…') : t('Verify')}
              </Button>

              {localCode ? (
                /* Labelled, not hidden. This build has no messaging provider,
                   so the code was issued here and delivered nowhere — and the
                   screen says so rather than implying an SMS arrived. */
                <p className="m-0 rounded-lg border border-border bg-inset px-3 py-2 text-[13px] text-muted">
                  {t('No messaging provider is configured in this build. Code issued locally')}:{' '}
                  <span data-testid="local-code" className="font-mono font-bold text-heading" dir="ltr">
                    {localCode}
                  </span>
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
                <span>
                  {cooldown > 0 ? (
                    <>
                      {t('Resend available in')}{' '}
                      <span data-testid="resend-countdown" dir="ltr" className="font-mono font-semibold text-heading">
                        {formatCountdown(cooldown)}
                      </span>
                    </>
                  ) : (
                    t("Didn't receive a code?")
                  )}
                </span>
                {/* Throttled rather than a live link that could be hammered. */}
                <Button variant="ghost" disabled={cooldown > 0} onClick={() => void resend()}>
                  {t('Resend Code')}
                </Button>
              </div>
              {/* Announced once per state, not every second the timer ticks. */}
              <span aria-live="polite" className="sr-only">
                {cooldown > 0 ? t('A new code can be requested when the timer ends.') : t('You can request a new code now.')}
              </span>

              <NotAvailable
                title="Send via WhatsApp"
                reason="No WhatsApp provider is configured, so the code cannot be sent by WhatsApp."
              />

              <p className="m-0 text-xs text-muted">{t('We never ask for this code by phone.')}</p>
            </>
          )}
        </div>
      </main>

      <AuthBrandPanel>
        <NotAvailable
          title="Last sign-in"
          reason="The last sign-in is read from your session, which opens after this step."
        />
      </AuthBrandPanel>
    </div>
  )
}

/** Authenticator-app code, for accounts with 2FA enabled.
 *
 *  A password sign-in that met an enrolled authenticator arrives here with the
 *  server's five-minute ticket in the navigation state; the code and the
 *  ticket are redeemed at `POST /auth/2fa/verify` for the session. Arriving
 *  live without a ticket there is no sign-in to finish, so the screen says the
 *  factor is unavailable instead of accepting a code nothing could check. In
 *  the fixture build it verifies against a locally-issued code the same way
 *  `OTPVerification` does. */
export function TwoFactorVerification() {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const location = useLocation()
  const { live, verifySecondFactor } = useSession()
  const isMobile = useIsMobile()
  const ticket = readTicket(location.state)
  const [code, setCode] = useState('')
  const [localCode, setLocalCode] = useState(() => (live ? null : issueLocalCode()))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  /* An expired ticket cannot be retried here: only a new password step
   * issues another, so the prompt says so and links back to it. */
  const [expired, setExpired] = useState(false)
  /* Someone who has lost their authenticator signs in with one of the
   * recovery codes issued at enrolment (`xxxxx-xxxxx`, letters and digits),
   * which the six-digit field cannot hold. Only a live sign-in has them. */
  const [recovery, setRecovery] = useState(false)
  const [recoveryCode, setRecoveryCode] = useState('')
  const canUseRecovery = live && ticket !== null

  function switchMode(next: boolean) {
    setRecovery(next)
    setCode('')
    setRecoveryCode('')
    setError(null)
  }

  async function verify(entered: string) {
    if (busy) return
    if (recovery) {
      if (recoveryCode.toLowerCase().replace(/[^a-z0-9]/g, '').length !== RECOVERY_CODE_LENGTH) {
        setError(t('Enter the 10-character recovery code'))
        return
      }
    } else if (entered.length < CODE_LENGTH) {
      setError(t('Enter the 6-digit code'))
      return
    }
    if (live) {
      if (!ticket) {
        setCode('')
        setError(
          t('Two-factor sign-in is not available on this deployment: no authenticator has been enrolled.')
        )
        return
      }
      setBusy(true)
      const result = await verifySecondFactor(ticket, recovery ? recoveryCode.trim() : entered)
      setBusy(false)
      if (!result.ok) {
        const refusal = twoFactorRefusal(result)
        setCode('')
        setRecoveryCode('')
        setError(t(refusal.key))
        setExpired(refusal.expired)
        return
      }
      if (result.mustChangePassword) {
        navigate('/force-password-change', { replace: true })
        return
      }
      navigate(destinationFor(result.role), { replace: true })
      return
    }
    if (entered !== localCode) {
      setCode('')
      setError(t('That code is not correct.'))
      return
    }
    navigate('/dashboard', { replace: true })
  }

  return (
    <AuthLayout className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[420px]'}>
      <AuthCard
        center
        icon="ShieldCheck"
        title={t('Two-Factor Verification')}
        titleEn="Two-Factor Verification"
        description={
          recovery
            ? t('Enter one of the recovery codes you saved when you turned on two-factor sign-in')
            : t('Enter the code from your authenticator app')
        }
        className={isMobile ? 'p-4' : undefined}
      >
        {recovery ? (
          <form
            className="mb-4 flex flex-col gap-1.5"
            onSubmit={(event) => {
              event.preventDefault()
              void verify(recoveryCode)
            }}
          >
            <label htmlFor="recovery-code" className="text-sm font-semibold leading-5 text-heading">
              {t('Recovery code')}
            </label>
            <Input
              id="recovery-code"
              size="lg"
              autoFocus
              autoComplete="one-time-code"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="xxxxx-xxxxx"
              value={recoveryCode}
              invalid={error !== null}
              onChange={(event) => {
                setRecoveryCode(event.target.value)
                if (error) setError(null)
              }}
              dir="ltr"
              className="font-mono"
            />
          </form>
        ) : (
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
          />
        )}
        <CodeError message={error} />
        {expired ? (
          <Link
            to="/login"
            replace
            className="flex min-h-11 w-full items-center justify-center font-semibold text-salis-blue focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
          >
            {t('Back to sign in')}
          </Link>
        ) : (
          <Button size="lg" className="w-full" disabled={busy} onClick={() => void verify(code)}>
            {t('Verify')}
          </Button>
        )}
        {canUseRecovery && !expired ? (
          <button
            type="button"
            onClick={() => switchMode(!recovery)}
            className="mt-3 inline-flex min-h-11 w-full cursor-pointer items-center justify-center border-none bg-transparent p-0 text-sm font-semibold text-salis-blue focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
          >
            {recovery ? t('Use the code from your authenticator app instead') : t('Use a recovery code instead')}
          </button>
        ) : null}
        {localCode ? (
          <p className="mt-3 rounded border border-border bg-inset px-3 py-2 text-[12px] text-muted">
            {t('No authenticator is enrolled in this build. Code issued locally')}:{' '}
            <span data-testid="local-code" className="font-mono font-bold text-heading" dir="ltr">
              {localCode}
            </span>{' '}
            <button
              type="button"
              onClick={() => setLocalCode(issueLocalCode())}
              className="inline-flex min-h-11 cursor-pointer items-center border-none bg-transparent p-0 font-semibold text-salis-blue focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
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

/* Create PIN and Biometric Setup live in `DeviceSecurityScreens.tsx`; the
 * route table imports them from here. */
export { BiometricSetup, CreatePIN } from './DeviceSecurityScreens'

/** The sign-in ticket `Login` hands over in the navigation state, or null. */
function readTicket(state: unknown): string | null {
  if (!state || typeof state !== 'object') return null
  const token = (state as { mfaToken?: unknown }).mfaToken
  return typeof token === 'string' && token.length > 0 ? token : null
}
