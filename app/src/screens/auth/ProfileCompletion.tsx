import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { AuthLayout } from '@/components/shell/AuthLayout'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { destinationFor } from '@/data/rbac'
import { useIsMobile } from '@/lib/useMediaQuery'

interface FieldErrors { name?: string }

export function validateProfile(values: { name: string }): FieldErrors {
  const errors: FieldErrors = {}
  if (!values.name.trim()) errors.name = 'Please enter your name.'
  return errors
}

/** Complete your profile after signup — the display name.
 *
 *  The one field an account may edit about itself is its name, through
 *  `PATCH /auth/me` (`useSession().updateProfile`), and that is the one field
 *  this screen asks for. The phone number it used to collect has no column on
 *  `users`: a staff account's contact details are the administrator's to keep
 *  (Users & Teams), and a customer's phone lives on the `customers` row the
 *  garage holds. Asking for it here and saving nothing would have been the
 *  fake completion this repository's gates exist to catch, so the field is
 *  gone and the sentence under the heading says what *is* saved.
 *
 *  Prefilled from the session so a person who registered with their name
 *  already filled in has nothing to retype; saving lands on the role's own
 *  first screen, the same destination sign-in uses. */
export function ProfileCompletion() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const navigate = useNavigate()
  const { role, userName, user, live, updateProfile } = useSession()
  const [name, setName] = useState('')
  /* Set the moment the person types. The prefill below is programmatic and
   * must never count as their input: a nonempty-field test would let the
   * first prefill lock out the later, correct one. */
  const [dirty, setDirty] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [busy, setBusy] = useState(false)

  /* Live mode: the account's name arrives after the first render, while the
   * stored refresh token is still being exchanged, and until it does
   * `userName` is only the role's label. So the prefill waits for the real
   * user row and follows it until the person has typed. Demo mode has no
   * account to save to, so the persona's name is the only name there is. */
  useEffect(() => {
    if (dirty) return
    if (live) {
      if (user?.name) setName(user.name)
      return
    }
    setName(userName)
  }, [dirty, live, user?.name, userName])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found = validateProfile({ name })
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setBusy(true)
    try {
      const result = await updateProfile(name.trim())
      if (!result.ok) {
        toast.show({ title: t('Not saved'), description: t(result.message), error: true })
        return
      }
      toast.show({ title: t('Profile updated') })
      navigate(destinationFor(role), { replace: true })
    } finally {
      setBusy(false)
    }
  }

  /** First letter of the name, or a fallback icon. */
  const initial = name.trim() ? name.trim()[0].toUpperCase() : null

  return (
    <AuthLayout className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[440px]'}>
      <div className={`rounded-2xl border border-border bg-card shadow-lg ${isMobile ? 'p-4' : 'p-6'}`}>
        {/* Avatar */}
        <div className="mb-4 flex flex-col items-center gap-2">
          <span className={`flex items-center justify-center rounded-full bg-salis-gradient font-bold text-white ${isMobile ? 'h-14 w-14 text-[18px]' : 'h-16 w-16 text-[22px]'}`}>
            {initial ?? <Icon name="User" size={isMobile ? 20 : 24} />}
          </span>
          <h2 className={`font-display font-bold text-heading ${isMobile ? 'text-base' : 'text-lg'}`}>
            {t('Complete Your Profile')}
          </h2>
          <p className="text-center text-[13px] text-muted">
            {t('Your display name is the one detail you set yourself. Contact details are kept by your organization.')}
          </p>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="pc-name"
              className="font-action text-xs font-medium tracking-[.025em] text-heading"
            >
              {t('Full Name')}
            </label>
            <Input
              id="pc-name"
              autoComplete="name"
              placeholder={t('Full Name')}
              value={name}
              onChange={(e) => {
                setDirty(true)
                setName(e.target.value)
              }}
              icon={<Icon name="User" size={20} />}
              invalid={!!errors.name}
              aria-describedby={errors.name ? 'pc-name-error' : undefined}
            />
            {errors.name && <p id="pc-name-error" className="text-xs text-salis-orange-ink">{t(errors.name)}</p>}
          </div>

          {!live && (
            <p className="flex items-start gap-2 rounded-lg border border-border bg-inset px-3 py-2 text-[12px] leading-[1.6] text-muted">
              <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0 text-salis-blue" aria-hidden />
              {t('This build has no API configured, so the name cannot be saved to an account.')}
            </p>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {t('Save and continue')}
          </Button>
        </form>
      </div>
    </AuthLayout>
  )
}
