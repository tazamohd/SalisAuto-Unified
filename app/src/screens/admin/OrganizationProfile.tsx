import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { isCrNumber, isVatNumber, normalizeCrNumber, normalizeVatNumber } from '@contract/primitives'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { organizationProfile, type OrgTaxProfile } from '@/data/repository'
import { errorMessage } from './admin-shared'

/** The organization's legal profile — name, Arabic name, VAT and CR numbers —
 *  recorded through `PATCH /organization` (BLK-013 wave 2, pack AH), mounted
 *  on Settings under the workshop settings.
 *
 *  The VAT number is the seller identity every invoice and ZATCA QR carries;
 *  while it is not recorded, issuing an invoice is refused, and this says so.
 *  Only a role holding `admin:e` (the owner) sees the form: a branch manager
 *  can open Settings but must not change the number every branch prints. The
 *  VAT rate is shown read-only: it is deployment configuration, the same value
 *  the invoice pricing rule applies. Renders nothing without the live API. */
export function OrganizationProfileSection() {
  const { t } = usePreferences()
  const { can } = useSession()
  const profile = useQuery<OrgTaxProfile>({
    queryKey: ['organization'],
    queryFn: () => organizationProfile!.profile(),
    enabled: organizationProfile !== null,
  })
  if (organizationProfile === null) return null
  if (profile.isLoading) {
    return <Card className="p-6"><Loading label={t('Reading the organization profile…')} /></Card>
  }
  if (profile.error || !profile.data) {
    return <Card className="p-6"><ErrorState title={t('Could not read the organization profile')} description={errorMessage(profile.error)} onRetry={() => void profile.refetch()} /></Card>
  }
  return <ProfileCard key={profile.data.name + (profile.data.vatNumber ?? '')} profile={profile.data} canEdit={can('admin', 'e')} />
}

function ProfileCard({ profile, canEdit }: { profile: OrgTaxProfile; canEdit: boolean }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [name, setName] = useState(profile.name)
  const [nameAr, setNameAr] = useState(profile.nameAr ?? '')
  const [vat, setVat] = useState(profile.vatNumber ?? '')
  const [cr, setCr] = useState(profile.crNumber ?? '')
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const vatValid = vat.trim() === '' || isVatNumber(vat)
  const crValid = cr.trim() === '' || isCrNumber(cr)

  const save = async () => {
    if (!organizationProfile || !name.trim() || !vatValid || !crValid) return
    setSaving(true)
    setProblem(null)
    try {
      await organizationProfile.saveProfile({
        name: name.trim(),
        nameAr: nameAr.trim() || null,
        vatNumber: normalizeVatNumber(vat),
        crNumber: normalizeCrNumber(cr),
      })
      await client.invalidateQueries({ queryKey: ['organization'] })
      /* The e-invoicing onboarding reads these numbers through GET /zatca/status. */
      await client.invalidateQueries({ queryKey: ['zatca', 'status'] })
      toast.show({ title: t('Organization profile saved') })
    } catch (cause) {
      setProblem(errorMessage(cause))
      toast.show({ title: t('Could not save the organization profile'), description: errorMessage(cause), error: true })
    } finally {
      setSaving(false)
    }
  }

  const vatBanner = profile.vatNumber ? null : (
    <p className="m-0 flex items-start gap-2 rounded-lg border border-salis-orange/40 bg-tint-orange px-3 py-2 text-[12.5px] text-heading">
      <Icon name="AlertTriangle" size={14} className="mt-0.5 flex-shrink-0 text-salis-orange" />
      {t('No VAT registration number is recorded, so invoices cannot be issued until one is.')}
    </p>
  )

  return (
    <Card className="flex flex-col gap-4 p-5">
      <h2 className="m-0 flex items-center gap-2 text-sm font-semibold text-heading">
        <Icon name="Building2" size={16} className="text-salis-blue" /> {t('Organization profile')}
      </h2>
      {vatBanner}
      {canEdit ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-[12px] font-medium text-muted">
            {t('Organization name')}
            <Input value={name} onChange={(e) => setName(e.target.value)} inputSize="sm" maxLength={200} />
          </label>
          <label className="flex flex-col gap-1 text-[12px] font-medium text-muted">
            {t('Organization name (Arabic)')}
            <Input value={nameAr} onChange={(e) => setNameAr(e.target.value)} inputSize="sm" dir="rtl" maxLength={200} />
          </label>
          <label className="flex flex-col gap-1 text-[12px] font-medium text-muted">
            {t('Organization VAT registration number')}
            <Input value={vat} onChange={(e) => setVat(e.target.value)} inputSize="sm" dir="ltr" invalid={!vatValid} maxLength={15} />
            {!vatValid ? <span className="text-salis-orange">{t('15 digits, starting and ending with 3.')}</span> : null}
          </label>
          <label className="flex flex-col gap-1 text-[12px] font-medium text-muted">
            {t('Organization commercial registration number')}
            <Input value={cr} onChange={(e) => setCr(e.target.value)} inputSize="sm" dir="ltr" invalid={!crValid} maxLength={10} />
            {!crValid ? <span className="text-salis-orange">{t('10 digits.')}</span> : null}
          </label>
          <div className="flex items-center gap-3 sm:col-span-2">
            <Button onClick={() => void save()} disabled={saving || !name.trim() || !vatValid || !crValid}>
              {saving ? <Loading inline label={t('Saving…')} /> : t('Save profile')}
            </Button>
            {problem ? <span role="alert" className="text-[12px] text-salis-orange">{problem}</span> : null}
          </div>
        </div>
      ) : (
        <dl className="m-0 grid gap-2 text-[13px] sm:grid-cols-2">
          <ProfileField label={t('Organization name')} value={profile.name} />
          <ProfileField label={t('Organization name (Arabic)')} value={profile.nameAr} />
          <ProfileField label={t('Organization VAT registration number')} value={profile.vatNumber} mono />
          <ProfileField label={t('Organization commercial registration number')} value={profile.crNumber} mono />
        </dl>
      )}
      <p className="m-0 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3 text-[12.5px] text-muted">
        <span>{t('VAT rate')}:</span>
        <strong dir="ltr" className="text-heading">{(profile.vatRateBps / 100).toFixed(2)}%</strong>
        <span>· {t('set by the deployment and applied to every invoice; not editable here')}</span>
      </p>
    </Card>
  )
}

function ProfileField({ label, value, mono }: { label: string; value: string | null; mono?: boolean }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className={`m-0 ${mono ? 'font-mono' : ''} text-heading`} dir={mono ? 'ltr' : undefined}>
        {value ?? <span className="text-muted">{t('Not recorded')}</span>}
      </dd>
    </div>
  )
}
