import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { AuthLayout, BrandMark } from '@/components/shell/AuthLayout'
import { PartnerField } from '@/components/partner/PartnerField'
import { PartnerError, PartnerLoading, PartnerState, PartnerUnavailable } from '@/components/partner/PartnerStates'
import { PARTNER_KIND_LABEL, PARTNER_ROLE_LABEL } from '@/data/partner-vocabulary'
import { partnerPublicApi, type PartnerInvitePreview } from '@/data/repository/apis-partner'
import { RepositoryError } from '@/data/repository/types'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Accepting a team invitation (PartnerInvite.dc.html), at
 *  `/partner/invite/:token`.
 *
 *  The link in the email is the whole credential, so the page reads it from
 *  the path and sends it nowhere but the two invite endpoints, with no session
 *  attached. What it shows is what the invitation grants — the role, the
 *  vehicles it is limited to, the request limit — exactly as the server
 *  returned it, because the person is about to accept those terms.
 *
 *  A dead link (used, revoked, expired, never existed) is one state, not four:
 *  the server answers all of them with the same 404 so the page cannot be
 *  used to find out which tokens were ever real, and this page says only that
 *  the invitation is no longer valid and who to ask.
 *
 *  After acceptance the account exists but has no session and, on its first
 *  sign-in, no authenticator yet. The page sends the person to sign in,
 *  carrying the organisation's short name so the sign-in form can ask for it
 *  if the address is also used elsewhere. Two-step setup follows from the
 *  overview. */
export function PartnerInvite() {
  const { t, rtl, language } = usePreferences()
  const navigate = useNavigate()
  const { token = '' } = useParams()

  const [invite, setInvite] = useState<PartnerInvitePreview | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'gone' | 'failed'>('loading')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<{ name?: string; password?: string; form?: string }>({})

  const load = useCallback(async () => {
    if (!partnerPublicApi) return
    setState('loading')
    try {
      const preview = await partnerPublicApi.previewInvite(token)
      setInvite(preview)
      setName(preview.name ?? '')
      setState('ready')
    } catch (cause) {
      setState(cause instanceof RepositoryError && cause.status === 404 ? 'gone' : 'failed')
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  if (!partnerPublicApi) {
    return (
      <AuthLayout className="mx-auto max-w-[480px]">
        <PartnerUnavailable />
      </AuthLayout>
    )
  }
  const api = partnerPublicApi

  async function accept(event: FormEvent) {
    event.preventDefault()
    const next: typeof errors = {}
    if (!name.trim()) next.name = t('Please enter your name.')
    if (!password) next.password = t('Choose a password.')
    setErrors(next)
    if (next.name || next.password) return
    setBusy(true)
    try {
      const done = await api.acceptInvite(token, { name: name.trim(), password })
      navigate('/partner/sign-in', { replace: true, state: { email: done.email, orgSlug: done.organizationSlug } })
    } catch (cause) {
      if (cause instanceof RepositoryError && cause.status === 404) {
        setState('gone')
      } else if (cause instanceof RepositoryError && cause.field === 'password') {
        setErrors({ password: t(cause.message) })
      } else if (cause instanceof RepositoryError && cause.status !== 0) {
        setErrors({ form: t(cause.message) })
      } else {
        setErrors({ form: t('The server could not be reached.') })
      }
    } finally {
      setBusy(false)
    }
  }

  if (state === 'loading') {
    return (
      <AuthLayout className="mx-auto max-w-[480px]">
        <PartnerLoading />
      </AuthLayout>
    )
  }
  if (state === 'failed') {
    return (
      <AuthLayout className="mx-auto max-w-[480px]">
        <PartnerError onRetry={() => void load()} />
      </AuthLayout>
    )
  }
  if (state === 'gone' || !invite) {
    return (
      <AuthLayout className="mx-auto max-w-[480px]">
        <PartnerState
          live="alert"
          tone="orange"
          icon="Clock"
          title={t('This invitation is no longer valid')}
          description={t('It may have been used, withdrawn or expired. Ask your account owner to send a new one.')}
          action={{ label: t('Go to sign-in'), to: '/partner/sign-in' }}
        />
      </AuthLayout>
    )
  }

  const orgName = rtl && invite.organizationNameAr ? invite.organizationNameAr : invite.organizationName
  const role = PARTNER_ROLE_LABEL[invite.role]
  const kind = PARTNER_KIND_LABEL[invite.kind]
  const vehicleCount = invite.scope.vehicleIds.length

  return (
    <AuthLayout className="mx-auto max-w-[480px]">
      <div className="rounded-lg border border-border bg-card">
        <div className="flex flex-col gap-4 p-6 pb-0">
          <div className="flex justify-center">
            <BrandMark />
          </div>
          <div className="text-center">
            <h1 className="m-0 font-display text-2xl font-bold leading-8 text-heading">
              {t('Join the team at')} {orgName}
            </h1>
            <p className="mt-2 text-sm text-muted">
              {invite.inviterName
                ? `${invite.inviterName} ${t('invited you to the')} ${rtl ? kind.ar : kind.en}`
                : `${t('You are invited to the')} ${rtl ? kind.ar : kind.en}`}
            </p>
          </div>
        </div>

        <form onSubmit={accept} className="flex flex-col gap-5 p-6" noValidate>
          <PartnerField label={t('Name')} error={errors.name}>
            {(props) => <Input {...props} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />}
          </PartnerField>
          <PartnerField label={t('Email')} error={null}>
            {(props) => <Input {...props} value={invite.email} readOnly dir="ltr" />}
          </PartnerField>
          <PartnerField label={t('New password')} error={errors.password}>
            {(props) => (
              <Input
                {...props}
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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

          <dl className="m-0 flex flex-col divide-y divide-border rounded-md border border-border bg-inset text-sm">
            <Row label={t('Role')}>{rtl ? role.ar : role.en}</Row>
            {vehicleCount > 0 || invite.scope.label ? (
              <Row label={t('Vehicles')}>
                {invite.scope.label ? `${invite.scope.label} · ` : ''}
                {vehicleCount > 0 ? `${vehicleCount} ${t('vehicles')}` : ''}
              </Row>
            ) : null}
            {invite.requestLimitHalalas !== null ? (
              <Row label={t('Request limit')}>
                <Money halalas={invite.requestLimitHalalas} />
              </Row>
            ) : null}
            {invite.approvalLimitHalalas !== null ? (
              <Row label={t('Approval limit')}>
                <Money halalas={invite.approvalLimitHalalas} />
              </Row>
            ) : null}
            <Row label={t('Valid until')}>{formatDate(invite.expiresAt, language)}</Row>
          </dl>

          <p className="flex items-start gap-2 text-[13px] text-muted">
            <Icon name="ShieldCheck" size={16} className="mt-px flex-shrink-0 text-salis-blue" />
            <span>{t('Two-step verification is required for partner accounts. You set it up after your first sign-in.')}</span>
          </p>

          {errors.form ? (
            <p role="alert" className="flex items-start gap-2 text-[13px] font-medium text-orange-ink">
              <Icon name="AlertCircle" size={16} className="mt-px flex-shrink-0" />
              <span>{errors.form}</span>
            </p>
          ) : null}

          <Button type="submit" size="lg" className="w-full" loading={busy}>
            {t('Accept invitation')}
          </Button>
          <p className="text-center font-action text-sm text-muted">
            {t('Already have an account?')}{' '}
            <Link to="/partner/sign-in" className="font-semibold">
              {t('Sign In')}
            </Link>
          </p>
        </form>
      </div>
    </AuthLayout>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <dt className="text-muted">{label}</dt>
      <dd className="m-0 text-end font-semibold text-heading">{children}</dd>
    </div>
  )
}
