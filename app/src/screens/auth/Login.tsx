import { DEMO_PASSWORD } from '@contract'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { AuthLayout, BrandMark } from '@/components/shell/AuthLayout'
import { DemoBadge } from '@/components/shell/DemoBadge'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ROLES, destinationFor } from '@/data/rbac'
import { findDemoAccount } from '@/data/demo-accounts'
import type { Role, RoleId } from '@/data/types'
import { useIsMobile } from '@/lib/useMediaQuery'

/** The English sub-line under the Arabic heading (MASTER §3); shown in an
 *  Arabic session only, so it is not a string to translate. */
const SIGN_IN_EN = 'Sign In'

/** Sign-in.
 *
 *  Two paths through the same form, chosen by whether this build has an API:
 *
 *  - **Live** (`VITE_API_URL` set): the credentials go to `POST /auth/login`,
 *    which decides. The role arrives in a signed token; nothing on this screen
 *    picks one. The demo cards are hidden, because a card that filled a
 *    password no server holds would only be a way to fail.
 *  - **Demo** (every build until the API is deployed): the design's role
 *    picker. Clicking a card fills the credentials and the user still presses
 *    Sign In — the two-step is deliberate, it exercises the real form rather
 *    than side-stepping it.
 *
 *  The demo password is a fixture, not a credential: no server accepts it, and
 *  the seed deliberately ships no password hashes at all. It is defined once in
 *  `packages/contract/src/demo.ts` (imported here via the `@contract` alias) so the seeder, the docs and this screen agree.
 *
 *  Against a live API the shared demo password is never rendered and never
 *  pre-filled (S0-T11): the panel that shows it and the cards that fill it
 *  exist only in demo mode. The constant still ships in the bundle as a public
 *  fixture, not a credential — `server/scripts/set-demo-passwords.ts` refuses
 *  to run against production. */

export function Login() {
  const { t, rtl } = usePreferences()
  const { signIn, signInWithPassword, live } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const isMobile = useIsMobile()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(true)
  const [picked, setPicked] = useState<RoleId | null>(null)
  const [busy, setBusy] = useState(false)

  function fillFrom(role: Role) {
    /* Role cards are never rendered live; this guard keeps the shared demo
     * password out of a real sign-in form even if a future edit renders them. */
    if (live) return
    setEmail(role.demo.email)
    setPassword(DEMO_PASSWORD)
    setPicked(role.id as RoleId)
    setShowPassword(false)
    toast.show(
      {
        title: t('Credentials filled'),
        description: `${role.demo.email} · ${rtl ? role.ar : role.label}`,
      },
      2600
    )
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const normalized = email.trim().toLowerCase()

    if (!normalized || !password) {
      toast.show({ title: t('Error'), description: t('Please fill in all fields'), error: true })
      return
    }

    if (live) {
      setBusy(true)
      const result = await signInWithPassword(normalized, password)
      setBusy(false)
      if (!result.ok) {
        /* Through `t`: the API's refusals are English strings, and the two
         * this screen shows most — the credential failure and OC-06's
         * allowlist refusal — have Arabic in the catalogue. An untranslated
         * key falls back to the English it was given, so this is safe for a
         * message no one has translated yet and correct for the ones that
         * are. */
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
      return
    }

    const role = (ROLES as readonly Role[]).find((r) => r.demo.email === normalized)
    /* An account created through the registration form signs in here too. Mock
     * mode stores no passwords — deliberately, see `data/demo-accounts.ts` — so
     * a registered identity uses the same shared demo password as the role
     * cards, and the notice under them says as much. */
    const account = role ? null : findDemoAccount(normalized)
    if ((!role && !account) || password !== DEMO_PASSWORD) {
      toast.show({
        title: t('Sign in failed'),
        description: t('Pick a demo role to fill valid credentials.'),
        error: true,
      })
      return
    }

    if (account) {
      signIn(account.role, account)
      toast.show({ title: t('Signed in'), description: account.name })
      setTimeout(() => navigate(destinationFor(account.role), { replace: true }), 700)
      return
    }
    if (!role) return

    signIn(role.id as RoleId)
    toast.show({
      title: t('Signed in'),
      description: `${rtl ? role.demo.ar : role.demo.name} · ${rtl ? role.ar : role.label}`,
    })
    // Brief pause so the confirmation is readable before the route changes.
    setTimeout(() => navigate(destinationFor(role.id), { replace: true }), 700)
  }

  return (
    <AuthLayout className="mx-auto max-w-[880px]">
      <div
        className="grid items-start gap-4"
        style={{ gridTemplateColumns: isMobile ? '1fr' : 'minmax(340px,400px) 1fr' }}
      >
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

          <form onSubmit={submit} className="flex flex-col gap-5 p-6">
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

        {/* ── Demo roles ──────────────────────────────────────────────────
            Hidden once an API is configured: against a real server these cards
            would fill a password nobody holds, and offering a role picker
            beside a real sign-in form invites the reading that picking a role
            grants it. It does not — the server decides — but the screen should
            not suggest otherwise. */}
        {live ? null : (
        <div className="flex flex-col gap-[13px] rounded-lg border border-border bg-card p-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex rounded bg-tint-blue p-1.5 text-salis-blue">
                <Icon name="Users" size={14} />
              </span>
              <p className="font-display text-sm font-bold text-heading">
                {t('Quick access — pick a role')}
              </p>
              <DemoBadge />
            </div>
            <p className="mt-[7px] text-pretty text-xs leading-[1.55] text-muted">
              {t(
                'Click any role to fill the email and password above, then press Sign In. Each role carries its own permissions, data scope and approval limit.'
              )}
            </p>
          </div>

          <div className="grid max-h-[428px] grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-[7px] overflow-y-auto pe-0.5">
            {(ROLES as readonly Role[]).map((role) => (
              <RoleCard
                key={role.id}
                role={role}
                selected={picked === role.id}
                onSelect={() => fillFrom(role)}
              />
            ))}
          </div>

          <p className="flex gap-[7px] border-t border-border pt-[11px] text-[11.5px] leading-[1.5] text-muted">
            <Icon name="Info" size={13} className="mt-px flex-shrink-0 text-salis-blue" />
            <span>
              {t('Demo accounts only · shared password')}: {DEMO_PASSWORD} ·{' '}
              {t('approval limits in SAR')}
            </span>
          </p>
        </div>
        )}
      </div>
    </AuthLayout>
  )
}

function RoleCard({
  role,
  selected,
  onSelect,
}: {
  role: Role
  selected: boolean
  onSelect: () => void
}) {
  const { t, rtl } = usePreferences()

  // Approval ceiling: unlimited, none, or thousands of SAR.
  const limit =
    role.limit === null ? t('Full') : role.limit === 0 ? '—' : `${role.limit / 1000}k`

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        'relative flex min-h-[52px] w-full cursor-pointer items-center gap-[9px] rounded-[10px] border px-[11px] py-[9px] text-start',
        'transition-colors duration-150 hover:border-salis-blue motion-reduce:transition-none',
        selected
          ? 'border-salis-blue bg-blue-tint'
          : 'border-border bg-card focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2'
      )}
    >
      <span
        className="flex h-[30px] w-[30px] flex-shrink-0 items-center justify-center rounded"
        style={
          selected
            ? { background: 'var(--salis-gradient)', color: 'white' }
            : { background: 'var(--tint-blue)', color: role.color }
        }
      >
        <Icon name={role.icon} size={15} />
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-start">
        <span className="block truncate text-[12.5px] font-semibold leading-[1.25] text-heading">
          {rtl ? role.ar : role.label}
        </span>
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="min-w-0 flex-1 truncate text-[11px] leading-[1.3] text-muted">
            {rtl ? role.demo.ar : role.demo.name}
          </span>
          <span
            className={cn(
              'flex-shrink-0 whitespace-nowrap rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold',
              role.limit === null
                ? 'bg-salis-gradient text-white'
                : role.limit === 0
                  ? 'bg-inset text-muted'
                  : 'bg-tint-blue text-salis-blue'
            )}
          >
            {limit}
          </span>
        </span>
      </span>

      {selected ? (
        <span className="absolute top-[5px] flex h-4 w-4 items-center justify-center rounded-full bg-salis-blue text-white end-[5px]">
          <Icon name="Check" size={11} strokeWidth={3} />
        </span>
      ) : null}
    </button>
  )
}
