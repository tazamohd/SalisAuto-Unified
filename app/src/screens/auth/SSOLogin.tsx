import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { AuthLayout, BrandMark } from '@/components/shell/AuthLayout'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { destinationFor } from '@/data/rbac'
import { useIsMobile } from '@/lib/useMediaQuery'
import { refusalText } from '@/lib/refusal-text'
import { ssoRedirectUri, startSso } from '@/lib/ssoSignIn'

/** Enterprise single sign-on (OIDC), against the server's own routes.
 *
 *  1. The person enters their workspace ID (the organization's slug).
 *     `POST /auth/sso/start` answers with the identity provider's authorization
 *     URL, and the browser goes there.
 *  2. The provider sends the browser back to this same screen with `code` and
 *     `state`. `completeSso` posts them to `POST /auth/sso/callback`, which
 *     checks the state, the nonce and the PKCE verifier and answers with this
 *     app's own tokens, adopted exactly as a password sign-in is.
 *
 *  This screen is its own callback, so the deployment registers
 *  `<app origin>/ssologin` in `SSO_REDIRECT_URIS`. A server with no SSO
 *  configured answers 503 with its reason in both languages, which is shown
 *  as is. Nothing here decides that a sign-in succeeded but the server. */
export function SSOLogin() {
  const { t, rtl } = usePreferences()
  const { live, completeSso } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [slug, setSlug] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [refusal, setRefusal] = useState('')
  const [busy, setBusy] = useState(false)

  const code = params.get('code')
  const state = params.get('state')
  const providerError = params.get('error')
  const returning = Boolean(code && state)

  /* The return trip from the identity provider. Run once per code: React's
   * development double-mount must not spend a one-time state twice. */
  const spent = useRef<string | null>(null)
  useEffect(() => {
    if (providerError) {
      setRefusal(t('Your identity provider did not complete the sign-in. Start again.'))
      setParams({}, { replace: true })
      return
    }
    if (!code || !state || spent.current === state) return
    spent.current = state
    setBusy(true)
    void completeSso(code, state).then((result) => {
      setBusy(false)
      if (!result.ok) {
        setRefusal(t(ssoRefusal(result.code)))
        setParams({}, { replace: true })
        return
      }
      if (result.mustChangePassword) {
        navigate('/force-password-change', { replace: true })
        return
      }
      navigate(destinationFor(result.role), { replace: true })
    })
  }, [code, state, providerError, completeSso, navigate, setParams, t])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const orgSlug = slug.trim().toLowerCase()
    if (!orgSlug) {
      setFieldError('Please enter your workspace ID.')
      return
    }
    setFieldError('')
    setRefusal('')
    setBusy(true)
    try {
      const { redirectUrl } = await startSso(orgSlug, ssoRedirectUri())
      window.location.assign(redirectUrl)
    } catch (cause) {
      setBusy(false)
      setRefusal(refusalText(cause, t, rtl))
    }
  }

  return (
    <AuthLayout className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[420px]'}>
      <div className={`rounded-2xl border border-border bg-[color-mix(in_srgb,var(--surface-card)_85%,transparent)] text-center shadow-lg backdrop-blur-[24px] ${isMobile ? 'p-4' : 'p-6'}`}>
        <div className="mb-3 flex justify-center">
          <BrandMark width={isMobile ? 90 : 110} />
        </div>
        <h1 className={`font-display font-bold text-heading ${isMobile ? 'text-lg' : 'text-xl'}`}>{t('SSO Login')}</h1>

        {returning && !refusal ? (
          <p role="status" className="mt-4 flex items-center justify-center gap-2 font-action text-sm text-muted">
            <Icon name="Loader" size={16} className="animate-spin motion-reduce:animate-none" />
            {t('Finishing single sign-on…')}
          </p>
        ) : (
          <>
            <p className="mt-2 mb-5 font-action text-[13px] text-muted">
              {t('Enter your workspace ID to sign in with your organization’s identity provider')}
            </p>

            {!live ? (
              <p role="status" className="mb-4 flex items-center gap-1.5 text-start text-sm text-muted">
                <Icon name="Info" size={16} />
                {t('Single sign-on needs the live server, and this build has none.')}
              </p>
            ) : null}

            {refusal ? (
              <p role="alert" className="mb-4 flex items-center gap-1.5 text-start text-sm font-semibold text-salis-orange-ink">
                <Icon name="AlertTriangle" size={16} />
                {refusal}
              </p>
            ) : null}

            <form onSubmit={submit} className="flex flex-col gap-4 text-start" noValidate>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="sso-workspace" className="font-action text-xs font-medium tracking-[.025em] text-heading">
                  {t('Workspace ID')}
                </label>
                <Input
                  id="sso-workspace"
                  autoComplete="organization"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={t('salis-riyadh')}
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  icon={<Icon name="Building2" size={20} />}
                  dir="ltr"
                  invalid={!!fieldError}
                  aria-describedby={fieldError ? 'sso-workspace-error' : 'sso-workspace-hint'}
                />
                {fieldError ? (
                  <p id="sso-workspace-error" className="text-xs text-salis-orange-ink">{t(fieldError)}</p>
                ) : (
                  <p id="sso-workspace-hint" className="text-xs text-muted">{t('Your administrator can tell you your workspace ID.')}</p>
                )}
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={busy || !live}>
                {busy ? t('Contacting your identity provider…') : t('Continue with SSO')}
              </Button>
            </form>
          </>
        )}

        <Link to="/login" className="mt-4 inline-block font-action text-[13px] font-medium">
          {t('Back to Sign In')}
        </Link>
      </div>
    </AuthLayout>
  )
}

/** A refused callback, in a catalogue key rather than the server's English. */
function ssoRefusal(code: string): string {
  if (code === 'network') return 'The server could not be reached.'
  if (code === 'unsupported') return 'Single sign-on needs the live server, and this build has none.'
  if (code === 'external_dependency_unavailable') return 'Single sign-on is not configured on this server.'
  if (code === 'rate_limited') return 'Too many attempts. Wait a minute and try again.'
  return 'Single sign-on did not complete. Start again.'
}
