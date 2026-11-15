import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { AuthLayout, BrandMark } from '@/components/shell/AuthLayout'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { destinationFor } from '@/data/rbac'

/** The English sub-line under the Arabic heading (MASTER §3); shown in an
 *  Arabic session only, so it is not a string to translate. */
const SIGN_IN_EN = 'Sign In'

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
  const { t, rtl } = usePreferences()
  const { signInWithPassword, live } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const isMobile = useIsMobile()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(true)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const normalized = email.trim().toLowerCase()

    if (!normalized || !password) {
      toast.show({ title: t('Error'), description: t('Please fill in all fields'), error: true })
      return
    }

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
    if (!result.ok) {
      /* Through `t`: the API's refusals are English strings, and the two this
       * screen shows most — the credential failure and OC-06's allowlist
       * refusal — have Arabic in the catalogue. An untranslated key falls back
       * to the English it was given, so this is safe for a message no one has
       * translated yet and correct for the ones that are. */
      toast.show({ title: t('Sign in failed'), description: t(result.message), error: true })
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

  const heading = (
    <div className={cn('flex flex-col', isMobile ? 'gap-3.5' : 'gap-4 p-6 pb-0')}>
      <div className="flex justify-center">
        <BrandMark width={isMobile ? 120 : 176} />
      </div>
      <div className="text-center">
        <h2
          className={cn(
            'm-0 font-display font-bold text-heading',
            isMobile ? 'text-[22px] leading-7' : 'text-2xl leading-8',
          )}
        >
          {t('Sign In')}
        </h2>
        {rtl ? (
          <p lang="en" className="m-0 text-xs leading-4 text-muted">
            {SIGN_IN_EN}
          </p>
        ) : null}
        <p className={cn('text-muted', isMobile ? 'mt-1.5 text-[13px]' : 'mt-2 text-sm')}>
          {t('Enter your credentials to access your account')}
        </p>
      </div>
    </div>
  )

  return (
    <AuthLayout className="mx-auto max-w-[440px]">
      <div className="grid items-start gap-4" style={{ gridTemplateColumns: '1fr' }}>
        {/* The phone board separates its brand/header from the compact form;
            desktop keeps both inside one card. The form and its controls are
            otherwise identical, so no authentication behaviour forks here. */}
        {isMobile ? heading : null}
        <div className={cn('rounded-lg', isMobile ? 'border-none bg-transparent' : 'border border-border bg-card')}>
          {!isMobile ? heading : null}
          <form
            onSubmit={submit}
            className={cn(
              'flex flex-col',
              isMobile
                ? 'gap-[18px] rounded-[14px] border border-border bg-card p-5 shadow-lg'
                : 'gap-5 p-6',
            )}
          >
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
                onChange={(e) => setEmail(e.target.value)}
                icon={<Icon name="Mail" size={20} />}
                dir="ltr"
              />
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
                onChange={(e) => setPassword(e.target.value)}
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
