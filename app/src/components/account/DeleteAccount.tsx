import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** Delete my account (App Store Guideline 5.1.1(v), Google Play's
 *  account-deletion policy) — `POST /auth/delete-account`.
 *
 *  Two steps on purpose: the first press only explains what happens and asks
 *  for the password; nothing is deleted until the second. The copy says what
 *  goes (sign-in, devices, name, email) *and* what the workshop keeps, because
 *  a customer who expects their invoices to vanish and then sees them on a
 *  later visit has been misled.
 *
 *  Shared by the staff profile and the customer app's profile, so both say the
 *  same thing; `customer` adds what only a customer account has. On a demo build there is no account, and the section says that
 *  instead of offering a button that cannot work. The destructive emphasis is
 *  the brand orange: the palette has no red. */
export function DeleteAccountSection({ compact = false, customer = false }: { compact?: boolean; customer?: boolean }) {
  const { t } = usePreferences()
  const { live, deleteAccount } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function confirm() {
    if (!password) {
      setError(t('Required'))
      return
    }
    setBusy(true)
    const result = await deleteAccount(password)
    setBusy(false)
    if (!result.ok) {
      const message =
        result.reason === 'password'
          ? t('That password is incorrect.')
          : result.reason === 'last_owner'
            ? t('You are the only owner of this workshop. Make another user an owner before deleting your account.')
            : t(result.message)
      if (result.reason === 'password') setError(message)
      toast.show({ title: t('Your account was not deleted'), description: message, error: true })
      return
    }
    toast.show({ title: t('Account deleted'), description: t('You have been signed out on every device.') })
    navigate('/login', { replace: true })
  }

  return (
    <Card className={compact ? 'rounded-2xl p-4' : 'rounded-2xl p-6'}>
      <section aria-labelledby="delete-account-title">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[10px] bg-tint-orange text-salis-orange">
            <Icon name="UserMinus" size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="delete-account-title" className="text-base font-bold text-heading">
              {t('Delete account')}
            </h2>
            <p className="mt-1 text-pretty text-xs leading-[1.6] text-muted">
              {customer
                ? t(
                    'Deleting your account signs you out on every device, stops notifications, and erases your name, email, mobile number, password, PIN and trusted devices from it. It cannot be undone.'
                  )
                : t(
                    'Deleting your account signs you out on every device, stops notifications, and erases your name, email and password from it. It cannot be undone.'
                  )}
            </p>
            <p className="mt-1 text-pretty text-xs leading-[1.6] text-muted">
              {t(
                'Your workshop keeps the records it must keep, such as invoices and your service history. To have those removed, ask your workshop.'
              )}
            </p>
          </div>
        </div>

        {!live ? (
          <p className="mt-3 text-xs text-muted">{t('This demo has no account to delete.')}</p>
        ) : !open ? (
          <Button variant="outline" className="mt-4 border-salis-orange text-salis-orange" onClick={() => setOpen(true)}>
            {t('Delete my account')}
          </Button>
        ) : (
          <div className="mt-4 flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="delete-account-password" className="font-action text-xs font-medium text-body">
                {t('Enter your password to confirm')}
              </label>
              <Input
                id="delete-account-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  setError(null)
                }}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'delete-account-error' : undefined}
              />
              {error ? (
                <span id="delete-account-error" className="text-[11px] text-salis-orange">
                  {error}
                </span>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                className="bg-salis-orange shadow-none hover:bg-salis-orange-hover hover:shadow-none"
                onClick={() => void confirm()}
                disabled={busy}
              >
                {t('Permanently delete my account')}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setOpen(false)
                  setPassword('')
                  setError(null)
                }}
                disabled={busy}
              >
                {t('Cancel')}
              </Button>
            </div>
          </div>
        )}
      </section>
    </Card>
  )
}
