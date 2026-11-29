import { FeatureHeader, Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Card } from '@/components/ui/Card'
import { formatSar } from '@/components/ui/Money'
import { EmptyState } from '@/components/ui/States'
import { MobileCardHeader, MobileFilterDrawer, MobilePageHeader, MobileTotals } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { financeStatements, type LedgerAccount } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { NotTrackedNote, PeriodNote, PeriodPicker, ReportState, usePeriodChoice } from './PeriodControls'
import { ReportGap, ServerTotalsNote } from './ReportControls'
import { HalalasCell } from './StatementViews'
import { useFinancialStatements } from './useFinanceStatements'

/** Profit and Loss Account (BLK-013 wave 2, pack AA — `Loss-Account`).
 *
 *  Revenue and expense for the period, account by account, from
 *  `GET /accounting/reports/statements`: each Revenue account's credits less
 *  debits and each Expense account's debits less credits over the posted
 *  journal lines dated in the period. The net figure is the same one
 *  `net-income-by-year` reports for the same dates — the server test pins
 *  that — and a loss is shown as a loss, in orange, not rounded away. */
export function LossAccount() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { choice, setChoice, query } = usePeriodChoice()
  const report = useFinancialStatements(query)
  const data = report.data

  const period = financeStatements ? (
    <PeriodPicker value={choice} onChange={setChoice} currentYear={data?.period.currentYear} />
  ) : null

  /* On a phone the period picker goes behind the header's filter trigger:
   * it is a select wide enough to push this page sideways at 390px. */
  const header = isMobile ? (
    <MobilePageHeader
      icon="TrendingDown"
      title="Profit and Loss Account"
      subtitle="Revenue and expense for the period, from the posted ledger"
      actions={period ? <MobileFilterDrawer label="Filters">{period}</MobileFilterDrawer> : null}
    />
  ) : (
    <FeatureHeader
      icon="TrendingDown"
      title="Profit and Loss Account"
      subtitle="Revenue and expense for the period, from the posted ledger"
      actions={period}
    />
  )

  if (financeStatements === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="TrendingDown"
          title="Profit and Loss Account"
          collection="GET /accounting/reports/statements"
          detail="Revenue and expense for a period are summed by the server over the posted ledger. This build has no API configured, so no figure is shown."
        />
      </div>
    )
  }

  const pnl = data?.profitAndLoss
  const stats: Stat[] = pnl
    ? [
        {
          label: pnl.netIncomeHalalas < 0 ? 'Net Loss' : 'Net Profit',
          value: formatSar(fromHalalas(pnl.netIncomeHalalas)),
          caption: 'Revenue less expense',
          highlight: true,
        },
        { label: 'Revenue', value: formatSar(fromHalalas(pnl.revenueHalalas)), caption: 'Posted in period', tone: 'info' },
        { label: 'Expense', value: formatSar(fromHalalas(pnl.expenseHalalas)), caption: 'Posted in period' },
      ]
    : []

  const columns: Column<LedgerAccount>[] = [
    { header: 'Code', cell: (a) => a.code, code: true },
    { header: 'Account', cell: (a) => <span className="font-medium text-heading">{a.name}</span> },
    { header: 'Amount', cell: (a) => <HalalasCell value={a.movementHalalas} strong />, className: 'text-end' },
  ]

  /* Nothing posted to a revenue or expense account in the period: both totals
   * and every account's movement are zero, so no figure is hidden. Two tables
   * of zeros under "Net Profit SAR 0.00" would read like a period that broke
   * even. Balances carried outside any period are still named below. */
  const nothingPosted =
    pnl !== undefined &&
    pnl.revenueHalalas === 0 &&
    pnl.expenseHalalas === 0 &&
    (data?.accounts ?? [])
      .filter((a) => a.type === 'Revenue' || a.type === 'Expense')
      .every((a) => a.movementHalalas === 0)

  const table = (type: 'Revenue' | 'Expense', caption: string) => (
    <DataTable
      caption={caption}
      columns={columns}
      rows={data?.accounts.filter((a) => a.type === type) ?? []}
      rowKey={(a) => a.code}
      mobileCard={(a) => (
        <MobileCardHeader title={`${a.code} · ${a.name}`} trailing={<HalalasCell value={a.movementHalalas} strong />} />
      )}
    />
  )

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <ReportState
        isLoading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
        label="Loading profit and loss..."
      />
      {data && pnl ? (
        <>
          <PeriodNote period={data.period} />
          <ServerTotalsNote endpoint="GET /accounting/reports/statements" />
          {nothingPosted ? (
            <Card className="p-6">
              <EmptyState
                icon="TrendingDown"
                title="No revenue or expenses posted in this period"
                description="No revenue or expense was posted in this period, so the account shows no profit and no loss."
              />
            </Card>
          ) : (
            <>
              {isMobile ? (
                <MobileTotals
                  label="Totals"
                  items={stats.map((stat) => ({ label: stat.label, value: stat.value, attention: stat.tone === 'warning' }))}
                />
              ) : (
                <StatRow stats={stats} />
              )}
              <Section title="Revenue" subtitle="Credits less debits on each revenue account">
                {table('Revenue', 'Revenue accounts')}
              </Section>
              <Section title="Expense" subtitle="Debits less credits on each expense account">
                {table('Expense', 'Expense accounts')}
              </Section>
            </>
          )}
          {data.classes.Revenue.carriedHalalas !== 0 || data.classes.Expense.carriedHalalas !== 0 ? (
            <NotTrackedNote title="Balances that belong to no period">
              {t(
                'The chart of accounts also carries revenue and expense balances that no journal line records, so they have no date and cannot fall in any period. They are in the trial balance, not in this account. Revenue and expense carried:',
              )}{' '}
              <HalalasCell value={data.classes.Revenue.carriedHalalas} /> ·{' '}
              <HalalasCell value={data.classes.Expense.carriedHalalas} />
            </NotTrackedNote>
          ) : null}
          {!nothingPosted && pnl.revenueHalalas === 0 && pnl.expenseHalalas === 0 ? (
            <p className="m-0 text-[12.5px] text-muted">
              {t('No revenue or expense was posted in this period, so the account shows no profit and no loss.')}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
