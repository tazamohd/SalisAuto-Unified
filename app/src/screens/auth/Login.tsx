// Design: project/workshop-flow/SignIn.dc.html
import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { cn } from '@/lib/cn'
import { REFUSAL_FALLBACK } from '@/lib/refusal-text'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { ValidationSummary } from '@/components/ui/ValidationSummary'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { destinationFor } from '@/data/rbac'
import { AuthBrandPanel, BrandFeature, Wordmark } from './AuthBrandPanel'
import { EnglishPair } from './EnglishPair'
import { emailFromState, storedRegion } from './firstRun'

/** English lines the board draws under its Arabic labels. Shown in an Arabic
 *  session only (`EnglishPair`), so they are not translation keys. */
const EN = {
  title: 'Sign in to your workshop',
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
} as const

/** Each language named in itself, the way a language picker shows it. */
const LANGUAGE_NAME = { ar: 'العربية', en: 'English' } as const

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Method = 'phone' | 'email'
const METHODS: readonly { key: Method; label: string }[] = [
  { key: 'phone', label: 'Mobile number' },
  { key: 'email', label: 'Email and password' },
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
 *  One path: the credentials go to `POST /auth/login`, which decides. The role
 *  arrives in a signed token; nothing on this screen picks one.
 *
 *  The board opens on a mobile-number tab that sends a code. The server has
 *  `POST /auth/request-otp` and `POST /auth/verify-otp`, but verifying a code
 *  answers `{ verified: true }` and opens no session — there is no sign-in by
 *  mobile number to send anyone to. So the tab is drawn, keeps its place, and
 *  says it is not available; the screen opens on the email tab, the one that
 *  works.
 *
 *  A build with no `VITE_API_URL` cannot sign in at all, and this screen says
 *  so plainly rather than failing at the network. That configuration is the
 *  test suite's, not a deployment's: both app/.env.development and
 *  app/vercel.json set the variable. */
export function Login() {
  const { t, rtl, theme, toggleTheme, toggleLanguage } = usePreferences()
  const { signInWithPassword, live } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  const [method, setMethod] = useState<Method>('email')
  const [email, setEmail] = useState(() => emailFromState(location.state) ?? '')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(true)
  const [busy, setBusy] = useState(false)
  const [touched, setTouched] = useState({ email: false, password: false })
  const [submitted, setSubmitted] = useState(false)

  const errors = { email: emailError(email), password: passwordError(password) }
  const shown = {
    email: (touched.email || submitted) && errors.email ? errors.email : null,
    password: (touched.password || submitted) && errors.password ? errors.password : null,
  }
  const refused = submitted && Boolean(errors.email || errors.password)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSubmitted(true)
    if (errors.email || errors.password) return

    /* No API configured: say that, rather than posting into the void. There is
     * no local credential store to fall back to any more. */
    if (!live) {
      toast.show({
        title: t('Sign in failed'),
        description: t('Needs the live server. This build is not connected to it, so there is no account to sign in to.'),
        error: true,
      })
      return
    }

    const normalized = email.trim().toLowerCase()
    setBusy(true)
    const result = await signInWithPassword(normalized, password)
    setBusy(false)
    if (!result.ok && result.lockedForSeconds) {
      /* The server's lockout, with its own remaining time: the lockout screen
       * counts that down rather than a number of its own. A 429 without a
       * `retry-after` has no time to count, so it stays a toast below. */
      navigate('/account-locked', {
        state: { retryAfterSeconds: result.lockedForSeconds, email: normalized },
      })
      return
    }
    if (!result.ok) {
      /* The API's refusals are English sentences, so the toast says the one
       * for the error's code (`signInRefusal`), never the server's raw words. */
      toast.show({ title: t('Sign in failed'), description: t(signInRefusal(result)), error: true })
      return
    }
    if (result.mustChangePassword) {
      /* An administrator reset this password, so the server refuses every
       * other route to this session (OC-05/T13). */
      navigate('/force-password-change', { replace: true })
      return
    }
    /* Where they land follows from the role the server returned, never from
     * anything typed into this form. */
    navigate(destinationFor(result.role), { replace: true })
  }

  /** Arrow keys move between the two tabs (WAI-ARIA tabs pattern). */
  function onTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const next: Method = method === 'phone' ? 'email' : 'phone'
    setMethod(next)
    document.getElementById(`signin-tab-${next}`)?.focus()
  }

  const summaryTitle = !email.trim() || !password ? 'Please fill in all fields' : 'Check the highlighted fields.'

  return (
    <div className="flex min-h-viewport flex-wrap bg-page font-ui text-body">
      <main
        id="main-content"
        className="flex flex-[1_1_560px] flex-col items-center justify-center px-4 pb-[calc(2rem+var(--safe-bottom))] pt-[calc(2rem+var(--safe-top))] desktop:px-6 desktop:py-12"
      >
        <div className="flex w-full max-w-[440px] flex-col gap-6">
          <div className="flex items-center justify-between gap-3">
            <Wordmark />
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

          {/* What the first-run steps chose, with a way back to them. */}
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

          <div className="flex flex-col gap-1">
            <h1 className="m-0 font-display text-[28px] font-bold leading-9 text-heading desktop:text-[32px] desktop:leading-10">
              {t('Sign In')}
            </h1>
            <EnglishPair text={EN.title} className="text-[15px] leading-6" />
          </div>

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
                  {t(item.label)}
                </button>
              )
            })}
          </div>

          {method === 'phone' ? (
            <div id="signin-panel-phone" role="tabpanel" className="flex flex-col gap-4">
              <NotAvailable
                title="Sign in with a mobile number"
                reason="This server has no sign-in by mobile number and code yet. Sign in with your email and password."
              />
            </div>
          ) : (
            <form
              id="signin-panel-email"
              role="tabpanel"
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

              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-sm font-semibold text-heading">{t('New workshop?')}</span>
                  <span className="text-[13px] text-muted">{t('Set up in about 10 minutes')}</span>
                  <EnglishPair text={EN.newWorkshop} />
                </span>
                <Link
                  to="/register"
                  className="inline-flex h-11 items-center whitespace-nowrap rounded-lg border border-salis-blue px-4 text-sm font-semibold text-salis-blue no-underline hover:bg-blue-tint hover:no-underline"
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
            </form>
          )}

          <p className="m-0 text-xs leading-relaxed text-muted">
            {t('By continuing you accept the')}{' '}
            <Link to="/terms-conditions">{t('Terms')}</Link> {t('and the')}{' '}
            <Link to="/privacy-policy">{t('Privacy Policy')}</Link>{' '}
            {t('under the Personal Data Protection Law (PDPL).')}
          </p>
        </div>
      </main>

      <AuthBrandPanel>
        <h2 className="m-0 font-display text-[36px] font-bold leading-[48px]">{t('Your whole workshop on one screen')}</h2>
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
