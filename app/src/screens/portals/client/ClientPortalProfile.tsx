import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Toggle } from '@/components/ui/Toggle'
import { EmptyState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { portalApi, type CustomerPortalProfile, type PortalProfilePatch } from '@/data/repository'
import { LiveOnlyNotice, PortalLoadError, PortalPage, writeErrorMessage } from '../portal-live'
import { SigningSecurityCard } from './SigningSecurityCard'

/* Client Portal — My Profile (BLK-013 wave 2, pack AE).
 *
 * Until now the screen showed the session's name and email and an honest gap
 * for everything else. It now reads `GET /portal/customer/profile`: the
 * customer record the login *is* (name, phone, email — the `customers` row
 * `r_self` leaves visible, never one chosen by the browser) and the customer's
 * own contact preferences. The customer may change exactly what is theirs to
 * change — their phone, their language, the channels the workshop may use —
 * through `PATCH /portal/customer/profile`. Name changes stay with
 * `PATCH /auth/me`; the email is the sign-in identity.
 *
 * Membership tier, loyalty points, visit count and national ID are still not
 * shown: nothing records them, and a tier invented here would be a fabrication. */
export function ClientPortalProfile() {
  const { t } = usePreferences()
  const { userName } = useSession()
  const isMobile = useIsMobile()
  const client = useQueryClient()

  const profile = useQuery<CustomerPortalProfile>({
    queryKey: ['portal', 'customer', 'profile'],
    queryFn: () => portalApi!.customerProfile(),
    enabled: portalApi !== null,
  })

  const [phone, setPhone] = useState('')
  const [language, setLanguage] = useState<'' | 'ar' | 'en'>('')
  const [sms, setSms] = useState(false)
  const [email, setEmail] = useState(false)
  const [whatsapp, setWhatsapp] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    const data = profile.data
    if (!data) return
    setPhone(data.customer?.phone ?? '')
    setLanguage(data.prefs.preferredLanguage ?? '')
    setSms(data.prefs.notifySms)
    setEmail(data.prefs.notifyEmail)
    setWhatsapp(data.prefs.notifyWhatsapp)
  }, [profile.data])

  const save = useMutation({
    mutationFn: (patch: PortalProfilePatch) => portalApi!.updateCustomerProfile(patch),
    onSuccess: (data) => {
      client.setQueryData(['portal', 'customer', 'profile'], data)
      setSaved(true)
    },
  })

  if (portalApi === null) {
    return (
      <PortalPage icon="User" title={t('My Profile')} subtitle={t('Account details and preferences')}>
        <LiveOnlyNotice endpoint="portal/customer/profile" />
      </PortalPage>
    )
  }

  if (profile.isError) {
    return (
      <PortalPage icon="User" title={t('My Profile')} subtitle={t('Account details and preferences')}>
        <PortalLoadError error={profile.error} onRetry={() => void profile.refetch()} />
      </PortalPage>
    )
  }

  if (profile.isLoading || !profile.data) {
    return (
      <PortalPage icon="User" title={t('My Profile')} subtitle={t('Account details and preferences')}>
        <Loading />
      </PortalPage>
    )
  }

  const customer = profile.data.customer
  if (!customer) {
    return (
      <PortalPage icon="User" title={t('My Profile')} subtitle={t('Account details and preferences')}>
        <Card className="p-6">
          <EmptyState
            icon="UserMinus"
            title={t('This account is not linked to a customer record')}
            description={t('The workshop links your portal account to your customer record when it gives you access. Until then there is nothing of yours to show.')}
          />
        </Card>
      </PortalPage>
    )
  }

  const submit = () => {
    setSaved(false)
    const patch: PortalProfilePatch = {
      preferredLanguage: language === '' ? null : language,
      notifySms: sms,
      notifyEmail: email,
      notifyWhatsapp: whatsapp,
    }
    if (phone.trim() && phone.trim() !== customer.phone) patch.phone = phone.trim()
    save.mutate(patch)
  }

  const details = [
    { key: 'name', label: t('Full Name'), value: customer.name || userName, icon: 'User' },
    { key: 'email', label: t('Email'), value: customer.email ?? '—', icon: 'Mail' },
    { key: 'phone', label: t('Phone'), value: customer.phone, icon: 'Phone' },
  ]

  return (
    <PortalPage icon="User" title={t('My Profile')} subtitle={t('Account details and preferences')}>
      {/* A phone stacks the two cards a step tighter, and the save action spans
       * the form at the full touch height. */}
      <div className={isMobile ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 gap-6 lg:grid-cols-2'}>
        <Card className={isMobile ? 'p-4' : 'p-6'}>
          <div className="mb-4 flex items-center gap-2">
            <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden><Icon name="User" size={16} /></span>
            <h2 className="text-sm font-semibold text-heading">{t('Personal Information')}</h2>
          </div>
          <dl className="grid gap-4">
            {details.map((f) => (
              <div key={f.key} className="flex items-center justify-between gap-3 border-b border-border/50 pb-3 last:border-0 last:pb-0">
                <dt className="flex items-center gap-2 text-sm text-muted">
                  <Icon name={f.icon} size={14} className="text-muted" />
                  {f.label}
                </dt>
                <dd className="m-0 text-sm font-medium text-heading" dir={f.key === 'phone' ? 'ltr' : undefined}>{f.value}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card className={isMobile ? 'p-4' : 'p-6'}>
          <div className="mb-4 flex items-center gap-2">
            <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden><Icon name="SlidersHorizontal" size={16} /></span>
            <h2 className="text-sm font-semibold text-heading">{t('Contact preferences')}</h2>
          </div>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              submit()
            }}
          >
            <label className="grid gap-1.5 text-sm text-muted">
              {t('Phone')}
              <Input
                dir="ltr"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                aria-label={t('Phone')}
              />
            </label>
            <label className="grid gap-1.5 text-sm text-muted">
              {t('Preferred language')}
              <Select value={language} onChange={(event) => setLanguage(event.target.value as '' | 'ar' | 'en')} aria-label={t('Preferred language')}>
                <option value="">{t('Not stated')}</option>
                <option value="ar">{t('Arabic')}</option>
                <option value="en">{t('English')}</option>
              </Select>
            </label>
            <div className="grid gap-3">
              <p className="m-0 text-sm text-muted">{t('The workshop may contact me by')}</p>
              <div className="flex items-center justify-between gap-3 text-sm text-heading">
                <span>{t('SMS')}</span>
                <Toggle on={sms} onToggle={() => setSms((v) => !v)} label={t('SMS')} />
              </div>
              <div className="flex items-center justify-between gap-3 text-sm text-heading">
                <span>{t('Email')}</span>
                <Toggle on={email} onToggle={() => setEmail((v) => !v)} label={t('Email')} />
              </div>
              <div className="flex items-center justify-between gap-3 text-sm text-heading">
                <span>{t('WhatsApp')}</span>
                <Toggle on={whatsapp} onToggle={() => setWhatsapp((v) => !v)} label={t('WhatsApp')} />
              </div>
            </div>
            {save.isError ? (
              <p role="alert" className="m-0 text-[13px] text-salis-orange">
                {writeErrorMessage(save.error, t('Your changes could not be saved.'))}
              </p>
            ) : null}
            {saved && !save.isPending ? (
              <p role="status" className="m-0 text-[13px] text-salis-blue">{t('Your preferences were saved.')}</p>
            ) : null}
            <div className={isMobile ? 'flex' : 'flex justify-end'}>
              <Button type="submit" className={isMobile ? 'w-full' : undefined} disabled={save.isPending}>
                <Icon name="Save" size={15} />
                {t('Save changes')}
              </Button>
            </div>
          </form>
        </Card>
      </div>

      <SigningSecurityCard compact={isMobile} />
    </PortalPage>
  )
}
