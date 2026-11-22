import { useQuery } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MobileCard, MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import {
  diagnostics,
  isNotFound,
  organizationApi,
  securityApi,
  type IntegrationStatus,
  type OrgTaxProfile,
  type SecuritySummary,
} from '@/data/repository'
import { HALALAS_PER_SAR } from '@/screens/finance/money'

const ORG_TAX_PROFILE_KEY = ['organization'] as const
const SECURITY_SUMMARY_KEY = ['security-summary'] as const
const DELIVERY_STATUS_KEY = ['delivery-integrations'] as const

/** The integration statuses the delivery banner reads off
 *  `GET /diagnostics/integrations`. An entry's `requires` may mix env keys
 *  with prose ("SMS provider credentials"), so the banner's key line keeps
 *  only the env-var-shaped names. */
const DELIVERY_IDS: ReadonlySet<string> = new Set(['otp_sms', 'messaging', 'email'])
const ENV_KEY_LIKE = /^[A-Z][A-Z0-9_]*$/

/** Eleven hand-picked values used to sit here across three sections. Checked
 *  directly, the same way `SecuritySettings`/`FinancialSettings` (BLK-004
 *  buckets I/J) were, rather than assumed to need a settings-table decision:
 *
 *  - **General**: `Company Name` is real — `organizationApi.taxProfile()`'s
 *    own `name` field, the same accessor the tax-compliance screens use.
 *    `Language` is real — `usePreferences()`'s live setting, the same fact
 *    `UserSettings` shows. `Currency` is real too, the identical enforced
 *    fact `FinancialSettings` shows, not a per-org setting. `Timezone` was a
 *    hard-coded 'Asia/Riyadh (UTC+3)' with no backing, and was dropped. It has
 *    a real home now — `org_settings.timezone` (BLK-013 pack P, migration
 *    0035), organization-wide only (`org_settings_org_only_fields_chk` keeps
 *    it off branch rows) — and it is read and edited on
 *    `AdvancedSettings` under Locale defaults, through `orgSettingsApi`. It is
 *    not repeated here: this screen shows facts, and a second, read-only copy
 *    of an editable setting would be one more place for the two to disagree.
 *  - **Notifications**: the `Email`/`SMS`/`Push Notifications` toggles had no
 *    backing — no per-channel preference table or column exists — and stay
 *    dropped, the same as `Fiscal Year Start`/`Payment Terms` were in
 *    `FinancialSettings`. But dropping the whole section overshot: there is
 *    one real, persisted opt-in, `usePreferences().notifications`
 *    (`LanguageSelection.tsx` is where it's set, during onboarding), that
 *    wasn't surfaced anywhere in Settings. Shown here as a single
 *    `Notifications` row rather than reinstating the three fictions.
 *  - **Security**: duplicates three of `SecuritySettings`' own real fields
 *    (`GET /security/summary`) rather than reinventing them — the enforced
 *    password minimum, the lockout threshold and the session length. `2FA
 *    Required` and `Password Policy: 'Strong'` are dropped: neither describes
 *    anything this system enforces (`SecuritySettings`' own comment: 2FA does
 *    not exist here).
 *  - **Delivery banner**: while `GET /diagnostics/integrations` reports the
 *    SMS or email provider unconfigured, a warning banner above the cards
 *    says that password resets, staff invites and estimate approval codes
 *    cannot go out, and names the env keys the deployment has to set. Every
 *    send refuses with 503 until then — this is the one surface that tells
 *    the garage owner why. A refused read omits the banner only; nothing is
 *    ever shown as configured that is not.
 */
export function SystemSettings() {
  const { t, language, notifications } = usePreferences()
  const isMobile = useIsMobile()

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
  const delivery = useQuery<{ integrations: IntegrationStatus[] }>({
    queryKey: DELIVERY_STATUS_KEY,
    queryFn: () => diagnostics!.integrations(),
    enabled: diagnostics !== null,
  })

  /* The message-delivery banner (P0-1): while the deployment has no SMS or
   * email provider, password resets, staff invites and estimate approval
   * codes refuse with 503, and nothing else in the product says why. The
   * banner names the channels that are off, per channel — email is the
   * reset/invite path, messaging is the estimate-approval OTP — plus the env
   * keys the deployment has to set. A refused read (the endpoint is gated
   * `jobcards:v`, which not every staff role holds) omits the banner: it is
   * additive, and the cards beside it keep loading. */
  const unconfiguredDelivery = (delivery.data?.integrations ?? []).filter(
    (status) => DELIVERY_IDS.has(status.id) && !status.configured,
  )
  const emailOff = unconfiguredDelivery.some((status) => status.id === 'email')
  const smsOff = unconfiguredDelivery.some((status) => status.id !== 'email')
  const missingKeys = [
    ...new Set(
      unconfiguredDelivery
        .flatMap((status) => status.requires)
        .filter((key) => ENV_KEY_LIKE.test(key)),
    ),
  ]

  const deliveryBanner =
    diagnostics !== null && delivery.isSuccess && unconfiguredDelivery.length > 0 ? (
      <Alert variant="warning" title={t('No message provider is configured on this deployment')}>
        <div className="flex flex-col gap-1 text-[13px]">
          {emailOff ? <p className="m-0">{t('Password-reset emails and staff invitations cannot be sent.')}</p> : null}
          {smsOff ? <p className="m-0">{t("Estimate approval codes cannot reach the customer's phone.")}</p> : null}
          <p className="m-0">{t('Set the provider keys on this deployment, then restart the API.')}</p>
          {missingKeys.length > 0 ? (
            <p className="m-0" dir="ltr">
              <span className="font-mono text-xs">{missingKeys.join(', ')}</span>
            </p>
          ) : null}
        </div>
      </Alert>
    ) : null

  const general = profile.data
    ? [
        { label: t('Company Name'), value: profile.data.name },
        { label: t('Language'), value: language === 'ar' ? 'العربية' : 'English' },
        { label: t('Currency'), value: t(`SAR, tracked as halalas (${HALALAS_PER_SAR} to the riyal)`) },
        { label: t('Notifications'), value: notifications ? t('On') : t('Off') },
      ]
    : []

  const securityRows = security.data
    ? [
        { label: t('Password Minimum Length'), value: t(`${security.data.passwordMinLength} characters`) },
        { label: t('Failed Attempts Before Lockout'), value: String(security.data.loginMaxAttempts) },
        { label: t('Sign-in Session Length'), value: t(`${security.data.refreshTokenTtlDays} days`) },
      ]
    : []

  const generalBody =
    organizationApi === null ? (
      <GapNotice text={t('The organization name can only be read from the API. This build has none, so nothing is shown in its place.')} />
    ) : profile.isLoading ? (
      <Loading label={t('Reading organization details…')} />
    ) : isNotFound(profile.error) ? (
      /* `GET /organization` answered 404: no organization row for this
       * account. A retry returns the same answer, so name the absence. The
       * security card beside it reads a different endpoint and still loads. */
      <EmptyState
        icon="Building2"
        title="Organization not set up yet"
        description="This account has no organization record, so there is nothing to read here yet."
      />
    ) : profile.error || !profile.data ? (
      <ErrorState title={t('Could not read organization details')} description={profile.error?.message} onRetry={() => void profile.refetch()} />
    ) : (
      <Rows rows={general} isMobile={isMobile} />
    )

  const securityBody =
    securityApi === null ? (
      <GapNotice text={t('The enforced security policy can only be read from the API. This build has none, so nothing is shown in its place.')} />
    ) : security.isLoading ? (
      <Loading label={t('Reading the enforced security policy…')} />
    ) : security.error || !security.data ? (
      <ErrorState title={t('Could not read the security policy')} description={security.error?.message} onRetry={() => void security.refetch()} />
    ) : (
      <Rows rows={securityRows} isMobile={isMobile} />
    )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Settings" title={t('System Settings')} subtitle={t('System configuration')} />
        {deliveryBanner}
        <MobileCard>
          <MobileCardHeader leading={<p className="text-[13px] font-semibold text-heading">{t('General')}</p>} />
          {general.length > 0 ? generalBody : <div className="p-3">{generalBody}</div>}
        </MobileCard>
        <MobileCard>
          <MobileCardHeader leading={<p className="text-[13px] font-semibold text-heading">{t('Security')}</p>} />
          {securityRows.length > 0 ? securityBody : <div className="p-3">{securityBody}</div>}
        </MobileCard>
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Settings" title={t('System Settings')} subtitle={t('System configuration')} />

      {deliveryBanner}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden><Icon name="Building" size={16} /></span>
            <h2 className="text-sm font-semibold text-heading">{t('General')}</h2>
          </div>
          {generalBody}
        </Card>

        <Card className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden><Icon name="Lock" size={16} /></span>
            <h2 className="text-sm font-semibold text-heading">{t('Security')}</h2>
          </div>
          {securityBody}
        </Card>
      </div>
    </div>
  )
}

function GapNotice({ text }: { text: string }) {
  return (
    <p className="flex items-start gap-1.5 text-[11px] text-muted">
      <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
      <span>{text}</span>
    </p>
  )
}

function Rows({ rows, isMobile }: { rows: { label: string; value: string }[]; isMobile: boolean }) {
  if (isMobile) {
    return (
      <>
        {rows.map((s) => (
          <MobileCardRow key={s.label} label={s.label} value={<span dir="ltr">{s.value}</span>} />
        ))}
      </>
    )
  }
  return (
    <div className="grid gap-4">
      {rows.map((s) => (
        <div key={s.label} className="flex items-center justify-between border-b border-border/50 pb-3 last:border-0 last:pb-0">
          <span className="text-sm text-muted">{s.label}</span>
          <span dir="ltr" className="font-mono text-sm font-medium text-heading">
            {s.value}
          </span>
        </div>
      ))}
    </div>
  )
}
