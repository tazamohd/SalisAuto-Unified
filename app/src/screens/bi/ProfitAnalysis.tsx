import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Section } from '@/components/shell/FeatureScreen'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState } from '@/components/ui/States'
import { MobileActionBar, MobileCardHeader, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { useIsMobile } from '@/lib/useMediaQuery'
import { cn } from '@/lib/cn'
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
import { ExportPrintActions, ReportGap, ServerTotalsNote } from '@/screens/accounting/ReportControls'
import { downloadCsv, toCsv } from '@/screens/accounting/reporting'
import { HalalasCell } from '@/screens/accounting/StatementViews'
import { BarList } from './BiViews'
import { DataModeBadge } from '@/components/shell/DataModeBadge'
import { RevenueByService } from './RevenueByService'
import { useProfitReport } from './useBiReports'

/** Profit Analysis (BLK-013 wave 2, pack AA), from `GET /bi/reports/profit`,
 *  drawn to the ProfitLoss boards in `project/workshop-flow/` (the owner
 *  settled ProfitLoss → Profit-Analysis on 2026-11-04).
 *
 *  Desktop: breadcrumb, title, the board's link to Expenses and its export,
 *  then the key-figures row and the income statement, with the screen's own
 *  by-month, by-branch and by-service views below — the boards do not draw
 *  them, and they are what this screen was for. Phone: `MobileSubHeader` over
 *  one scroller over `MobileActionBar`; `/profit-analysis` is in
 *  `OWNS_MOBILE_CHROME`.
 *
 *  Every figure is the server's. The boards' gross margin, COGS and gross
 *  profit lines, the labour/parts revenue split, the month-on-month change
 *  and the month switcher have no source in this report (it returns revenue,
 *  expense and net, per account, filtered by year), so they are absent rather
 *  than derived here. Recorded in WAVE-0.
 *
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

/** Revenue accounts, then expense accounts, each in the order the server
 *  sent them. Nothing is summed here: the totals are the report's own. */
function statementGroups(data: ProfitReport) {
  return {
    revenue: data.accounts.filter((a) => a.type === 'Revenue'),
    expense: data.accounts.filter((a) => a.type === 'Expense'),
  }
}

function StatementLine({
  label,
  value,
  strong,
  expense,
  code,
}: {
  label: ReactNode
  value: number
  strong?: boolean
  /** Shown in brackets, the board's notation for a deduction. The figure is
   *  the account's own movement, not negated here. */
  expense?: boolean
  code?: string
}) {
  return (
    <div
      className={cn(
        'flex min-h-10 items-center justify-between gap-3 border-t border-border py-1',
        strong ? 'text-copy font-bold text-heading' : 'text-copy text-body',
      )}
    >
      <span className="flex min-w-0 items-baseline gap-2">
        {code ? (
          <span dir="ltr" className="font-mono text-label text-muted">
            {code}
          </span>
        ) : null}
        <span className="min-w-0">{label}</span>
      </span>
      <span dir="ltr" className="flex-shrink-0 font-mono">
        {expense ? '(' : null}
        <HalalasCell value={value} strong={strong} />
        {expense ? ')' : null}
      </span>
    </div>
  )
}

/** The board's income statement: revenue accounts, the server's revenue
 *  total, expense accounts in brackets, the server's expense total, net. */
function IncomeStatement({ data }: { data: ProfitReport }) {
  const { t } = usePreferences()
  const { revenue, expense } = statementGroups(data)
  return (
    <Card className="flex flex-col gap-2 p-5">
      <h2 className="m-0 flex flex-wrap items-baseline gap-2 font-display text-title-md text-heading">
        {t('Income statement')}
        <span className="font-ui text-label font-normal text-muted">{t('From the posted ledger')}</span>
      </h2>
      <div className="flex flex-col">
        {revenue.map((a) => (
          <StatementLine key={a.code} code={a.code} label={a.name} value={a.amountHalalas} />
        ))}
        <StatementLine label={t('Total revenue')} value={data.revenueHalalas} strong />
        {expense.map((a) => (
          <StatementLine key={a.code} code={a.code} label={a.name} value={a.amountHalalas} expense />
        ))}
        <StatementLine label={t('Total expenses')} value={data.expenseHalalas} strong expense />
        <StatementLine label={t('Net profit')} value={data.netIncomeHalalas} strong />
      </div>
      <p className="m-0 text-label text-muted">{t('Management view, not audited statements.')}</p>
    </Card>
  )
}

/** The board's key-figures row. The board's second card is gross margin,
 *  which the report cannot give; the expense total stands in that slot, a
 *  server figure rather than a derived one. */
function KeyFigures({ data }: { data: ProfitReport }) {
  const { t } = usePreferences()
  const cards: readonly { label: string; value: ReactNode }[] = [
    { label: 'Revenue', value: <HalalasCell value={data.revenueHalalas} strong /> },
    { label: 'Expense', value: <HalalasCell value={data.expenseHalalas} strong /> },
    { label: 'Net profit', value: <HalalasCell value={data.netIncomeHalalas} strong /> },
    {
      label: 'Net Margin',
      value: (
        <span dir="ltr" className="font-mono font-semibold text-heading">
          {formatBps(data.marginBps)}
        </span>
      ),
    },
  ]
  return (
    <section aria-label={t('Key figures')} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.label} className="flex flex-col gap-1 p-4">
          <span className="text-label text-muted">{t(card.label)}</span>
          <span className="text-title-sm">{card.value}</span>
        </Card>
      ))}
    </section>
  )
}

export function ProfitAnalysis() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const openNav = useMobileNav()
  const { choice, setChoice, query } = usePeriodChoice()
  const report = useProfitReport(query)
  const data = report.data

  const exportRows = () => {
    if (!data) return
    const csv = toCsv(
      ['Code', 'Account', 'Class', 'Amount (SAR)'],
      data.accounts.map((a) => [a.code, a.name, a.type, fromHalalas(a.amountHalalas).toFixed(2)]),
    )
    downloadCsv('profit-and-loss.csv', csv)
  }
  const badge = <DataModeBadge screen="Profit-Analysis" apiConfigured={biReports !== null} />
  const picker = biReports ? (
    <PeriodPicker value={choice} onChange={setChoice} currentYear={data?.period.currentYear} />
  ) : null
  const actions = <ExportPrintActions onExport={exportRows} exportDisabled={!data || data.accounts.length === 0} />

  const branchColumns: Column<BiBranch>[] = [
    { header: 'Branch', cell: (b) => <span className="font-medium text-heading">{b.branchName ?? t('No branch')}</span> },
    { header: 'Revenue', cell: (b) => <HalalasCell value={b.revenueHalalas} />, className: 'text-end' },
    { header: 'Expense', cell: (b) => <HalalasCell value={b.expenseHalalas} />, className: 'text-end' },
    { header: 'Net Income', cell: (b) => <HalalasCell value={b.netIncomeHalalas} strong />, className: 'text-end' },
  ]

  const content =
    biReports === null ? (
      <ReportGap
        icon="TrendingUp"
        title="Profit Analysis"
        collection="GET /bi/reports/profit"
        detail="Profit is derived by the server from the posted ledger. This build has no API configured, so no figure is shown."
      />
    ) : (
      <>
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
                <KeyFigures data={data} />
                <IncomeStatement data={data} />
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
                <ShareOfRevenue data={data} />
              </>
            )}
            {/* Revenue by service type reads the invoices, not the ledger, so it
                stands on its own: a workshop can have invoiced in a period with
                nothing posted to the ledger yet, and its revenue is still
                revenue. */}
            <RevenueByService query={query} />
          </>
        ) : null}
      </>
    )

  if (isMobile) {
    return (
      <>
        <MobileSubHeader
          backTo="/expenses"
          title={t('Profit & Loss')}
          subtitle={t('From the posted ledger')}
          action={
            openNav ? (
              <button
                type="button"
                onClick={openNav}
                /* The phone board draws no overflow control; the tablet gate
                   requires a visible menu button on every app-shell route at a
                   phone width, so it is added as on the other ported screens. */
                aria-label={t('Open menu')}
                className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
              >
                <Icon name="MoreHorizontal" size={20} />
              </button>
            ) : null
          }
        />
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
          <div className="flex flex-wrap items-center gap-2">
            {badge}
            {picker}
          </div>
          {content}
        </div>
        <MobileActionBar primary={<div className="flex flex-wrap gap-2">{actions}</div>} />
      </>
    )
  }

  return (
    <div className="flex w-full max-w-[1240px] flex-col gap-6">
      <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-label text-muted">
        <Link to="/financial-reports" className="text-muted no-underline hover:text-salis-blue">
          {t('Finance')}
        </Link>
        <span aria-hidden>/</span>
        <span aria-current="page" className="text-body">
          {t('Profit & Loss')}
        </span>
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 flex flex-wrap items-center gap-3 font-display text-title-xl text-heading">
            {t('Profit & Loss')}
            {badge}
          </h1>
          <span className="text-copy text-muted">{t('Profit by account, month and branch, from the posted ledger')}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {picker}
          <Link
            to="/expenses"
            className="inline-flex min-h-10 items-center rounded-lg border border-border bg-card px-3 text-label font-semibold text-body no-underline hover:text-salis-blue"
          >
            {t('Expenses')}
          </Link>
          {actions}
        </div>
      </div>
      {content}
    </div>
  )
}

/** Each account's share of revenue, as the server divided it. Kept from the
 *  screen before the port; the board has no place for it. */
function ShareOfRevenue({ data }: { data: ProfitReport }) {
  const columns: Column<ProfitAccount>[] = [
    { header: 'Code', cell: (a) => a.code, code: true },
    { header: 'Account', cell: (a) => <span className="font-medium text-heading">{a.name}</span> },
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
  return (
    <Section title="Share Of Revenue">
      <DataTable
        caption="Profit by account"
        columns={columns}
        rows={data.accounts}
        rowKey={(a) => a.code}
        mobileCard={(a) => (
          <MobileCardHeader
            title={`${a.code} · ${a.name}`}
            trailing={
              <span dir="ltr" className="font-mono">
                {formatBps(a.shareOfRevenueBps)}
              </span>
            }
          />
        )}
      />
    </Section>
  )
}
