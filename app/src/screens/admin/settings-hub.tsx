import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { IntegrationStatusBadge } from '@/components/ui/IntegrationStatusBadge'
import { Loading } from '@/components/ui/States'
import {
  auditLogApi,
  integrationCenterApi,
  organizationApi,
  subscriptionApi,
  type AuditLogEntry,
  type IntegrationCenterList,
  type OrgTaxProfile,
  subscriptionPlanLabel,
  type SubscriptionOverview,
} from '@/data/repository'
import { zatcaAdminApi, type ZatcaStatusView } from '@/data/repository/apis-zatca'
import { usePagedCollection } from '@/data/useCollection'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { VAT_RATE_BPS } from '@/screens/finance/money'
import { ORG_TAX_PROFILE_KEY } from '@/data/query-keys'
import { percentOfBps } from '../compliance/taxIdentity'

/** The settings hub drawn by `project/workshop-flow/SettingsHome` (design
 *  port T10): category cards over the general form, and an aside with
 *  integrations, the plan and the latest audit entries.
 *
 *  Every line on a card is read from an existing collection or endpoint;
 *  where the caller's role cannot read the source, the card still links but
 *  states no figure. The board's "Users & roles" card (its target,
 *  `SettingsRoles`, is still unsettled by T5) is omitted; its "Price list &
 *  labour rates" card is "Services & prices", the priced list a booking picks
 *  from (0204), since labour rates still have no source. Also omitted are the
 *  board's per-card status chips, its integration toggles and message counts, the subscription price,
 *  billing-cycle tabs and "Upgrade". Recorded in
 *  `project-control/design-port/WAVE-0.md`, section 9. */

const MODE_LABEL: Record<string, string> = {
  off: 'Off',
  mock: 'Mock',
  sandbox: 'Sandbox',
  simulation: 'Simulation',
  production: 'Production',
}

function HubCard({ to, icon, title, line }: { to: string; icon: string; title: string; line: ReactNode }) {
  /* Swapped by name: tailwind.config.js has no `rtl:` variant. */
  const { rtl } = usePreferences()
  return (
    <Link
      to={to}
      className="flex min-h-[88px] items-start gap-3 rounded-xl border border-border bg-card p-4 text-start no-underline hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
    >
      <span aria-hidden="true" className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name={icon} size={18} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-[15px] font-bold text-heading">{title}</span>
        <span className="text-[12.5px] text-muted">{line}</span>
      </span>
      <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={16} className="mt-1 flex-shrink-0 text-muted" />
    </Link>
  )
}

const Num = ({ children }: { children: ReactNode }) => (
  <span dir="ltr" className="font-mono font-semibold text-heading">
    {children}
  </span>
)

/** The category cards. */
export function SettingsHubCards() {
  const { t } = usePreferences()
  const { can } = useSession()
  const mayAdmin = can('admin', 'v')

  const branches = usePagedCollection('branches', { pageSize: 1 })
  const bays = usePagedCollection('serviceBays', { pageSize: 1 })
  const services = usePagedCollection('serviceCatalog', { pageSize: 1 })
  const templates = usePagedCollection('documentTemplates', { pageSize: 1 }, { enabled: mayAdmin })
  const zatca = useQuery<ZatcaStatusView>({
    queryKey: ['zatca', 'status'],
    queryFn: () => zatcaAdminApi!.status(),
    enabled: zatcaAdminApi !== null && mayAdmin,
  })
  const profile = useQuery<OrgTaxProfile>({
    queryKey: ORG_TAX_PROFILE_KEY,
    queryFn: () => organizationApi!.taxProfile(),
    enabled: organizationApi !== null,
  })

  /* One card per thing the hub links to. The board drew a single "Branches
   *  & bays" card, but it could only open one of the two, and the bays
   *  screen was unreachable from here altogether: the card went to the branch
   *  directory, so the bay board - the screen that shows which bay is free -
   *  had no way in. The branch count and the bay count are separate facts
   *  about separate screens, and each card now says which one it opens. */
  const branchLine: ReactNode = branches.data ? (
    <>
      <Num>{branches.data.page.total}</Num> {t('branches')}
    </>
  ) : (
    t('Branches and service bays')
  )

  const bayLine: ReactNode = bays.data ? (
    <>
      <Num>{bays.data.page.total}</Num> {t('bays')}
    </>
  ) : (
    t('Service Bays')
  )

  const serviceLine: ReactNode = services.data ? (
    <>
      <Num>{services.data.page.total}</Num> {t('services on the booking list')}
    </>
  ) : (
    t('What a booking can pick, with its time and price')
  )

  const zatcaLine: ReactNode = zatca.data ? (
    <>
      {t('Mode')}: {t(MODE_LABEL[zatca.data.mode] ?? zatca.data.mode)}
      {' · '}
      {zatca.data.unit ? t('EGS unit on record') : t('No EGS unit onboarded')}
    </>
  ) : (
    t('Onboarding status and submissions')
  )

  const templateLine: ReactNode = templates.data ? (
    <>
      <Num>{templates.data.page.total}</Num> {t('templates on record')}
    </>
  ) : (
    t('Document and message wording')
  )

  return (
    <section aria-label={t('Settings categories')} className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
      <HubCard to="/branches" icon="Building2" title={t('Branches')} line={branchLine} />
      {/* The bay board: `Service-Bay-Dashboard`, registered at
       *  `/service-bay-dashboard`. */}
      <HubCard to="/service-bay-dashboard" icon="Warehouse" title={t('Bays')} line={bayLine} />
      <HubCard to="/booking-services" icon="Wrench" title={t('Services & prices')} line={serviceLine} />
      <HubCard to="/zatca-settings" icon="FileCheck" title={t('E-invoicing')} line={zatcaLine} />
      <HubCard to="/templates" icon="FileCode" title={t('Message templates')} line={templateLine} />
      <HubCard
        to="/vat-settings"
        icon="Percent"
        title={t('Tax')}
        line={
          <>
            {t('VAT')} <Num>{percentOfBps(profile.data?.vatRateBps ?? VAT_RATE_BPS)}%</Num>
          </>
        }
      />
    </section>
  )
}

function AsideCard({ title, to, linkLabel, children }: { title: string; to: string; linkLabel: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-2.5 p-5">
      <h2 className="m-0 text-[16px] font-bold text-heading">{title}</h2>
      {children}
      <Link to={to} className="self-start text-[13px] font-semibold text-salis-blue hover:underline">
        {linkLabel}
      </Link>
    </Card>
  )
}

const Note = ({ children }: { children: ReactNode }) => <p className="m-0 text-[12.5px] text-muted">{children}</p>

/** Integrations, plan and audit log — each read-only, each linking to the
 *  screen that owns it. */
export function SettingsHubAside() {
  const { t, language } = usePreferences()

  const integrations = useQuery<IntegrationCenterList>({
    queryKey: ['integration-center'],
    queryFn: () => integrationCenterApi!.list(),
    enabled: integrationCenterApi !== null,
  })
  const plan = useQuery<SubscriptionOverview>({
    queryKey: ['subscription'],
    queryFn: () => subscriptionApi!.overview(),
    enabled: subscriptionApi !== null,
  })
  const audit = useQuery<AuditLogEntry[]>({
    queryKey: ['audit-log', 'settings-hub'],
    queryFn: () => auditLogApi!.list({ limit: 3 }),
    enabled: auditLogApi !== null,
  })

  const fromApi = t("Read from the workshop's server, which this build is not connected to, so nothing is shown.")
  const unreadable = t('Your role cannot read this here.')

  const wired = integrations.data?.integrations.filter((i) => i.hasAdapter) ?? []

  return (
    <>
      <AsideCard title={t('Integrations')} to="/integrations" linkLabel={t('All integrations')}>
        {integrationCenterApi === null ? (
          <Note>{fromApi}</Note>
        ) : integrations.isLoading ? (
          <Loading inline label={t('Loading…')} />
        ) : integrations.error ? (
          <Note>{unreadable}</Note>
        ) : wired.length === 0 ? (
          <Note>{t('No integration in this build has an adapter yet.')}</Note>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {wired.map((i) => (
              <li key={i.providerKey} className="flex min-h-[44px] items-center justify-between gap-3 border-t border-border">
                <span className="min-w-0 truncate text-[13.5px] font-semibold text-heading">{language === 'ar' ? i.nameAr : i.nameEn}</span>
                <IntegrationStatusBadge status={i.status} />
              </li>
            ))}
          </ul>
        )}
      </AsideCard>

      <AsideCard title={t('Subscription')} to="/subscription" linkLabel={t('Manage subscription')}>
        {subscriptionApi === null ? (
          <Note>{fromApi}</Note>
        ) : plan.isLoading ? (
          <Loading inline label={t('Loading…')} />
        ) : plan.error || !plan.data ? (
          <Note>{unreadable}</Note>
        ) : (
          <p className="m-0 text-[13.5px] text-body">
            {t('Current plan')}:{' '}
            <span className="font-semibold text-heading">{subscriptionPlanLabel(plan.data, language)}</span>
          </p>
        )}
      </AsideCard>

      <AsideCard title={t('Audit log')} to="/audit-log" linkLabel={t('Open audit log')}>
        {auditLogApi === null ? (
          <Note>{fromApi}</Note>
        ) : audit.isLoading ? (
          <Loading inline label={t('Loading…')} />
        ) : audit.error || !audit.data ? (
          <Note>{unreadable}</Note>
        ) : audit.data.length === 0 ? (
          <Note>{t('Nothing recorded yet.')}</Note>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {audit.data.map((e) => (
              <li key={e.id} className="flex flex-col gap-0.5 border-t border-border py-2">
                <span className="text-[13px] text-body">
                  <span className="font-semibold text-heading">{e.actorName ?? t('System')}</span>
                  {' · '}
                  <span dir="ltr" translate="no" className="font-mono text-[12px]">
                    {e.action} {e.entity}
                  </span>
                </span>
                <span className="text-[12px] text-muted">{formatDate(e.at, language)}</span>
              </li>
            ))}
          </ul>
        )}
      </AsideCard>
    </>
  )
}
