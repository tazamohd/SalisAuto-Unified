import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { platformApi, type PlatformOrganization } from '@/data/repository'
import { Pill } from '../compliance/shared'
import { AdminPage, LiveOnlyNotice, PlatformOnlyNotice, errorMessage, isForbidden } from './admin-shared'

/** Organizations — every tenant on the platform (BLK-013 wave 2, pack AH).
 *
 *  Was MOCK_ONLY, then an honest GAP: three invented organizations with
 *  invented branch, employee and user counts. `GET /platform/organizations`
 *  now serves every organization with counts the server takes over its live
 *  rows — branches, users, customers, job cards (and open ones), issued
 *  invoices and pending plan-change requests — so nothing is counted here and
 *  nothing is invented. There is no plan catalogue, so no price or seat limit
 *  is shown beside the plan.
 *
 *  Platform accounts only: the route requires the platform scope as well as
 *  the Super Admin module, because an organization's owner holds that module
 *  too. For every other account this shows why, not an error. */
export function Organizations() {
  const isMobile = useIsMobile()
  const { t } = usePreferences()
  const query = useQuery({
    queryKey: ['platform', 'organizations'],
    queryFn: () => platformApi!.organizations(),
    enabled: platformApi !== null,
    /* A 403 is an answer (a tenant account), not a fault to retry. */
    retry: (failures, error) => !isForbidden(error) && failures < 2,
  })

  let body
  if (platformApi === null) {
    body = <LiveOnlyNotice icon="Building2" title={t('The organization directory needs the live API')} source="GET /platform/organizations" />
  } else if (query.isLoading) {
    body = <Card className="p-6"><Loading label={t('Reading organizations…')} /></Card>
  } else if (isForbidden(query.error)) {
    body = <PlatformOnlyNotice />
  } else if (query.error || !query.data) {
    body = <Card className="p-6"><ErrorState title={t('Could not read organizations')} description={errorMessage(query.error)} onRetry={() => void query.refetch()} /></Card>
  } else if (query.data.organizations.length === 0) {
    body = <Card className="p-6"><EmptyState icon="Building2" title={t('No organizations yet')} /></Card>
  } else {
    const { organizations, totals } = query.data
    body = (
      <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <KpiCard label={t('Organizations')} value={String(totals.organizations)} icon="Building2" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('Pending plan requests')} value={String(totals.pendingRequests)} icon="Clock" bg="var(--tint-orange)" fg="var(--salis-orange)" />
          <KpiCard label={t('Branches')} value={String(organizations.reduce((sum, o) => sum + o.counts.branches, 0))} icon="MapPin" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('Users')} value={String(organizations.reduce((sum, o) => sum + o.counts.users, 0))} icon="Users" bg="var(--tint-blue)" fg="var(--salis-blue)" />
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          {organizations.map((org) => (
            <OrganizationCard key={org.id} org={org} />
          ))}
        </div>
      </>
    )
  }

  return (
    <AdminPage isMobile={isMobile} icon="Building2" title={t('Organizations')} subtitle={t('Every organization on the platform')} maxWidth="max-w-[1240px]">
      {body}
    </AdminPage>
  )
}

function OrganizationCard({ org }: { org: PlatformOrganization }) {
  const { t } = usePreferences()
  const stats: [string, number][] = [
    [t('Branches'), org.counts.branches],
    [t('Users'), org.counts.users],
    [t('Customers'), org.counts.customers],
    [t('Job cards'), org.counts.jobCards],
    [t('Open job cards'), org.counts.openJobCards],
    [t('Issued invoices'), org.counts.issuedInvoices],
  ]
  return (
    <Card className="flex flex-col gap-3 p-4" data-org={org.id}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="m-0 text-[15px] font-semibold text-heading">{org.name}</h3>
          {org.nameAr ? <p className="m-0 text-[12.5px] text-muted" dir="rtl">{org.nameAr}</p> : null}
          <p className="m-0 font-mono text-[11px] text-muted" dir="ltr" translate="no">{org.slug}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Pill tone="navy"><span className="capitalize">{org.plan}</span></Pill>
          <Pill tone={org.status === 'active' ? 'blue' : 'neutral'}>{t(org.status)}</Pill>
          {org.counts.pendingRequests > 0 ? <Pill tone="orange">{t('Plan request pending')}</Pill> : null}
          {!org.vatRecorded ? <Pill tone="orange">{t('No VAT number')}</Pill> : null}
        </div>
      </div>
      <dl className="m-0 grid grid-cols-3 gap-2 text-[12.5px]">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-lg bg-inset px-2 py-1.5">
            <dt className="text-muted">{label}</dt>
            <dd className="m-0 font-semibold text-heading">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}
