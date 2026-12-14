import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AuthLayout } from '@/components/shell/AuthLayout'
import { AuthCard, Field } from '@/components/shell/AuthCard'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { RepositoryError } from '@/data/repository'
import { apiCall } from '@/data/api-call'
import { useIsMobile } from '@/lib/useMediaQuery'

/** Password recovery, and the forced change after an administrative reset.
 *  All three screens share the same bordered-card shape.
 *
 *  Changing a password *by choice* while signed in is not a separate screen in
 *  the design — Profile carries it inline. `ForcePasswordChange` is a screen
 *  because it is not a choice: the server refuses every other route to the
 *  session until it is done (OC-05/T13), so there is nowhere else for such a
 *  session to be.
 *
 *  With an API configured these post to `POST /auth/forgot-password` and
 *  `POST /auth/reset-password`. Without one they say plainly that nothing was
 *  sent, rather than showing "Check your email" for a mail nobody sent and
 *  "Password updated" for a password nobody changed. */

/** Matches the server's `MIN_PASSWORD_LENGTH`. A client that accepted eight
 *  would send the user a rejection they had no way to anticipate. */
const MIN_PASSWORD_LENGTH = 12

/** Posts to a public recovery route — no token, no cookies: the person asking
 *  is not signed in. The server's own sentence wins either way. */
async function postAuth(path: string, body: unknown): Promise<{ ok: boolean; message: string }> {
  try {
    const payload = await apiCall<{ message?: string } | null>('POST', `auth${path}`, {
      body,
      anonymous: true,
      fallbackMessage: 'That request could not be completed.',
    })
    return { ok: true, message: payload?.message ?? '' }
  } catch (error) {
    if (error instanceof RepositoryError && error.status) return { ok: false, message: error.message }
    return { ok: false, message: 'The server could not be reached.' }
  }
}

/** Request a reset link. Flips to a confirmation state in place. */
export function ForgotPassword() {
  const { t } = usePreferences()
  const { live } = useSession()
  const isMobile = useIsMobile()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!email.trim()) return
    if (!live) {
      /* No API, so no mail. Saying "check your email" here would be a
       * confirmation of something that did not happen. */
      setProblem(
        t('This build has no API configured, so no email was sent. Recovery needs the server.')
      )
      return
    }
    setBusy(true)
    const result = await postAuth('/forgot-password', { email: email.trim() })
    setBusy(false)
    if (!result.ok) {
      setProblem(result.message)
      return
    }
    /* The server answers identically whether or not the address exists, so this
     * confirmation discloses nothing. */
    setProblem(null)
    setSent(true)
  }

  return (
    <AuthLayout className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[420px]'}>
      <AuthCard
        logo
        title={sent ? t('Check your email') : t('Reset Password')}
        description={
          sent
            ? t('We sent a password reset link to your email address')
            : t("We'll send a reset link to your email")
        }
        footer={
          <Link
            to="/login"
            className="mt-4 block text-center font-action text-[13px] font-medium"
          >
            {t('Back to Sign In')}
          </Link>
        }
        className={isMobile ? 'p-4' : undefined}
      >
        {sent ? null : (
          <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
            <Field label={t('Email')} htmlFor="reset-email">
              <Input
                id="reset-email"
                type="email"
                autoComplete="email"
                required
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                dir="ltr"
              />
            </Field>
            {problem ? (
              <p role="alert" className="text-xs text-salis-orange-ink">
                {problem}
              </p>
            ) : null}
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? t('Sending…') : t('Send Reset Link')}
            </Button>
          </form>
        )}
      </AuthCard>
    </AuthLayout>
  )
}

/** Set a new password from a reset link. */
export function ResetPassword() {
  const { t } = usePreferences()
  const toast = useToast()
  const navigate = useNavigate()
  const { live } = useSession()
  const isMobile = useIsMobile()
  const [params] = useSearchParams()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  /** The recovery token from the emailed link. */
  const recoveryToken = params.get('token') ?? ''

  // The prototype silently did nothing when the two fields disagreed. Say why.
  const tooShort = password.length > 0 && password.length < MIN_PASSWORD_LENGTH
  const mismatch = confirm.length > 0 && password !== confirm

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSubmitted(true)
    setProblem(null)
    if (password.length < MIN_PASSWORD_LENGTH || password !== confirm) return

    if (!live) {
      /* Nothing to change a password on. The prototype toasted "Password
       * updated" here, which is a success message for work that did not
       * happen. */
      setProblem(
        t('This build has no API configured, so no password was changed. Recovery needs the server.')
      )
      return
    }
    if (!recoveryToken) {
      setProblem(t('This link is missing its recovery token. Request a new reset link.'))
      return
    }

    setBusy(true)
    const result = await postAuth('/reset-password', { token: recoveryToken, password })
    setBusy(false)
    if (!result.ok) {
      setProblem(result.message)
      return
    }
    toast.show({
      title: t('Success'),
      /* The server revokes every session on a reset, so the next step really is
       * signing in again — the message is describing what happened, not
       * decorating it. */
      description: t('Password updated. Every device has been signed out.'),
    })
    setTimeout(() => navigate('/login', { replace: true }), 700)
  }

  return (
    <AuthLayout className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[420px]'}>
      <AuthCard logo title={t('Create New Password')} className={isMobile ? 'p-4' : undefined}>
        <form onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-4">
          <Field
            label={t('New Password')}
            htmlFor="new-pw"
            hint={`${t('Must be at least')} ${MIN_PASSWORD_LENGTH} ${t('characters')}`}
          >
            <Input
              id="new-pw"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              invalid={submitted && tooShort}
              dir="ltr"
            />
          </Field>
          <Field label={t('Confirm Password')} htmlFor="confirm-pw">
            <Input
              id="confirm-pw"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              invalid={mismatch}
              dir="ltr"
            />
          </Field>
          {mismatch ? (
            <p role="alert" className="text-xs text-salis-orange-ink">
              {t('Passwords do not match')}
            </p>
          ) : null}
          {submitted && tooShort ? (
            <p role="alert" className="text-xs text-salis-orange-ink">
              {`${t('Must be at least')} ${MIN_PASSWORD_LENGTH} ${t('characters')}`}
            </p>
          ) : null}
          {problem ? (
            <p role="alert" className="text-xs text-salis-orange-ink">
              {problem}
            </p>
          ) : null}
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? t('Saving…') : t('Reset Password')}
          </Button>
        </form>
      </AuthCard>
    </AuthLayout>
  )
}

/** The only screen a session whose password an administrator reset may open
 *  (OC-05/T13).
 *
 *  Three things it does differently from `ResetPassword` above, each because
 *  the situation is different:
 *
 *  - **It asks for the temporary password**, not a token. The person was handed
 *    one by whoever reset it, and the server verifies it — the same check
 *    `POST /auth/change-password` makes for anybody.
 *  - **There is no way out of it but through.** No "back to sign in" link: the
 *    session is already signed in and every other route answers 403, so a link
 *    away from here leads to a refusal. Signing out is offered instead, which
 *    is honest about what it does.
 *  - **It says why.** A screen that demanded a new password without explaining
 *    that an administrator reset it reads as a system malfunction, and the
 *    person's first move is to call the administrator who already knows.
 *
 *  On success the server has revoked every session, this one included, so
 *  `changePassword` has already signed out locally by the time this returns —
 *  there is no authenticated state left to route with, and the next step
 *  really is signing in again.
 */
export function ForcePasswordChange() {
  const { t } = usePreferences()
  const toast = useToast()
  const navigate = useNavigate()
  const { live, signedIn, changePassword, signOut } = useSession()
  const isMobile = useIsMobile()
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const tooShort = password.length > 0 && password.length < MIN_PASSWORD_LENGTH
  const mismatch = confirm.length > 0 && password !== confirm
  /* Refusing the old password here rather than letting the server refuse it
   * saves a round trip on a mistake the form can see. */
  const unchanged = password.length > 0 && password === current

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSubmitted(true)
    setProblem(null)
    if (!current || password.length < MIN_PASSWORD_LENGTH || password !== confirm || unchanged) return
    if (!live || !signedIn) {
      /* Nothing to change a password on. Saying "password updated" here would
       * be a success message for work that did not happen. */
      setProblem(t('You are not signed in, so no password was changed. Sign in and try again.'))
      return
    }
    setBusy(true)
    const result = await changePassword(current, password)
    setBusy(false)
    if (!result.ok) {
      setProblem(result.message)
      return
    }
    toast.show({
      title: t('Success'),
      description: t('Password updated. Every device has been signed out.'),
    })
    setTimeout(() => navigate('/login', { replace: true }), 700)
  }

  return (
    <AuthLayout className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[420px]'}>
      <AuthCard
        logo
        title={t('Choose a New Password')}
        description={t(
          'An administrator reset your password, so the one you just used is known to somebody else. Choose your own to continue.'
        )}
        footer={
          <button
            type="button"
            onClick={() => {
              signOut()
              navigate('/login', { replace: true })
            }}
            className="mt-4 block w-full text-center font-action text-[13px] font-medium"
          >
            {t('Sign out instead')}
          </button>
        }
        className={isMobile ? 'p-4' : undefined}
      >
        <form onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-4">
          <Field label={t('Temporary Password')} htmlFor="force-current-pw">
            <Input
              id="force-current-pw"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              invalid={submitted && !current}
              dir="ltr"
            />
          </Field>
          <Field
            label={t('New Password')}
            htmlFor="force-new-pw"
            hint={`${t('Must be at least')} ${MIN_PASSWORD_LENGTH} ${t('characters')}`}
          >
            <Input
              id="force-new-pw"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              invalid={submitted && (tooShort || unchanged)}
              dir="ltr"
            />
          </Field>
          <Field label={t('Confirm Password')} htmlFor="force-confirm-pw">
            <Input
              id="force-confirm-pw"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              invalid={mismatch}
              dir="ltr"
            />
          </Field>
          {submitted && !current ? (
            <p role="alert" className="text-xs text-salis-orange-ink">
              {t('Enter the temporary password you were given')}
            </p>
          ) : null}
          {submitted && tooShort ? (
            <p role="alert" className="text-xs text-salis-orange-ink">
              {`${t('Must be at least')} ${MIN_PASSWORD_LENGTH} ${t('characters')}`}
            </p>
          ) : null}
          {unchanged ? (
            <p role="alert" className="text-xs text-salis-orange-ink">
              {t('The new password must differ from the temporary one')}
            </p>
          ) : null}
          {mismatch ? (
            <p role="alert" className="text-xs text-salis-orange-ink">
              {t('Passwords do not match')}
            </p>
          ) : null}
          {problem ? (
            <p role="alert" className="text-xs text-salis-orange-ink">
              {problem}
            </p>
          ) : null}
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? t('Saving…') : t('Set New Password')}
          </Button>
        </form>
      </AuthCard>
    </AuthLayout>
  )
}
