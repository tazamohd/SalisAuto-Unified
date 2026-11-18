import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { AuthLayout, BrandMark, FIRST_RUN_STEPS } from '@/components/shell/AuthLayout'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { destinationFor } from '@/data/rbac'
import { readStored, STORAGE_KEYS } from '@/lib/storage'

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
 *  There used to be a second path — a picker of fourteen demo role cards that
 *  filled a shared fixture password, for builds with no API. It is gone. A
 *  role picker beside a real sign-in form invites the reading that picking a
 *  role grants it, and a shared password rendered on a sign-in screen is a
 *  habit worth not having. An account now comes from the registration form,
 *  which creates an organization and its first owner through
 *  `POST /auth/register`.
 *
 *  A build with no `VITE_API_URL` therefore cannot sign in at all, and this
 *  screen says so plainly rather than failing at the network. That
 *  configuration is the test suite's, not a deployment's: both
 *  app/.env.development and app/vercel.json set the variable. */

export function Login() {
  const { t, rtl, language } = usePreferences()
  const { signInWithPassword, live } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  /* What the first three steps chose, so it can be changed from here. */
  const region = readStored(STORAGE_KEYS.region) ?? 'Riyadh'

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

    /* No API configured: say that, rather than posting into the void. There is
     * no local credential store to fall back to any more. */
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
      /* Through `t`: the API's refusals are English strings, and the two this
       * screen shows most — the credential failure and OC-06's allowlist
       * refusal — have Arabic in the catalogue. An untranslated key falls back
       * to the English it was given, so this is safe for a message no one has
       * translated yet and correct for the ones that are. */
      toast.show({ title: t('Sign in failed'), description: t(result.message), error: true })
      return
    }
    if ('mfaRequired' in result) {
      /* The password was right, and the account has a second factor: the
       * server answered 200 with a five-minute ticket instead of tokens. The
       * verification screen redeems it at `POST /auth/2fa/verify`; the ticket
       * and the address it belongs to ride in router state, so that screen
       * never has to invent either. */
      navigate('/two-factor-verification', {
        state: { mfaToken: result.mfaToken, methods: result.methods, email: normalized },
      })
      return
    }
    if (result.mustChangePassword) {
      /* An administrator reset this password, so the server refuses every
       * other route to this session (OC-05/T13). Landing them on a dashboard
       * would show a screen full of failed requests; this is the one page
       * that works. */
      navigate('/force-password-change', { replace: true })
      return
    }
    /* Where they land follows from the role the server returned, never from
     * anything typed into this form. */
    navigate(destinationFor(result.role), { replace: true })
  }

  return (
    <AuthLayout step={FIRST_RUN_STEPS.login} className="mx-auto max-w-[440px]">
      <div className="grid items-start gap-4" style={{ gridTemplateColumns: '1fr' }}>
        {/* ── Credentials ─────────────────────────────────────────────── */}
        <div className="rounded-lg border border-border bg-card">
          <div className="flex flex-col gap-4 p-6 pb-0">
            <div className="flex justify-center">
              <BrandMark />
            </div>
            <div className="text-center">
              <h2 className="m-0 font-display text-2xl font-bold leading-8 text-heading">{t('Sign In')}</h2>
              {rtl ? (
                <p lang="en" className="m-0 text-xs leading-4 text-muted">
                  {SIGN_IN_EN}
                </p>
              ) : null}
              <p className="mt-2 text-sm text-muted">
                {t('Enter your credentials to access your account')}
              </p>
            </div>
          </div>

          <form onSubmit={submit} noValidate className="flex flex-col gap-5 p-6">
            {refused ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded border border-salis-orange/40 bg-salis-orange/[.06] px-3 py-2.5 text-[13px] text-orange-ink"
              >
                <Icon name="AlertCircle" size={16} className="mt-0.5 flex-shrink-0" />
                {/* The summary names the problem once; each field carries its
                    own message, linked to it by aria-describedby. */}
                <p className="m-0 font-semibold">{t('Please fill in all fields')}</p>
              </div>
            ) : null}

            <p className="m-0 flex items-center justify-between gap-2 rounded border border-border bg-inset px-3 py-2 font-action text-[13px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="Globe" size={14} />
                {`${language === 'ar' ? t('Arabic') : t('English')} · ${t(region)}`}
              </span>
              <Link to="/region-selection" className="inline-flex min-h-11 items-center font-semibold">
                {t('Change')}
              </Link>
            </p>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="email"
                className="text-sm font-semibold leading-5 text-heading"
              >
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
              <label
                htmlFor="pw"
                className="text-sm font-semibold leading-5 text-heading"
              >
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
                className="flex cursor-pointer items-center gap-2 border-none bg-transparent p-0 font-action text-[13px] text-body focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
              >
                <span
                  className={cn(
                    'inline-flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-[4px] transition-all duration-150',
                    remember
                      ? 'border-none bg-salis-gradient text-white'
                      : 'border-[1.5px] border-border-strong bg-inset text-transparent'
                  )}
                >
                  <Icon name="Check" size={12} strokeWidth={3} />
                </span>
                <span>{t('Remember this device')}</span>
              </button>
              <Link
                to="/forgot-password"
                className="font-action text-[13px] font-medium"
              >
                {t('Forgot password?')}
              </Link>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? t('Signing in…') : t('Sign In')}
            </Button>

            <p className="text-center font-action text-sm text-muted">
              {t("Don't have an account?")}{' '}
              <Link to="/register" className="font-semibold">
                {t('Register')}
              </Link>
            </p>
            <p className="text-center font-action text-sm text-muted">
              {t('Car owner?')}{' '}
              <Link to="/find-a-garage" className="font-semibold">
                {t('Find a Garage')}
              </Link>
            </p>
          </form>
        </div>

      </div>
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
