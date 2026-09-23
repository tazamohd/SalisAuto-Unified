import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Badge } from '@/components/ui/Badge'
import { ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MobileCard, MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { organizationApi, securityApi, type OrgTaxProfile, type SecuritySummary } from '@/data/repository'

const ORG_TAX_PROFILE_KEY = ['organization'] as const
const SECURITY_SUMMARY_KEY = ['security-summary'] as const

/** General carried a `Timezone` no org row or column tracks, plus a
 *  `Currency` restating the same fixed SAR/halalas fact `FinancialSettings`
 *  already shows — both dropped. `Company Name` and `Language` are real:
 *  the first from `organizationApi.taxProfile()`, the same accessor the
 *  tax-compliance screens use; the second from `usePreferences()`, exactly
 *  as `UserSettings.tsx` already reads it.
 *
 *  Notifications held three separate channel toggles (`Email`/`SMS`/`Push`)
 *  with nothing behind any of them — no per-channel preference exists
 *  anywhere. What's real is a single opt-in, `usePreferences().notifications`
 *  (`LanguageSelection.tsx` is where it's set), so the three fictions become
 *  one honest row.
 *
 *  Security held a `Session Timeout` no session model has, a `2FA Required`
 *  this system cannot enforce (no such feature anywhere in `server/src/auth`),
 *  and a `Password Policy: 'Strong'` that named no actual rule. Replaced with
 *  three of the real fields `GET /security/summary` returns — the same
 *  accessor `SecuritySettings.tsx` reads, not a second interpretation of it. */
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

  const GENERAL = [
    { label: t('Company Name'), value: profile.data?.name ?? '—' },
    { label: t('Language'), value: language === 'ar' ? 'العربية' : 'English' },
  ]

  const securityRows = security.data
    ? [
        { label: t('Password Minimum Length'), value: t(`${security.data.passwordMinLength} characters`) },
        { label: t('Failed Attempts Before Lockout'), value: String(security.data.loginMaxAttempts) },
        { label: t('Sign-in Session Length'), value: t(`${security.data.refreshTokenTtlDays} days`) },
      ]
    : []

  const SecurityBody =
    securityApi === null ? (
      <p className="flex items-start gap-1.5 text-[11px] text-muted">
        <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        <span>
          {t('The enforced security policy can only be read from the API. This build has none, so nothing is shown in its place.')}
        </span>
      </p>
    ) : security.isLoading ? (
      <Loading label={t('Reading the enforced security policy…')} />
    ) : security.error || !security.data ? (
      <ErrorState
        title={t('Could not read the security policy')}
        description={security.error?.message}
        onRetry={() => void security.refetch()}
      />
    ) : isMobile ? (
      <>
        {securityRows.map((s) => (
          <MobileCardRow key={s.label} label={s.label} value={<span dir="ltr">{s.value}</span>} />
        ))}
      </>
    ) : (
      <div className="grid gap-4">
        {securityRows.map((s) => (
          <div key={s.label} className="flex items-center justify-between border-b border-border/50 pb-3 last:border-0 last:pb-0">
            <span className="text-sm text-muted">{s.label}</span>
            <span dir="ltr" className="font-mono text-sm font-medium text-heading">{s.value}</span>
          </div>
        ))}
      </div>
    )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Settings" title={t('System Settings')} subtitle={t('System configuration')} />
        <MobileCard>
          <MobileCardHeader leading={<p className="text-[13px] font-semibold text-heading">{t('General')}</p>} />
          {GENERAL.map((s) => (
            <MobileCardRow key={s.label} label={t(s.label)} value={<span dir="ltr">{s.value}</span>} />
          ))}
        </MobileCard>
        <MobileCard>
          <MobileCardHeader leading={<p className="text-[13px] font-semibold text-heading">{t('Notifications')}</p>} />
          <MobileCardRow label={t('Notifications')}>
            <Badge
              background={notifications ? 'var(--tint-blue)' : 'var(--tint-neutral)'}
              color={notifications ? 'var(--salis-blue)' : 'var(--text-muted)'}
            >
              {notifications ? t('On') : t('Off')}
            </Badge>
          </MobileCardRow>
        </MobileCard>
        <MobileCard>
          <MobileCardHeader leading={<p className="text-[13px] font-semibold text-heading">{t('Security')}</p>} />
          {securityApi === null ? <div className="p-3">{SecurityBody}</div> : SecurityBody}
        </MobileCard>
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Settings" title={t('System Settings')} subtitle={t('System configuration')} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="rounded-2xl p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden><Icon name="Building" size={16} /></span>
            <h2 className="text-sm font-semibold text-heading">{t('General')}</h2>
          </div>
          <div className="grid gap-4">
            {GENERAL.map((s) => (
              <div key={s.label} className="flex items-center justify-between border-b border-border/50 pb-3 last:border-0 last:pb-0">
                <span className="text-sm text-muted">{t(s.label)}</span>
                <span dir="ltr" className="text-sm font-medium text-heading">{s.value}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="rounded-2xl p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden><Icon name="Bell" size={16} /></span>
            <h2 className="text-sm font-semibold text-heading">{t('Notifications')}</h2>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted">{t('Notifications')}</span>
            <Badge
              background={notifications ? 'var(--tint-blue)' : 'var(--tint-neutral)'}
              color={notifications ? 'var(--salis-blue)' : 'var(--text-muted)'}
            >
              {notifications ? t('On') : t('Off')}
            </Badge>
          </div>
        </Card>

        <Card className="rounded-2xl p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden><Icon name="Lock" size={16} /></span>
            <h2 className="text-sm font-semibold text-heading">{t('Security')}</h2>
          </div>
          {SecurityBody}
        </Card>
      </div>
    </div>
  )
}
