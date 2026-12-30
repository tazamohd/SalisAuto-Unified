// Design: project/workshop-flow/VerifyCode.dc.html
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { AuthLayout } from '@/components/shell/AuthLayout'
import { AuthCard } from '@/components/shell/AuthCard'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import type { SignInResult } from '@/providers/sign-in'
import { destinationFor } from '@/data/rbac'
import { RepositoryError } from '@/data/repository'
import { apiCall } from '@/data/api-call'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { AuthBrandPanel } from './AuthBrandPanel'
import { EnglishPair } from './EnglishPair'
import { formatCountdown } from './firstRun'
import { OneTimeCodeInput } from './OneTimeCodeInput'
import { OtpChannelPicker, firstOffered, useOtpChannels } from './OtpChannelPicker'

/** The ways a code can reach a phone; an email address has only one. */
const PHONE_CHANNELS = ['sms', 'whatsapp'] as const
import { resendRefusal, secondFactorRefusal, verifyRefusal, type CodeRefusal } from './otpRefusal'

const CODE_LENGTH = 6
/** Resend throttle from README §6b — the server enforces the same 60 seconds
 *  and answers 429 with a `retry-after`; this is the client half of it. */
const RESEND_SECONDS = 60

/** A recovery code is ten characters, `xxxxx-xxxxx` (`generateRecoveryCodes`,
 *  `server/src/auth/totp.ts`). The server compares it lower-cased and without
 *  the dash, so the field takes it as typed — capitals and a missing dash
 *  included — and only its length is checked here. */
const RECOVERY_CHARACTERS = 10
const recoveryCharacters = (code: string) => code.toLowerCase().replace(/[^a-z0-9]/g, '').length

/** English lines the board draws under its Arabic ones; Arabic session only. */
const EN = {
  code: 'Enter the 6-digit code',
  branch: 'Welcome back — choose a branch',
} as const

/** The board's paired labels, in either session (`EnglishPair`). */
const PAIR = {
  changeNumber: { en: 'Change number', ar: 'تغيير الرقم' },
  verify: { en: 'Verify', ar: 'تحقق' },
} as const

/** A string the flow that sent a reader here carried in router state under
 *  `key`, or null when it carried none. */
function stateString(state: unknown, key: string): string | null {
  if (!state || typeof state !== 'object' || !(key in state)) return null
  const value = (state as Record<string, unknown>)[key]
  return typeof value === 'string' && value.length > 0 ? value : null
}

/** Where the flow that sent the code says it went — a phone number or an email
 *  address, carried in router state so this screen never has to invent one. */
const destinationFrom = (state: unknown) => stateString(state, 'destination')

/** The sign-in ticket `Login` hands over, or null for an arrival that has none. */
const ticketFrom = (state: unknown) => stateString(state, 'mfaToken')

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

/** A refusal of one of the code routes: its status (0 when the server could
 *  not be reached), the server's own sentence when it sent one, and its
 *  `Retry-After`. */
interface AuthRefusal {
  status: number
  message?: string
  retryAfterSeconds?: number
}

/** Posts to a public code route — no token, no cookies: the visitor has no
 *  session yet. Answers null when the server accepted, the refusal otherwise.
 *  The success body is not read, so it is taken as text and never parsed. */
async function postCodeRoute(path: string, body: unknown): Promise<AuthRefusal | null> {
  try {
    await apiCall<string>('POST', path, { body, anonymous: true, responseType: 'text', fallbackMessage: '' })
    return null
  } catch (error) {
    if (!(error instanceof RepositoryError)) return { status: 0 }
    return {
      status: error.status ?? 0,
      message: error.message || undefined,
      retryAfterSeconds: error.retryAfterSeconds,
    }
  }
}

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
 *  The board's "Send via WhatsApp" is the shared channel picker on the
 *  resend: a phone destination can be re-sent by SMS or WhatsApp, offered as
 *  the server reports each one configured. The "last sign-in" panel is drawn
 *  as not available: it is read from a session this visitor does not have. */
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
  const toEmail = destination?.includes('@') ?? false
  const otpChannels = useOtpChannels(live && !toEmail)
  const [phoneChannel, setPhoneChannel] = useState<(typeof PHONE_CHANNELS)[number]>('sms')
  const resendChannel = firstOffered(PHONE_CHANNELS, otpChannels, phoneChannel)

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
        const refused = await postCodeRoute('auth/verify-otp', { destination, otp: entered })
        if (refused) outcome = verifyRefusal(refused.status, refused.message)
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
    const refused = await postCodeRoute('auth/request-otp', {
      channel: toEmail ? 'email' : resendChannel,
      destination,
    })
    if (refused) {
      const retry = refused.retryAfterSeconds ?? NaN
      setCooldown(Number.isFinite(retry) && retry > 0 ? retry : RESEND_SECONDS)
      toast.show({
        title: t('Resend Code'),
        description: t(resendRefusal(refused.status).key),
        error: true,
      })
      return
    }
    setCooldown(RESEND_SECONDS)
    toast.show({ title: t('Resend Code'), description: t('A new code is on its way.') })
  }, [destination, live, resendChannel, t, toast, toEmail])

  const back = (
    <Link to="/login" className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-semibold">
      <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={18} aria-hidden />
      {t('Change number')}
      <EnglishPair text={PAIR.changeNumber.en} ar={PAIR.changeNumber.ar} inline />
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
                  describedBy="otp-code-message"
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
                {busy ? (
                  t('Verifying…')
                ) : (
                  <>
                    {t('Verify')}
                    <EnglishPair text={PAIR.verify.en} ar={PAIR.verify.ar} inline />
                  </>
                )}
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

              {live && destination && !toEmail ? (
                <OtpChannelPicker
                  name="resend-code-channel"
                  options={PHONE_CHANNELS}
                  value={resendChannel}
                  onChange={setPhoneChannel}
                  availability={otpChannels}
                  disabled={cooldown > 0}
                />
              ) : null}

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

/** Authenticator-app code: the second step of a sign-in that met an enrolled
 *  factor (`TwoFactorVerification.dc.html` and its Mobile board).
 *
 *  `Login` sends the reader here holding the ticket `POST /auth/login` answered
 *  instead of tokens. The code and the ticket go together to
 *  `POST /auth/2fa/verify`; a 200 is the token pair every sign-in path adopts,
 *  and the reader lands where their role sends them — or on the
 *  change-password screen when the server asks for that first.
 *
 *  A wrong code is said under the field in the reading language and the field
 *  is cleared; the ticket still stands, so the next code is sent against it.
 *  A ticket the server has refused for good is the other case: nothing typed
 *  here can succeed now, so the screen says so and offers the way back to the
 *  password instead of a button that would refuse forever.
 *
 *  Someone without their authenticator can switch to a recovery code, one of
 *  the single-use codes the server issued when the factor was enrolled. It
 *  goes to the same route with the same ticket. The entry is offered only
 *  where it can work — a live API and a ticket still standing — so the
 *  fixture build and a spent ticket show none.
 *
 *  Without a ticket there is no factor a code could be checked against, and
 *  the screen says the factor is unavailable rather than accept one. In the
 *  fixture build it verifies against a locally-issued code the way
 *  `OTPVerification` does. */
export function TwoFactorVerification() {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const location = useLocation()
  const { live, verifySecondFactor } = useSession()
  const isMobile = useIsMobile()
  /* Null for an arrival that carries none — a reload that lost it, or a back
   * button into a sign-in already spent — which the screen says below. */
  const ticket = ticketFrom(location.state)
  const [code, setCode] = useState('')
  const [localCode, setLocalCode] = useState(() => (live ? null : issueLocalCode()))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [expired, setExpired] = useState(false)
  /* Which code the screen is asking for: the authenticator's, or a recovery
   * code. One value serves both fields, and switching clears it. */
  const [recovery, setRecovery] = useState(false)
  /* The field completes by itself, so a disabled button is not the only way
   * the same code could be sent twice. */
  const inFlight = useRef(false)
  /* Offered only where it can work: a live API and a ticket still standing.
   * The fixture build has nothing to check a recovery code against, and once
   * the server has refused the ticket nothing typed here can succeed. */
  const canRecover = live && ticket !== null && !expired

  /** Changes which code is being asked for; the other field's value and any
   *  refusal of it go with it. */
  function switchEntry(next: boolean) {
    setRecovery(next)
    setCode('')
    setError(null)
  }

  async function verify(entered: string) {
    if (recovery) {
      if (recoveryCharacters(entered) !== RECOVERY_CHARACTERS) {
        setError(t('Enter the 10 characters of your recovery code.'))
        return
      }
    } else if (entered.length < CODE_LENGTH) {
      setError(t('Enter the 6-digit code'))
      return
    }
    if (!live) {
      if (entered !== localCode) {
        setCode('')
        setError(t('That code is not correct.'))
      } else {
        navigate('/dashboard', { replace: true })
      }
      return
    }
    if (!ticket) {
      /* Reaching this screen against a live API with no ticket means the
       * password step did not hand one over. Saying so beats sending a code
       * nothing could check. */
      setCode('')
      setError(
        t('Two-factor sign-in is not available on this deployment: no authenticator has been enrolled.')
      )
      return
    }
    if (expired || inFlight.current) return
    inFlight.current = true
    setBusy(true)
    let result: SignInResult
    try {
      result = await verifySecondFactor(ticket, entered.trim())
    } catch {
      /* An answer that would not parse is the transport failing, not the
       * server's verdict on the code. */
      result = { ok: false, message: 'The server could not be reached.', code: 'network' }
    }
    inFlight.current = false
    setBusy(false)
    if (result.ok) {
      navigate(result.mustChangePassword ? '/force-password-change' : destinationFor(result.role), { replace: true })
      return
    }
    setCode('')
    const refusal = secondFactorRefusal(result)
    setError(t(refusal.key))
    setExpired(refusal.ticketExpired)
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
            ? t('Enter a recovery code you saved when you turned on two-factor authentication.')
            : t('Enter the code from your authenticator app')
        }
        className={isMobile ? 'p-4' : undefined}
      >
        {recovery ? (
          <Input
            value={code}
            onChange={(event) => {
              setCode(event.target.value)
              if (error && !expired) setError(null)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void verify(code)
            }}
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            dir="ltr"
            size="lg"
            className="mb-5 text-center font-mono text-lg tracking-widest"
            aria-label={t('Recovery code')}
            invalid={error !== null}
          />
        ) : (
          <OneTimeCodeInput
            value={code}
            onChange={(next) => {
              setCode(next)
              if (error && !expired) setError(null)
            }}
            onComplete={verify}
            length={CODE_LENGTH}
            autoFocus
            label={t('Verification code')}
            invalid={error !== null || undefined}
          />
        )}
        <CodeError message={error} />
        {expired ? (
          <Link to="/login" className="inline-flex min-h-11 w-full items-center justify-center text-sm font-semibold">
            {t('Back to sign in')}
          </Link>
        ) : (
          <Button size="lg" className="w-full" onClick={() => void verify(code)} disabled={busy}>
            {busy ? t('Verifying…') : t('Verify')}
          </Button>
        )}
        {canRecover ? (
          <p className="m-0 mt-1.5 text-center text-sm">
            <button
              type="button"
              onClick={() => switchEntry(!recovery)}
              className="inline-flex min-h-11 cursor-pointer items-center border-none bg-transparent p-0 font-semibold text-salis-blue focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
            >
              {recovery ? t('Use an authenticator code') : t('Use a recovery code')}
            </button>
          </p>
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
        {recovery ? null : (
          <p className="mt-3.5 text-xs text-muted">{t('Code refreshes every 30 seconds')}</p>
        )}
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
