// Design: project/workshop-flow/ReportsHome.dc.html (and .Mobile)
import { Link } from 'react-router'
import { Section } from '@/components/shell/FeatureScreen'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, usePagedCollection } from '@/data/useCollection'
import { isLive, type CollectionKey } from '@/data/repository'
import { REPORT_NEEDS } from '@/data/report-needs'
import { ServerScopeNote } from './ReportControls'
import { ReportsOverview } from './report-suite/overview'

/* SalesReports, ReportsAnalytics and CustomReports live in `./report-suite/`,
 * one file each; this path stays the barrel the routes and tests import from. */
export { SalesReports } from './report-suite/sales'
export { ReportsAnalytics } from './report-suite/analytics'
export { CustomReports } from './report-suite/builder'

/** The reporting suite: a hub, an analytics overview, a revenue report, and a
 *  report builder. They share one discipline, stated once here.
 *
 *  A report renders figures the server computed and never sums a money column
 *  itself. Where a screen counts things, it counts records; where it charts
 *  money, each bar or slice is one record's own server figure; where a period
 *  total is the natural thing to show, it shows `AggregateGapNotice` naming the
 *  endpoint that would compute it, because a browser adding up a paginated read
 *  is adding up one page. This is §A10: the server computes, the client displays.
 */

/* ══════════════════════════════════════════════ Reports — the hub ═════════ */

interface ReportLink {
  name: string
  description: string
  route: string
  icon: string
  module: string
  /** Modules the report reads besides `module`. The card shows only when the
   *  role may view every one, so a role never lands on a report that fails
   *  with a 403 halfway down the page. */
  alsoNeeds?: readonly string[]
  /** The collection whose server-side record count this card shows, if any. */
  countKey?: CollectionKey
  /** Named when the surface is honest about a missing server capability. */
  gapped?: boolean
}

const REPORT_LINKS: readonly ReportLink[] = [
  {
    name: 'Sales Reports',
    description: 'Revenue, VAT and receivable by invoice',
    route: '/sales-reports',
    icon: 'TrendingUp',
    module: 'invoices',
    countKey: 'invoices',
  },
  {
    name: 'Analytics Overview',
    description: 'Cross-module distributions and largest movers',
    route: '/reports-analytics',
    icon: 'PieChart',
    module: 'execreports',
  },
  {
    name: 'Tax Management',
    description: 'Output VAT at the ZATCA rate',
    route: '/tax-management',
    icon: 'Percent',
    module: 'accounting',
  },
  {
    name: 'Bank Reconciliation',
    description: 'Recorded cash against the bank statement',
    route: '/bank-reconciliation',
    icon: 'Landmark',
    module: 'accounting',
    countKey: 'receipts',
    gapped: true,
  },
  {
    name: 'Custom Reports',
    description: 'Build a report over any ledger source',
    route: '/custom-reports',
    icon: 'Table',
    module: 'accounting',
  },
  {
    name: 'Financial Reports',
    description: 'Balance sheet, P&L and trial balance',
    route: '/financial-reports',
    icon: 'FileText',
    module: 'accounting',
    countKey: 'journalEntries',
  },
  /* Audit RH4, RP11, RPR10: the storekeeper, the procurement officer and HR
   * hold `reports:v`, yet the library listed only finance reports, so each
   * was told no report was available while their own reports opened by
   * typing the address. These are those reports. HR now has one of its own
   * too: the headcount and payroll report the build plan called for. */
  {
    name: 'HR Reports',
    description: 'Headcount, payroll runs and recorded time',
    route: '/hr-reports',
    icon: 'FileBarChart',
    module: 'hr',
  },
  {
    name: 'Inventory Reports',
    description: 'Stock movements and valuation by part',
    route: '/inventory-reports',
    icon: 'Package',
    module: 'reports',
    alsoNeeds: REPORT_NEEDS.InventoryReports,
  },
  {
    name: 'Procurement Reports',
    description: 'Supplier spend, open orders and lead times',
    route: '/purchase-agent-reports',
    icon: 'ShoppingCart',
    module: 'procurement',
  },
  {
    name: 'Workshop Reports',
    description: 'Jobs and technician output',
    route: '/workshop-reports',
    icon: 'Wrench',
    module: 'reports',
    alsoNeeds: REPORT_NEEDS.WorkshopReports,
  },
  {
    name: 'Operational Reports',
    description: 'Throughput, bookings and bay use',
    route: '/operational-reports',
    icon: 'Activity',
    module: 'reports',
    alsoNeeds: REPORT_NEEDS.OperationalReports,
  },
]

function ReportCard({ link }: { link: ReportLink }) {
  const { t } = usePreferences()
  /* Read the count only for a card that shows one. The fallback key used to
   * fire an invoices read for every card, which a role without invoice view
   * (HR, the storekeeper) saw fail as soon as it opened the library. */
  const paged = usePagedCollection(link.countKey ?? 'invoices', undefined, {
    enabled: Boolean(link.countKey),
  })
  const total = link.countKey ? paged.data?.page.total : undefined

  return (
    <Link
      to={link.route}
      className="flex items-start gap-3 rounded-lg border border-border bg-card p-4 no-underline transition-colors duration-150 hover:border-salis-blue hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
    >
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2.5 text-salis-blue">
        <Icon name={link.icon} size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm font-bold text-heading">
          {t(link.name)}
          {link.gapped && !isLive ? (
            <span className="rounded bg-salis-orange/[.12] px-1.5 py-0.5 text-xs font-semibold text-salis-orange-ink">
              {t('Partial data')}
            </span>
          ) : null}
        </p>
        <p className="mt-0.5 text-[12px] text-muted">{t(link.description)}</p>
        {link.countKey ? (
          <p className="mt-1.5 text-xs text-muted">
            {total == null ? (
              t('Counting…')
            ) : (
              <>
                <span className="font-mono text-body" dir="ltr">
                  {total}
                </span>{' '}
                {t('records on the server')}
              </>
            )}
          </p>
        ) : null}
      </div>
      <Icon name="ArrowRight" size={15} className="mt-1 flex-shrink-0 text-muted" />
    </Link>
  )
}

export function Reports() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const visible = REPORT_LINKS.filter(
    (link) => can(link.module, 'v') && (link.alsoNeeds ?? []).every((mod) => can(mod, 'v'))
  )
  /* The overview is a period summary of invoices; a role without invoice view
   * got an error box at the top of the page (audit RH4). */
  const overview = can('invoices', 'v') ? <ReportsOverview /> : null

  /** `REPORT_LINKS` above is navigation, not data — a route, an icon and the
   *  module the role must hold to see it — so it stays a constant. The reports
   *  a *user* made are data, and they live on the server: the builder saves a
   *  definition to `savedReports` (`GET /saved-reports`), and this hub is where
   *  you would look for one again. Read through the seam like everything else,
   *  gated on the same accounting grant the builder is, with a real empty state
   *  — the fixture build persists nothing, so it shows exactly that rather than
   *  a list of reports nobody saved. */
  const mayBuild = can('accounting', 'v')
  const { data: saved = [], isLoading, isError, error, refetch } = useCollection(
    'savedReports',
    undefined,
    { enabled: mayBuild }
  )

  const savedSection = mayBuild ? (
    <Section title={t('Saved reports')} subtitle={t('Persist this definition and reuse it later')}>
      {isLoading ? (
        <p className="text-[13px] text-muted">{t('Loading saved reports…')}</p>
      ) : isError ? (
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
      ) : saved.length === 0 ? (
        <EmptyState
          icon="Table"
          title={t('No saved reports yet')}
          description={t('Save the current definition to reuse it.')}
        />
      ) : (
        <div className="flex flex-col gap-2">
          {saved.map((row, index) => (
            <Link
              key={String((row as { _id?: string })._id ?? `${row.name}-${index}`)}
              to="/custom-reports"
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 no-underline transition-colors duration-150 hover:border-salis-blue hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
            >
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-heading">{row.name}</span>
                <span className="mt-0.5 block text-xs text-muted">
                  <span dir="ltr" className="font-mono">
                    {row.source || '—'}
                  </span>
                  {row.owner ? ` · ${row.owner}` : ''}
                </span>
              </span>
              <Icon name="ArrowRight" size={15} className="flex-shrink-0 text-muted" />
            </Link>
          ))}
        </div>
      )}
    </Section>
  ) : null

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="FileText" title={t('Reports')} />
        {overview}
        <Section title={t('Report library')}>
          {visible.length === 0 ? (
            <EmptyState
              icon="Lock"
              title={t('No reports available to your role')}
              description={t('Your role does not have view access to any reporting module.')}
            />
          ) : (
            <div className="flex flex-col gap-3">
              {visible.map((link) => (
                <ReportCard key={link.route} link={link} />
              ))}
            </div>
          )}
          <ServerScopeNote />
        </Section>
        {savedSection}
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Reports"
        titleEn="Reports"
        subtitle="Reports and analytics"
        breadcrumb={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Reports' }]}
      />
      {overview}
      <Section
        title={t('Report library')}
        subtitle={t('Each opens a report over live server data')}
      >
        {visible.length === 0 ? (
          <EmptyState
            icon="Lock"
            title={t('No reports available to your role')}
            description={t('Your role does not have view access to any reporting module.')}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {visible.map((link) => (
              <ReportCard key={link.route} link={link} />
            ))}
          </div>
        )}
        <ServerScopeNote />
      </Section>
      {savedSection}
    </>
  )
}
