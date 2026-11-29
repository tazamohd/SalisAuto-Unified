import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { KpiCard, TONES } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { EmptyState, ErrorState, Loading, PermissionDenied } from '@/components/ui/States'
import { formatDate, DATE_TIME } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ImpersonationPanel } from './ImpersonationPanel'
import {
  RepositoryError,
  platformApi,
  type PlatformAuditRow,
  type PlatformOrganizationList,
} from '@/data/repository'

/* Only the brand hues: active is Salis blue, suspended is action orange —
 * green/red are forbidden brand-wide (README §7). */
const STATUS_STYLE: Record<string, readonly [string, string]> = {
  active: ['var(--tint-blue)', 'var(--salis-blue)'],
  suspended: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
}

/** The platform console (BLK-013 pack Q).
 *
 *  This screen was MOCK_ONLY (BLK-004), then an honest gap: every KPI and
 *  every tenant row ("SALIS Auto Workshop", "Gulf Motors", "Al-Jazeera Auto",
 *  ...) was a hardcoded fixture, and no API served a cross-tenant view.
 *  `GET /platform/organizations` and `GET /platform/audit`
 *  (`server/src/routes/platform.ts`) now do, for the platform operator only.
 *
 *  Four states, in order:
 *
 *   1. A role whose data scope is not `platform` is refused before anything is
 *      asked. The design matrix shows this screen to `owner` and `test` as
 *      well (`superadmin: vcedax`), but both stop at their own tenant and the
 *      server answers them 403; asking anyway would only fetch that refusal.
 *   2. No API (the fixture build): an honest empty state. Nothing is invented
 *      in place of real tenants.
 *   3. Loading, then an error with retry — a 403 renders the refusal instead.
 *   4. The platform KPIs (the whole directory, not a page), the five newest
 *      tenants, and the platform's own audit trail.
 *
 *  Every read here is itself audited on the server as a platform row that no
 *  tenant can see.
 *
 *  Below 860px: the phone header, the KPIs two to a row, and the way into the
 *  organization directory as a full-width button under the newest tenants. */
export function SuperAdmin() {
  const { t, language } = usePreferences()
  const { roleMeta } = useSession()
  const isMobile = useIsMobile()
  const isPlatform = roleMeta.scope === 'platform'
  const enabled = isPlatform && platformApi !== null

  const organizations = useQuery<PlatformOrganizationList>({
    queryKey: ['platform', 'organizations', 'summary'],
    queryFn: () => platformApi!.listOrganizations({ pageSize: 5 }),
    enabled,
  })
  const audit = useQuery<{ rows: PlatformAuditRow[] }>({
    queryKey: ['platform', 'audit'],
    queryFn: () => platformApi!.listAudit({ limit: 20 }),
    enabled,
  })

  const shell = (body: ReactNode) => (
    <div className={isMobile ? 'flex min-w-0 flex-col gap-4' : 'flex animate-fade-up flex-col gap-6 motion-reduce:animate-none'}>
      {isMobile ? (
        <MobilePageHeader icon="Shield" title="Super Admin" subtitle="Platform Control" />
      ) : (
        <PageHeader icon="Shield" title={t('Super Admin')} subtitle={t('Platform Control')} />
      )}
      {body}
    </div>
  )
  const refused = (
    <Card className="p-4">
      <PermissionDenied description={t('Platform administration is limited to the platform operator.')} />
    </Card>
  )

  if (!isPlatform) return shell(refused)

  if (platformApi === null) {
    return shell(
      <Card className="p-4">
        <EmptyState
          icon="Shield"
          title={t('Platform administration needs the live API')}
          description={t(
            'Tenants, their status and platform activity are read from the server. Nothing is shown here rather than invented tenants.',
          )}
        />
      </Card>,
    )
  }

  if (organizations.isLoading || audit.isLoading) {
    return shell(
      <Card className="p-6">
        <Loading label={t('Reading platform data…')} />
      </Card>,
    )
  }

  const failure = organizations.error ?? audit.error
  if (failure || !organizations.data || !audit.data) {
    if (failure instanceof RepositoryError && failure.code === 'forbidden') return shell(refused)
    return shell(
      <Card className="p-6">
        <ErrorState
          title={t('Could not read platform data')}
          description={failure?.message}
          onRetry={() => {
            void organizations.refetch()
            void audit.refetch()
          }}
        />
      </Card>,
    )
  }

  const { summary, rows } = organizations.data
  const activity = audit.data.rows
  const count = (n: number) => n.toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US')

  return shell(
    <>
      <div className={isMobile ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-2 gap-4 lg:grid-cols-4'}>
        <KpiCard dense={isMobile} label={t('Organizations')} value={count(summary.organizations)} icon="Building2" {...TONES.blue} />
        <KpiCard dense={isMobile} label={t('Active')} value={count(summary.active)} icon="CircleCheck" {...TONES.bright} />
        <KpiCard dense={isMobile} label={t('Suspended')} value={count(summary.suspended)} icon="Pause" {...TONES.orange} />
        <KpiCard dense={isMobile} label={t('Users')} value={count(summary.users)} icon="Users" {...TONES.navy} />
      </div>

      <div className={isMobile ? 'flex min-w-0 flex-col gap-4' : 'grid gap-6 lg:grid-cols-2'}>
        <Card className={isMobile ? 'min-w-0 rounded-2xl p-4 shadow-sm' : 'rounded-2xl p-5 shadow-sm'}>
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-heading">
              <Icon name="Building2" size={16} className="text-salis-blue" />
              {t('Newest organizations')}
            </h2>
            {isMobile ? null : (
              <Link to="/organizations" className="text-xs font-semibold text-salis-blue hover:underline">
                {t('View all organizations')}
              </Link>
            )}
          </div>
          {rows.length === 0 ? (
            <EmptyState
              icon="Building2"
              title={t('No organizations yet')}
              description={t('Tenants appear here once they register.')}
            />
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {rows.map((row) => {
                const [bg, fg] = STATUS_STYLE[row.status] ?? STATUS_STYLE.active
                return (
                  <li key={row.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-heading">
                        {language === 'ar' && row.nameAr ? row.nameAr : row.name}
                      </p>
                      <p className="text-xs text-muted">
                        <span className="font-mono" dir="ltr" translate="no">{row.plan}</span>
                        {' · '}
                        {t('Users')}: {count(row.users.total)}
                        {' · '}
                        {formatDate(row.createdAt, language)}
                      </p>
                    </div>
                    <span className="flex-shrink-0">
                      <Badge background={bg} color={fg}>
                        {row.status === 'suspended' ? t('Suspended') : t('Active')}
                      </Badge>
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
          {isMobile ? (
            <Link
              to="/organizations"
              className="mt-3 flex min-h-11 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-semibold text-blue-ink no-underline hover:border-salis-blue"
            >
              {t('View all organizations')}
            </Link>
          ) : null}
        </Card>

        <Card className={isMobile ? 'min-w-0 rounded-2xl p-4 shadow-sm' : 'rounded-2xl p-5 shadow-sm'}>
          <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-heading">
            <Icon name="Activity" size={16} className="text-salis-blue" />
            {t('Platform activity')}
          </h2>
          {activity.length === 0 ? (
            <EmptyState
              icon="Activity"
              title={t('No platform activity yet')}
              description={t('Reads and status changes by the platform operator are listed here.')}
            />
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {activity.map((row) => (
                <li key={row.id} className="flex flex-col gap-0.5 py-2.5 first:pt-0 last:pb-0">
                  <p className="text-sm text-body">
                    <span className="font-semibold text-heading">{row.actorName ?? t('Unknown')}</span>{' '}
                    {activityLabel(row, t)}
                    {row.orgName ? (
                      <>
                        {' '}
                        <span className="font-semibold text-salis-blue">{row.orgName}</span>
                      </>
                    ) : null}
                  </p>
                  {row.reason ? <p className="text-xs text-muted">{row.reason}</p> : null}
                  <span className="text-xs text-muted">{formatDate(row.at, language, DATE_TIME)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* OC-07: starting, reading and ending an impersonation. Renders
            nothing for a role whose scope is not `platform`, and says so
            plainly on a build with no API rather than simulating a record. */}
        <ImpersonationPanel />
      </div>
    </>,
  )
}

/** One audit row's verb, translated. Each branch is a literal so the Arabic
 *  gate can see it. */
function activityLabel(row: PlatformAuditRow, t: (source: string) => string): string {
  if (row.action === 'transition') return t('changed the status of')
  if (row.entity === 'organizations') return t('read the organization directory')
  return t('viewed')
}
