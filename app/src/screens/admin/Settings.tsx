import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection } from '@/data/useCollection'
import { organizationProfile, subscriptionApi, type OrgTaxProfile } from '@/data/repository'
import { Pill } from '../compliance/shared'
import { AdminPage, LiveOnlyNotice, errorMessage } from './admin-shared'

/** Settings — the organization's own profile (BLK-013 wave 2, pack AH).
 *
 *  Was MOCK_ONLY, then an honest GAP: a literal workshop name and phone,
 *  notification toggles with no state behind them and a duplicated "PRO"
 *  plan. What is real, and what this now shows:
 *
 *  - **The organization profile** — name, Arabic name, VAT and CR numbers —
 *    from `GET /organization`, recorded through `PATCH /organization`. The VAT
 *    number is the seller identity every invoice and ZATCA QR carries; while
 *    it is not recorded, issuing an invoice is refused, and this says so. Only
 *    a role holding `admin:e` (the owner) sees the form: a branch manager can
 *    open this screen but must not change the number every branch prints.
 *  - **The VAT rate**, read-only: it is deployment configuration, the same
 *    value the invoice pricing rule applies.
 *  - **The plan** the organization is on (`organizations.plan`), with the way
 *    to ask for a change (Subscription) — no invented billing figure.
 *  - **The branches** it actually has (`GET /branches`).
 *  - The organization's decisions (fiscal year, targets, time zones) are in
 *    Advanced Settings, one link away, rather than duplicated here.
 *
 *  Notification preferences are per-user and live in User Settings. */
export function Settings() {
  const isMobile = useIsMobile()
  const { t } = usePreferences()
  const { can } = useSession()
  const canEdit = can('admin', 'e')

  const profile = useQuery<OrgTaxProfile>({
    queryKey: ['organization'],
    queryFn: () => organizationProfile!.profile(),
    enabled: organizationProfile !== null,
  })
  const plan = useQuery({
    queryKey: ['subscription'],
    queryFn: () => subscriptionApi!.overview(),
    enabled: subscriptionApi !== null,
  })
  const branches = useCollection('branches')

  if (organizationProfile === null) {
    return (
      <AdminPage isMobile={isMobile} icon="Settings" title={t('Settings')} maxWidth="max-w-[860px]">
        <LiveOnlyNotice icon="Settings" title={t('The organization profile needs the live API')} source="GET /organization" />
      </AdminPage>
    )
  }

  return (
    <AdminPage isMobile={isMobile} icon="Settings" title={t('Settings')} subtitle={t('Your organization’s profile, plan and branches')} maxWidth="max-w-[860px]">
      {profile.isLoading ? (
        <Card className="p-6"><Loading label={t('Reading the organization profile…')} /></Card>
      ) : profile.error || !profile.data ? (
        <Card className="p-6"><ErrorState title={t('Could not read the organization profile')} description={errorMessage(profile.error)} onRetry={() => void profile.refetch()} /></Card>
      ) : (
        <ProfileCard profile={profile.data} canEdit={canEdit} />
      )}

      <Card className="flex flex-col gap-3 p-5">
        <h2 className="m-0 flex items-center gap-2 text-sm font-semibold text-heading">
          <Icon name="CreditCard" size={16} className="text-salis-blue" /> {t('Plan')}
        </h2>
        {plan.isLoading ? (
          <Loading inline label={t('Reading the plan…')} />
        ) : plan.error || !plan.data ? (
          <p className="m-0 text-[13px] text-muted">{t('The plan could not be read.')}</p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-base font-semibold capitalize text-heading">{plan.data.plan}</span>
            <Link to="/subscription" className="text-[13px] font-medium text-salis-blue hover:underline">
              {t('Request a plan change')}
            </Link>
          </div>
        )}
      </Card>

      <Card className="flex flex-col gap-3 p-5">
        <h2 className="m-0 flex items-center gap-2 text-sm font-semibold text-heading">
          <Icon name="Building2" size={16} className="text-salis-blue" /> {t('Branches')}
        </h2>
        {branches.isLoading ? (
          <Loading inline label={t('Reading branches…')} />
        ) : branches.isError ? (
          <ErrorState description={branches.error?.message} onRetry={() => void branches.refetch()} />
        ) : (branches.data ?? []).length === 0 ? (
          <EmptyState icon="Building2" title={t('No branches recorded')} />
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0">
            {(branches.data ?? []).map((branch) => (
              <li key={branch._id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2 text-[13px]">
                <span className="font-semibold text-heading">{branch.name}</span>
                {branch.city ? <span className="text-muted">{branch.city}</span> : null}
                {branch.isMain ? <Pill tone="blue">{t('Main branch')}</Pill> : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <p className="m-0 text-[13px] text-body">{t('Fiscal year, KPI targets, time zones and the other decisions the organization makes are in Advanced Settings.')}</p>
        <Link to="/advanced-settings" className="text-[13px] font-semibold text-salis-blue hover:underline">
          {t('Open Advanced Settings')}
        </Link>
      </Card>
    </AdminPage>
  )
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

  const vatValid = vat.trim() === '' || /^3\d{13}3$/.test(vat.trim())
  const crValid = cr.trim() === '' || /^\d{10}$/.test(cr.trim())

  const save = async () => {
    if (!organizationProfile || !name.trim() || !vatValid || !crValid) return
    setSaving(true)
    setProblem(null)
    try {
      await organizationProfile.saveProfile({
        name: name.trim(),
        nameAr: nameAr.trim() || null,
        vatNumber: vat.trim() || null,
        crNumber: cr.trim() || null,
      })
      await client.invalidateQueries({ queryKey: ['organization'] })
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
            {t('VAT registration number')}
            <Input value={vat} onChange={(e) => setVat(e.target.value)} inputSize="sm" dir="ltr" invalid={!vatValid} maxLength={15} />
            {!vatValid ? <span className="text-salis-orange">{t('15 digits, starting and ending with 3.')}</span> : null}
          </label>
          <label className="flex flex-col gap-1 text-[12px] font-medium text-muted">
            {t('Commercial registration number')}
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
          <ProfileField label={t('VAT registration number')} value={profile.vatNumber} mono />
          <ProfileField label={t('Commercial registration number')} value={profile.crNumber} mono />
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
