import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Bilingual } from '@/components/ui/Bilingual'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Input } from '@/components/ui/Input'
import { Toggle } from '@/components/ui/Toggle'
import { EmptyState, ErrorState, Loading, PermissionDenied, ReadOnlyNotice } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { OrganizationProfileSection } from './OrganizationProfile'
/* ── V5-01: business registration and verification states ── */
import { BusinessRegistrationSection } from './BusinessRegistration'
/* ── end V5-01 ── */
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  orgSettingsApi,
  organizationApi,
  subscriptionApi,
  type EffectiveOrgSettings,
  type OrgSettingsAdmin,
  type OrgSettingsRow,
  type OrgSettingsValues,
  type OrgTaxProfile,
  type SettingSource,
  type SubscriptionOverview,
} from '@/data/repository'
import {
  FieldError,
  ORG_SETTINGS_ADMIN_KEY,
  ORG_SETTINGS_EFFECTIVE_KEY,
  ORG_SETTINGS_KEY,
  ORG_TAX_PROFILE_KEY,
  RecordedNotice,
  SettingsSection,
  SourceBadge,
  classifySaveError,
  isForbidden,
  isOrgWideScope,
  type SaveOutcome,
} from './org-settings-shared'

/** The settings hub: where each part of workshop configuration lives. Each
 *  link is shown only to a role that can open its screen, so the hub never
 *  offers a door that answers "no access". */
const SETTINGS_LINKS: readonly { screen: string; route: string; icon: string; en: string; ar: string }[] = [
  { screen: 'Branches', route: '/branches', icon: 'MapPin', en: 'Branches', ar: 'الفروع' },
  { screen: 'RolesPermissions', route: '/roles-permissions', icon: 'ShieldCheck', en: 'Roles & Permissions', ar: 'الأدوار والصلاحيات' },
  { screen: 'Templates', route: '/templates', icon: 'FileText', en: 'Templates', ar: 'القوالب' },
  { screen: 'ZATCA-Settings', route: '/zatca-settings', icon: 'Receipt', en: 'ZATCA settings', ar: 'إعدادات هيئة الزكاة' },
  { screen: 'SystemIntegrations', route: '/system-integrations', icon: 'Plug', en: 'Integrations', ar: 'التكاملات' },
  { screen: 'Subscription', route: '/subscription', icon: 'CreditCard', en: 'Subscription', ar: 'الاشتراك' },
  { screen: 'AuditLog', route: '/audit-log', icon: 'ScrollText', en: 'Audit log', ar: 'سجل التغييرات' },
  { screen: 'Notification-Settings', route: '/notification-settings', icon: 'Bell', en: 'Notification settings', ar: 'إعدادات الإشعارات' },
  { screen: 'System-Status', route: '/system-status', icon: 'Activity', en: 'System status', ar: 'حالة النظام' },
]

type GeneralField = 'contactPhone' | 'notifyEmail' | 'notifySms'

/** The general form: contact phone and the two notification toggles, for
 *  whichever row the caller writes — the org defaults for an org-wide role, or
 *  their own branch's override for a branch-scoped one. `inherited` is the org
 *  row a branch falls back to (null for the org form itself).
 *
 *  Keyed on the row's id and version by the screen, so a reload after a save
 *  or a 409 resets the draft to what the server now holds. Only changed fields
 *  are sent: a whole-form PATCH would overwrite a field someone else changed
 *  that this form never touched. */
function GeneralForm({
  row,
  inherited,
  canEdit,
  onSave,
}: {
  row: OrgSettingsRow | null
  inherited: OrgSettingsRow | null
  canEdit: boolean
  onSave: (patch: Partial<OrgSettingsValues>, version: number | undefined) => Promise<SaveOutcome>
}) {
  const { t } = usePreferences()
  const [phone, setPhone] = useState(row?.contactPhone ?? '')
  const [notifyEmail, setNotifyEmail] = useState<boolean | null>(row?.notifyEmail ?? null)
  const [notifySms, setNotifySms] = useState<boolean | null>(row?.notifySms ?? null)
  const [tolerance, setTolerance] = useState(
    row?.odometerRollbackToleranceKm == null ? '' : String(row.odometerRollbackToleranceKm)
  )
  const [saving, setSaving] = useState(false)
  const [fieldError, setFieldError] = useState<{ field: string; message: string } | null>(null)

  const patch: Partial<OrgSettingsValues> = {}
  if (phone.trim() !== (row?.contactPhone ?? '')) patch.contactPhone = phone.trim() || null
  if (notifyEmail !== (row?.notifyEmail ?? null)) patch.notifyEmail = notifyEmail
  if (notifySms !== (row?.notifySms ?? null)) patch.notifySms = notifySms
  /* The tolerance belongs to the organization, not to a branch's override. */
  const toleranceBefore = row?.odometerRollbackToleranceKm == null ? '' : String(row.odometerRollbackToleranceKm)
  const toleranceInvalid = tolerance.trim() !== '' && !/^\d{1,7}$/.test(tolerance.trim())
  if (!inherited && !toleranceInvalid && tolerance.trim() !== toleranceBefore) {
    patch.odometerRollbackToleranceKm = tolerance.trim() === '' ? null : Number(tolerance.trim())
  }
  const dirty = Object.keys(patch).length > 0

  const source = (field: GeneralField): SettingSource => {
    const own = field === 'contactPhone' ? phone.trim() || null : field === 'notifyEmail' ? notifyEmail : notifySms
    if (own !== null) return inherited ? 'branch' : 'org'
    return inherited && inherited[field] !== null ? 'org' : 'unset'
  }
  const shown = (value: boolean | null, field: 'notifyEmail' | 'notifySms') => value ?? inherited?.[field] ?? false

  const save = async () => {
    setSaving(true)
    setFieldError(null)
    const outcome = await onSave(patch, row?._version)
    if (typeof outcome === 'object') setFieldError(outcome)
    setSaving(false)
  }

  const phoneError = fieldError?.field === 'contactPhone' ? fieldError.message : null
  const toggles = [
    { field: 'notifyEmail' as const, label: t('Email notifications'), value: notifyEmail, set: setNotifyEmail },
    { field: 'notifySms' as const, label: t('SMS notifications'), value: notifySms, set: setNotifySms },
  ]

  return (
    <>
      <SettingsSection icon="Phone" title={t('Contact phone')}>
        <div className="mb-1 flex items-center justify-between gap-2">
          <label htmlFor="settings-contact-phone" className="text-[12px] font-medium text-body">
            {t('Workshop phone number')}
          </label>
          <SourceBadge source={source('contactPhone')} />
        </div>
        <Input
          id="settings-contact-phone"
          dir="ltr"
          type="tel"
          inputSize="md"
          value={phone}
          placeholder={inherited?.contactPhone ?? ''}
          onChange={(e) => setPhone(e.target.value)}
          disabled={!canEdit}
          invalid={phoneError !== null}
          aria-describedby={phoneError ? 'settings-contact-phone-error' : undefined}
        />
        <FieldError id="settings-contact-phone-error" message={phoneError} />
      </SettingsSection>

      {inherited ? null : (
        <SettingsSection icon="Gauge" title={t('Odometer rollback tolerance')}>
          <label htmlFor="settings-odometer-tolerance" className="mb-1 block text-[12px] font-medium text-body">
            {t('Allowed drop below the highest earlier reading (km)')}
          </label>
          <Input
            id="settings-odometer-tolerance"
            dir="ltr"
            inputMode="numeric"
            inputSize="md"
            value={tolerance}
            placeholder="0"
            onChange={(e) => setTolerance(e.target.value)}
            disabled={!canEdit}
            invalid={toleranceInvalid || fieldError?.field === 'odometerRollbackToleranceKm'}
          />
          <FieldError
            id="settings-odometer-tolerance-error"
            message={
              toleranceInvalid
                ? t('Enter a whole number of kilometres.')
                : fieldError?.field === 'odometerRollbackToleranceKm'
                  ? fieldError.message
                  : null
            }
          />
          <p className="m-0 mt-2 text-[12px] text-muted">
            {t('A lower reading beyond this needs a supervisor override with a reason. Blank means any drop needs one.')}
          </p>
        </SettingsSection>
      )}

      <SettingsSection icon="Bell" title={t('Notification preferences')}>
        <div className="grid gap-3">
          {toggles.map(({ field, label, value, set }) => (
            <div
              key={field}
              className="flex items-center justify-between gap-3 border-b border-border/50 pb-3 last:border-0 last:pb-0"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-heading">{label}</span>
                <SourceBadge source={source(field)} />
              </div>
              <Toggle
                label={label}
                on={shown(value, field)}
                disabled={!canEdit}
                onToggle={() => set(!shown(value, field))}
              />
            </div>
          ))}
        </div>
        <RecordedNotice />
      </SettingsSection>

      {canEdit ? (
        <div className="flex justify-end">
          <Button onClick={() => void save()} disabled={!dirty || saving}>
            <Icon name="Save" size={15} />
            {saving ? t('Saving…') : t('Save Changes')}
          </Button>
        </div>
      ) : null}
    </>
  )
}

/** General settings (BLK-013, pack P).
 *
 *  This screen was MOCK_ONLY (BLK-004) — a literal workshop name, a fake phone
 *  number, toggles backed by nothing and a fabricated "Current Plan: PRO" —
 *  and then an honest gap naming `workshopSettings`. It now reads and writes
 *  `org_settings` through `orgSettingsApi` (`routes/org-settings.ts`):
 *
 *  - **Workshop profile.** The name is `organizations.name` via
 *    `organizationApi`, read-only here: it is the seller identity stamped on
 *    every invoice and changes under organization administration, not a
 *    preference. The contact phone is a setting and is editable.
 *  - **Notification preferences.** Email and SMS toggles, recorded but not yet
 *    read by the messaging transport — the screen says so (D3).
 *  - **Plan.** `organizations.plan` via `subscriptionApi`, read-only, linking
 *    to the Subscription screen that owns plan changes.
 *
 *  An org-wide role (owner, superadmin, test) edits the organization defaults.
 *  A branch-scoped role holding `settings:e` (manager) edits only its own
 *  branch's override, with each value marked as its own or inherited; the
 *  server enforces the same split. Without `settings:e` the form is
 *  read-only. With no API the screen keeps the honest gap below — nothing
 *  invented in its place. */
export function Settings() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const { can, canScreen, roleMeta } = useSession()
  const canEdit = can('settings', 'e')
  const orgWide = isOrgWideScope(roleMeta.scope)

  const admin = useQuery<OrgSettingsAdmin>({
    queryKey: ORG_SETTINGS_ADMIN_KEY,
    queryFn: () => orgSettingsApi!.admin(),
    enabled: orgSettingsApi !== null,
  })
  /* A branch-scoped role needs to know which branch it is: the server's
   * effective read answers with the branch it resolved for the caller. */
  const effective = useQuery<EffectiveOrgSettings>({
    queryKey: ORG_SETTINGS_EFFECTIVE_KEY,
    queryFn: () => orgSettingsApi!.effective(),
    enabled: orgSettingsApi !== null && !orgWide,
  })
  const profile = useQuery<OrgTaxProfile>({
    queryKey: ORG_TAX_PROFILE_KEY,
    queryFn: () => organizationApi!.taxProfile(),
    enabled: organizationApi !== null,
  })
  const plan = useQuery<SubscriptionOverview>({
    queryKey: ['subscription'],
    queryFn: () => subscriptionApi!.overview(),
    enabled: subscriptionApi !== null,
  })

  const branchId = orgWide ? null : (effective.data?.branchId ?? null)

  const onSave = async (patch: Partial<OrgSettingsValues>, version: number | undefined): Promise<SaveOutcome> => {
    try {
      if (branchId === null) await orgSettingsApi!.saveOrg(patch, version)
      else await orgSettingsApi!.saveBranch(branchId, patch, version)
      toast.show({ title: t('Settings saved') })
      await client.invalidateQueries({ queryKey: ORG_SETTINGS_KEY })
      return 'ok'
    } catch (cause) {
      const failure = classifySaveError(cause)
      if (failure.kind === 'conflict') {
        toast.show({ title: t('Settings changed since you loaded them — reloaded'), error: true })
        await client.invalidateQueries({ queryKey: ORG_SETTINGS_KEY })
        return 'failed'
      }
      if (failure.kind === 'field') return { field: failure.field, message: failure.message }
      toast.show({ title: t('Could not save settings'), description: failure.message, error: true })
      return 'failed'
    }
  }

  const header = isMobile ? (
    <MobilePageHeader icon="Settings" title={t('Settings')} />
  ) : (
    <PageHeader title="Settings" titleEn="Settings" subtitle="Workshop profile, access, documents and system" />
  )
  const sections = SETTINGS_LINKS.filter((link) => canScreen(link.screen))
  const frame = (children: ReactNode) => (
    <div className="flex min-w-0 flex-col gap-6">
      {header}
      {sections.length > 0 ? (
        <nav aria-label={t('Settings sections')} className="grid grid-cols-1 gap-3 sm:grid-cols-2 desktop:grid-cols-3">
          {sections.map((link) => (
            <Link
              key={link.route}
              to={link.route}
              className="flex min-h-[72px] items-center gap-3 rounded-lg border border-border bg-card p-4 no-underline transition-colors hover:border-salis-blue hover:no-underline motion-reduce:transition-none"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-tint text-blue-ink">
                <Icon name={link.icon} size={20} aria-hidden />
              </span>
              <Bilingual en={link.en} ar={link.ar} className="text-heading" />
            </Link>
          ))}
        </nav>
      ) : null}
      {children}
    </div>
  )

  if (orgSettingsApi === null) {
    return frame(
      <Card className="p-6">
        <EmptyState
          icon="Settings"
          title={t('Settings needs the API')}
          description={t(
            'This build has no API configured, so the workshop profile, notification preferences and plan cannot be read or saved. Set VITE_API_URL to manage settings. Nothing is shown here rather than invented settings.',
          )}
        />
        <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
          <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
          {t('Served by the API at:')}{' '}
          <span dir="ltr" translate="no" className="font-mono text-body">org-settings</span>
        </p>
      </Card>,
    )
  }

  if (admin.isLoading || (!orgWide && effective.isLoading)) {
    return frame(
      <Card className="p-6">
        <Loading label={t('Reading settings…')} />
      </Card>,
    )
  }

  const failed = admin.error ?? (orgWide ? null : effective.error)
  if (failed || !admin.data) {
    return frame(
      <Card className="p-6">
        {isForbidden(failed) ? (
          <PermissionDenied />
        ) : (
          <ErrorState
            title={t('Could not read settings')}
            description={failed instanceof Error ? failed.message : undefined}
            onRetry={() => void client.invalidateQueries({ queryKey: ORG_SETTINGS_KEY })}
          />
        )}
      </Card>,
    )
  }

  const orgRow = admin.data.org
  const row = branchId === null ? orgRow : (admin.data.branches.find((b) => b.branchId === branchId) ?? null)
  /* A branch-scoped role with no branch on its token has no row it may write. */
  const writable = canEdit && (orgWide || branchId !== null)

  return frame(
    <>
      {!writable ? (
        <ReadOnlyNotice message={t('Read-only — your role can view these settings but not change them.')} />
      ) : null}
      {!orgWide && writable ? (
        <p className="flex items-start gap-1.5 text-[12px] text-muted">
          <Icon name="Info" size={13} className="mt-0.5 flex-shrink-0 text-salis-blue" />
          <span>{t('You are editing your branch. Organization-wide settings are changed by an owner.')}</span>
        </p>
      ) : null}
      {row === null && orgRow === null ? (
        <p className="flex items-start gap-1.5 rounded border border-border bg-inset px-3 py-2 text-[12px] text-body">
          <Icon name="Info" size={13} className="mt-0.5 flex-shrink-0 text-salis-blue" />
          <span>{t('No settings recorded yet. Fields show Not set until saved.')}</span>
        </p>
      ) : null}

      <SettingsSection icon="Building" title={t('Workshop profile')}>
        <div className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-body">{t('Workshop name')}</span>
          {organizationApi === null || profile.isError ? (
            <span className="text-sm text-muted">{t('Not available')}</span>
          ) : profile.isLoading ? (
            <Loading label={t('Reading organization details…')} />
          ) : (
            <span className="text-sm font-semibold text-heading">
              {language === 'ar' && profile.data?.nameAr ? profile.data.nameAr : profile.data?.name}
            </span>
          )}
          <span className="text-[11px] text-muted">{t('Changed under organization administration')}</span>
        </div>
        {plan.data ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3">
            <span className="text-sm text-body">
              {t('Current plan')}:{' '}
              <span dir="ltr" className="font-semibold text-heading">
                {plan.data.plan}
              </span>
            </span>
            <Link to="/subscription" className="text-[13px] font-medium text-salis-blue hover:underline">
              {t('Manage subscription')}
            </Link>
          </div>
        ) : null}
      </SettingsSection>

      <GeneralForm
        key={`${row?._id ?? 'new'}:${row?._version ?? 0}`}
        row={row}
        inherited={branchId === null ? null : orgRow}
        canEdit={writable}
        onSave={onSave}
      />

      <OrganizationProfileSection />

      {/* V5-01: the legal identity behind the profile above — activities,
          licences, the authorized representative, and the six verification
          states, which only the platform may decide. */}
      <BusinessRegistrationSection />
    </>,
  )
}
