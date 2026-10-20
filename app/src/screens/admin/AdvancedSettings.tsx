import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { Toggle } from '@/components/ui/Toggle'
import { EmptyState, ErrorState, Loading, PermissionDenied, ReadOnlyNotice } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { OrgDecisionsSection } from './OrgDecisions'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection } from '@/data/useCollection'
import {
  orgSettingsApi,
  organizationApi,
  securityApi,
  type BusinessHoursDay,
  type DisplayPrefixDoc,
  type EffectiveOrgSettings,
  type OrgSettingsAdmin,
  type OrgSettingsRow,
  type OrgSettingsValues,
  type OrgTaxProfile,
  type SecuritySummary,
  type SettingSource,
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

const SECURITY_SUMMARY_KEY = ['security-summary'] as const

/** Saudi week order: Saturday first. `day` is `Date#getDay()` numbering. */
const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5] as const

const PREFIX_DOCS: readonly DisplayPrefixDoc[] = [
  'invoice',
  'receipt',
  'creditNote',
  'estimate',
  'jobCard',
  'purchaseOrder',
  'requisition',
]

/** A curated shortlist, Riyadh first. The server validates any IANA zone, so a
 *  value recorded outside this list is still shown and kept. */
const TIME_ZONES = ['Asia/Riyadh', 'Asia/Dubai', 'Asia/Kuwait', 'Asia/Bahrain', 'Asia/Qatar', 'Asia/Muscat', 'UTC']

type TextField = 'invoiceTerms' | 'invoiceTermsAr' | 'invoiceFooter' | 'invoiceFooterAr'

/** An editing base for a week nobody has recorded: every day closed with no
 *  hours. Not a default that is ever saved on its own — only what the editor
 *  starts from once someone changes a day. */
const blankWeek = (): BusinessHoursDay[] =>
  [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, closed: true, opensAt: null, closesAt: null }))

/** Sorted by `day`, so a server error on `businessHours.N.*` names day N. */
const sortWeek = (days: BusinessHoursDay[]) => [...days].sort((a, b) => a.day - b.day)

const cleanPrefixes = (value: Partial<Record<DisplayPrefixDoc, string>> | null | undefined) => {
  const out: Partial<Record<DisplayPrefixDoc, string>> = {}
  for (const doc of PREFIX_DOCS) {
    const v = value?.[doc]?.trim()
    if (v) out[doc] = v
  }
  return Object.keys(out).length ? out : null
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** One weekday row: Closed switch, opening and closing time. */
function HoursRow({
  label,
  day,
  onChange,
  disabled,
  error,
}: {
  label: string
  day: BusinessHoursDay
  onChange: (next: BusinessHoursDay) => void
  disabled: boolean
  error: string | null
}) {
  const { t } = usePreferences()
  const errorId = `hours-${day.day}-error`
  return (
    <div className="border-b border-border/50 py-2 last:border-0">
      <div className="flex flex-wrap items-center gap-3">
        <span className="w-24 text-sm font-medium text-heading">{label}</span>
        <span className="flex items-center gap-2 text-[12px] text-body">
          <Toggle
            label={`${t('Closed')} — ${label}`}
            on={day.closed}
            disabled={disabled}
            onToggle={() =>
              onChange(day.closed ? { ...day, closed: false } : { ...day, closed: true, opensAt: null, closesAt: null })
            }
          />
          {t('Closed')}
        </span>
        {!day.closed ? (
          <span className="flex items-center gap-2" dir="ltr">
            <Input
              type="time"
              inputSize="sm"
              className="w-[120px]"
              aria-label={`${t('Opens')} — ${label}`}
              value={day.opensAt ?? ''}
              disabled={disabled}
              invalid={error !== null}
              aria-describedby={error ? errorId : undefined}
              onChange={(e) => onChange({ ...day, opensAt: e.target.value || null })}
            />
            <span className="text-muted">–</span>
            <Input
              type="time"
              inputSize="sm"
              className="w-[120px]"
              aria-label={`${t('Closes')} — ${label}`}
              value={day.closesAt ?? ''}
              disabled={disabled}
              invalid={error !== null}
              aria-describedby={error ? errorId : undefined}
              onChange={(e) => onChange({ ...day, closesAt: e.target.value || null })}
            />
          </span>
        ) : null}
      </div>
      <FieldError id={errorId} message={error} />
    </div>
  )
}

/** The settings form for one scope — the organization defaults, or one
 *  branch's override. Keyed by the screen on scope, row id and version, so a
 *  scope switch, a save or a 409 reload starts the draft from what the server
 *  holds. Only changed fields are sent. */
function ScopeForm({
  scope,
  row,
  inherited,
  canEdit,
  onSave,
  onReset,
}: {
  scope: 'org' | 'branch'
  row: OrgSettingsRow | null
  /** The org row a branch inherits from; null for the org form. */
  inherited: OrgSettingsRow | null
  canEdit: boolean
  onSave: (patch: Partial<OrgSettingsValues>, version: number | undefined) => Promise<SaveOutcome>
  onReset: (() => void) | null
}) {
  const { t } = usePreferences()
  const [hours, setHours] = useState<BusinessHoursDay[] | null>(row?.businessHours ? sortWeek(row.businessHours) : null)
  const [phone, setPhone] = useState(row?.contactPhone ?? '')
  const [notifyEmail, setNotifyEmail] = useState<boolean | null>(row?.notifyEmail ?? null)
  const [notifySms, setNotifySms] = useState<boolean | null>(row?.notifySms ?? null)
  const [language, setLanguage] = useState(row?.defaultLanguage ?? '')
  const [calendar, setCalendar] = useState(row?.calendar ?? '')
  const [timezone, setTimezone] = useState(row?.timezone ?? '')
  const [texts, setTexts] = useState<Record<TextField, string>>({
    invoiceTerms: row?.invoiceTerms ?? '',
    invoiceTermsAr: row?.invoiceTermsAr ?? '',
    invoiceFooter: row?.invoiceFooter ?? '',
    invoiceFooterAr: row?.invoiceFooterAr ?? '',
  })
  const [prefixes, setPrefixes] = useState<Partial<Record<DisplayPrefixDoc, string>>>(row?.displayPrefixes ?? {})
  const [saving, setSaving] = useState(false)
  const [fieldError, setFieldError] = useState<{ field: string; message: string } | null>(null)

  const dayLabel: Record<number, string> = {
    6: t('Saturday'),
    0: t('Sunday'),
    1: t('Monday'),
    2: t('Tuesday'),
    3: t('Wednesday'),
    4: t('Thursday'),
    5: t('Friday'),
  }
  const prefixLabel: Record<DisplayPrefixDoc, string> = {
    invoice: t('Invoice'),
    receipt: t('Receipt'),
    creditNote: t('Credit note'),
    estimate: t('Estimate'),
    jobCard: t('Job card'),
    purchaseOrder: t('Purchase order'),
    requisition: t('Requisition'),
  }

  /* ── what changed ── */
  const patch: Partial<OrgSettingsValues> = {}
  if (!same(hours, row?.businessHours ? sortWeek(row.businessHours) : null)) patch.businessHours = hours
  if (scope === 'branch') {
    if (phone.trim() !== (row?.contactPhone ?? '')) patch.contactPhone = phone.trim() || null
    if (notifyEmail !== (row?.notifyEmail ?? null)) patch.notifyEmail = notifyEmail
    if (notifySms !== (row?.notifySms ?? null)) patch.notifySms = notifySms
  } else {
    if ((language || null) !== (row?.defaultLanguage ?? null)) patch.defaultLanguage = (language || null) as OrgSettingsValues['defaultLanguage']
    if ((calendar || null) !== (row?.calendar ?? null)) patch.calendar = (calendar || null) as OrgSettingsValues['calendar']
    if ((timezone.trim() || null) !== (row?.timezone ?? null)) patch.timezone = timezone.trim() || null
    for (const field of ['invoiceTerms', 'invoiceTermsAr', 'invoiceFooter', 'invoiceFooterAr'] as const) {
      if (texts[field].trim() !== (row?.[field] ?? '')) patch[field] = texts[field].trim() || null
    }
    if (!same(cleanPrefixes(prefixes), cleanPrefixes(row?.displayPrefixes))) patch.displayPrefixes = cleanPrefixes(prefixes)
  }
  const dirty = Object.keys(patch).length > 0

  const errorFor = (field: string) => (fieldError?.field === field ? fieldError.message : null)
  const hoursErrorFor = (day: number) =>
    fieldError && (fieldError.field === `businessHours.${day}.opensAt` || fieldError.field === `businessHours.${day}.closesAt`)
      ? fieldError.message
      : null
  const hoursError = fieldError?.field === 'businessHours' ? fieldError.message : null

  /* ── hours: the branch sees the org's week until it overrides it ── */
  const inheritedHours = inherited?.businessHours ? sortWeek(inherited.businessHours) : null
  const shownHours = hours ?? inheritedHours ?? blankWeek()
  const hoursSource: SettingSource = hours ? scope : inheritedHours ? 'org' : 'unset'
  const changeDay = (next: BusinessHoursDay) => setHours(shownHours.map((d) => (d.day === next.day ? next : d)))

  const branchSource = (own: unknown, org: unknown): SettingSource =>
    own !== null && own !== '' ? 'branch' : org !== null && org !== undefined ? 'org' : 'unset'

  const save = async () => {
    setSaving(true)
    setFieldError(null)
    const outcome = await onSave(patch, row?._version)
    if (typeof outcome === 'object') setFieldError(outcome)
    setSaving(false)
  }

  const disabled = !canEdit

  return (
    <>
      <SettingsSection
        icon="Clock"
        title={t('Business hours')}
        action={
          <div className="flex items-center gap-2">
            <SourceBadge source={hoursSource} />
            {hours !== null && canEdit ? (
              <Button variant="ghost" size="sm" onClick={() => setHours(null)}>
                {scope === 'branch' ? t('Use organization hours') : t('Clear hours')}
              </Button>
            ) : null}
          </div>
        }
      >
        {WEEK_ORDER.map((day) => (
          <HoursRow
            key={day}
            label={dayLabel[day]!}
            day={shownHours.find((d) => d.day === day)!}
            onChange={changeDay}
            disabled={disabled}
            error={hoursErrorFor(day)}
          />
        ))}
        <FieldError id="hours-error" message={hoursError} />
        <RecordedNotice />
      </SettingsSection>

      {scope === 'branch' ? (
        <SettingsSection icon="Phone" title={t('Branch contact')}>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label htmlFor="adv-contact-phone" className="text-[12px] font-medium text-body">
              {t('Workshop phone number')}
            </label>
            <SourceBadge source={branchSource(phone.trim(), inherited?.contactPhone ?? null)} />
          </div>
          <Input
            id="adv-contact-phone"
            dir="ltr"
            type="tel"
            inputSize="md"
            value={phone}
            placeholder={inherited?.contactPhone ?? ''}
            disabled={disabled}
            invalid={errorFor('contactPhone') !== null}
            aria-describedby={errorFor('contactPhone') ? 'adv-contact-phone-error' : undefined}
            onChange={(e) => setPhone(e.target.value)}
          />
          <FieldError id="adv-contact-phone-error" message={errorFor('contactPhone')} />
          <div className="mt-4 grid gap-3">
            {[
              { key: 'email', label: t('Email notifications'), own: notifyEmail, org: inherited?.notifyEmail ?? null, set: setNotifyEmail },
              { key: 'sms', label: t('SMS notifications'), own: notifySms, org: inherited?.notifySms ?? null, set: setNotifySms },
            ].map(({ key, label, own, org, set }) => (
              <div key={key} className="flex items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-heading">{label}</span>
                  <SourceBadge source={branchSource(own, org)} />
                </div>
                <Toggle label={label} on={own ?? org ?? false} disabled={disabled} onToggle={() => set(!(own ?? org ?? false))} />
              </div>
            ))}
          </div>
        </SettingsSection>
      ) : (
        <>
          <SettingsSection icon="Globe" title={t('Locale defaults')}>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="flex flex-col gap-1 text-[12px] font-medium text-body">
                {t('Language')}
                <Select value={language} disabled={disabled} onChange={(e) => setLanguage(e.target.value)}>
                  <option value="">{t('Not set')}</option>
                  <option value="ar">{t('Arabic')}</option>
                  <option value="en">{t('English')}</option>
                </Select>
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-medium text-body">
                {t('Calendar')}
                <Select value={calendar} disabled={disabled} onChange={(e) => setCalendar(e.target.value)}>
                  <option value="">{t('Not set')}</option>
                  <option value="gregory">{t('Gregorian')}</option>
                  <option value="islamic-umalqura">{t('Hijri (Umm al-Qura)')}</option>
                </Select>
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-medium text-body">
                {t('Time zone')}
                <Select
                  value={timezone}
                  disabled={disabled}
                  onChange={(e) => setTimezone(e.target.value)}
                  aria-invalid={errorFor('timezone') !== null || undefined}
                >
                  <option value="">{t('Not set')}</option>
                  {(timezone && !TIME_ZONES.includes(timezone) ? [timezone, ...TIME_ZONES] : TIME_ZONES).map((zone) => (
                    <option key={zone} value={zone}>
                      {zone}
                    </option>
                  ))}
                </Select>
              </label>
            </div>
            <FieldError id="adv-timezone-error" message={errorFor('timezone')} />
            <RecordedNotice />
          </SettingsSection>

          <SettingsSection icon="FileText" title={t('Invoice text')}>
            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  ['invoiceTerms', t('Invoice terms (English)'), 2000, 'ltr'],
                  ['invoiceTermsAr', t('Invoice terms (Arabic)'), 2000, 'rtl'],
                  ['invoiceFooter', t('Invoice footer (English)'), 500, 'ltr'],
                  ['invoiceFooterAr', t('Invoice footer (Arabic)'), 500, 'rtl'],
                ] as const
              ).map(([field, label, max, dir]) => (
                <div key={field} className="flex flex-col gap-1">
                  <label htmlFor={`adv-${field}`} className="text-[12px] font-medium text-body">
                    {label}
                  </label>
                  <Textarea
                    id={`adv-${field}`}
                    dir={dir}
                    rows={field.startsWith('invoiceTerms') ? 4 : 2}
                    maxLength={max}
                    value={texts[field]}
                    disabled={disabled}
                    invalid={errorFor(field) !== null}
                    onChange={(e) => setTexts((prev) => ({ ...prev, [field]: e.target.value }))}
                  />
                  <span className="text-end text-[11px] text-muted" dir="ltr">
                    {texts[field].length}/{max}
                  </span>
                  <FieldError id={`adv-${field}-error`} message={errorFor(field)} />
                </div>
              ))}
            </div>
            <RecordedNotice />
          </SettingsSection>

          <SettingsSection
            icon="Hash"
            title={t('Display prefixes')}
            description={t('Display label only — document numbers keep their canonical series (INV-YYYY-NNNN…)')}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {PREFIX_DOCS.map((doc) => (
                <div key={doc} className="flex flex-col gap-1">
                  <label htmlFor={`adv-prefix-${doc}`} className="text-[12px] font-medium text-body">
                    {prefixLabel[doc]}
                  </label>
                  <Input
                    id={`adv-prefix-${doc}`}
                    dir="ltr"
                    inputSize="sm"
                    maxLength={12}
                    value={prefixes[doc] ?? ''}
                    disabled={disabled}
                    invalid={errorFor(`displayPrefixes.${doc}`) !== null}
                    onChange={(e) => setPrefixes((prev) => ({ ...prev, [doc]: e.target.value.toUpperCase() }))}
                  />
                  <FieldError id={`adv-prefix-${doc}-error`} message={errorFor(`displayPrefixes.${doc}`)} />
                </div>
              ))}
            </div>
          </SettingsSection>
        </>
      )}

      {canEdit ? (
        <div className="flex flex-wrap justify-end gap-2">
          {onReset ? (
            <Button variant="outline" onClick={onReset}>
              <Icon name="RotateCcw" size={15} />
              {t('Reset to organization default')}
            </Button>
          ) : null}
          <Button onClick={() => void save()} disabled={!dirty || saving}>
            <Icon name="Save" size={15} />
            {saving ? t('Saving…') : t('Save Changes')}
          </Button>
        </div>
      ) : null}
    </>
  )
}

/** A read-only fact card for the secondary reads. Each degrades on its own —
 *  a failed security read never hides the settings form. */
function FactCard({ icon, title, children }: { icon: string; title: string; children: ReactNode }) {
  return (
    <SettingsSection icon={icon} title={title}>
      {children}
    </SettingsSection>
  )
}

/** Advanced settings (BLK-013, pack P).
 *
 *  This screen was MOCK_ONLY (BLK-004) — the workshop name, VAT rate, business
 *  hours, security toggles and integration statuses were literals — and then
 *  an honest gap naming `workshopSettings`. It now reads and writes
 *  `org_settings` through `orgSettingsApi` (`routes/org-settings.ts`):
 *
 *  - **Scope.** An org-wide role picks "Organization default" or a branch
 *    (`useCollection('branches')`); a branch-scoped role with `settings:e`
 *    (manager) is locked to its own branch. A branch override carries only
 *    hours, phone and notification toggles; each shows whether it is the
 *    branch's own value or inherited, and "Reset to organization default"
 *    removes the override.
 *  - **Organization-only.** Locale defaults, invoice terms/footer (English and
 *    Arabic) and display prefixes. Prefixes are labels only; document numbers
 *    keep their canonical series. None of these values is read by printing,
 *    messaging or the shell yet, and the screen says so (D3).
 *  - **Read-only facts.** The VAT rate from `organizationApi` — deployment
 *    configuration, never an editable setting here; the enforced security
 *    policy from `securityApi`, in place of the old 2FA / session-timeout /
 *    audit toggles that nothing enforced; integration status from the
 *    `integrations` collection.
 *  - **Dropped.** Auto backup and retention: no backup mechanism exists to obey
 *    them (D5).
 *
 *  With no API it keeps the honest gap below, nothing invented. */
/** The Integration Center's four statuses, rendered where this summary used
 *  to compare against `'connected'` (V5-03).
 *
 *  `integrations.status` is now one of `not_connected` · `needs_credentials` ·
 *  `sandbox` · `live`, and the database refuses anything else
 *  (`integrations_status_check`, drizzle/0104). The old comparison would have
 *  shown every provider the Center had checked as **Not connected**, which is
 *  the second disagreeing answer that work exists to remove — so this reads
 *  the same vocabulary. The Center itself (`/system-integrations`) is where a
 *  status is explained and changed; this is the summary line.
 *
 *  Blue for the two states that work, orange for the two that do not, each
 *  with its own word, matching the pills on the Center. */
function IntegrationStatusBadge({ status }: { status: string }) {
  const { t } = usePreferences()
  const working = status === 'live' || status === 'sandbox'
  const label =
    status === 'live'
      ? 'Live'
      : status === 'sandbox'
        ? 'Sandbox'
        : status === 'needs_credentials'
          ? 'Needs credentials'
          : 'Not connected'
  return (
    <Badge
      background={working ? 'var(--tint-blue)' : 'var(--tint-orange)'}
      color={working ? 'var(--salis-blue)' : 'var(--salis-orange-ink)'}
    >
      {t(label)}
    </Badge>
  )
}

export function AdvancedSettings() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const { can, roleMeta, user } = useSession()
  const canEdit = can('settings', 'e')
  const orgWide = isOrgWideScope(roleMeta.scope)
  const [picked, setPicked] = useState<string>('org')
  const [confirmReset, setConfirmReset] = useState(false)
  const [resetting, setResetting] = useState(false)

  const admin = useQuery<OrgSettingsAdmin>({
    queryKey: ORG_SETTINGS_ADMIN_KEY,
    queryFn: () => orgSettingsApi!.admin(),
    enabled: orgSettingsApi !== null,
  })
  const effective = useQuery<EffectiveOrgSettings>({
    queryKey: ORG_SETTINGS_EFFECTIVE_KEY,
    queryFn: () => orgSettingsApi!.effective(),
    enabled: orgSettingsApi !== null && !orgWide,
  })
  /* Pinned to the signed-in org (A6 minor): a superadmin is org-wide too, and
   * its platform scope lets GET /branches answer with every tenant's
   * branches — offering another tenant's branch here would pair it with this
   * org's settings (the server refuses that with 404, but the picker should
   * never offer it). */
  const pinnedOrgId = user?.orgId ?? null
  const branches = useCollection(
    'branches',
    pinnedOrgId ? { filter: { orgId: pinnedOrgId } } : undefined,
    { enabled: orgSettingsApi !== null && orgWide },
  )
  const profile = useQuery<OrgTaxProfile>({
    queryKey: ORG_TAX_PROFILE_KEY,
    queryFn: () => organizationApi!.taxProfile(),
    enabled: organizationApi !== null,
  })
  const security = useQuery<SecuritySummary>({
    queryKey: SECURITY_SUMMARY_KEY,
    queryFn: () => securityApi!.summary(),
    enabled: securityApi !== null,
  })
  const integrations = useCollection('integrations', undefined, { enabled: orgSettingsApi !== null })

  /* Which row this form writes: the org row, or one branch's override. */
  const branchId = orgWide ? (picked === 'org' ? null : picked) : (effective.data?.branchId ?? null)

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
    <MobilePageHeader icon="Settings" title={t('Advanced Settings')} subtitle={t('Configure your system')} />
  ) : (
    <div className="flex items-center gap-3">
      <span className="flex rounded-2xl bg-salis-gradient p-3 text-white shadow-[0_20px_25px_-5px_rgba(10,94,215,.25)]">
        <Icon name="Settings" size={28} />
      </span>
      <div>
        <h1 className="font-display text-[26px] font-black text-heading">{t('Advanced Settings')}</h1>
        <p className="mt-0.5 text-sm text-muted">{t('Configure your system')}</p>
      </div>
    </div>
  )
  const frame = (children: ReactNode) => (
    <div
      className={
        isMobile
          ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none'
          : 'flex max-w-[900px] animate-fade-up flex-col gap-6 motion-reduce:animate-none'
      }
    >
      {header}
      {children}
    </div>
  )

  if (orgSettingsApi === null) {
    return frame(
      <Card className="p-4">
        <EmptyState
          icon="Settings"
          title={t('Advanced Settings needs the API')}
          description={t(
            'This build has no API configured, so business hours, contact details, locale defaults, invoice text and display prefixes cannot be read or saved. Set VITE_API_URL to manage settings. Nothing is shown here rather than invented settings.',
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
  const writable = canEdit && (orgWide || branchId !== null)

  const reset = async () => {
    if (!row || branchId === null) return
    setResetting(true)
    try {
      await orgSettingsApi!.resetBranch(branchId, row._version)
      toast.show({ title: t('Branch reset to organization defaults') })
      setConfirmReset(false)
      await client.invalidateQueries({ queryKey: ORG_SETTINGS_KEY })
    } catch (cause) {
      const failure = classifySaveError(cause)
      toast.show({
        title: failure.kind === 'conflict' ? t('Settings changed since you loaded them — reloaded') : t('Could not save settings'),
        description: failure.kind === 'conflict' ? undefined : failure.message,
        error: true,
      })
      setConfirmReset(false)
      await client.invalidateQueries({ queryKey: ORG_SETTINGS_KEY })
    } finally {
      setResetting(false)
    }
  }

  return frame(
    <>
      {!writable ? (
        <ReadOnlyNotice message={t('Read-only — your role can view these settings but not change them.')} />
      ) : null}

      <Card className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 shadow-sm">
        {orgWide ? (
          <label className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-body">
            {t('Settings for')}
            <Select value={picked} onChange={(e) => setPicked(e.target.value)}>
              <option value="org">{t('Organization default')}</option>
              {(branches.data ?? []).map((b) => (
                <option key={b._id} value={b._id}>
                  {language === 'ar' && b.nameAr ? b.nameAr : b.name}
                </option>
              ))}
            </Select>
          </label>
        ) : (
          <p className="text-[13px] text-body">
            {t('You are editing your branch. Organization-wide settings are changed by an owner.')}
          </p>
        )}
        {row === null && orgRow === null ? (
          <span className="text-[12px] text-muted">{t('No settings recorded yet. Fields show Not set until saved.')}</span>
        ) : null}
      </Card>

      <ScopeForm
        key={`${branchId ?? 'org'}:${row?._id ?? 'new'}:${row?._version ?? 0}`}
        scope={branchId === null ? 'org' : 'branch'}
        row={row}
        inherited={branchId === null ? null : orgRow}
        canEdit={writable}
        onSave={onSave}
        onReset={branchId !== null && row !== null ? () => setConfirmReset(true) : null}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <FactCard icon="Receipt" title={t('Tax')}>
          {organizationApi === null || profile.isError ? (
            <p className="text-sm text-muted">{t('Not available')}</p>
          ) : profile.isLoading || !profile.data ? (
            <Loading label={t('Reading organization details…')} />
          ) : (
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-body">{t('VAT rate')}</span>
              <span className="text-end">
                <span dir="ltr" className="block font-mono text-sm font-semibold text-heading">
                  {profile.data.vatRateBps / 100}%
                </span>
                <span className="text-[11px] text-muted">{t('Set by deployment configuration')}</span>
              </span>
            </div>
          )}
        </FactCard>

        <FactCard icon="Lock" title={t('Security')}>
          {securityApi === null || security.isError ? (
            <p className="text-sm text-muted">{t('Not available')}</p>
          ) : security.isLoading || !security.data ? (
            <Loading label={t('Reading the enforced security policy…')} />
          ) : (
            <div className="grid gap-2 text-sm">
              {[
                { label: t('Password Minimum Length'), value: security.data.passwordMinLength },
                { label: t('Failed Attempts Before Lockout'), value: security.data.loginMaxAttempts },
                { label: t('Sign-in Session Length (days)'), value: security.data.refreshTokenTtlDays },
              ].map((r) => (
                <div key={r.label} className="flex items-center justify-between gap-2">
                  <span className="text-body">{r.label}</span>
                  <span dir="ltr" className="font-mono font-semibold text-heading">
                    {r.value}
                  </span>
                </div>
              ))}
              <Link to="/security-settings" className="mt-1 text-[13px] font-medium text-salis-blue hover:underline">
                {t('Security settings')}
              </Link>
            </div>
          )}
        </FactCard>
      </div>

      <FactCard icon="Plug" title={t('Integrations')}>
        {integrations.isLoading ? (
          <Loading label={t('Reading integrations…')} />
        ) : integrations.isError ? (
          <p className="text-sm text-muted">{t('Not available')}</p>
        ) : (integrations.data ?? []).length === 0 ? (
          <p className="text-sm text-muted">{t('No integrations recorded.')}</p>
        ) : (
          <div className="grid gap-2">
            {(integrations.data ?? []).map((row) => (
              <div key={row._id ?? row.name} className="flex items-center justify-between gap-2 text-sm">
                <span className="text-heading">{language === 'ar' && row.ar ? row.ar : row.name}</span>
                <IntegrationStatusBadge status={row.status} />
              </div>
            ))}
          </div>
        )}
      </FactCard>

      <OrgDecisionsSection />

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        variant="status"
        layout="centred"
        icon="RotateCcw"
        title="Reset to organization default"
        /* The Modal translates its title, not its description. */
        description={t(
          "This branch's own hours, phone and notification choices are removed; the organization values apply again.",
        )}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmReset(false)}>
              {t('Cancel')}
            </Button>
            <Button onClick={() => void reset()} disabled={resetting}>
              {t('Reset')}
            </Button>
          </>
        }
      />
    </>,
  )
}
