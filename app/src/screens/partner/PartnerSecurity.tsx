import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'
import { PartnerField } from '@/components/partner/PartnerField'
import { partnerApi } from '@/data/repository/apis-partner'
import { RepositoryError } from '@/data/repository/types'
import { usePartnerMe } from '@/data/usePartnerMe'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Two-step verification for a partner account, `/partner/security`
 *  (module `partnerportal`).
 *
 *  The server answers every partner route except `/partner/me` with a
 *  refusal until the member has an authenticator, so this is the first
 *  screen a new partner needs, and the overview points here.
 *
 *  Three moments, one card: start (the server generates a secret and keeps it
 *  pending), confirm (the first correct code from the app turns it on), and
 *  the recovery codes, which the server returns once and never again.
 *
 *  **No QR code.** The app has no QR dependency and this task adds none, so
 *  the secret is shown for manual entry and as the `otpauth://` address, which
 *  every authenticator app accepts. A QR image is a drop-in later. */
export function PartnerSecurity() {
  const { t } = usePreferences()
  const { state, reload } = usePartnerMe()
  const toast = useToast()
  const [secret, setSecret] = useState<{ secret: string; otpauthUri: string } | null>(null)
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)
  const [recovery, setRecovery] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)

  if (state.status !== 'ready' || !partnerApi) return null
  const api = partnerApi
  const enrolled = state.me.mfaEnrolled

  async function start() {
    setBusy(true)
    try {
      setSecret(await api.startTotpEnrolment())
    } catch (cause) {
      toast.show({
        title: t('Error'),
        description: cause instanceof RepositoryError && cause.status !== 0 ? t(cause.message) : t('The server could not be reached.'),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  async function confirm(event: FormEvent) {
    event.preventDefault()
    setCodeError(null)
    if (code.trim().length < 6) {
      setCodeError(t('Enter the code from your authenticator app.'))
      return
    }
    setBusy(true)
    try {
      const done = await api.confirmTotpEnrolment(code.trim())
      setRecovery(done.recoveryCodes)
      setSecret(null)
      setCode('')
      await reload()
    } catch (cause) {
      setCodeError(cause instanceof RepositoryError && cause.status !== 0 ? t(cause.message) : t('The server could not be reached.'))
    } finally {
      setBusy(false)
    }
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      toast.show({ title: t('Copied') })
    } catch {
      toast.show({ title: t('Error'), description: t('Copy it by hand instead.'), error: true })
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('Two-step verification')} titleEn="Two-step verification" subtitle={t('Required for every partner account.')} />

      {recovery ? (
        <Card padded className="flex flex-col gap-4">
          <CardHeader icon="ShieldCheck" title={t('Two-step verification is on')} />
          <Alert variant="warning" title={t('Save your recovery codes now')}>
            {t('Each code works once if you lose your phone. They are shown only this time.')}
          </Alert>
          <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 font-mono text-sm text-heading" dir="ltr">
            {recovery.map((value) => (
              <li key={value} className="rounded-md border border-border bg-inset px-3 py-2">
                {value}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => void copy(recovery.join('\n'))}>
              <Icon name="Clipboard" size={16} />
              {t('Copy the codes')}
            </Button>
            <Button onClick={() => setRecovery(null)}>{t('I saved them')}</Button>
          </div>
        </Card>
      ) : enrolled ? (
        <Card padded className="flex flex-col gap-3">
          <CardHeader icon="ShieldCheck" title={t('Two-step verification is on')} />
          <p className="m-0 text-sm text-muted">{t('You sign in with a code from your authenticator app.')}</p>
          <Link to="/partner" className="font-semibold">
            {t('Back to the overview')}
          </Link>
        </Card>
      ) : secret ? (
        <Card padded className="flex flex-col gap-4">
          <CardHeader icon="KeyRound" title={t('Add the account to your authenticator app')} />
          <ol className="m-0 flex list-decimal flex-col gap-2 ps-5 text-sm text-body">
            <li>{t('Open your authenticator app and choose to add an account by entering a key.')}</li>
            <li>{t('Enter this key, then type the six-digit code the app shows.')}</li>
          </ol>
          <div className="flex items-center gap-2 rounded-md border border-border bg-inset px-3 py-2">
            <code dir="ltr" className="flex-1 break-all font-mono text-sm text-heading">
              {secret.secret}
            </code>
            <Button type="button" size="sm" variant="outline" onClick={() => void copy(secret.secret)}>
              {t('Copy')}
            </Button>
          </div>
          <details className="text-[13px] text-muted">
            <summary className="cursor-pointer font-medium text-link">{t('Show the otpauth address')}</summary>
            <code dir="ltr" className="mt-2 block break-all font-mono">
              {secret.otpauthUri}
            </code>
          </details>
          <form onSubmit={confirm} className="flex flex-col gap-3 sm:flex-row sm:items-end" noValidate>
            <div className="flex-1">
              <PartnerField label={t('Code')} error={codeError}>
                {(props) => (
                  <Input {...props} inputMode="numeric" autoComplete="one-time-code" maxLength={8} dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} />
                )}
              </PartnerField>
            </div>
            <Button type="submit" loading={busy}>
              {t('Turn on')}
            </Button>
          </form>
        </Card>
      ) : (
        <Card padded className="flex flex-col gap-3">
          <CardHeader icon="KeyRound" title={t('Set up two-step verification')} />
          <p className="m-0 text-sm text-muted">
            {t('You need an authenticator app on your phone. It takes about a minute.')}
          </p>
          <div>
            <Button loading={busy} onClick={() => void start()}>
              {t('Start')}
            </Button>
          </div>
        </Card>
      )}
    </div>
  )
}
