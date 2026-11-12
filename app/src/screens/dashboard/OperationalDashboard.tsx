import { Link } from 'react-router'
import { Card, CardHeader } from '@/components/ui/Card'
import { CHART_COLORS } from '@/components/ui/Charts'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { PriorityBadge, ServiceBadge, StatusBadge } from '@/components/ui/Badge'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/shell/AppShell'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, usePagedCollection } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useRevenueMetric, useJobStatusCounts } from './kpis'
import { jobStatusFor } from '@/screens/workshop/stages'
import { MetricCard } from '@/components/dashboard/DashboardCards'
import { ExpiryAlertsCard } from './ExpiryAlertsCard'

/** Owner / Super Admin / Test — the reference implementation every other
 *  operational screen follows: PageHeader → metric row → pipeline strip →
 *  charts → table. */
export function OperationalDashboard() {
  const { t, rtl } = usePreferences()
  const { userName } = useSession()
  const isMobile = useIsMobile()
  const { data: jobs = [], isLoading, isError, error, refetch } = useCollection('jobs')
  const { data: parts = [] } = useCollection('parts')
  const customers = usePagedCollection('customers', { pageSize: 1 })
  const revenue = useRevenueMetric()

  if (isLoading) return <Loading label="Loading dashboard..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const statusCounts = useJobStatusCounts(jobs)
  const totalJobs = jobs.length
  /* The canonical status of every card, from the shared rule — so the
   * dashboard's "active" figure counts exactly the cards the job queue and
   * the job card itself call active (SAL-08). */
  const jobStatuses = jobs.map((job) => jobStatusFor(job))
  const activeJobs = jobStatuses.filter((status) => status.key !== 'delivered' && status.key !== 'cancelled').length
  const pendingCount = statusCounts.find((s) => s.st === 'pending')?.count ?? 0
  const inProgressCount = statusCounts.find((s) => s.st === 'in_progress')?.count ?? 0
  const customerCount = customers.data?.page.total
  const inStockParts = parts.filter((p) => p.stock > p.reorder).length
  const stockPct = parts.length > 0 ? Math.round((inStockParts / parts.length) * 100) : null

  const donutTotal = statusCounts.reduce((sum, s) => sum + s.count, 0)
  let cursor = 0
  const donutGradient = donutTotal > 0
    ? statusCounts.map((s, index) => {
        const start = (cursor / donutTotal) * 100
        cursor += s.count
        const end = (cursor / donutTotal) * 100
        return `${CHART_COLORS[index % CHART_COLORS.length]} ${start.toFixed(2)}% ${end.toFixed(2)}%`
      }).join(',')
    : 'var(--border) 0% 100%'

  const jobColumns: Column<(typeof jobs)[number]>[] = [
    { header: 'Job Card', cell: (job) => job.id, code: true },
    { header: 'Customer', cell: (job) => job.cust },
    { header: 'Vehicle', cell: (job) => job.veh },
    { header: 'Service', cell: (job) => <ServiceBadge value={job.svc} label={t(job.svc.replace(/_/g, ' '))} /> },
    { header: 'Priority', cell: (job) => <PriorityBadge value={job.pr} label={t(job.pr)} /> },
    { header: 'Status', cell: (job) => <StatusBadge value={jobStatusFor(job).key} label={t(jobStatusFor(job).label)} /> },
  ]

  const donutChart = (size: number, ringInset: number, totalTextSize: string) => (
    <div
      className="relative flex-shrink-0 rounded-full"
      style={{ height: size, width: size, background: `conic-gradient(${donutGradient})` }}
    >
      <div
        className="absolute flex flex-col items-center justify-center rounded-full bg-card"
        style={{ inset: ringInset }}
      >
        <span className={`font-display ${totalTextSize} font-black text-heading`}>{donutTotal}</span>
        <span className="text-[11px] text-muted">{t('jobs')}</span>
      </div>
    </div>
  )

  const legend = (gap: string) => (
    <div className={`flex flex-col ${gap}`}>
      {statusCounts.map((s, index) => (
        <div key={s.st} className="flex items-center gap-2 text-[13px]">
          <span
            className="h-2.5 w-2.5 flex-shrink-0 rounded-[3px]"
            style={{ background: CHART_COLORS[index % CHART_COLORS.length] }}
          />
          <span className="min-w-[90px] text-body">{t(s.label)}</span>
          <span className="font-mono text-xs text-muted">{s.count}</span>
        </div>
      ))}
    </div>
  )

  if (isMobile) {
    /* `Dashboard.Mobile.dc.html`: a compact header, two full-width actions,
     * the metrics and the pipeline as horizontal strips (one card ~78% of the
     * viewport so the next one peeks in), the two charts stacked, and the
     * latest job cards as a card list. The strips bleed to the screen edge
     * (`-mx-4 px-4`) exactly as the design's 16px gutter does. */
    return (
      <>
        <MobilePageHeader
          icon="Sparkles"
          title={t('Dashboard')}
          subtitle={
            <>
              {t('Welcome back,')}{' '}
              <span className="font-semibold text-heading">{userName}</span>
            </>
          }
        />

        <div className="flex gap-2">
          <Button variant="outline" size="md" className="h-10 flex-1">
            <Icon name="FileText" size={16} />
            {t('New Job Card')}
          </Button>
          <Button size="md" className="h-10 flex-1">
            <Icon name="Car" size={16} />
            {t('Add Vehicle')}
          </Button>
        </div>

        {/* ── Metrics strip ────────────────────────────────────────────── */}
        <div
          role="region"
          aria-label={t('Metrics')}
          tabIndex={0}
          className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
        >
          <MobileMetric
            icon="DollarSign"
            iconTint="var(--tint-blue)"
            iconColor="var(--salis-blue)"
            label={t('Total Revenue')}
            value={revenue.value}
            orbGradient="linear-gradient(135deg,var(--salis-blue),var(--salis-blue-bright))"
            orbIcon="TrendingUp"
            footer={revenue.footer}
          />
          <MobileMetric
            icon="Wrench"
            iconTint="var(--tint-bright)"
            iconColor="var(--salis-blue-bright)"
            label={t('Active Jobs')}
            value={String(activeJobs)}
            orbGradient="linear-gradient(135deg,var(--salis-blue-bright),var(--chart-3))"
            orbIcon="Gauge"
            footer={
              <div className="flex flex-wrap gap-1.5">
                <span className="rounded-full border border-salis-orange/[.3] bg-tint-orange px-2 py-0.5 text-[11px] font-medium text-salis-orange-ink">
                  {pendingCount} {t('pending')}
                </span>
                <span className="rounded-full border border-salis-bright/[.3] bg-tint-bright px-2 py-0.5 text-[11px] font-medium text-salis-bright-ink">
                  {inProgressCount} {t('active')}
                </span>
              </div>
            }
          />
          <MobileMetric
            icon="Users"
            iconTint="var(--tint-navy)"
            iconColor="var(--salis-navy)"
            label={t('Customers')}
            value={customerCount !== undefined ? String(customerCount) : '—'}
            orbGradient="linear-gradient(135deg,var(--salis-navy),var(--navy-dark))"
            orbIcon="Target"
          />
          <MobileMetric
            icon="Package"
            iconTint="var(--tint-orange)"
            iconColor="var(--salis-orange)"
            label={t('Inventory')}
            value={stockPct !== null ? `${stockPct}%` : '—'}
            orbGradient="linear-gradient(135deg,var(--salis-orange),var(--orange-light))"
            orbIcon="ShieldCheck"
            footer={
              parts.length > 0 ? (
                <span className="text-xs text-salis-orange-ink">
                  {inStockParts}/{parts.length} {t('in stock')}
                </span>
              ) : null
            }
          />
        </div>

        {/* ── Pipeline strip ───────────────────────────────────────────── */}
        <div>
          <h3 className="mb-3 text-sm font-bold text-heading">{t('Pipeline')}</h3>
          <div
            role="region"
            aria-label={t('Pipeline')}
            tabIndex={0}
            className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
          >
            {statusCounts.map((stage) => (
              <Card key={stage.label} className="flex flex-[0_0_100px] flex-col gap-2 p-3">
                <span
                  className="flex w-fit rounded-lg p-2 text-white shadow-md"
                  style={{ background: stage.gradient }}
                >
                  <Icon name={stage.icon} size={16} />
                </span>
                <div>
                  <h4 className="font-display text-xl font-black text-heading">{stage.count}</h4>
                  <p className="text-[11px] font-medium text-muted">{t(stage.label)}</p>
                </div>
              </Card>
            ))}
            <Card className="flex flex-[0_0_100px] flex-col gap-2 p-3">
              <span
                className="flex w-fit rounded-lg p-2 text-white shadow-md"
                style={{ background: 'linear-gradient(135deg,var(--text-muted),var(--neutral-400))' }}
              >
                <Icon name="Activity" size={16} />
              </span>
              <div>
                <h4 className="font-display text-xl font-black text-heading">{totalJobs}</h4>
                <p className="text-[11px] font-medium text-muted">{t('Total')}</p>
              </div>
            </Card>
          </div>
        </div>

        {/* The documents coming up for expiry — the daily job's list, read as
         * it stands. */}
        <ExpiryAlertsCard />

        {/* ── Charts, stacked ──────────────────────────────────────────── */}
        <Card className="p-4">
          <CardHeader icon="TrendingUp" title={t('Revenue Trend')} className="mb-4" />
          <RevenueTrendChart label={t('Revenue Trend')} />
        </Card>

        <Card className="p-4">
          <CardHeader icon="BarChart3" title={t('Job Status')} className="mb-4" />
          <div className="flex flex-wrap items-center gap-5">
            {donutChart(140, 28, 'text-2xl')}
            {legend('gap-1.5')}
          </div>
        </Card>

        {/* ── Latest job cards ─────────────────────────────────────────── */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-heading">{t('Latest Job Cards')}</h3>
            <Link
              to="/job-cards"
              className="inline-flex h-9 items-center gap-1 rounded px-2 font-action text-[13px] font-medium text-salis-blue no-underline hover:bg-salis-blue/[.08] hover:no-underline"
            >
              {t('View All')}
              <Icon name="ArrowUpRight" size={14} />
            </Link>
          </div>
          <DataTable
            caption="Latest job cards"
            columns={jobColumns}
            rows={jobs}
            rowKey={(job) => job.id}
            mobileCard={(job) => (
              <>
                <MobileCardHeader
                  title={job.id}
                  code
                  trailing={<StatusBadge value={jobStatusFor(job).key} label={t(jobStatusFor(job).label)} />}
                />
                <MobileCardRow>
                  {job.cust} · {job.veh}
                </MobileCardRow>
                <div className="flex flex-wrap gap-2">
                  <ServiceBadge value={job.svc} label={t(job.svc.replace(/_/g, ' '))} />
                  <PriorityBadge value={job.pr} label={t(job.pr)} />
                </div>
              </>
            )}
          />
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        icon="Sparkles"
        title={t('Dashboard')}
        subtitle={
          <>
            {t('Welcome back,')}{' '}
            <span className="font-semibold text-heading">{userName}</span>
          </>
        }
        actions={
          <>
            <Button variant="outline" size="md">
              <Icon name="FileText" size={16} />
              {t('New Job Card')}
            </Button>
            <Button size="md">
              <Icon name="Car" size={16} />
              {t('Add Vehicle')}
            </Button>
          </>
        }
      />

      {/* ── Metrics ─────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon="DollarSign"
          iconTint="var(--tint-blue)"
          iconColor="var(--salis-blue)"
          label={t('Total Revenue')}
          value={revenue.value}
          orbGradient="linear-gradient(135deg,var(--salis-blue),var(--salis-blue-bright))"
          orbIcon="TrendingUp"
          orbShadow="rgba(10,94,215,.2)"
          footer={revenue.footer}
        />

        <MetricCard
          icon="Wrench"
          iconTint="var(--tint-bright)"
          iconColor="var(--salis-blue-bright)"
          label={t('Active Jobs')}
          value={String(activeJobs)}
          orbGradient="linear-gradient(135deg,var(--salis-blue-bright),var(--chart-3))"
          orbIcon="Gauge"
          orbShadow="rgba(11,179,255,.2)"
          footer={
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-salis-orange/[.3] bg-tint-orange px-2.5 py-0.5 text-xs font-medium text-salis-orange-ink">
                {pendingCount} {t('pending')}
              </span>
              <span className="rounded-full border border-salis-bright/[.3] bg-tint-bright px-2.5 py-0.5 text-xs font-medium text-salis-bright-ink">
                {inProgressCount} {t('active')}
              </span>
            </div>
          }
        />

        <MetricCard
          icon="Users"
          iconTint="var(--tint-navy)"
          iconColor="var(--salis-navy)"
          label={t('Customers')}
          value={customerCount !== undefined ? String(customerCount) : '—'}
          orbGradient="linear-gradient(135deg,var(--salis-navy),var(--navy-dark))"
          orbIcon="Target"
          orbShadow="rgba(11,31,59,.2)"
        />

        <MetricCard
          icon="Package"
          iconTint="var(--tint-orange)"
          iconColor="var(--salis-orange)"
          label={t('Inventory')}
          value={stockPct !== null ? `${stockPct}%` : '—'}
          footer={
            parts.length > 0 ? (
              <span className="text-xs text-salis-orange-ink">
                {inStockParts}/{parts.length} {t('in stock')}
              </span>
            ) : null
          }
          orb={
            /* Stock level reads as a ring rather than a number-in-a-circle. */
            <div className="relative h-14 w-14 flex-shrink-0">
              <svg width="56" height="56" className="-rotate-90" aria-hidden>
                <circle cx="28" cy="28" r="24" stroke="rgba(249,115,22,.2)" strokeWidth="6" fill="none" />
                <circle
                  cx="28"
                  cy="28"
                  r="24"
                  stroke="var(--salis-orange)"
                  strokeWidth="6"
                  fill="none"
                  strokeDasharray={`${((stockPct ?? 0) / 100) * 150} 150`}
                  strokeLinecap="round"
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-salis-orange-ink">
                <Icon name="ShieldCheck" size={20} />
              </span>
            </div>
          }
        />
      </div>

      {/* ── Pipeline ────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        {statusCounts.map((stage) => (
          <Card
            key={stage.label}
            className="flex flex-col items-center gap-3 p-4 transition-all duration-300 hover:-translate-y-1 hover:border-salis-blue/[.3] hover:shadow-lg"
          >
            <span
              className="flex rounded-lg p-3 text-white shadow-lg"
              style={{ background: stage.gradient }}
            >
              <Icon name={stage.icon} size={20} />
            </span>
            <div className="text-center">
              <p className="font-display text-2xl font-black text-heading">{stage.count}</p>
              <p className="mt-1 text-xs font-medium text-muted">{t(stage.label)}</p>
            </div>
          </Card>
        ))}
        <Card className="flex flex-col items-center gap-3 p-4 transition-all duration-300 hover:-translate-y-1 hover:border-salis-blue/[.3] hover:shadow-lg">
          <span
            className="flex rounded-lg p-3 text-white shadow-lg"
            style={{ background: 'linear-gradient(135deg,var(--text-muted),var(--neutral-400))' }}
          >
            <Icon name="Activity" size={20} />
          </span>
          <div className="text-center">
            <p className="font-display text-2xl font-black text-heading">{totalJobs}</p>
            <p className="mt-1 text-xs font-medium text-muted">{t('Total')}</p>
          </div>
        </Card>
      </div>

      {/* The documents coming up for expiry — the daily job's list, read as
       * it stands. */}
      <ExpiryAlertsCard />

      {/* ── Charts ──────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <CardHeader icon="TrendingUp" title={t('Revenue Trend')} className="mb-6" />
          <RevenueTrendChart label={t('Revenue Trend')} />
        </Card>

        <Card className="p-6">
          <CardHeader icon="BarChart3" title={t('Job Status')} className="mb-6" />
          <div className="flex flex-wrap items-center gap-6">
            {donutChart(180, 36, 'text-[28px]')}
            {legend('gap-2')}
          </div>
        </Card>
      </div>

      {/* ── Latest job cards ────────────────────────────────────────────── */}
      <div>
        <CardHeader
          icon="ClipboardList"
          title={t('Latest Job Cards')}
          className="mb-4"
          action={
            <Link
              to="/job-cards"
              className="inline-flex h-9 items-center gap-1.5 rounded px-3 font-action text-[13px] font-medium text-salis-blue no-underline transition-colors duration-150 hover:bg-salis-blue/[.08] hover:no-underline"
            >
              {t('View All')}
              <Icon name="ArrowUpRight" size={14} />
            </Link>
          }
        />
        <DataTable
          caption="Latest job cards"
          columns={jobColumns}
          rows={jobs}
          rowKey={(job) => job.id}
          mobileCard={(job) => (
            <>
              <MobileCardHeader
                title={job.id}
                code
                trailing={<StatusBadge value={job.st} label={t(job.st.replace(/_/g, ' '))} />}
              />
              <MobileCardRow>{job.cust}</MobileCardRow>
              <MobileCardRow>{job.veh}</MobileCardRow>
              <MobileCardRow label={t('Service')}>
                <ServiceBadge value={job.svc} label={t(job.svc.replace(/_/g, ' '))} />
              </MobileCardRow>
              <MobileCardRow label={t('Priority')}>
                <PriorityBadge value={job.pr} label={t(job.pr)} />
              </MobileCardRow>
            </>
          )}
          footer={
            <div className="flex items-center justify-between px-6 pb-5 pt-4">
              <span className="text-[13px] text-muted">
                {t('Showing')} {jobs.length} {t('of')} {totalJobs}
              </span>
              <PageButton label={t('Previous page')} icon={rtl ? 'ChevronRight' : 'ChevronLeft'} />
            </div>
          }
        />
      </div>
    </>
  )
}

function RevenueTrendChart({ label }: { label: string }) {
  const { t } = usePreferences()
  return (
      <svg viewBox="0 0 600 260" className="block h-auto w-full" role="img" aria-label={label}>
        <defs>
          <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--salis-blue)" stopOpacity="0.4" />
            <stop offset="100%" stopColor="var(--salis-blue)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${REVENUE_PATH} L580,220 L20,220 Z`} fill="url(#revGrad)" />
        <path d={REVENUE_PATH} fill="none" stroke="var(--salis-blue)" strokeWidth="2.5" />
        {MONTHS.map((month, i) => (
          <text
            key={month}
            x={20 + i * 112}
            y="244"
            fontSize="11"
            fill="var(--text-muted)"
            textAnchor="middle"
            fontFamily="Inter,sans-serif"
          >
            {t(month)}
          </text>
        ))}
      </svg>
  )
}

/** One card of the mobile metrics strip: ~78% of the viewport so the next
 *  card peeks in and says the row scrolls. */
function MobileMetric({
  icon,
  iconTint,
  iconColor,
  label,
  value,
  footer,
  orbGradient,
  orbIcon,
}: {
  icon: string
  iconTint: string
  iconColor: string
  label: string
  value: string
  footer?: React.ReactNode
  orbGradient: string
  orbIcon: string
}) {
  return (
    <Card className="flex-[0_0_78%] snap-start rounded-[14px] p-4">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <span className="flex rounded-lg p-1.5" style={{ background: iconTint, color: iconColor }}>
              <Icon name={icon} size={16} />
            </span>
            <span className="text-xs font-medium text-muted">{label}</span>
          </div>
          <h3 className="font-display text-2xl font-black text-heading">{value}</h3>
          {footer}
        </div>
        <div
          className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-white"
          style={{ background: orbGradient }}
        >
          <Icon name={orbIcon} size={22} />
        </div>
      </div>
    </Card>
  )
}

function PageButton({ label, icon }: { label: string; icon: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded border border-border bg-card text-body hover:border-salis-blue hover:text-salis-blue focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
    >
      <Icon name={icon} size={14} />
    </button>
  )
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'] as const

const REVENUE_PATH =
  'M20,121 C57,112 95,94 132,94 C169,94 207,106 244,106 C281,106 319,81 356,69 C393,57 431,55 468,49 C505,43 543,29 580,22'
