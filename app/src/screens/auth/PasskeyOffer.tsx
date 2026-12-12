import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PasskeyEnrolForm } from './PasskeyEnrolForm'

/** The optional last step of customer sign-up: add a passkey so the next
 *  sign-in needs a fingerprint or face instead of a texted code. The account is
 *  already verified and signed in when this appears; skipping costs nothing and
 *  the same control lives in the customer's profile. Adding one takes a fresh
 *  code, then the device check; only the server's 201 marks it saved. */
export function PasskeyOffer({ onDone }: { onDone: () => void }) {
  const { t } = usePreferences()
  const [saved, setSaved] = useState(false)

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
      ) : (
        <PasskeyEnrolForm onSaved={() => setSaved(true)} />
      )}
      <Button variant={saved ? 'primary' : 'subtle'} size="lg" className="self-start" onClick={onDone}>
        {t(saved ? 'Continue' : 'Skip for now')}
      </Button>
    </div>
  )
}
