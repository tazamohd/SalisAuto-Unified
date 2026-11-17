// Design: project/workshop-flow/SignIn.dc.html
// Design: project/workshop-flow/SignIn.Mobile.dc.html
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { AuthLayout, FIRST_RUN_STEPS } from '@/components/shell/AuthLayout'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { destinationFor } from '@/data/rbac'
import { useIsMobile } from '@/lib/useMediaQuery'
import { readStored, STORAGE_KEYS } from '@/lib/storage'
import { AuthAside, AuthPhoneHeader, AuthSplit } from './auth-parts'

/** The English sub-line under the Arabic heading (MASTER §3); shown in an
 *  Arabic session only, so it is not a string to translate. */
const SIGN_IN_EN = 'Sign In'

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** The address a previous screen handed over — `SessionExpired` passes the
 *  account the session belonged to — so the user does not retype it. */
function emailFrom(state: unknown): string {
  if (state && typeof state === 'object' && 'email' in state) {
    const value = (state as { email?: unknown }).email
    if (typeof value === 'string') return value
  }
  return ''
}

type FieldErrors = { email?: string; password?: string }

/** English source strings; translated where they are shown. */
function emailProblem(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return 'Please enter your email address.'
  if (!EMAIL_SHAPE.test(trimmed)) return 'Please enter a valid email address.'
  return undefined
}

/** Sign-in.
 *
 *  One path: the credentials go to `POST /auth/login`, which decides. The role
 *  arrives in a signed token; nothing on this screen picks one.
 *
 *  The board also draws a «mobile number» tab that signs in with an SMS code.
 *  It is omitted: `POST /auth/verify-otp` answers `{ verified: true }` and
 *  nothing more — it opens no session — so a phone tab could only verify a
 *  number, never sign anyone in. Recorded as an owner question.
 *
 *  Loading, empty and error: a sign-in page has no list, so «empty» does not
 *  apply; «loading» is the submit button's busy state; «error» is the inline
 *  field errors plus the failure toast carrying the server's refusal.
 *
 *  There used to be a picker of demo role cards that filled a shared fixture
 *  password. It is gone: a role picker beside a real sign-in form invites the
 *  reading that picking a role grants it. An account now comes from the
 *  registration form (`POST /auth/register`). A build with no `VITE_API_URL`
 *  therefore cannot sign in at all, and this screen says so plainly. */
export function Login() {
  const { t, rtl, language } = usePreferences()
  const { signInWithPassword, live } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const location = useLocation()
  /* What the first three steps chose, so it can be changed from here. */
  const region = readStored(STORAGE_KEYS.region) ?? 'Riyadh'

  /* A session-expired screen hands over the address that signed out. */
  const [email, setEmail] = useState(() => emailFrom(location.state))
  const [errors, setErrors] = useState<FieldErrors>({})
  /* The summary appears only after a refused submit; a blur shows the one
   * field's message and nothing else. */
  const [refused, setRefused] = useState(false)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(true)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const normalized = email.trim().toLowerCase()

    const found: FieldErrors = {
      email: emailProblem(email),
      password: password ? undefined : 'Please enter your password.',
    }
    if (found.email || found.password) {
      setErrors(found)
      setRefused(true)
      document.getElementById(found.email ? 'email' : 'pw')?.focus()
      return
    }
    setErrors({})
    setRefused(false)

    /* No API configured: say that, rather than posting into the void. */
    if (!live) {
      toast.show({
        title: t('Sign in failed'),
        description: t('This build has no API configured, so there is no account to sign in to.'),
        error: true,
      })
      return
    }

    setBusy(true)
    const result = await signInWithPassword(normalized, password)
    setBusy(false)
    if (!result.ok && result.lockedForSeconds) {
      /* The server's lockout, with its own remaining time: the lockout screen
       * counts that down rather than a number of its own. */
      navigate('/account-locked', {
        state: { retryAfterSeconds: result.lockedForSeconds, email: normalized },
      })
      return
    }
    if (!result.ok) {
      /* Through `t`: the API's refusals are English strings; an untranslated
       * one falls back to the English it was given. */
      toast.show({ title: t('Sign in failed'), description: t(result.message), error: true })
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

  const form = (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      {refused ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-orange-tint-border bg-orange-tint p-3 text-sm text-orange-ink"
        >
          <Icon name="AlertCircle" size={16} className="mt-0.5 flex-shrink-0" />
          {/* The summary names the problem once; each field carries its
              own message, linked to it by aria-describedby. */}
          <p className="m-0 font-semibold">{t('Please fill in all fields')}</p>
        </div>
      ) : null}

      {/* What the first three steps chose, with a way to change it. */}
      <p className="m-0 flex items-center justify-between gap-2 rounded-lg border border-border bg-inset px-3 py-2 font-action text-[13px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <Icon name="Globe" size={14} />
          {`${language === 'ar' ? t('Arabic') : t('English')} · ${t(region)}`}
        </span>
        <Link to="/region-selection" className="inline-flex min-h-11 items-center font-semibold">
          {t('Change')}
        </Link>
      </p>

      <div className="flex flex-col gap-2">
        <label htmlFor="email" className="text-sm font-semibold leading-5 text-heading">
          {t('Email')}
        </label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="your@email.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }))
          }}
          onBlur={() => setErrors((prev) => ({ ...prev, email: email ? emailProblem(email) : prev.email }))}
          invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? 'email-error' : undefined}
          icon={<Icon name="Mail" size={20} />}
          dir="ltr"
        />
        <FieldMessage id="email-error" message={errors.email} />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="pw" className="text-sm font-semibold leading-5 text-heading">
          {t('Password')}
        </label>
        <Input
          id="pw"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value)
            if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }))
          }}
          invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? 'pw-error' : undefined}
          icon={<Icon name="Lock" size={20} />}
          dir="ltr"
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={t('Toggle password visibility')}
              className="flex cursor-pointer border-none bg-transparent p-0 text-muted focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
            >
              <Icon name={showPassword ? 'EyeOff' : 'Eye'} size={20} />
            </button>
          }
        />
        <FieldMessage id="pw-error" message={errors.password} />
      </div>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={remember}
          onClick={() => setRemember((v) => !v)}
          className="flex min-h-[44px] cursor-pointer items-center gap-2 border-none bg-transparent p-0 font-action text-[13px] text-body focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
        >
          <span
            className={cn(
              'inline-flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-[4px] transition-all duration-150',
              remember
                ? 'border-none bg-salis-blue text-white'
                : 'border-[1.5px] border-border-strong bg-inset text-transparent',
            )}
          >
            <Icon name="Check" size={12} strokeWidth={3} />
          </span>
          <span>{t('Remember this device')}</span>
        </button>
        <Link to="/forgot-password" className="inline-flex min-h-[44px] items-center font-action text-[13px] font-medium">
          {t('Forgot password?')}
        </Link>
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? t('Signing in…') : t('Sign In')}
      </Button>
    </form>
  )

  const links = (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-inset p-4">
        <span className="flex flex-col">
          <span className="text-sm font-semibold text-heading">{t('New workshop?')}</span>
          <span className="text-xs text-muted">{t('Set up in about 10 minutes')}</span>
        </span>
        <Link
          to="/register"
          className="inline-flex h-11 items-center rounded-lg border border-border bg-card px-4 text-sm font-semibold text-heading no-underline hover:no-underline"
        >
          {t('Create account')}
        </Link>
      </div>
      <p className="m-0 text-center font-action text-sm text-muted">
        {t('Car owner?')}{' '}
        <Link to="/find-a-garage" className="font-semibold">
          {t('Find a Garage')}
        </Link>
      </p>
      <p className="m-0 text-center text-xs text-muted">
        {t('By continuing you agree to:')} <Link to="/terms-conditions">{t('Terms')}</Link> ·{' '}
        <Link to="/privacy-policy">{t('Privacy Policy')}</Link>
      </p>
    </div>
  )

  if (isMobile) {
    return (
      <AuthLayout step={FIRST_RUN_STEPS.login} className="mx-auto max-w-full !p-0">
        <AuthPhoneHeader title="Sign In" titleEn={SIGN_IN_EN} />
        <div className="flex flex-col gap-5 p-4">
          <p className="m-0 text-sm text-muted">{t('Sign in to your workshop')}</p>
          {form}
          {links}
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout step={FIRST_RUN_STEPS.login} className="mx-auto max-w-[1040px]">
      <AuthSplit
        aside={
          <AuthAside
            headline="Your whole workshop on one screen"
            lead="Job cards, parts, appointments and ZATCA invoices — Arabic first, built for Saudi workshops."
            bullets={['ZATCA e-invoicing', 'Customer updates', 'Multi-branch in one account']}
          />
        }
      >
        <div className="flex flex-col gap-1">
          <h1 className="m-0 font-display text-[28px] font-bold leading-9 text-heading">{t('Sign In')}</h1>
          {rtl ? (
            <p lang="en" className="m-0 text-xs leading-4 text-muted">
              {SIGN_IN_EN}
            </p>
          ) : null}
          <p className="m-0 mt-1 text-sm text-muted">{t('Sign in to your workshop')}</p>
        </div>
        {form}
        {links}
      </AuthSplit>
    </AuthLayout>
  )
}

/** A field's own message, under it: orange, with an icon, so it does not rely
 *  on colour alone. */
function FieldMessage({ id, message }: { id: string; message?: string }) {
  const { t } = usePreferences()
  if (!message) return null
  return (
    <p id={id} className="m-0 flex items-center gap-1.5 text-[13px] text-orange-ink">
      <Icon name="AlertCircle" size={14} className="flex-shrink-0" />
      {t(message)}
    </p>
  )
}
