import { useMemo } from 'react'
import { FeatureHeader, Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { EmptyState } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { Icon } from '@/components/ui/Icon'
import { Money, formatSar } from '@/components/ui/Money'
import { BarList, CountBars } from '@/components/ui/Charts'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { fromHalalas, invoiceMoney } from '@/screens/finance/money'
import { AggregateGapNotice, ExportPrintActions, ServerScopeNote, ServerTotalsNote } from '../ReportControls'
import { AGGREGATE_GAP } from '../reporting'
import { useTrialBalance } from '../useFinanceReports'

/* ═════════════════════════════════════ ReportsAnalytics — overview ════════ */

export function ReportsAnalytics() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const invoices = useCollection('invoices')
  const expenses = useCollection('expenses')
  const accounts = useCollection('chartOfAccounts')

  const invoiceRows = invoices.data ?? []
  const expenseRows = expenses.data ?? []
  const accountRows = accounts.data ?? []

  const byStatus = useMemo(() => countBy(invoiceRows, (i) => i.status), [invoiceRows])
  const byCategory = useMemo(() => countBy(expenseRows, (e) => e.category || 'Uncategorized'), [expenseRows])
  const byType = useMemo(() => countBy(accountRows, (a) => a.type), [accountRows])

  /* Money chart: each bar one invoice's own server total, not a sum. */
  const largest = useMemo(
    () =>
      [...invoiceRows]
        .map((invoice) => ({ label: String(invoice.id), value: fromHalalas(invoiceMoney(invoice).totalHalalas) }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 6),
    [invoiceRows],
  )

  const loading = invoices.isLoading || expenses.isLoading || accounts.isLoading
  const stats: Stat[] = [
    { label: 'Invoices', value: loading ? '—' : invoiceRows.length, caption: 'In view', icon: 'FileText' },
    { label: 'Expenses', value: loading ? '—' : expenseRows.length, caption: 'Claims in view', icon: 'Receipt', tone: 'warning' },
    { label: 'Accounts', value: loading ? '—' : accountRows.length, caption: 'In the ledger', icon: 'BookOpen', tone: 'info' },
    { label: 'Account types', value: loading ? '—' : byType.length, caption: 'Distinct', icon: 'Layers' },
  ]

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="BarChart3" title={t('Analytics Overview')} />
        <StatRow stats={stats} />
        {isLive ? (
          <TrialBalancePanel />
        ) : (
          <AggregateGapNotice endpoint={AGGREGATE_GAP.ledger} />
        )}
        <Section title={t('Invoices by status')}>
          {byStatus.length ? <CountBars rows={byStatus} /> : <EmptyState icon="FileText" title={t('No invoices')} />}
        </Section>
        <Section title={t('Expenses by category')}>
          {byCategory.length ? <CountBars rows={byCategory} /> : <EmptyState icon="Receipt" title={t('No expenses')} />}
        </Section>
        <Section title={t('Accounts by type')}>
          {byType.length ? <CountBars rows={byType} /> : <EmptyState icon="BookOpen" title={t('No accounts')} />}
        </Section>
        <Section title={t('Largest invoices')}>
          {largest.length ? <BarList rows={largest} /> : <EmptyState icon="TrendingUp" title={t('No invoices')} />}
        </Section>
        <ServerScopeNote />
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="PieChart"
        title={t('Analytics Overview')}
        subtitle={t('Cross-module distributions over live data')}
        actions={<ExportPrintActions />}
      />

      <StatRow stats={stats} />

      {isLive ? (
        <TrialBalancePanel />
      ) : (
        <AggregateGapNotice endpoint={AGGREGATE_GAP.ledger} />
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Section title={t('Invoices by status')} subtitle={t('Count of invoices in each state')}>
          {byStatus.length ? (
            <CountBars rows={byStatus} />
          ) : (
            <EmptyState icon="FileText" title={t('No invoices')} />
          )}
        </Section>

        <Section title={t('Expenses by category')} subtitle={t('Count of expense claims')}>
          {byCategory.length ? (
            <CountBars rows={byCategory} />
          ) : (
            <EmptyState icon="Receipt" title={t('No expenses')} />
          )}
        </Section>

        <Section title={t('Accounts by type')} subtitle={t('Count of ledger accounts')}>
          {byType.length ? <CountBars rows={byType} /> : <EmptyState icon="BookOpen" title={t('No accounts')} />}
        </Section>

        <Section title={t('Largest invoices')} subtitle={t('By the server’s total for each')}>
          {largest.length ? (
            <BarList rows={largest} />
          ) : (
            <EmptyState icon="TrendingUp" title={t('No invoices')} />
          )}
        </Section>
      </div>
      <ServerScopeNote />
    </>
  )
}

/** The trial balance and balance sheet, live only. Replaces the ledger gap
 *  notice with what `GET /accounting/reports/trial-balance` computed: the P&L
 *  roll-up, the debit/credit totals, and the balance-sheet identity block —
 *  which carries F-008's real imbalance (assets ≠ liabilities + equity,
 *  `balanced:false`). The imbalance is rendered honestly, not tied off: a books
 *  that do not balance are shown as not balancing. `financeReports` is null on
 *  the fixtures, so this never mounts there. */
function TrialBalancePanel() {
  const { t } = usePreferences()
  const query = useTrialBalance()

  if (query.isLoading) {
    return (
      <Section title={t('Trial balance')}>
        <Loading label={t('Loading the ledger roll-up…')} />
      </Section>
    )
  }
  if (query.error || !query.data) {
    return (
      <Section title={t('Trial balance')}>
        <ErrorState description={query.error?.message} onRetry={() => void query.refetch()} />
      </Section>
    )
  }

  const tb = query.data
  const bs = tb.balanceSheet
  const pnlStats: Stat[] = [
    { label: 'Revenue', value: formatSar(fromHalalas(tb.profitAndLoss.revenueHalalas)), caption: 'Posted', highlight: true },
    { label: 'Expense', value: formatSar(fromHalalas(tb.profitAndLoss.expenseHalalas)), caption: 'Posted', tone: 'warning' },
    { label: 'Net', value: formatSar(fromHalalas(tb.profitAndLoss.netHalalas)), caption: 'Revenue less expense', tone: 'info' },
    { label: 'Journal', value: `${tb.journal.postedCount}`, caption: `${tb.journal.draftCount} ${t('draft')}` },
  ]

  return (
    <>
      <ServerTotalsNote endpoint="GET /accounting/reports/trial-balance" />
      <StatRow stats={pnlStats} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Section title={t('Trial balance')} subtitle={t('Posted debits against posted credits')}>
          <div className="flex flex-col">
            <LedgerRow label={t('Total debits')} halalas={tb.totals.debitHalalas} />
            <LedgerRow label={t('Total credits')} halalas={tb.totals.creditHalalas} />
            <LedgerRow
              label={t('Difference')}
              halalas={tb.totals.differenceHalalas}
              tone={tb.balanced ? undefined : 'warning'}
              strong
            />
          </div>
          {tb.balanced ? null : (
            <ImbalanceNotice text={t('The posted ledger does not balance: debits do not equal credits.')} />
          )}
        </Section>

        <Section title={t('Balance sheet')} subtitle={t('Assets against liabilities and equity')}>
          <div className="flex flex-col">
            <LedgerRow label={t('Assets')} halalas={bs.assetsHalalas} />
            <LedgerRow label={t('Liabilities + equity')} halalas={bs.liabilitiesPlusEquityHalalas} />
            <LedgerRow
              label={t('Difference')}
              halalas={bs.differenceHalalas}
              tone={bs.balanced ? undefined : 'warning'}
              strong
            />
          </div>
          {bs.balanced ? null : (
            <ImbalanceNotice
              text={t('Assets do not equal liabilities plus equity in the seeded ledger.')}
            />
          )}
        </Section>
      </div>
    </>
  )
}

/** One label/amount row of a ledger roll-up. The amount is the server's integer
 *  halalas, shown as money; nothing here is summed. */
function LedgerRow({
  label,
  halalas,
  tone,
  strong,
}: {
  label: string
  halalas: number
  tone?: 'warning'
  strong?: boolean
}) {
  return (
    <div
      className={
        'flex items-center justify-between border-0 border-b border-solid border-border py-3 last:border-b-0 ' +
        (strong ? 'text-base font-bold text-heading' : 'text-[13px] text-body')
      }
    >
      <span>{label}</span>
      <Money
        sar={fromHalalas(halalas)}
        className={tone === 'warning' ? 'font-semibold text-salis-orange-ink' : strong ? 'font-bold' : ''}
      />
    </div>
  )
}

/** The honest imbalance banner — orange (a condition needing attention), never
 *  red. F-008 is surfaced, not tied off. */
function ImbalanceNotice({ text }: { text: string }) {
  return (
    <p className="mt-2 flex items-center gap-2 rounded border border-salis-orange/30 bg-salis-orange/[.06] px-3 py-2 text-[13px] text-body">
      <Icon name="AlertTriangle" size={15} className="flex-shrink-0 text-salis-orange-ink" />
      {text}
    </p>
  )
}

/* CountBars is now exported from @/components/ui/Charts — the count-based
 * bar chart that `BarList` is for money. Imported at the top of this file. */

/** Count rows by a key. A count of records, never a sum of money. */
function countBy<T>(rows: readonly T[], key: (row: T) => string): { label: string; value: number }[] {
  const map = new Map<string, number>()
  for (const row of rows) {
    const label = key(row).replace(/_/g, ' ')
    map.set(label, (map.get(label) ?? 0) + 1)
  }
  return [...map.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value)
}
