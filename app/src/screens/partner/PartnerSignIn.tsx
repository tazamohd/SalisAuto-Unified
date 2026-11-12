import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { AuthLayout, BrandMark } from '@/components/shell/AuthLayout'
import { PartnerField } from '@/components/partner/PartnerField'
import { PartnerUnavailable } from '@/components/partner/PartnerStates'
import { destinationFor } from '@/data/rbac'
import { partnerAuthApi, type PartnerTokenPair } from '@/data/repository/apis-partner'
import { RepositoryError } from '@/data/repository/types'
import type { RoleId } from '@/data/types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** The partner sign-in (PartnerSignIn.dc.html): one door for insurers, fleet
 *  operators and suppliers.
 *
 *  Four steps in one card, never four routes, so the back button leaves the
 *  sign-in rather than walking through it:
 *
 *   1. email and password — `POST /auth/login`;
 *   2. the second factor — the server answers a correct password with a
 *      ticket instead of a session when two-step is on, and the code goes to
 *      `POST /auth/2fa/verify`;
 *   3. «forgot password» — the same request the workshop sign-in uses, with
 *      the same answer whoever asks, so it cannot be used to find out which
 *      addresses exist;
 *   4. the «sent» confirmation.
 *
 *  **The organisation field.** One address can belong to two organisations,
 *  and the server refuses to guess which (a wrong guess is a tenancy breach).
 *  The board draws an «choose an account» list, but listing the organisations
 *  behind an address would tell a stranger which companies an email works
 *  for, so the list is not offered. The sign-in takes the organisation's
 *  short name instead, behind a disclosure: it is only needed when the
 *  server says the address is ambiguous, and it stays out of the way until then.
 *
 *  The role of whoever signs in comes from the server, never from this form:
 *  the landing page is `destinationFor(role)`. A workshop user who finds this
 *  page is taken to their own home rather than refused after the fact. */
export function PartnerSignIn() {
  const { t } = usePreferences()
  const { adoptSignIn, live } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  /* Arriving from an accepted invitation carries the address and the
   * organisation it was for, so the person types only the password. */
  const arrived = (useLocation().state ?? {}) as { email?: string; orgSlug?: string }

  const [step, setStep] = useState<'credentials' | 'mfa' | 'forgot' | 'sent'>('credentials')
  const [email, setEmail] = useState(typeof arrived.email === 'string' ? arrived.email : '')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [orgSlug, setOrgSlug] = useState(typeof arrived.orgSlug === 'string' ? arrived.orgSlug : '')
  const [showOrg, setShowOrg] = useState(typeof arrived.orgSlug === 'string')
  const [mfaToken, setMfaToken] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!partnerAuthApi || !live) {
    return (
      <AuthLayout className="mx-auto max-w-[440px]">
        <PartnerUnavailable />
      </AuthLayout>
    )
  }
  const auth = partnerAuthApi

  function finish(tokens: PartnerTokenPair) {
    adoptSignIn(tokens as Parameters<typeof adoptSignIn>[0])
    const role = tokens.user.role as RoleId
    navigate(tokens.user.mustChangePassword === true ? '/force-password-change' : destinationFor(role), {
      replace: true,
    })
  }

  function refused(cause: unknown, fallback: string) {
    if (cause instanceof RepositoryError) {
      setError(cause.status === 0 ? t('The server could not be reached.') : t(cause.message))
      // The server asked for the organisation: show the field it asked for.
      if (/more than one organi[sz]ation/i.test(cause.message)) setShowOrg(true)
    } else {
      setError(t(fallback))
    }
  }

  async function submitCredentials(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const address = email.trim().toLowerCase()
    if (!address || !password) {
      setError(t('Please fill in all fields'))
      return
    }
    setBusy(true)
    try {
      const result = await auth.login({ email: address, password, ...(orgSlug.trim() ? { orgSlug: orgSlug.trim() } : {}) })
      if (result.mfaRequired) {
        setMfaToken(result.mfaToken)
        setCode('')
        setStep('mfa')
      } else {
        finish(result.tokens)
      }
    } catch (cause) {
      refused(cause, 'That email or password is not correct.')
    } finally {
      setBusy(false)
    }
  }

  async function submitCode(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (code.trim().length < 6) {
      setError(t('Enter the code from your authenticator app.'))
      return
    }
    setBusy(true)
    try {
      finish(await auth.verifyMfa({ mfaToken, code: code.trim() }))
    } catch (cause) {
      refused(cause, 'That code is not correct.')
    } finally {
      setBusy(false)
    }
  }

  async function submitForgot(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const address = email.trim().toLowerCase()
    if (!address) {
      setError(t('Please fill in all fields'))
      return
    }
    setBusy(true)
    try {
      await auth.forgotPassword(address)
      setStep('sent')
    } catch (cause) {
      refused(cause, 'The request could not be sent.')
      toast.show({ title: t('Error'), description: t('The request could not be sent.'), error: true })
    } finally {
      setBusy(false)
    }
  }

  function back(to: 'credentials') {
    setError(null)
    setStep(to)
  }

  return (
    <AuthLayout className="mx-auto max-w-[440px]">
      <div className="rounded-lg border border-border bg-card">
        <div className="flex flex-col gap-4 p-6 pb-0">
          <div className="flex justify-center">
            <BrandMark />
          </div>
          <div className="text-center">
            <h1 className="m-0 font-display text-2xl font-bold leading-8 text-heading">
              {step === 'mfa'
                ? t('Two-step verification')
                : step === 'forgot'
                  ? t('Reset your password')
                  : step === 'sent'
                    ? t('Check your email')
                    : t('Partner sign-in')}
            </h1>
            <p className="mt-2 text-sm text-muted">
              {step === 'mfa'
                ? t('Enter the code from your authenticator app, or a recovery code.')
                : step === 'forgot'
                  ? t('We email a link that is valid for 30 minutes.')
                  : step === 'sent'
                    ? t('If that address is registered, a link arrives within a minute. Check your junk folder, or ask your account owner to reset it.')
                    : t('Insurance companies, fleets and suppliers')}
            </p>
          </div>
        </div>

        {step === 'credentials' ? (
          <form onSubmit={submitCredentials} className="flex flex-col gap-5 p-6" noValidate>
            <PartnerField label={t('Work email')} error={null}>
              {(props) => (
                <Input
                  {...props}
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  icon={<Icon name="Mail" size={20} />}
                  dir="ltr"
                />
              )}
            </PartnerField>
            <PartnerField label={t('Password')} error={null}>
              {(props) => (
                <Input
                  {...props}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  icon={<Icon name="Lock" size={20} />}
                  dir="ltr"
                  trailing={
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={t('Toggle password visibility')}
                      className="flex cursor-pointer border-none bg-transparent p-0 text-muted focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
                    >
                      <Icon name={showPassword ? 'EyeOff' : 'Eye'} size={20} />
                    </button>
                  }
                />
              )}
            </PartnerField>

            {showOrg ? (
              <PartnerField
                label={t('Organisation short name')}
                hint={t('Only needed when your email belongs to more than one organisation.')}
                error={null}
              >
                {(props) => (
                  <Input {...props} value={orgSlug} onChange={(e) => setOrgSlug(e.target.value)} dir="ltr" autoComplete="organization" />
                )}
              </PartnerField>
            ) : (
              <button
                type="button"
                onClick={() => setShowOrg(true)}
                className="cursor-pointer self-start border-none bg-transparent p-0 font-action text-[13px] font-medium text-link"
              >
                {t('My email belongs to more than one organisation')}
              </button>
            )}

            {error ? <ErrorLine message={error} /> : null}

            <Button type="submit" size="lg" className="w-full" loading={busy}>
              {busy ? t('Signing in…') : t('Sign In')}
            </Button>
            <div className="flex items-center justify-between gap-3 font-action text-[13px]">
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  setStep('forgot')
                }}
                className="cursor-pointer border-none bg-transparent p-0 font-medium text-link"
              >
                {t('Forgot password?')}
              </button>
              <span className="text-muted">
                {t('Is your organisation not on SALIS?')}{' '}
                <Link to="/partner/join" className="font-semibold">
                  {t('Register it')}
                </Link>
              </span>
            </div>
          </form>
        ) : null}

        {step === 'mfa' ? (
          <form onSubmit={submitCode} className="flex flex-col gap-5 p-6" noValidate>
            <PartnerField label={t('Code')} error={null}>
              {(props) => (
                <Input
                  {...props}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={32}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  icon={<Icon name="KeyRound" size={20} />}
                  dir="ltr"
                  autoFocus
                />
              )}
            </PartnerField>
            {error ? <ErrorLine message={error} /> : null}
            <Button type="submit" size="lg" className="w-full" loading={busy}>
              {t('Verify')}
            </Button>
            <Button type="button" variant="ghost" onClick={() => back('credentials')}>
              {t('Back')}
            </Button>
          </form>
        ) : null}

        {step === 'forgot' ? (
          <form onSubmit={submitForgot} className="flex flex-col gap-5 p-6" noValidate>
            <PartnerField label={t('Work email')} error={null}>
              {(props) => (
                <Input
                  {...props}
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  icon={<Icon name="Mail" size={20} />}
                  dir="ltr"
                />
              )}
            </PartnerField>
            {error ? <ErrorLine message={error} /> : null}
            <Button type="submit" size="lg" className="w-full" loading={busy}>
              {t('Send link')}
            </Button>
            <Button type="button" variant="ghost" onClick={() => back('credentials')}>
              {t('Back to sign-in')}
            </Button>
          </form>
        ) : null}

        {step === 'sent' ? (
          <div className="flex flex-col gap-3 p-6" role="status">
            <Button type="button" size="lg" className="w-full" onClick={() => back('credentials')}>
              {t('Back to sign-in')}
            </Button>
          </div>
        ) : null}

        <p className="flex items-start gap-2 border-t border-border px-6 py-4 text-xs text-muted">
          <Icon name="Info" size={14} className="mt-px flex-shrink-0 text-salis-blue" />
          <span>{t('Two-step verification is required for partner accounts.')}</span>
        </p>
      </div>
    </AuthLayout>
  )
}

function ErrorLine({ message }: { message: string }) {
  return (
    <p role="alert" className="flex items-start gap-2 text-[13px] font-medium text-orange-ink">
      <Icon name="AlertCircle" size={16} className="mt-px flex-shrink-0" />
      <span>{message}</span>
    </p>
  )
}
