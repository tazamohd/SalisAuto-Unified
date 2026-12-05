import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { RepositoryError } from '@/data/repository'
import { isPasskeyUnavailable } from '@/lib/customerSigning'
import { enrolPasskey, PasskeyDeviceError } from '@/lib/passkeyEnrolment'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The optional last step of customer sign-up: add a passkey so the next
 *  sign-in needs a fingerprint or face instead of a texted code. The account is
 *  already verified and signed in when this appears; skipping costs nothing and
 *  the same control lives in the customer's profile. Nothing marks the passkey
 *  saved but the server's 201. */
export function PasskeyOffer({ onDone }: { onDone: () => void }) {
  const { t } = usePreferences()
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function add() {
    setBusy(true)
    setMessage(null)
    try {
      await enrolPasskey(t('This device'))
      setSaved(true)
    } catch (cause) {
      if (cause instanceof PasskeyDeviceError) {
        setMessage(
          cause.reason === 'unsupported'
            ? t('This browser or device cannot use a passkey.')
            : t('The passkey was not saved. You can try again, or skip this and add one later in your profile.'),
        )
      } else if (isPasskeyUnavailable(cause)) {
        setMessage(t('Passkeys are not available on this service. You can sign in with a code.'))
      } else {
        setMessage(cause instanceof RepositoryError ? cause.message : t('Something went wrong. Nothing was saved.'))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-start gap-2.5">
        <Icon name="Fingerprint" size={22} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        <div className="flex flex-col gap-1">
          <p className="m-0 text-sm font-semibold text-heading">{t('Skip the code next time')}</p>
          <p className="m-0 text-sm text-body">
            {t('Add a passkey and sign in with your fingerprint, face or device lock instead of waiting for a text.')}
          </p>
          <p className="m-0 text-xs text-muted">{t('This is optional. You can always sign in with a code.')}</p>
        </div>
      </div>
      {saved ? (
        <p role="status" className="m-0 flex items-center gap-2 rounded-lg bg-blue-tint p-2.5 text-sm font-semibold text-blue-ink">
          <Icon name="CheckCircle" size={16} />
          {t('Passkey saved')}
        </p>
      ) : null}
      {message ? (
        <p role="alert" className="m-0 text-sm text-orange-ink">
          {message}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2.5">
        {saved ? null : (
          <Button size="lg" onClick={() => void add()} disabled={busy}>
            <Icon name="Fingerprint" size={18} />
            {t(busy ? 'Waiting for your device...' : 'Add a passkey')}
          </Button>
        )}
        <Button variant={saved ? 'primary' : 'subtle'} size="lg" onClick={onDone} disabled={busy}>
          {t(saved ? 'Continue' : 'Skip for now')}
        </Button>
      </div>
    </div>
  )
}
