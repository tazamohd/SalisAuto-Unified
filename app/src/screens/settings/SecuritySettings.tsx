import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MobileCard, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { securityApi, type SecuritySummary } from '@/data/repository'

const SECURITY_SUMMARY_KEY = ['security-summary'] as const

/** Six hand-picked values used to sit here: a password minimum, a "Require
 *  2FA" toggle, a "Session Timeout" of 30 minutes, a max-login-attempts
 *  figure, an "IP Whitelist Enabled" toggle and an audit-log retention
 *  period — none of it read from anywhere. Three described features this
 *  system did not have (2FA, IP allow-listing, audit-log retention) and were
 *  dropped rather than re-sourced. The other three are genuinely enforced,
 *  read from `GET /security/summary` — the same figures `checkPasswordPolicy`
 *  and the login throttle actually apply, not a number that merely happened
 *  to coincide with them. `Active Sessions` is the one row this screen could
 *  not have shown before at all: a live count of `user_sessions`, scoped to
 *  whatever the caller's own role can see.
 *
 *  **One of the three dropped rows has come back, as a fact rather than a
 *  toggle.** OC-06 built the allowlist the old row only claimed: a stored list
 *  of networks, read on every administrator sign-in. So this screen reports it
 *  again — read-only, from the API, and only when the API is willing to say.
 *  The editing lives on `Roles & Permissions` behind the static `admin` gate,
 *  because this screen is in no `SCREEN_MODULE` entry and every role may open
 *  it; an editable security control on a page with no gate is not a control.
 *  For a caller without `settings:v` the two fields are null and the row says
 *  the state is not theirs to read — which is the truth, where "Off" would be
 *  the old lie wearing a new face. */
export function SecuritySettings() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  const summary = useQuery<SecuritySummary>({
    queryKey: SECURITY_SUMMARY_KEY,
    queryFn: () => securityApi!.summary(),
    enabled: securityApi !== null,
  })

  const rows = summary.data
    ? [
        { label: t('Password Minimum Length'), value: t(`${summary.data.passwordMinLength} characters`) },
        { label: t('Failed Attempts Before Lockout'), value: String(summary.data.loginMaxAttempts) },
        { label: t('Lockout Duration'), value: formatSeconds(summary.data.loginLockoutSeconds, t) },
        { label: t('Sign-in Session Length'), value: t(`${summary.data.refreshTokenTtlDays} days`) },
        { label: t('Active Sessions'), value: String(summary.data.activeSessions) },
        {
          label: t('Administrator Sign-in Networks'),
          value: describeAllowlist(
            summary.data.adminIpAllowlistEnabled,
            summary.data.adminIpAllowlistRules,
            t,
          ),
        },
      ]
    : []

  /* `activeSessions` is the one figure here read from rows rather than from
   * configuration, and it can be zero: every `user_sessions` row the caller's
   * role can see is revoked or expired, while this page still opened on an
   * access token that has not run out. A bare "0" beside the policy reads
   * like a broken counter, so say what it means. */
  const noLiveSessions = summary.data?.activeSessions === 0 ? (
    <EmptyState
      icon="KeyRound"
      title="No live sessions on record"
      description="No unrevoked, unexpired sign-in session is visible to your role. The policy above is enforced all the same."
    />
  ) : null

  const Body =
    securityApi === null ? (
      <p className="flex items-start gap-1.5 text-[11px] text-muted">
        <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        <span>
          {t(
            'The enforced password, lockout and session policy can only be read from the API. This build has none, so nothing is shown in its place.'
          )}
        </span>
      </p>
    ) : summary.isLoading ? (
      <Loading label={t('Reading the enforced security policy…')} />
    ) : summary.error || !summary.data ? (
      <ErrorState
        title={t('Could not read the security policy')}
        description={summary.error?.message}
        onRetry={() => void summary.refetch()}
      />
    ) : isMobile ? (
      <MobileCard>
        {rows.map((s) => (
          <MobileCardRow key={s.label} label={s.label} value={<span dir="ltr">{s.value}</span>} />
        ))}
        {noLiveSessions}
      </MobileCard>
    ) : (
      <div className="grid gap-4">
        {rows.map((s) => (
          <div
            key={s.label}
            className="flex items-center justify-between border-b border-border/50 pb-3 last:border-0 last:pb-0"
          >
            <span className="text-sm text-muted">{s.label}</span>
            <span dir="ltr" className="font-mono text-sm font-medium text-heading">
              {s.value}
            </span>
          </div>
        ))}
        {noLiveSessions}
      </div>
    )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Lock" title={t('Security Settings')} subtitle={t('Enforced security policy')} />
        {securityApi === null ? <div className="rounded-[14px] border border-border bg-card p-4">{Body}</div> : Body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Lock" title={t('Security Settings')} subtitle={t('Enforced security policy')} />

      <Card className="rounded-2xl p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden>
            <Icon name="Shield" size={16} />
          </span>
          <h2 className="text-sm font-semibold text-heading">{t('Security Configuration')}</h2>
        </div>
        {Body}
      </Card>
    </div>
  )
}

/** The allowlist row's value.
 *
 *  Three outcomes, and the third is the point: `null` means the API declined
 *  to say, because this caller does not administer security settings. Saying
 *  "Off" there would repeat the exact failure this screen is named for in the
 *  note above — a security row that reads as an answer and is not one. */
function describeAllowlist(
  enabled: boolean | null,
  rules: number | null,
  t: (s: string) => string,
): string {
  if (enabled === null) return t('Not shown for your role')
  if (!enabled) return t('Off — administrators may sign in from anywhere')
  /* The count is interpolated outside `t`, not inside it: a key carrying a
   * number is a key the Arabic gate cannot check statically, and this row is
   * the one on the screen that must not quietly fall back to English. */
  return `${t('In force')} · ${rules ?? 0} ${t('allowed networks')}`
}

function formatSeconds(seconds: number, t: (s: string) => string): string {
  if (seconds % 60 === 0) {
    const minutes = seconds / 60
    return t(minutes === 1 ? '1 minute' : `${minutes} minutes`)
  }
  return t(seconds === 1 ? '1 second' : `${seconds} seconds`)
}
