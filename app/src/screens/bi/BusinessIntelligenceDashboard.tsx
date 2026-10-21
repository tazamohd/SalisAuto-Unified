import { FeatureHeader, Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Card } from '@/components/ui/Card'
import { formatSar } from '@/components/ui/Money'
import { EmptyState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { biReports, type BiMonth } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { PeriodNote, PeriodPicker, ReportState, usePeriodChoice } from '@/screens/accounting/PeriodControls'
import { ReportGap, ServerTotalsNote } from '@/screens/accounting/ReportControls'
import { HalalasCell } from '@/screens/accounting/StatementViews'
import { DataModeBadge } from '@/components/shell/DataModeBadge'
import { BarList } from './BiViews'
import { useBiOverview } from './useBiReports'

/** Business Intelligence Dashboard (BLK-013 wave 2, pack AA) — the period month
 *  by month, from `GET /bi/reports/overview`'s `monthly` series: revenue,
 *  expense and net income from the posted ledger, invoices raised and their
 *  value, and job cards opened. A month appears only when something was
 *  recorded in it; the chart never pads the series with invented zeros. */
export function BusinessIntelligenceDashboard() {
  const { t } = usePreferences()
  const { choice, setChoice, query } = usePeriodChoice()
  const report = useBiOverview(query)
  const data = report.data

  const header = (
    <FeatureHeader
      icon="LineChart"
      title="Business Intelligence Dashboard"
      subtitle="Month by month, from the ledger and the records"
      badge={<DataModeBadge screen="Business-Intelligence-Dashboard" apiConfigured={biReports !== null} />}
      actions={
        biReports ? <PeriodPicker value={choice} onChange={setChoice} currentYear={data?.period.currentYear} /> : null
      }
    />
  )

  if (biReports === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="LineChart"
          title="Business Intelligence Dashboard"
          collection="GET /bi/reports/overview"
          detail="The monthly series is aggregated by the server. This build has no API configured, so no figure is shown."
        />
      </div>
    )
  }

  const stats: Stat[] = data
    ? [
        { label: 'Revenue', value: formatSar(fromHalalas(data.ledger.revenueHalalas)), caption: 'Posted to the ledger', highlight: true },
        { label: 'Expense', value: formatSar(fromHalalas(data.ledger.expenseHalalas)), caption: 'Posted to the ledger' },
        { label: 'Invoices Raised', value: data.invoices.count, caption: 'Less drafts and cancellations', tone: 'info' },
        { label: 'Months With Activity', value: data.monthly.length, caption: 'In the period' },
      ]
    : []

  const columns: Column<BiMonth>[] = [
    { header: 'Month', cell: (m) => m.month, code: true },
    { header: 'Revenue', cell: (m) => <HalalasCell value={m.revenueHalalas} />, className: 'text-end' },
    { header: 'Expense', cell: (m) => <HalalasCell value={m.expenseHalalas} />, className: 'text-end' },
    { header: 'Net Income', cell: (m) => <HalalasCell value={m.netIncomeHalalas} strong />, className: 'text-end' },
    { header: 'Invoices', cell: (m) => m.invoiceCount, className: 'text-end' },
    { header: 'Invoiced', cell: (m) => <HalalasCell value={m.invoicedHalalas} />, className: 'text-end' },
    { header: 'Jobs Opened', cell: (m) => m.jobsOpened, className: 'text-end' },
  ]

  const money = (v: number) => <HalalasCell value={v} />

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <ReportState
        isLoading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
        label="Loading the dashboard..."
      />
      {data ? (
        <>
          <PeriodNote period={data.period} />
          <ServerTotalsNote endpoint="GET /bi/reports/overview" />
          {/* The series lists only months with something recorded, so an empty
            * series with zero ledger and invoice totals is a period in which
            * nothing happened. Charts of nothing would say the same, less
            * plainly; the period picker above stays so another can be chosen. */}
          {data.monthly.length === 0 &&
          data.ledger.revenueHalalas === 0 &&
          data.ledger.expenseHalalas === 0 &&
          data.invoices.count === 0 ? (
            <Card className="p-6">
              <EmptyState
                icon="LineChart"
                title="No activity in this period"
                description="No month in this period has a ledger posting, an invoice or a job card. Choose another period above."
              />
            </Card>
          ) : (
            <>
              <StatRow stats={stats} />
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Section title="Net income by month" subtitle="Posted revenue less expense">
                  <BarList
                    caption="Net income by month"
                    rows={data.monthly.map((m) => ({ key: m.month, label: <span dir="ltr" className="font-mono">{m.month}</span>, value: m.netIncomeHalalas }))}
                    format={money}
                  />
                </Section>
                <Section title="Invoiced by month" subtitle="Invoices raised, less drafts and cancellations">
                  <BarList
                    caption="Invoiced by month"
                    rows={data.monthly.map((m) => ({ key: m.month, label: <span dir="ltr" className="font-mono">{m.month}</span>, value: m.invoicedHalalas }))}
                    format={money}
                  />
                </Section>
              </div>
              <Section title="Monthly detail">
                <DataTable
                  caption="Monthly detail"
                  columns={columns}
                  rows={data.monthly}
                  rowKey={(m) => m.month}
                  mobileCard={(m) => (
                    <>
                      <MobileCardHeader title={m.month} trailing={<HalalasCell value={m.netIncomeHalalas} strong />} />
                      <MobileCardRow label={t('Revenue')}>
                        <HalalasCell value={m.revenueHalalas} />
                      </MobileCardRow>
                      <MobileCardRow label={t('Invoiced')}>
                        <HalalasCell value={m.invoicedHalalas} />
                      </MobileCardRow>
                      <MobileCardRow label={t('Jobs Opened')} value={String(m.jobsOpened)} />
                    </>
                  )}
                />
              </Section>
            </>
          )}
        </>
      ) : null}
    </div>
  )
}
