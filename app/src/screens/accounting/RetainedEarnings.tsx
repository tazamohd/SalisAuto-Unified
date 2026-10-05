import { useMemo } from 'react'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Money, formatSar } from '@/components/ui/Money'
import { DataTable, type Column, EmptyState } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { financeReports, type NetIncomeYear } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { AGGREGATE_GAP } from './reporting'
import { ReportGap, ServerTotalsNote } from './ReportControls'
import { useNetIncomeByYear, useTrialBalance } from './useFinanceReports'

/** Retained Earnings (F-160, BLK-004) — what the ledger can actually answer.
 *
 *  ### What this screen used to be
 *
 *  Four invented fiscal years. `MOCK_YEARS` held an opening balance, a net
 *  income, a dividend figure and a closing balance for 2023–2026 — sixteen
 *  monetary literals — and the KPI row derived a "Growth 467%" and a "Total
 *  Dividends Paid" from them. Every figure was typed into the component. On a
 *  screen whose subject is the owners' accumulated profit, that is the most
 *  consequential kind of fabrication in the product: it reads as audited
 *  history.
 *
 *  ### Why only one of those four columns is here now
 *
 *  Of the four, exactly one is derivable from what this system records.
 *
 *  - **Net income per year — real, and now computed.**
 *    `GET /accounting/reports/net-income-by-year` sums revenue less expense in
 *    SQL over the journal entries *dated* inside each year, counting only
 *    `status = 'posted'` ones, the same filter the trial balance's roll-up
 *    uses. Revenue is credit-less-debit and expense debit-less-credit on their
 *    own accounts, so a contra posting nets off instead of reading as income.
 *  - **Retained earnings itself — no source.** There is no retained-earnings
 *    account in the chart of accounts; the only Equity account is
 *    `3000 Owner's Equity`. So there is no balance to read, and none is shown.
 *  - **Opening and closing balance per year — no source.** Both need period
 *    closes, and the ledger has none. The trial balance's own docstring records
 *    the consequence: its residual *is* the period's unclosed net income.
 *  - **Dividends — no source.** No dividends or distributions table exists
 *    anywhere in the schema, so "Total Dividends Paid" was summing nothing.
 *
 *  A growth percentage is gone with them: it was a ratio between two invented
 *  balances, and there is no pair of real balances to put in their place.
 *
 *  The server sends `retainedEarningsTracked`, `dividendsTracked` and
 *  `periodClosesTracked` as explicit falses so this screen states *why* those
 *  columns are absent. A zero would have been read as a balance.
 *
 *  ### Two real sources, kept apart on purpose
 *
 *  The per-year table reads the **ledger** (dated journal lines). The seeded
 *  system has no journal entries at all, so that table is legitimately empty
 *  today and fills as postings accumulate — an empty table is the honest
 *  report, and a zero row per year would not be.
 *
 *  The cumulative figure reads the **chart of accounts** via the trial balance's
 *  P&L roll-up, which *is* populated. It is labelled "to date" rather than as a
 *  year, because a stored account balance carries no date: it cannot be split
 *  into periods, and calling it a fiscal-year figure would be the same category
 *  error as the literals it replaced. Two sources, two different claims, said
 *  separately.
 *
 *  Totals are never re-summed here — each figure is the server's own, per the
 *  §A10 discipline the sibling reports follow. */

export function RetainedEarnings() {
  const { t } = usePreferences()
  const report = useNetIncomeByYear()
  /* The populated source: stored account balances, cumulative and undated. */
  const trialBalance = useTrialBalance()

  const years: readonly NetIncomeYear[] = report.data?.years ?? []

  /** The latest year the ledger has posted entries for — not "this year": a
   *  year with no postings has no net income to report, and inventing a zero
   *  row for it would be the old literal in a new form. */
  const latest = years.length > 0 ? years[years.length - 1] : undefined

  const pnl = trialBalance.data?.profitAndLoss

  const stats: Stat[] = useMemo(
    () => [
      {
        /* The one figure that is populated today. "To date" is load-bearing:
         * it is the chart of accounts' cumulative position, not a period. */
        label: 'Net Income To Date',
        value: pnl ? formatSar(fromHalalas(pnl.netHalalas)) : '—',
        caption: 'Chart of accounts, cumulative',
        highlight: true,
      },
      {
        label: 'Latest Year With Postings',
        value: latest ? formatSar(fromHalalas(latest.netIncomeHalalas)) : '—',
        caption: latest ? `FY ${latest.year}` : 'Ledger has no posted entries',
        tone: 'info' as const,
      },
      {
        label: 'Years In The Ledger',
        value: years.length,
        caption: 'With posted journal entries',
      },
    ],
    [years, latest, pnl],
  )

  const columns: Column<NetIncomeYear>[] = [
    {
      header: 'Fiscal Year',
      cell: (y) => (
        <span className="font-medium text-heading">
          {t('FY')} {y.year}
        </span>
      ),
    },
    { header: 'Revenue', cell: (y) => <Money sar={fromHalalas(y.revenueHalalas)} />, className: 'text-end' },
    { header: 'Expense', cell: (y) => <Money sar={fromHalalas(y.expenseHalalas)} />, className: 'text-end' },
    {
      header: 'Net Income',
      cell: (y) => (
        <Money
          sar={fromHalalas(y.netIncomeHalalas)}
          className={y.netIncomeHalalas < 0 ? 'font-semibold text-salis-orange-ink' : 'font-semibold text-salis-blue'}
        />
      ),
      className: 'text-end',
    },
    { header: 'Posted Entries', cell: (y) => y.entryCount, className: 'text-end' },
  ]

  /** The three things this screen is named after and cannot show, each with the
   *  reason it is missing from the schema rather than from this tenant. */
  const notTracked = (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-inset px-4 py-3">
      <p className="flex items-center gap-2 text-[13px] font-semibold text-heading">
        <Icon name="Info" size={14} className="flex-shrink-0 text-salis-blue" />
        {t('Why no retained-earnings balance is shown')}
      </p>
      <p className="m-0 text-[12.5px] leading-relaxed text-muted">
        {t('The chart of accounts has no retained-earnings account, the ledger records no period closes, and no dividends or distributions are recorded anywhere. A retained-earnings balance cannot be derived from those, so none is shown and none is estimated. What is shown below is the annual net income that would feed one.')}
      </p>
    </div>
  )

  const header = (
    <FeatureHeader
      icon="TrendingUp"
      title={t('Retained Earnings')}
      subtitle={t('Net income by fiscal year, from the posted ledger')}
    />
  )

  if (financeReports === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="TrendingUp"
          title={t('Retained Earnings')}
          collection={AGGREGATE_GAP.netIncome}
          detail={t('Net income per fiscal year is summed by the server over the posted ledger. This build has no API configured, so there is nothing to sum and no figure is shown.')}
        />
      </div>
    )
  }

  if (report.isLoading) return <Loading label="Loading net income by year..." />
  if (report.isError) {
    return <ErrorState description={report.error?.message} onRetry={() => void report.refetch()} />
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      {notTracked}
      <ServerTotalsNote endpoint="GET /accounting/reports/net-income-by-year" />
      <StatRow stats={stats} />

      <DataTable
        caption="Net income by fiscal year"
        columns={columns}
        rows={years as NetIncomeYear[]}
        rowKey={(y) => String(y.year)}
        mobileCard={(y) => (
          <>
            <MobileCardHeader title={`${t('FY')} ${y.year}`} />
            <MobileCardRow label={t('Revenue')}>
              <Money sar={fromHalalas(y.revenueHalalas)} />
            </MobileCardRow>
            <MobileCardRow label={t('Net Income')}>
              <Money
                sar={fromHalalas(y.netIncomeHalalas)}
                className={y.netIncomeHalalas < 0 ? 'font-semibold text-salis-orange-ink' : 'font-semibold text-salis-blue'}
              />
            </MobileCardRow>
          </>
        )}
        empty={
          <EmptyState
            icon="TrendingUp"
            title={t('No posted journal entries yet')}
            description={t('Net income per year is computed from dated journal entries, and none have been posted yet. The cumulative figure above is from the chart of accounts, which carries no dates and cannot be split by year.')}
          />
        }
      />
    </div>
  )
}
