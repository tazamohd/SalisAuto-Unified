import { FeatureHeader, Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Card } from '@/components/ui/Card'
import { formatSar } from '@/components/ui/Money'
import { EmptyState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { biReports, type BiBranch, type ProfitReport } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import {
  formatBps,
  PeriodNote,
  PeriodPicker,
  ReportState,
  usePeriodChoice,
} from '@/screens/accounting/PeriodControls'
import { ReportGap, ServerTotalsNote } from '@/screens/accounting/ReportControls'
import { HalalasCell } from '@/screens/accounting/StatementViews'
import { BarList } from './BiViews'
import { DataModeBadge } from '@/components/shell/DataModeBadge'
import { RevenueByService } from './RevenueByService'
import { useProfitReport } from './useBiReports'

/** Profit Analysis (BLK-013 wave 2, pack AA), from `GET /bi/reports/profit`.
 *
 *  The period's profit from the posted ledger, taken apart three ways: by
 *  account (each revenue and expense account, with its share of revenue), by
 *  month, and by the branch each line was posted in. The total is the same
 *  one the Profit and Loss Account and `net-income-by-year` report for the same
 *  dates. Margin and shares are the server's basis points — one division,
 *  done there — and absent, not zero, when there is no revenue to divide by. */
type ProfitAccount = ProfitReport['accounts'][number]

/** True when the period has nothing posted to a revenue or expense account.
 *  Every total, account, month and branch figure must be zero, so a non-zero
 *  one is never hidden behind the empty state — a 0.0% margin over nothing
 *  would read like a period that broke even. */
function nothingPosted(data: ProfitReport): boolean {
  return (
    data.revenueHalalas === 0 &&
    data.expenseHalalas === 0 &&
    data.netIncomeHalalas === 0 &&
    data.accounts.every((a) => a.amountHalalas === 0) &&
    data.byMonth.every((m) => m.revenueHalalas === 0 && m.expenseHalalas === 0 && m.netIncomeHalalas === 0) &&
    data.byBranch.every((b) => b.revenueHalalas === 0 && b.expenseHalalas === 0 && b.netIncomeHalalas === 0)
  )
}

export function ProfitAnalysis() {
  const { t } = usePreferences()
  const { choice, setChoice, query } = usePeriodChoice()
  const report = useProfitReport(query)
  const data = report.data

  const header = (
    <FeatureHeader
      icon="TrendingUp"
      title="Profit Analysis"
      subtitle="Profit by account, month and branch, from the posted ledger"
      badge={<DataModeBadge screen="Profit-Analysis" apiConfigured={biReports !== null} />}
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
          icon="TrendingUp"
          title="Profit Analysis"
          collection="GET /bi/reports/profit"
          detail="Profit is derived by the server from the posted ledger. This build has no API configured, so no figure is shown."
        />
      </div>
    )
  }

  const stats: Stat[] = data
    ? [
        {
          label: 'Net Income',
          value: formatSar(fromHalalas(data.netIncomeHalalas)),
          caption: 'Revenue less expense',
          highlight: true,
        },
        { label: 'Net Margin', value: formatBps(data.marginBps), caption: 'Net income over revenue', tone: 'info' },
        { label: 'Revenue', value: formatSar(fromHalalas(data.revenueHalalas)), caption: 'Posted in period' },
        { label: 'Expense', value: formatSar(fromHalalas(data.expenseHalalas)), caption: 'Posted in period' },
      ]
    : []

  const accountColumns: Column<ProfitAccount>[] = [
    { header: 'Code', cell: (a) => a.code, code: true },
    { header: 'Account', cell: (a) => <span className="font-medium text-heading">{a.name}</span> },
    { header: 'Class', cell: (a) => t(a.type) },
    { header: 'Amount', cell: (a) => <HalalasCell value={a.amountHalalas} strong />, className: 'text-end' },
    {
      header: 'Share Of Revenue',
      cell: (a) => (
        <span dir="ltr" className="font-mono">
          {formatBps(a.shareOfRevenueBps)}
        </span>
      ),
      className: 'text-end',
    },
  ]

  const branchColumns: Column<BiBranch>[] = [
    { header: 'Branch', cell: (b) => <span className="font-medium text-heading">{b.branchName ?? t('No branch')}</span> },
    { header: 'Revenue', cell: (b) => <HalalasCell value={b.revenueHalalas} />, className: 'text-end' },
    { header: 'Expense', cell: (b) => <HalalasCell value={b.expenseHalalas} />, className: 'text-end' },
    { header: 'Net Income', cell: (b) => <HalalasCell value={b.netIncomeHalalas} strong />, className: 'text-end' },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <ReportState
        isLoading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
        label="Loading profit analysis..."
      />
      {data ? (
        <>
          <PeriodNote period={data.period} />
          <ServerTotalsNote endpoint="GET /bi/reports/profit" />
          {nothingPosted(data) ? (
            <Card className="p-6">
              <EmptyState
                icon="TrendingUp"
                title="No revenue or expenses posted in this period"
                description="Profit is read from journal entries posted to revenue and expense accounts. Choose another period above."
              />
            </Card>
          ) : (
            <>
              <StatRow stats={stats} />
              <Section title="By account" subtitle="Each revenue and expense account's movement in the period">
                <DataTable
                  caption="Profit by account"
                  columns={accountColumns}
                  rows={data.accounts}
                  rowKey={(a) => a.code}
                  mobileCard={(a) => (
                    <>
                      <MobileCardHeader title={`${a.code} · ${a.name}`} trailing={<HalalasCell value={a.amountHalalas} strong />} />
                      <MobileCardRow label={t('Share Of Revenue')} value={formatBps(a.shareOfRevenueBps)} />
                    </>
                  )}
                />
              </Section>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Section title="By month">
                  <BarList
                    caption="Net income by month"
                    rows={data.byMonth.map((m) => ({
                      key: m.month,
                      label: <span dir="ltr" className="font-mono">{m.month}</span>,
                      value: m.netIncomeHalalas,
                    }))}
                    format={(v) => <HalalasCell value={v} />}
                  />
                </Section>
                <Section title="By branch">
                  <DataTable
                    caption="Profit by branch"
                    columns={branchColumns}
                    rows={data.byBranch}
                    rowKey={(b) => b.branchId ?? 'none'}
                    mobileCard={(b) => (
                      <MobileCardHeader title={b.branchName ?? t('No branch')} trailing={<HalalasCell value={b.netIncomeHalalas} strong />} />
                    )}
                  />
                </Section>
              </div>
            </>
          )}
          {/* Revenue by service type reads the invoices, not the ledger, so it
              stands on its own: a workshop can have invoiced in a period with
              nothing posted to the ledger yet, and its revenue is still
              revenue. */}
          <RevenueByService query={query} />
        </>
      ) : null}
    </div>
  )
}
