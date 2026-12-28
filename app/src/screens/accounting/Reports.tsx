import { useMemo, type ReactNode } from 'react'
import { useIsMobile } from '@/lib/useMediaQuery'
import { averageOpenJobs } from '@/lib/technician-load'
import { MobileFilterDrawer, MobilePageHeader } from '@/components/shell/MobileShell'
import { FeatureHeader, Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { BarList, CountBars, Donut } from '@/components/ui/Charts'
import { Icon } from '@/components/ui/Icon'
import { Money, formatSar, parseSar } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useWholeCollection, type RowOf } from '@/data/useCollection'
import {
  financeStatements,
  isLive,
  type FinancialStatements,
  type PeriodQuery,
  type StatementPeriod,
} from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { PeriodNote, PeriodPicker, usePeriodChoice } from './PeriodControls'
import { AggregateGapNotice, ServerTotalsNote } from './ReportControls'
import { useInvoicesSummary, useTrialBalance } from './useFinanceReports'
import { useFinancialStatements } from './useFinanceStatements'

/** The reporting screens.
 *
 *  Figures derive from the ledger tables where the data exists, so a report and
 *  the ledger it summarises cannot disagree. The design hardcoded both sides
 *  independently, which is how a P&L ends up not matching its own journal. */

function ExportButtons() {
  const { t } = usePreferences()
  return (
    <>
      <Button variant="subtle" size="md" disabled={!isLive}>
        <Icon name="FileDown" size={15} />
        {t('Export')}
      </Button>
      <Button variant="subtle" size="md" onClick={() => window.print()}>
        <Icon name="Printer" size={15} />
        {t('Print')}
      </Button>
    </>
  )
}

/** Pure derivation over the three ledger collections — kept separate from the
 *  fetch so both reports can call `useCollection` in their own body (what
 *  BLK-004's detector requires) without duplicating this arithmetic. */
function computeLedgerTotals(
  accounts: readonly RowOf<'chartOfAccounts'>[],
  expenses: readonly RowOf<'expenses'>[],
  invoices: readonly RowOf<'invoices'>[],
) {
  const byType = (type: string) =>
    accounts.filter((a) => a.type === type).reduce((sum, a) => sum + parseSar(a.balance), 0)

  const assets = byType('Assets')
  const liabilities = byType('Liabilities')
  const equity = byType('Equity')
  const revenue = byType('Revenue')
  const expenseAccounts = byType('Expense')

  const expenseClaims = expenses.reduce((sum, e) => sum + parseSar(e.amount), 0)
  const receivable = invoices
    .filter((i) => i.status !== 'paid')
    .reduce((sum, i) => sum + parseSar(i.amount), 0)

  return {
    accounts,
    expenses,
    assets,
    liabilities,
    equity,
    revenue,
    expenseAccounts,
    expenseClaims,
    receivable,
    profit: revenue - expenseAccounts,
  }
}

/** Fetches the three ledger collections and derives their totals — the shape
 *  `ExecutiveReports` and `BIDashboard` consume. */
function useLedgerTotals() {
  const { data: accounts = [], isLoading: aL, isError: aE, error: aErr, refetch: aR } = useCollection('chartOfAccounts')
  const { data: expenses = [], isLoading: eL } = useCollection('expenses')
  const { data: invoices = [], isLoading: iL } = useCollection('invoices')

  const isLoading = aL || eL || iL
  const isError = aE
  const error = aErr
  const refetch = aR

  const totals = useMemo(
    () => computeLedgerTotals(accounts, expenses, invoices),
    [accounts, expenses, invoices],
  )

  return { ...totals, isLoading, isError, error, refetch }
}

/** The headline money figures, live-safe.
 *
 *  `useLedgerTotals` sums whatever page of `chartOfAccounts` / `invoices`
 *  `useCollection` happened to fetch — exactly right on the fixture build,
 *  where the mock repository hands back every row when no `pageSize` is
 *  given, and silently wrong against the live API, whose default page is 25
 *  rows (`DEFAULT_PAGE_SIZE`, `data/repository.ts`): an organization with
 *  more than 25 chart-of-accounts rows or invoices would see a real-looking
 *  revenue, profit or balance-sheet total that is quietly short — the same
 *  class of bug `MAX_PAGE_SIZE`'s own docstring warns about elsewhere.
 *
 *  Live mode therefore reads what the server computes in SQL over the whole
 *  tenant scope, and never re-sums a page (FI10):
 *   - `GET /accounting/reports/statements` — the profit and loss for the
 *     period and the balance sheet as at its end, with the profit carried as
 *     unclosed earnings beside equity until a year-end close moves it into
 *     them. It replaces `GET /accounting/reports/trial-balance`, which sets
 *     assets against liabilities plus equity and leaves the profit out, so a
 *     workshop that had traded and not closed its year read "unbalanced" by
 *     its own profit.
 *   - `GET /invoices/summary` — receivable.
 *  The fixture path is untouched — its collections are never paginated, so
 *  the client sum there is exact.
 *
 *  Takes the fixture totals as a parameter rather than calling
 *  `useLedgerTotals()` itself: `FinancialReports`/`FinancialStatements` fetch
 *  their three collections with `useCollection` directly in their own body
 *  (BLK-004's registry detector only recognizes a call written there, not one
 *  nested inside a wrapper hook), so they build the same shape by hand and
 *  hand it in; `ExecutiveReports`/`BIDashboard` pass `useLedgerTotals()`
 *  straight through, with no period, which the server reads as all time. */
function useHeadlineFigures(fixture: ReturnType<typeof useLedgerTotals>, query: PeriodQuery = {}) {
  const statements = useFinancialStatements(query)
  const invoicesSummary = useInvoicesSummary({})

  const p = isLive ? statements.data?.profitAndLoss : undefined
  const b = isLive ? statements.data?.balanceSheet : undefined

  return {
    ...fixture,
    isLoading: fixture.isLoading || statements.isLoading,
    isError: fixture.isError || statements.isError,
    error: fixture.error ?? statements.error,
    /* The period the figures are for, as the server resolved it. Null on the
     * fixture build, where there is no period to resolve. */
    period: isLive ? (statements.data?.period ?? null) : null,
    revenue: p ? fromHalalas(p.revenueHalalas) : fixture.revenue,
    expenseAccounts: p ? fromHalalas(p.expenseHalalas) : fixture.expenseAccounts,
    profit: p ? fromHalalas(p.netIncomeHalalas) : fixture.profit,
    assets: b ? fromHalalas(b.assetsHalalas) : fixture.assets,
    liabilities: b ? fromHalalas(b.liabilitiesHalalas) : fixture.liabilities,
    equity: b ? fromHalalas(b.equityHalalas) : fixture.equity,
    /* The profit not yet closed into equity: the server's figure, and null on
     * the fixture build. There the chart's equity already holds the profit its
     * revenue and expense accounts still carry, so nothing is unclosed and
     * the assets stand against liabilities plus equity alone. */
    unclosedEarnings: b ? fromHalalas(b.unclosedEarningsHalalas) : null,
    /* The server's whole balance-sheet block, verdict and difference
     * included, so the identity is never re-derived from rounded riyals. */
    balanceSheet: b ?? null,
    receivable: !isLive
      ? fixture.receivable
      : invoicesSummary.data
        ? fromHalalas(invoicesSummary.data.outstandingHalalas)
        : 0,
  }
}

/** The operational counts beside the ledger figures. A failed read of one of
 *  them must not render as a count of zero, so screens fold these into their
 *  loading and error gates; retry re-runs only the reads that failed. */
function useCountReads(reads: readonly { isLoading: boolean; isError: boolean; error: Error | null; refetch: () => unknown }[]) {
  const failed = reads.filter((read) => read.isError)
  return {
    isLoading: reads.some((read) => read.isLoading),
    isError: failed.length > 0,
    error: failed[0]?.error ?? null,
    retry: () => failed.forEach((read) => void read.refetch()),
  }
}

// ── the balance sheet's identity ───────────────────────────────────────────

type BalanceSheetBlock = FinancialStatements['balanceSheet']

/** The balance sheet's identity, and the honest notice when it fails.
 *
 *  Live, the verdict is the server's — assets = liabilities + equity +
 *  unclosed earnings, with the difference it computed, in halalas. On the
 *  fixture build it is the seeded chart's arithmetic against liabilities plus
 *  equity, which is the identity that chart satisfies. Either way a
 *  difference is reported where the statement is read, never tied off. */
function BalanceSheetNotice({
  totals,
}: {
  totals: { assets: number; liabilities: number; equity: number; balanceSheet: BalanceSheetBlock | null }
}) {
  const { t } = usePreferences()
  const sheet = totals.balanceSheet
  const unbalanced = sheet
    ? !sheet.balanced
    : Math.abs(totals.assets - (totals.liabilities + totals.equity)) > 0.005
  if (!unbalanced) return null

  return (
    <div className="flex flex-col gap-1 rounded border border-salis-orange/30 bg-salis-orange/[.06] px-3 py-2 text-[13px] text-body">
      <p className="m-0 flex items-center gap-2">
        <Icon name="AlertTriangle" size={15} className="flex-shrink-0 text-salis-orange-ink" />
        {sheet
          ? t('Assets do not equal liabilities, equity and unclosed earnings.')
          : t('Assets do not equal liabilities plus equity in the seeded ledger.')}
      </p>
      {sheet ? (
        <p className="m-0">
          {t('Difference')}:{' '}
          <Money sar={fromHalalas(sheet.differenceHalalas)} className="font-semibold text-salis-orange-ink" />.{' '}
          {t(
            'The balance sheet does not balance by the difference shown. It is reported as recorded, not adjusted; the trial balance reports the same residual.',
          )}
        </p>
      ) : null}
    </div>
  )
}

/** The period picker, on a build with a statements route to ask. What a year
 *  means is the server's answer (D-001), not the picker's. Null without it, so
 *  a fixture build offers no period it cannot resolve. */
function reportPeriodPicker(
  choice: ReturnType<typeof usePeriodChoice>['choice'],
  setChoice: ReturnType<typeof usePeriodChoice>['setChoice'],
  period: StatementPeriod | null,
) {
  if (financeStatements === null) return null
  return <PeriodPicker value={choice} onChange={setChoice} currentYear={period?.currentYear} />
}

// ── Financial reports ───────────────────────────────────────────────────────
export function FinancialReports() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { choice, setChoice, query } = usePeriodChoice()
  const { data: accounts = [], isLoading: aL, isError: aE, error: aErr, refetch: aR } = useCollection('chartOfAccounts')
  const { data: expenses = [], isLoading: eL } = useCollection('expenses')
  const { data: invoices = [], isLoading: iL } = useCollection('invoices')
  const fixtureTotals = useMemo(
    () => computeLedgerTotals(accounts, expenses, invoices),
    [accounts, expenses, invoices],
  )
  const { isLoading, isError, error, refetch, ...totals } = useHeadlineFigures(
    {
      ...fixtureTotals,
      isLoading: aL || eL || iL,
      isError: aE,
      error: aErr,
      refetch: aR,
    },
    query,
  )

  /* Live, the period is stated once under the header, as the server resolved
   * it: "period to date" would be a claim about a period nobody chose, and
   * all time is not a period to date. */
  const dated: Stat['caption'] = totals.period ? undefined : 'Period to date'
  const stats: Stat[] = [
    { label: 'Revenue', value: formatSar(totals.revenue), caption: dated, highlight: true },
    { label: 'Expenses', value: formatSar(totals.expenseAccounts), caption: dated, tone: 'warning' },
    { label: 'Net Profit', value: formatSar(totals.profit), caption: dated, tone: 'info' },
    { label: 'Receivable', value: formatSar(totals.receivable), caption: 'Outstanding invoices' },
  ]

  /* Live, the unclosed earnings are a fourth claim on the assets; the fixture
   * chart has none (see `useHeadlineFigures`). */
  const balanceSegments = [
    { label: 'Assets', value: totals.assets },
    { label: 'Liabilities', value: totals.liabilities },
    { label: 'Equity', value: totals.equity },
    ...(totals.unclosedEarnings === null ? [] : [{ label: 'Unclosed Earnings', value: totals.unclosedEarnings }]),
  ]

  /* Live mode: this is a money sum grouped by category, and there is no
   * `GET /expenses/summary`-style endpoint to compute it over the whole
   * organization — `totals.expenses` here is only the page `useCollection`
   * fetched, so the honest state is the gap notice, not a chart that looks
   * complete and silently is not. The fixture build's collection is never
   * paginated, so the chart stays real there. */
  const byCategory = useMemo(() => {
    const map = new Map<string, number>()
    for (const expense of totals.expenses) {
      map.set(expense.category, (map.get(expense.category) ?? 0) + parseSar(expense.amount))
    }
    return [...map.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
  }, [totals.expenses])

  /* Nothing recorded at all is said outright rather than left as a page of
   * zeros that reads like a result (BLK-013 pack U). */
  const nothingRecorded = accounts.length === 0 && invoices.length === 0 && expenses.length === 0
  if (isLoading) return <Loading label={t('Loading reports...')} />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const periodPicker = reportPeriodPicker(choice, setChoice, totals.period)
  const profitAndLoss = (
    <Section
      title={t('Profit & Loss')}
      subtitle={
        totals.period ? t('Revenue less expenses posted in the period') : t('Derived from the chart of accounts')
      }
    >
      <BarList
        rows={[
          { label: 'Revenue', value: totals.revenue },
          { label: 'Expense', value: totals.expenseAccounts },
          { label: 'Net Profit', value: Math.max(0, totals.profit) },
        ]}
      />
    </Section>
  )
  const expensesByCategory = (
    <Section title={t('Expenses by Category')} subtitle={t('Approved and pending claims')}>
      {isLive ? (
        <AggregateGapNotice endpoint="GET /expenses/summary — no endpoint sums expense totals by category" />
      ) : byCategory.length ? (
        <BarList rows={byCategory} />
      ) : (
        <p className="text-[13px] text-muted">{t('No expenses recorded')}</p>
      )}
    </Section>
  )
  const balanceSheet = (
    <Section
      title={t('Balance Sheet')}
      subtitle={
        totals.period
          ? t('Assets against liabilities, equity and unclosed earnings')
          : t('Assets against liabilities and equity')
      }
    >
      <Donut
        segments={balanceSegments}
        centerValue={formatSar(totals.assets, { bare: true })}
        centerLabel="Assets"
      />
      {/* Assets must equal what is claimed on them. Saying so where it fails
          beats letting it pass silently into a statement. */}
      <BalanceSheetNotice totals={totals} />
    </Section>
  )
  /* What the server computed, in its own figures. The balance sheet is the
   * statements route's (the profit counted); the trial balance keeps to its
   * own route and its own question, debits against credits. */
  const serverFigures = isLive ? (
    <>
      <ServerBalanceSheet period={query} />
      <ServerTrialBalance />
    </>
  ) : null

  if (isMobile) {
    return (
      <>
        <MobilePageHeader
          icon="TrendingUp"
          title={t('Financial Reports')}
          actions={
            periodPicker ? <MobileFilterDrawer label="Filters">{periodPicker}</MobileFilterDrawer> : null
          }
        />
        {totals.period ? <PeriodNote period={totals.period} /> : null}
        {totals.period ? <ServerTotalsNote endpoint="GET /accounting/reports/statements" /> : null}
        {nothingRecorded ? <NothingToReport description={t('No accounts, invoices or expenses are recorded yet, so every figure here is zero.')} /> : null}
        <StatRow stats={stats} />
        {profitAndLoss}
        {expensesByCategory}
        {balanceSheet}
        {serverFigures}
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="TrendingUp"
        title={t('Financial Reports')}
        subtitle={t('Balance sheet, P&L, cash flow and trial balance')}
        actions={
          <>
            {periodPicker}
            <ExportButtons />
          </>
        }
      />
      {totals.period ? <PeriodNote period={totals.period} /> : null}
      {totals.period ? <ServerTotalsNote endpoint="GET /accounting/reports/statements" /> : null}
      {nothingRecorded ? <NothingToReport description={t('No accounts, invoices or expenses are recorded yet, so every figure here is zero.')} /> : null}
      <StatRow stats={stats} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {profitAndLoss}
        {expensesByCategory}
      </div>

      {balanceSheet}
      {serverFigures}
    </>
  )
}

/** One row of a server-computed roll-up: a label and the server's integer
 *  halalas. Nothing here is summed. `strong` is the line a reader checks the
 *  others by; `warn` is orange — a condition needing attention, never red. */
function ServerRow({ label, halalas, strong, warn }: { label: string; halalas: number; strong?: boolean; warn?: boolean }) {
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
        className={warn ? 'font-semibold text-salis-orange-ink' : strong ? 'font-bold' : ''}
      />
    </div>
  )
}

/** An orange notice for a server-computed check that failed — a condition
 *  needing attention, never red. */
function ServerNotice({ children }: { children: ReactNode }) {
  return (
    <p className="mt-2 flex items-center gap-2 rounded border border-salis-orange/30 bg-salis-orange/[.06] px-3 py-2 text-[13px] text-body">
      <Icon name="AlertTriangle" size={15} className="flex-shrink-0 text-salis-orange-ink" />
      {children}
    </p>
  )
}

/** The server-computed balance sheet, live only (FI10): what
 *  `GET /accounting/reports/statements` computed for the period picked above,
 *  in SQL over the whole tenant scope. The identity is assets = liabilities +
 *  equity + unclosed earnings — the profit sits beside equity until a
 *  year-end close moves it into retained earnings — and a difference is
 *  rendered with its amount, not tied off. It is the same query as the
 *  figures above, so it is one request, not a second one. */
function ServerBalanceSheet({ period }: { period: PeriodQuery }) {
  const { t } = usePreferences()
  const query = useFinancialStatements(period)
  const title = t('Balance sheet (server-computed)')

  if (query.isLoading) {
    return (
      <Section title={title}>
        <Loading label={t('Loading the balance sheet…')} />
      </Section>
    )
  }
  if (query.error || !query.data) {
    return (
      <Section title={title}>
        <ErrorState description={query.error?.message} onRetry={() => void query.refetch()} />
      </Section>
    )
  }

  const bs = query.data.balanceSheet
  return (
    <Section title={title} subtitle={t('Summed by the server over your organization, not in the browser')}>
      <div className="flex flex-col">
        <ServerRow label={t('Assets')} halalas={bs.assetsHalalas} />
        <ServerRow label={t('Liabilities + equity + unclosed earnings')} halalas={bs.liabilitiesEquityAndEarningsHalalas} />
        <ServerRow label={t('Balance-sheet difference')} halalas={bs.differenceHalalas} strong warn={!bs.balanced} />
      </div>
      {bs.balanced ? (
        <p className="mt-2 text-[12.5px] text-muted">{t('The balance sheet balances.')}</p>
      ) : (
        <ServerNotice>
          {t('Assets do not equal liabilities, equity and unclosed earnings.')}{' '}
          {t(
            'The balance sheet does not balance by the difference shown. It is reported as recorded, not adjusted; the trial balance reports the same residual.',
          )}
        </ServerNotice>
      )}
    </Section>
  )
}

/** The server-computed trial balance totals, live only (F-028): posted debits
 *  against posted credits, summed in SQL over the whole tenant scope. The
 *  balance-sheet identity is deliberately not read from here: this route sets
 *  assets against liabilities plus equity and leaves the profit out, which is
 *  the trial balance's check and not the balance sheet's (`ServerBalanceSheet`
 *  reads the statements route for that). */
function ServerTrialBalance() {
  const { t } = usePreferences()
  const query = useTrialBalance()
  const title = t('Trial balance (server-computed)')

  if (query.isLoading) {
    return (
      <Section title={title}>
        <Loading label={t('Loading the ledger roll-up…')} />
      </Section>
    )
  }
  if (query.error || !query.data) {
    return (
      <Section title={title}>
        <ErrorState description={query.error?.message} onRetry={() => void query.refetch()} />
      </Section>
    )
  }

  const tb = query.data
  return (
    <Section title={title} subtitle={t('Summed by the server over your organization, not in the browser')}>
      <div className="flex flex-col">
        <ServerRow label={t('Total debits')} halalas={tb.totals.debitHalalas} />
        <ServerRow label={t('Total credits')} halalas={tb.totals.creditHalalas} />
        <ServerRow label={t('Difference')} halalas={tb.totals.differenceHalalas} strong warn={!tb.balanced} />
      </div>
      {tb.balanced ? null : (
        <ServerNotice>{t('The posted ledger does not balance: debits do not equal credits.')}</ServerNotice>
      )}
    </Section>
  )
}

// ── Financial statements ────────────────────────────────────────────────────
export function FinancialStatements() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { choice, setChoice, query } = usePeriodChoice()
  const { data: accounts = [], isLoading: aL, isError: aE, error: aErr, refetch: aR } = useCollection('chartOfAccounts')
  const { data: expenses = [], isLoading: eL } = useCollection('expenses')
  const { data: invoices = [], isLoading: iL } = useCollection('invoices')
  const fixtureTotals = useMemo(
    () => computeLedgerTotals(accounts, expenses, invoices),
    [accounts, expenses, invoices],
  )
  const { isLoading, isError, error, refetch, ...totals } = useHeadlineFigures(
    {
      ...fixtureTotals,
      isLoading: aL || eL || iL,
      isError: aE,
      error: aErr,
      refetch: aR,
    },
    query,
  )

  /* The profit and loss for the period, then the balance sheet as at its
   * end. Live, the unclosed earnings are the fourth claim on the assets; the
   * fixture chart has none (see `useHeadlineFigures`). */
  const rows: readonly { label: string; value: number; strong?: boolean }[] = [
    { label: 'Revenue', value: totals.revenue },
    { label: 'Expense', value: totals.expenseAccounts },
    { label: 'Net Profit', value: totals.profit, strong: true },
    { label: 'Assets', value: totals.assets },
    { label: 'Liabilities', value: totals.liabilities },
    { label: 'Equity', value: totals.equity, strong: true },
    ...(totals.unclosedEarnings === null ? [] : [{ label: 'Unclosed Earnings', value: totals.unclosedEarnings }]),
  ]

  /* Nothing recorded at all is said outright rather than left as a page of
   * zeros that reads like a result (BLK-013 pack U). */
  const nothingRecorded = accounts.length === 0 && invoices.length === 0 && expenses.length === 0
  if (isLoading) return <Loading label={t('Loading statements...')} />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const periodPicker = reportPeriodPicker(choice, setChoice, totals.period)
  const summary = (
    <Section
      title={t('Statement Summary')}
      subtitle={
        totals.period
          ? t('Figures the server computed from the posted ledger')
          : t('Figures derive from the chart of accounts')
      }
    >
      <div className="flex flex-col">
        {rows.map((row) => (
          <div
            key={row.label}
            className={
              'flex items-center justify-between border-b border-border py-3 last:border-b-0 ' +
              (row.strong ? 'text-base font-bold text-heading' : 'text-[13px] text-body')
            }
          >
            <span>{t(row.label)}</span>
            <Money sar={row.value} className={row.strong ? 'font-bold' : ''} />
          </div>
        ))}
      </div>
      <BalanceSheetNotice totals={totals} />
    </Section>
  )

  if (isMobile) {
    return (
      <>
        <MobilePageHeader
          icon="FileText"
          title={t('Financial Statements')}
          actions={
            periodPicker ? <MobileFilterDrawer label="Filters">{periodPicker}</MobileFilterDrawer> : null
          }
        />
        {totals.period ? <PeriodNote period={totals.period} /> : null}
      {totals.period ? <ServerTotalsNote endpoint="GET /accounting/reports/statements" /> : null}
        {nothingRecorded ? <NothingToReport description={t('No accounts, invoices or expenses are recorded yet, so every figure here is zero.')} /> : null}
        {summary}
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="FileText"
        title={t('Financial Statements')}
        subtitle={t('IFRS statements for the current period')}
        actions={
          <>
            {periodPicker}
            <ExportButtons />
          </>
        }
      />
      {totals.period ? <PeriodNote period={totals.period} /> : null}
      {totals.period ? <ServerTotalsNote endpoint="GET /accounting/reports/statements" /> : null}
      {nothingRecorded ? <NothingToReport description={t('No accounts, invoices or expenses are recorded yet, so every figure here is zero.')} /> : null}
      {summary}
    </>
  )
}

// ── Executive / operational reports ─────────────────────────────────────────
export function ExecutiveReports() {
  const { t } = usePreferences()
  const { fieldHidden } = useSession()
  const isMobile = useIsMobile()
  const { isLoading, isError, error, refetch, ...totals } = useHeadlineFigures(useLedgerTotals())
  const jobsQuery = useCollection('jobs')
  const customersQuery = useCollection('customers')
  const jobs = jobsQuery.data ?? []
  const customers = customersQuery.data ?? []
  const counts = useCountReads([jobsQuery, customersQuery])

  /* Nothing recorded at all is said outright rather than left as a page of
   * zeros that reads like a result (BLK-013 pack U). */
  const nothingRecorded = totals.accounts.length === 0 && totals.expenses.length === 0 && jobs.length === 0
  const hidePnl = fieldHidden('Branch P&L')

  if (isLoading || counts.isLoading) return <Loading label={t('Loading reports...')} />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />
  if (counts.isError) return <ErrorState description={counts.error?.message} onRetry={counts.retry} />

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="BarChart3" title={t('Executive Reports')} />
        {nothingRecorded ? <NothingToReport description={t('No accounts, invoices or expenses are recorded yet, so every figure here is zero.')} /> : null}
        <StatRow stats={[
          { label: 'Revenue', value: hidePnl ? '---' : formatSar(totals.revenue), caption: 'Period to date', highlight: true },
          { label: 'Net Profit', value: hidePnl ? '---' : formatSar(totals.profit), caption: 'Revenue less expenses', tone: 'info' },
        ]} />
        {hidePnl ? (
          <Section title={t('Branch P&L')}>
            <p className="flex items-center gap-2 text-[13px] text-muted">
              <Icon name="Lock" size={15} className="text-salis-blue" />
              {t('Branch P&L is not visible to your role.')}
            </p>
          </Section>
        ) : (
          <Section title={t('Revenue vs Expense')} subtitle={t('Across the reporting period')}>
            <BarList rows={[
              { label: 'Revenue', value: totals.revenue },
              { label: 'Expense', value: totals.expenseAccounts },
            ]} />
          </Section>
        )}
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="BarChart3"
        title={t('Executive Reports')}
        subtitle={t('Board and CEO level KPIs')}
        actions={<ExportButtons />}
      />
      {nothingRecorded ? <NothingToReport description={t('No accounts, invoices or expenses are recorded yet, so every figure here is zero.')} /> : null}
      <StatRow
        stats={[
          {
            label: 'Revenue',
            value: hidePnl ? '—' : formatSar(totals.revenue),
            caption: 'Period to date',
            highlight: true,
          },
          {
            label: 'Net Profit',
            value: hidePnl ? '—' : formatSar(totals.profit),
            caption: 'Revenue less expenses',
            tone: 'info',
          },
          { label: 'Active Jobs', value: jobs.length, caption: 'In the workshop' },
          { label: 'Customers', value: customers.length, caption: 'On the books' },
        ]}
      />

      {hidePnl ? (
        <Section title={t('Branch P&L')}>
          <p className="flex items-center gap-2 text-[13px] text-muted">
            <Icon name="Lock" size={15} className="text-salis-blue" />
            {t('Branch P&L is not visible to your role.')}
          </p>
        </Section>
      ) : (
        <Section title={t('Revenue vs Expense')} subtitle={t('Across the reporting period')}>
          <BarList
            rows={[
              { label: 'Revenue', value: totals.revenue },
              { label: 'Expense', value: totals.expenseAccounts },
            ]}
          />
        </Section>
      )}
    </>
  )
}

export function OperationalReports() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const jobsQuery = useWholeCollection('jobs')
  const appointmentsQuery = useWholeCollection('appointments')
  const techniciansQuery = useWholeCollection('technicians')
  const counts = useCountReads([jobsQuery, appointmentsQuery, techniciansQuery])

  const jobs = useMemo(() => jobsQuery.data ?? [], [jobsQuery.data])
  const appointments = appointmentsQuery.data ?? []
  const technicians = useMemo(() => techniciansQuery.data ?? [], [techniciansQuery.data])

  const byStatus = useMemo(() => {
    const map = new Map<string, number>()
    for (const job of jobs) map.set(job.st, (map.get(job.st) ?? 0) + 1)
    return [...map.entries()].map(([label, value]) => ({
      label: label.replace(/_/g, ' '),
      value,
    }))
  }, [jobs])

  /* Nothing recorded at all is said outright rather than left as a page of
   * zeros that reads like a result (BLK-013 pack U). */
  const nothingRecorded = jobs.length === 0 && appointments.length === 0
  const techRows = useMemo(
    () => technicians.flatMap((tech) => (tech.jobs === null ? [] : [{ label: tech.name, value: tech.jobs }])),
    [technicians],
  )

  /* The bars add up to less than the job cards above; this says why. */
  const loadScope = t('Open job cards assigned to each technician. Finished, cancelled and unassigned cards are not counted.')

  if (counts.isLoading) return <Loading label={t('Loading reports...')} />
  if (counts.isError) return <ErrorState description={counts.error?.message} onRetry={counts.retry} />

  const jobsByStatus = jobs.length === 0 ? (
    <EmptyState
      icon="ClipboardList"
      title={t('No job cards yet')}
      description={t('Job cards appear here once a vehicle is checked in. Start with a walk-in or convert an approved estimate.')}
    />
  ) : (
    <CountBars rows={byStatus} total={Math.max(1, jobs.length)} />
  )
  const technicianLoad = technicians.length === 0 ? (
    <EmptyState icon="Users" title={t('No technicians yet')} description={t('Add technicians to assign work.')} />
  ) : (
    <CountBars rows={techRows} />
  )

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="ClipboardList" title={t('Operational Reports')} />
        {nothingRecorded ? <NothingToReport description={t('No job cards or appointments are recorded yet, so every count here is zero.')} /> : null}
        <StatRow
          stats={[
            { label: 'Job Cards', value: jobs.length, caption: 'In this period', highlight: true },
            { label: 'Appointments', value: appointments.length, caption: 'Booked', tone: 'info' },
            { label: 'Technicians', value: technicians.length, caption: 'On strength' },
          ]}
        />
        <Section title={t('Jobs by Status')}>
          {jobsByStatus}
        </Section>
        <Section title={t('Technician Load')} subtitle={loadScope}>
          {technicianLoad}
        </Section>
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="Activity"
        title={t('Operational Reports')}
        subtitle={t('Workshop throughput, bookings and technician load')}
        actions={<ExportButtons />}
      />
      {nothingRecorded ? <NothingToReport description={t('No job cards or appointments are recorded yet, so every count here is zero.')} /> : null}
      <StatRow
        stats={[
          { label: 'Job Cards', value: jobs.length, caption: 'In this period', highlight: true },
          { label: 'Appointments', value: appointments.length, caption: 'Booked', tone: 'info' },
          { label: 'Technicians', value: technicians.length, caption: 'On strength' },
          {
            label: 'Avg Active Jobs',
            value: averageOpenJobs(technicians).toFixed(1),
            caption: 'Per technician',
          },
        ]}
      />

      <Section title={t('Jobs by Status')} subtitle={t('Current distribution')}>
        {jobsByStatus}
      </Section>

      <Section title={t('Technician Load')} subtitle={loadScope}>
        {technicianLoad}
      </Section>
    </>
  )
}

// ── BI dashboard ────────────────────────────────────────────────────────────
export function BIDashboard() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { isLoading, isError, error, refetch, ...totals } = useHeadlineFigures(useLedgerTotals())
  const jobsQuery = useCollection('jobs')
  const jobs = useMemo(() => jobsQuery.data ?? [], [jobsQuery.data])
  const counts = useCountReads([jobsQuery])

  const bySvc = useMemo(() => {
    const map = new Map<string, number>()
    for (const job of jobs) map.set(job.svc.replace(/_/g, ' '), (map.get(job.svc.replace(/_/g, ' ')) ?? 0) + 1)
    return [...map.entries()].map(([label, value]) => ({ label, value }))
  }, [jobs])

  /* Nothing recorded at all is said outright rather than left as a page of
   * zeros that reads like a result (BLK-013 pack U). */
  const nothingRecorded = totals.accounts.length === 0 && totals.expenses.length === 0 && jobs.length === 0
  if (isLoading || counts.isLoading) return <Loading label={t('Loading dashboard...')} />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />
  if (counts.isError) return <ErrorState description={counts.error?.message} onRetry={counts.retry} />

  const noJobs = (
    <EmptyState
      icon="PieChart"
      title={t('No job cards yet')}
      description={t('Job cards appear here once a vehicle is checked in. Start with a walk-in or convert an approved estimate.')}
    />
  )

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="PieChart" title={t('BI Dashboard')} />
        {nothingRecorded ? <NothingToReport description={t('No accounts, invoices or expenses are recorded yet, so every figure here is zero.')} /> : null}
        <StatRow stats={[
          { label: 'Revenue', value: formatSar(totals.revenue), caption: 'Period to date', highlight: true },
          { label: 'Receivable', value: formatSar(totals.receivable), caption: 'Outstanding', tone: 'warning' },
        ]} />
        <Section title={t('Jobs by Service')}>
          {jobs.length === 0 ? noJobs : <Donut segments={bySvc} centerValue={String(jobs.length)} centerLabel="jobs" valueKind="count" />}
        </Section>
        <Section title={t('Ledger Composition')}>
          <BarList rows={[
            { label: 'Assets', value: totals.assets },
            { label: 'Liabilities', value: totals.liabilities },
            { label: 'Equity', value: totals.equity },
            { label: 'Revenue', value: totals.revenue },
            { label: 'Expense', value: totals.expenseAccounts },
          ]} />
        </Section>
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="PieChart"
        title={t('BI Dashboard')}
        subtitle={t('Cross-module analytics')}
        actions={<ExportButtons />}
      />
      {nothingRecorded ? <NothingToReport description={t('No accounts, invoices or expenses are recorded yet, so every figure here is zero.')} /> : null}
      <StatRow
        stats={[
          { label: 'Revenue', value: formatSar(totals.revenue), caption: 'Period to date', highlight: true },
          { label: 'Receivable', value: formatSar(totals.receivable), caption: 'Outstanding', tone: 'warning' },
          { label: 'Job Cards', value: jobs.length, caption: 'Active', tone: 'info' },
          { label: 'Accounts', value: totals.accounts.length, caption: 'In the ledger' },
        ]}
      />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Section title={t('Jobs by Service')}>
          {jobs.length === 0 ? noJobs : (
            <Donut
              segments={bySvc}
              centerValue={String(jobs.length)}
              centerLabel="jobs"
              valueKind="count"
            />
          )}
        </Section>
        <Section title={t('Ledger Composition')}>
          <BarList
            rows={[
              { label: 'Assets', value: totals.assets },
              { label: 'Liabilities', value: totals.liabilities },
              { label: 'Equity', value: totals.equity },
              { label: 'Revenue', value: totals.revenue },
              { label: 'Expense', value: totals.expenseAccounts },
            ]}
          />
        </Section>
      </div>
    </>
  )
}

/** The empty state for a report with nothing recorded behind it (BLK-013 pack
 *  U). The figures still render — they are real zeros — but a page of zeros
 *  reads like a result, so this says why they are zero. */
function NothingToReport({ description }: { description: string }) {
  const { t } = usePreferences()
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <EmptyState icon="BarChart3" title={t('Nothing to report on yet')} description={description} />
    </div>
  )
}
