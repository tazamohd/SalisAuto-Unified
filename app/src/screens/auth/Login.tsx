// Design: project/workshop-flow/SignIn.dc.html
//         project/workshop-flow/SignIn.Mobile.dc.html
import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { normalizeLoginPhone } from '@contract'
import type { PhoneSignInChoice } from '@contract/auth'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { REFUSAL_FALLBACK } from '@/lib/refusal-text'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { ValidationSummary } from '@/components/ui/ValidationSummary'
// Phone, password and passkey sign-in share the same session provider.
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import type { PasswordSignInResult } from '@/providers/sign-in'
import { destinationFor } from '@/data/rbac'
import { BrandLogoOnNavy } from '@/components/shell/BrandLogo'
import { AlternativeSignIn } from './AlternativeSignIn'
import { AuthBrandPanel, BrandFeature } from './AuthBrandPanel'
import { EnglishPair } from './EnglishPair'
import { emailFromState, returnPathFromState, storedRegion } from './firstRun'
import { OtpChannelPicker, firstOffered, useOtpChannels } from './OtpChannelPicker'
import { OrganizationChoiceStep } from './OrganizationChoiceStep'
import { PhoneCodeStep } from './PhoneCodeStep'

/** The ways a sign-in code can reach a phone. */
const PHONE_CHANNELS = ['sms', 'whatsapp'] as const
type PhoneChannel = (typeof PHONE_CHANNELS)[number]

/** English lines the board draws under its Arabic labels. Shown in an Arabic
 *  session only (`EnglishPair`), so they are not translation keys. */
const EN = {
  title: 'Sign in to your workshop',
  code: 'Enter the 6-digit code',
  choose: 'Choose an account',
  phone: 'Mobile number',
  email: 'Email',
  password: 'Password',
  newWorkshop: 'New workshop? Set up in about 10 minutes',
  headline: 'Job cards, parts, appointments and ZATCA invoices — Arabic first, built for Saudi workshops.',
} as const

/** The board's paired labels ("تذكرني · Remember me", "دخول · Sign in",
 *  "إنشاء حساب · Create account"): both languages in either session, so each
 *  carries its English and its Arabic reading. The Arabic is the catalogue's
 *  wording for the same key, so the pair reads the same both ways round. */
const PAIR = {
  remember: { en: 'Remember me', ar: 'تذكرني' },
  signIn: { en: 'Sign in', ar: 'تسجيل الدخول' },
  createAccount: { en: 'Create account', ar: 'إنشاء حساب' },
  sendCode: { en: 'Send code', ar: 'إرسال الرمز' },
  changeNumber: { en: 'Change number', ar: 'تغيير الرقم' },
} as const

/** Each language named in itself, the way a language picker shows it. */
const LANGUAGE_NAME = { ar: 'العربية', en: 'English' } as const

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Method = 'phone' | 'email'
const METHODS: readonly { key: Method; label: string; pair: { en: string; ar: string } }[] = [
  { key: 'phone', label: 'Mobile number', pair: { en: 'Mobile number', ar: 'رقم الجوال' } },
  { key: 'email', label: 'Email and password', pair: { en: 'Email and password', ar: 'البريد وكلمة المرور' } },
]

function emailError(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return 'Please enter your email address.'
  return EMAIL_SHAPE.test(trimmed) ? null : 'Please enter a valid email address.'
}

const passwordError = (value: string): string | null => (value ? null : 'Please enter your password.')

/** A refused sign-in, said from the error's code in the reader's language.
 *  The server's own sentence is shown only when it is one the catalogue
 *  translates (OC-06's allowlist refusal, which arrives under the same
 *  `unauthenticated` code as a wrong password and must not be told apart as
 *  one); every other refusal is the sentence for its code. */
const SIGN_IN_REFUSAL: Readonly<Record<string, string>> = {
  network: 'The server could not be reached.',
  unauthenticated: 'That email or password is not correct.',
  rate_limited: 'Too many attempts. Wait a minute and try again.',
}
const CATALOGUED_SIGN_IN_REFUSALS: ReadonlySet<string> = new Set([
  'This organization only allows administrator sign-ins from its own networks. This address is not one of them.',
])
function signInRefusal(result: { message: string; code: string }): string {
  if (CATALOGUED_SIGN_IN_REFUSALS.has(result.message)) return result.message
  return SIGN_IN_REFUSAL[result.code] ?? REFUSAL_FALLBACK
}

/** Sign-in (`SignIn.dc.html` and its Dark and Mobile boards).
 *
 *  Email posts to `POST /auth/login`. Mobile uses the existing OTP endpoints
 *  with `purpose: 'login'`, which makes verification return the same audited
 *  token pair instead of a bare `{ verified: true }`. The role always comes
 *  from the server; nothing on this screen picks one.
 *
 *  A build with no `VITE_API_URL` cannot sign in at all, and this screen says
 *  so plainly rather than failing at the network. */
export function Login() {
  /* The mobile board (SignIn.Mobile.dc.html) is not the desktop board reflowed:
   * it puts the wordmark, the language switch and the page title into a navy
   * header band, and it anchors the Terms line to a white footer bar so the
   * form between them is the only part that scrolls. The desktop column's
   * light header reads as an unstyled strip at 390px, which is what the
   * registry was calling MOBILE_MISSING (BLK-006) while this screen is the way
   * into all three MVP journeys. The brand panel beside the form already
   * hides itself below the desktop breakpoint, so it needs nothing here. */
  const isMobile = useIsMobile()
  const { t, rtl, theme, toggleTheme, toggleLanguage } = usePreferences()
  const { signInWithPassword, requestPhoneSignInCode, signInWithPhone, choosePhoneOrganization, live } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  const [method, setMethod] = useState<Method>('email')
  const [email, setEmail] = useState(() => emailFromState(location.state) ?? '')
  /* Where the reader was before they were asked to sign in — the page a
   * session expired on, or the protected page they were refused. Read once,
   * because it is decided by the route that sent them here and does not
   * change while this screen is open. Only an internal route is carried. */
  const [returnTo] = useState(() => returnPathFromState(location.state))
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  /* Starts unticked: a workshop's front desk shares one computer, and the longer
   * session must be something a person asks for, not something they missed. */
  const [remember, setRemember] = useState(false)
  const [busy, setBusy] = useState(false)
  const [touched, setTouched] = useState({ email: false, password: false })
  const [submitted, setSubmitted] = useState(false)
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState('')
  const [phoneStep, setPhoneStep] = useState<'enter' | 'verify'>('enter')
  const [phoneChannel, setPhoneChannel] = useState<PhoneChannel>('sms')
  const otpChannels = useOtpChannels(live && method === 'phone')
  /* Never start on a channel the server cannot carry: with SMS unconfigured
   * and WhatsApp set up, the picker opens on WhatsApp. */
  const deliveryChannel = firstOffered(PHONE_CHANNELS, otpChannels, phoneChannel)
  const [phoneTouched, setPhoneTouched] = useState(false)
  const [phoneSubmitted, setPhoneSubmitted] = useState(false)
  const [resendAfter, setResendAfter] = useState(0)
  /* The channel the outstanding code went out on; the picker beside "Resend"
   * chooses the next one's, and must not rewrite where this one went. */
  const [sentBy, setSentBy] = useState<PhoneChannel>('sms')
  /* What the server said about the last code, until the next digit. */
  const [codeRefusal, setCodeRefusal] = useState<string | null>(null)
  /* The code was right and the number has several accounts: the server's list,
   * until one is picked or its ticket is refused. */
  const [orgChoice, setOrgChoice] = useState<PhoneSignInChoice | null>(null)
  const verifying = method === 'phone' && phoneStep === 'verify'
  const choosing = verifying && orgChoice !== null

  useEffect(() => {
    if (resendAfter <= 0) return
    const timer = window.setInterval(() => setResendAfter((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [resendAfter])

  const errors = { email: emailError(email), password: passwordError(password) }
  const shown = {
    email: (touched.email || submitted) && errors.email ? errors.email : null,
    password: (touched.password || submitted) && errors.password ? errors.password : null,
  }
  const refused = submitted && Boolean(errors.email || errors.password)
  const normalizedPhone = normalizeLoginPhone(phone)
  const phoneError = !phone.trim()
    ? 'Please enter your mobile number.'
    : normalizedPhone
      ? null
      : 'Enter a valid mobile number, including the country code.'
  const otpError = /^\d{6}$/.test(otp) ? null : 'Enter the six-digit code.'
  const shownPhoneError = (phoneTouched || phoneSubmitted) && phoneError ? phoneError : null
  const phoneRefused = phoneSubmitted && Boolean(phoneError)

  function liveServerRefusal() {
    toast.show({
      title: t('Sign in failed'),
      description: t('Needs the live server. This build is not connected to it, so there is no account to sign in to.'),
      error: true,
    })
  }

  function phoneRefusal(result: { message: string; code: string }): string {
    if (CATALOGUED_SIGN_IN_REFUSALS.has(result.message)) return result.message
    const messages: Record<string, string> = {
      network: 'The server could not be reached.',
      unauthenticated: 'That phone number or code is not correct.',
      rate_limited: 'Too many attempts. Wait a minute and try again.',
      external_dependency_unavailable:
        deliveryChannel === 'whatsapp'
          ? 'WhatsApp delivery is not configured on this server. Choose a text message, or use email and password.'
          : 'SMS delivery is not configured on this server. Ask your administrator to configure messaging, or use email and password.',
    }
    return messages[result.code] ?? REFUSAL_FALLBACK
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSubmitted(true)
    if (errors.email || errors.password) return
    if (!live) {
      liveServerRefusal()
      return
    }

    const normalized = email.trim().toLowerCase()
    setBusy(true)
    const result = await signInWithPassword(normalized, password, remember)
    setBusy(false)
    if ('mfaRequired' in result) {
      /* The password was right and an authenticator is enrolled: the server
       * opened no session, only a five-minute ticket for the code screen. */
      navigate('/two-factor-verification', { state: { mfaToken: result.mfaToken } })
      return
    }
    if (!result.ok && result.lockedForSeconds) {
      navigate('/account-locked', {
        state: { retryAfterSeconds: result.lockedForSeconds, email: normalized },
      })
      return
    }
    if (!result.ok) {
      toast.show({ title: t('Sign in failed'), description: t(signInRefusal(result)), error: true })
      return
    }
    if (result.mustChangePassword) {
      navigate('/force-password-change', { replace: true })
      return
    }
    navigate(returnTo ?? destinationFor(result.role), { replace: true })
  }

  async function sendPhoneCode() {
    setPhoneSubmitted(true)
    if (phoneError || !normalizedPhone) return
    if (!live) {
      liveServerRefusal()
      return
    }
    setBusy(true)
    const result = await requestPhoneSignInCode(normalizedPhone, rtl ? 'ar' : 'en', deliveryChannel)
    setBusy(false)
    if (!result.ok) {
      if (result.lockedForSeconds) setResendAfter(result.lockedForSeconds)
      toast.show({ title: t('Code not sent'), description: t(phoneRefusal(result)), error: true })
      return
    }
    if (verifying) toast.show({ title: t('Resend Code'), description: t('A new code is on its way.') })
    setPhone(normalizedPhone)
    setSentBy(deliveryChannel)
    setOtp('')
    setCodeRefusal(null)
    setPhoneStep('verify')
    setPhoneTouched(false)
    setPhoneSubmitted(false)
    setResendAfter(result.resendAfterSeconds)
  }

  function changeNumber() {
    setPhoneStep('enter')
    setOrgChoice(null)
    setOtp('')
    setCodeRefusal(null)
    setPhoneTouched(false)
    setPhoneSubmitted(false)
    setResendAfter(0)
  }

  async function submitPhone(event: FormEvent) {
    event.preventDefault()
    if (phoneStep === 'enter') {
      await sendPhoneCode()
      return
    }

    setPhoneSubmitted(true)
    if (otpError || !normalizedPhone) return
    setCodeRefusal(null)
    if (!live) {
      liveServerRefusal()
      return
    }
    setBusy(true)
    const result = await signInWithPhone(normalizedPhone, otp)
    setBusy(false)
    if ('orgChoiceRequired' in result) {
      setOtp('')
      setPhoneSubmitted(false)
      setOrgChoice(result)
      return
    }
    if (!result.ok) {
      /* Said under the field, where the next code is typed. A code the server
       * refused is cleared; one it never judged is kept to send again. */
      setCodeRefusal(phoneRefusal(result))
      if (result.code === 'unauthenticated') setOtp('')
      setPhoneSubmitted(false)
      return
    }
    leave(result)
  }

  /** The code, or the account picked after it, was accepted. */
  function leave(result: Extract<PasswordSignInResult, { ok: true }>) {
    if ('mfaRequired' in result) {
      /* An authenticator is enrolled: as with a password, the server opened no
       * session, only a ticket for the code screen. */
      navigate('/two-factor-verification', { state: { mfaToken: result.mfaToken } })
      return
    }
    if (result.mustChangePassword) {
      navigate('/force-password-change', { replace: true })
      return
    }
    navigate(returnTo ?? destinationFor(result.role), { replace: true })
  }

  async function chooseOrganization(orgId: string) {
    if (!orgChoice) return
    setCodeRefusal(null)
    setBusy(true)
    const result = await choosePhoneOrganization(orgChoice.choiceToken, orgId)
    setBusy(false)
    if (result.ok) {
      leave(result)
      return
    }
    if (result.code === 'unauthenticated') {
      /* The ticket is spent or out of time: back to the code step, where
       * another code can be asked for. */
      setOrgChoice(null)
      setCodeRefusal(
        CATALOGUED_SIGN_IN_REFUSALS.has(result.message)
          ? result.message
          : 'That sign-in has expired. Request a new code.',
      )
      return
    }
    setCodeRefusal(phoneRefusal(result))
  }

  /** Arrow keys move between the two tabs (WAI-ARIA tabs pattern). */
  function onTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const next: Method = method === 'phone' ? 'email' : 'phone'
    setMethod(next)
    document.getElementById(`signin-tab-${next}`)?.focus()
  }

  const title = choosing ? 'Choose an account' : verifying ? 'OTP Verification' : 'Sign In'
  const titleEn = choosing ? EN.choose : verifying ? EN.code : EN.title
  const summaryTitle = !email.trim() || !password ? 'Please fill in all fields' : 'Check the highlighted fields.'

  return (
    <div className="flex min-h-viewport flex-wrap bg-page font-ui text-body">
      {isMobile ? (
        <header className="flex w-full flex-col gap-4 bg-salis-navy px-4 pb-16 pt-[calc(1rem+var(--safe-top))] text-on-navy">
          <div className="flex items-center justify-between gap-3">
            <BrandLogoOnNavy className="h-auto w-[112px]" />
            <span className="flex gap-2">
              <button
                type="button"
                onClick={toggleLanguage}
                aria-label={t('Toggle language')}
                className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-navy-line bg-transparent px-3 text-[13px] font-semibold text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
              >
                <Icon name="Globe" size={16} aria-hidden />
                <span lang={rtl ? 'en' : 'ar'}>{rtl ? LANGUAGE_NAME.en : LANGUAGE_NAME.ar}</span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={t('Toggle theme')}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-navy-line bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
              >
                <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} size={16} aria-hidden />
              </button>
            </span>
          </div>
          <span className="flex flex-col gap-0.5">
            <h1 className="m-0 font-display text-2xl font-bold leading-8 text-on-navy">{t(title)}</h1>
            <EnglishPair text={titleEn} className="text-[13px] leading-5 text-on-navy-muted" />
          </span>
        </header>
      ) : null}

      <main
        id="main-content"
        className={cn(
          'flex flex-[1_1_560px] flex-col items-center px-4 pb-[calc(2rem+var(--safe-bottom))] desktop:px-6 desktop:py-12',
          isMobile ? 'justify-start' : 'justify-center pt-[calc(2rem+var(--safe-top))]'
        )}
      >
        {/* `C01-SignIn` in the customer-flow canvas: on a phone the form is a
            card riding over the navy hero's lower edge. */}
        <div
          className={cn(
            'flex w-full max-w-[440px] flex-col gap-6',
            isMobile && '-mt-10 rounded-2xl border border-border bg-card p-5 shadow-lg'
          )}
        >
          {isMobile ? null : (
          <div className="flex items-center justify-end gap-3">
            <span className="flex gap-2">
              <button
                type="button"
                onClick={toggleLanguage}
                aria-label={t('Toggle language')}
                className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-[13px] font-semibold text-body hover:bg-blue-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
              >
                <Icon name="Globe" size={16} aria-hidden />
                <span lang={rtl ? 'en' : 'ar'}>{rtl ? LANGUAGE_NAME.en : LANGUAGE_NAME.ar}</span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={t('Toggle theme')}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-card text-muted hover:bg-blue-tint hover:text-salis-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
              >
                <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} size={16} aria-hidden />
              </button>
            </span>
          </div>
          )}

          {/* The code step's way back is to the number; before it, what the
              first-run steps chose, with a way back to them. */}
          {verifying ? (
            <button
              type="button"
              onClick={changeNumber}
              className="inline-flex min-h-11 items-center gap-1 self-start border-none bg-transparent p-0 text-sm font-semibold text-salis-blue-ink"
            >
              <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={18} aria-hidden />
              {t('Change number')}
              <EnglishPair text={PAIR.changeNumber.en} ar={PAIR.changeNumber.ar} inline />
            </button>
          ) : (
          <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
            <Link to="/region-selection" className="inline-flex min-h-11 items-center gap-1 font-semibold">
              <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={16} aria-hidden />
              {t('Back')}
            </Link>
            <span>
              {rtl ? LANGUAGE_NAME.ar : LANGUAGE_NAME.en}
              {' · '}
              {t(storedRegion())}
            </span>
            <Link to="/region-selection" className="inline-flex min-h-11 items-center font-semibold">
              {t('Change')}
            </Link>
          </p>
          )}

          {/* On mobile the navy header above already carries the title, so
              repeating it here would give the page two <h1>s. */}
          {isMobile ? null : (
          <div className="flex flex-col gap-1">
            <h1 className="m-0 font-display text-[28px] font-bold leading-9 text-heading desktop:text-[32px] desktop:leading-10">
              {t(title)}
            </h1>
            <EnglishPair text={titleEn} className="text-[15px] leading-6" />
          </div>
          )}

          {verifying ? null : (
          <div role="tablist" aria-label={t('Sign-in method')} className="grid grid-cols-2 gap-1 rounded-[10px] bg-chip p-1">
            {METHODS.map((item) => {
              const selected = item.key === method
              return (
                <button
                  key={item.key}
                  id={`signin-tab-${item.key}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`signin-panel-${item.key}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setMethod(item.key)}
                  onKeyDown={onTabKey}
                  className={cn(
                    'h-11 rounded-lg border-none text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue',
                    selected ? 'bg-card text-heading shadow-sm' : 'bg-transparent text-muted'
                  )}
                >
                  <span className="block leading-4">{t(item.label)}</span>
                  <span aria-hidden="true">
                    <EnglishPair text={item.pair.en} ar={item.pair.ar} className="text-[11px]" />
                  </span>
                </button>
              )
            })}
          </div>
          )}

          {method === 'phone' ? (
            <form
              id="signin-panel-phone"
              role={verifying ? undefined : 'tabpanel'}
              aria-labelledby={verifying ? undefined : 'signin-tab-phone'}
              onSubmit={submitPhone}
              noValidate
              className="flex flex-col gap-4"
            >
              {phoneRefused && !verifying ? (
                <ValidationSummary
                  title="Check the highlighted fields."
                  issues={[{ fieldId: 'phone', message: t('Mobile number') }]}
                />
              ) : null}

              {choosing ? (
                <OrganizationChoiceStep
                  options={orgChoice.organizations}
                  onChoose={(orgId) => void chooseOrganization(orgId)}
                  error={codeRefusal}
                  busy={busy}
                />
              ) : verifying ? (
                <PhoneCodeStep
                  phone={normalizedPhone ?? phone}
                  sentBy={sentBy}
                  code={otp}
                  onCode={(next) => {
                    setOtp(next)
                    if (next) {
                      setCodeRefusal(null)
                      setPhoneSubmitted(false)
                    }
                  }}
                  error={codeRefusal ?? (phoneSubmitted ? otpError : null)}
                  busy={busy}
                  resendAfter={resendAfter}
                  onResend={() => void sendPhoneCode()}
                  channels={PHONE_CHANNELS}
                  channel={deliveryChannel}
                  onChannel={setPhoneChannel}
                  availability={otpChannels}
                />
              ) : (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="phone" className="text-sm font-semibold leading-5 text-heading">
                      {t('Mobile number')}
                    </label>
                    <EnglishPair text={EN.phone} />
                    <Input
                      id="phone"
                      type="tel"
                      size="lg"
                      autoComplete="tel"
                      inputMode="tel"
                      placeholder="+966 5XXXXXXXX"
                      value={phone}
                      invalid={Boolean(shownPhoneError)}
                      aria-describedby={shownPhoneError || normalizedPhone ? 'phone-message' : undefined}
                      onChange={(event) => setPhone(event.target.value)}
                      onBlur={() => setPhoneTouched(true)}
                      icon={<Icon name="Phone" size={20} />}
                      dir="ltr"
                    />
                    {shownPhoneError ? (
                      <span id="phone-message" className="text-[13px] font-medium text-orange-ink">
                        {t(shownPhoneError)}
                      </span>
                    ) : normalizedPhone ? (
                      <span id="phone-message" className="inline-flex items-center gap-1 text-[13px] text-salis-blue-ink">
                        <Icon name="Check" size={14} strokeWidth={3} aria-hidden />
                        {t('The number looks right.')}
                      </span>
                    ) : null}
                    <div className="mt-2">
                      <OtpChannelPicker
                        name="signin-code-channel"
                        options={PHONE_CHANNELS}
                        value={deliveryChannel}
                        onChange={setPhoneChannel}
                        availability={otpChannels}
                        disabled={busy}
                      />
                    </div>
                  </div>
                  <Button type="submit" size="lg" className="w-full" disabled={busy}>
                    {busy ? (
                      t('Sending code…')
                    ) : (
                      <>
                        {t('Send code')}
                        <EnglishPair text={PAIR.sendCode.en} ar={PAIR.sendCode.ar} inline />
                      </>
                    )}
                  </Button>
                </>
              )}
            </form>
          ) : (
            <form
              id="signin-panel-email"
              role="tabpanel"
              aria-labelledby="signin-tab-email"
              onSubmit={submit}
              noValidate
              className="flex flex-col gap-4"
            >
              {refused ? (
                <ValidationSummary
                  title={summaryTitle}
                  issues={[
                    ...(errors.email ? [{ fieldId: 'email', message: t('Email') }] : []),
                    ...(errors.password ? [{ fieldId: 'pw', message: t('Password') }] : []),
                  ]}
                />
              ) : null}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="email" className="text-sm font-semibold leading-5 text-heading">
                  {t('Email')}
                </label>
                <EnglishPair text={EN.email} />
                <Input
                  id="email"
                  type="email"
                  size="lg"
                  autoComplete="email"
                  placeholder="your@email.com"
                  value={email}
                  invalid={Boolean(shown.email)}
                  aria-describedby={shown.email ? 'email-message' : undefined}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setTouched((v) => ({ ...v, email: true }))}
                  icon={<Icon name="Mail" size={20} />}
                  dir="ltr"
                />
                {shown.email ? (
                  <span id="email-message" className="text-[13px] font-medium text-orange-ink">
                    {t(shown.email)}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="pw" className="text-sm font-semibold leading-5 text-heading">
                  {t('Password')}
                </label>
                <EnglishPair text={EN.password} />
                <Input
                  id="pw"
                  type={showPassword ? 'text' : 'password'}
                  size="lg"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  invalid={Boolean(shown.password)}
                  aria-describedby={shown.password ? 'pw-message' : undefined}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => setTouched((v) => ({ ...v, password: true }))}
                  icon={<Icon name="Lock" size={20} />}
                  dir="ltr"
                  trailing={
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? t('Hide password') : t('Show password')}
                      className="-me-3 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent p-0 text-muted focus-visible:ring-2 focus-visible:ring-salis-blue"
                    >
                      <Icon name={showPassword ? 'EyeOff' : 'Eye'} size={20} />
                    </button>
                  }
                />
                {shown.password ? (
                  <span id="pw-message" className="text-[13px] font-medium text-orange-ink">
                    {t(shown.password)}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={remember}
                  onClick={() => setRemember((v) => !v)}
                  className="flex min-h-11 cursor-pointer items-center gap-2 border-none bg-transparent p-0 text-sm text-body focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
                >
                  <span
                    className={cn(
                      'inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-[4px]',
                      remember ? 'bg-salis-blue text-white' : 'border-[1.5px] border-border-strong bg-inset text-transparent'
                    )}
                  >
                    <Icon name="Check" size={12} strokeWidth={3} />
                  </span>
                  <span>
                    {t('Remember me')}
                    <EnglishPair text={PAIR.remember.en} ar={PAIR.remember.ar} inline />
                  </span>
                </button>
                <Link to="/forgot-password" className="inline-flex min-h-11 items-center text-sm font-semibold">
                  {t('Forgot password?')}
                </Link>
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={busy}>
                {busy ? (
                  t('Signing in…')
                ) : (
                  <>
                    {t('Sign In')}
                    <EnglishPair text={PAIR.signIn.en} ar={PAIR.signIn.ar} inline />
                  </>
                )}
              </Button>
            </form>
          )}

          {/* Whichever way someone signs in, they may have no account yet. Not on
              the code step, which is already half-way in. */}
          {verifying ? null : (
            <>
              <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 desktop:flex-row desktop:items-center">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-sm font-semibold text-heading">{t('New workshop?')}</span>
                  <span className="text-[13px] text-muted">{t('Set up in about 10 minutes')}</span>
                  <EnglishPair text={EN.newWorkshop} />
                </span>
                <Link
                  to="/register"
                  className="inline-flex h-11 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-salis-blue px-4 text-sm font-semibold text-salis-blue-ink no-underline hover:bg-blue-tint hover:no-underline"
                >
                  {t('Create account')}
                  <EnglishPair text={PAIR.createAccount.en} ar={PAIR.createAccount.ar} inline />
                </Link>
              </div>

              <p className="m-0 text-center text-sm text-muted">
                {t('Car owner?')}{' '}
                <Link to="/find-a-garage" className="font-semibold">
                  {t('Find a Garage')}
                </Link>
              </p>

              {/* A passkey, and a PIN on a device already trusted for it: beside the
                  code and the password, never in place of them. */}
              <AlternativeSignIn returnTo={returnTo} />
            </>
          )}

          {/* On a phone, the foot of the form's card, centred. */}
          <p
            className={cn(
              'm-0 text-xs leading-relaxed text-muted',
              isMobile &&
                '-mx-5 -mb-5 mt-auto rounded-b-2xl border-t border-border px-5 py-3 text-center'
            )}
          >
            {t('By continuing you accept the')}{' '}
            <Link to="/terms-conditions">{t('Terms')}</Link> {t('and the')}{' '}
            <Link to="/privacy-policy">{t('Privacy Policy')}</Link>{' '}
            {t('under the Personal Data Protection Law (PDPL).')}
          </p>
        </div>
      </main>

      <AuthBrandPanel>
        <h2 className="m-0 font-display text-[36px] font-bold leading-[48px] text-on-navy">{t('Your whole workshop on one screen')}</h2>
        <span className="text-base leading-relaxed text-on-navy-muted">
          {t('Job cards, parts, appointments and ZATCA invoices — Arabic first, built for Saudi workshops.')}
        </span>
        <EnglishPair text={EN.headline} className="text-sm text-on-navy-muted" />
        <ul className="m-0 flex list-none flex-col gap-3.5 p-0 text-[15px]">
          <BrandFeature>{t('ZATCA e-invoicing')}</BrandFeature>
          <BrandFeature>{t('Several branches under one account')}</BrandFeature>
          {/* No WhatsApp provider is configured on any deployment yet, so the
              board's third feature is listed as not available rather than
              promised. */}
          <BrandFeature muted>
            {t('WhatsApp updates for customers')}
            <span className="text-[13px] text-on-navy-muted">{t('Not available yet')}</span>
          </BrandFeature>
        </ul>
      </AuthBrandPanel>
    </div>
  )
}
