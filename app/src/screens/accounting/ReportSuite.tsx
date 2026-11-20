// Design: project/workshop-flow/ReportsHome.dc.html
// Design (phone): project/workshop-flow/ReportsHome.Mobile.dc.html
import { Link, useNavigate } from 'react-router'
import { Section } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { formatSar } from '@/components/ui/Money'
import { EmptyState } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, usePagedCollection } from '@/data/useCollection'
import { isLive, type CollectionKey } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { BillingPhoneFrame } from '@/screens/finance/billing-phone-parts'
import { ServerScopeNote } from './ReportControls'
import { useInvoicesSummary } from './useFinanceReports'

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
]

function ReportCard({ link }: { link: ReportLink }) {
  const { t } = usePreferences()
  const paged = usePagedCollection(link.countKey ?? 'invoices', undefined)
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

/** The board's key-figure strip, as far as the server answers it:
 *  `GET /invoices/summary` for the whole register — invoiced, paid,
 *  outstanding and output VAT, each a sum the server computed. Live only, like
 *  every aggregate (the fixture build has no summary and says nothing here).
 *
 *  The board also draws jobs, average ticket, gross margin, bay utilisation
 *  and CSAT, and a daily revenue chart with a revenue mix by service line and
 *  week/month/quarter periods. No endpoint computes those, and a browser
 *  adding up one page of rows would report a page as the period (§A10), so
 *  they are not drawn. */
function KeyFigures() {
  const { t } = usePreferences()
  const summary = useInvoicesSummary({})
  if (!isLive) return null
  if (summary.isLoading) return <p className="m-0 text-[13px] text-muted">{t('Summing the period…')}</p>
  if (summary.error || !summary.data) {
    return <ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} />
  }
  const s = summary.data
  return (
    <KpiGrid label="Key figures">
      <KpiCard
        label={t('Invoiced')}
        labelEn="Invoiced"
        icon="FileText"
        value={formatSar(fromHalalas(s.invoicedHalalas))}
        context={`${s.count} ${t('invoices in range')}`}
      />
      <KpiCard label={t('Paid')} labelEn="Paid" icon="CircleCheck" value={formatSar(fromHalalas(s.paidHalalas))} context={t('Received')} />
      <KpiCard
        label={t('Outstanding')}
        labelEn="Outstanding"
        icon="Wallet"
        tone={s.outstandingHalalas > 0 ? 'attention' : 'default'}
        value={formatSar(fromHalalas(s.outstandingHalalas))}
        context={t('Still receivable')}
      />
      <KpiCard label={t('Output VAT')} labelEn="Output VAT" icon="Percent" value={formatSar(fromHalalas(s.vatHalalas))} context={t('On the period')} />
    </KpiGrid>
  )
}

export function Reports() {
  const { t } = usePreferences()
  const { can, canScreen } = useSession()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const visible = REPORT_LINKS.filter((link) => can(link.module, 'v'))

  /** `REPORT_LINKS` above is navigation, not data — a route, an icon and the
   *  module the role must hold to see it — so it stays a constant. The reports
   *  a *user* made are data, and they live on the server: the builder saves a
   *  definition to `savedReports` (`GET /saved-reports`), and this hub is where
   *  you would look for one again. Read through the seam like everything else,
   *  gated on the same accounting grant the builder is, with a real empty state
   *  — the fixture build persists nothing, so it shows exactly that rather than
   *  a list of reports nobody saved. */
  const mayBuild = can('accounting', 'v')
  const { data: saved = [], isLoading, isError, error, refetch } = useCollection('savedReports')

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
      /* `/reports` is in `OWNS_MOBILE_CHROME` (ReportsHome.Mobile): sub-header,
       * one scroller, and «Export» in the action bar for a role that may open it. */
      <BillingPhoneFrame
        backTo="/dashboard"
        title="Reports"
        primary={
          canScreen('Report-Export') ? (
            <Button size="lg" onClick={() => navigate('/report-export')}>
              <Icon name="Download" size={15} />
              {t('Export')}
            </Button>
          ) : null
        }
      >
        <KeyFigures />
        <Section title={t('Available reports')}>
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
      </BillingPhoneFrame>
    )
  }

  return (
    <>
      <PageHeader
        title="Reports"
        titleEn="Reports"
        subtitle="Standard operational and financial reports"
        breadcrumb={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Reports' }]}
        primaryAction={
          canScreen('Report-Export') ? (
            //  «تصدير وجدولة · Export» is the board's single orange action and the dark
            //  board keeps it orange, so it belongs in the header's primary slot
            //  rather than beside it. Drawn secondary, the page had no orange
            //  action at all and the primary slot sat empty.
            <Button size="md" onClick={() => navigate('/report-export')}>
              <Icon name="Download" size={15} />
              {t('Export')}
            </Button>
          ) : null
        }
      />
      <KeyFigures />
      <Section
        title={t('Available reports')}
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
