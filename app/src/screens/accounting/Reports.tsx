import { useMemo } from 'react'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { FeatureHeader, Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { BarList, CountBars, Donut } from '@/components/ui/Charts'
import { Icon } from '@/components/ui/Icon'
import { Money, formatSar, parseSar } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { AggregateGapNotice } from './ReportControls'
import { useInvoicesSummary, useTrialBalance } from './useFinanceReports'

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
 *  `GET /accounting/reports/trial-balance` and `GET /invoices/summary`
 *  already compute these same figures in SQL over the whole tenant scope
 *  (F-028), so live mode reads those instead of re-summing a page. The
 *  fixture path is untouched — its collections are never paginated, so the
 *  client sum there is exact.
 *
 *  Takes the fixture totals as a parameter rather than calling
 *  `useLedgerTotals()` itself: `FinancialReports`/`FinancialStatements` fetch
 *  their three collections with `useCollection` directly in their own body
 *  (BLK-004's registry detector only recognizes a call written there, not one
 *  nested inside a wrapper hook), so they build the same shape by hand and
 *  hand it in; `ExecutiveReports`/`BIDashboard` pass `useLedgerTotals()`
 *  straight through. */
function useHeadlineFigures(fixture: ReturnType<typeof useLedgerTotals>) {
  const tb = useTrialBalance()
  const invoicesSummary = useInvoicesSummary({})

  if (!isLive) return { ...fixture, live: false as const }

  const p = tb.data?.profitAndLoss
  const b = tb.data?.balanceSheet

  return {
    ...fixture,
    isLoading: fixture.isLoading || tb.isLoading,
    isError: fixture.isError || tb.isError,
    error: fixture.error ?? tb.error,
    revenue: p ? fromHalalas(p.revenueHalalas) : 0,
    expenseAccounts: p ? fromHalalas(p.expenseHalalas) : 0,
    profit: p ? fromHalalas(p.netHalalas) : 0,
    assets: b ? fromHalalas(b.assetsHalalas) : 0,
    liabilities: b ? fromHalalas(b.liabilitiesHalalas) : 0,
    equity: b ? fromHalalas(b.equityHalalas) : 0,
    receivable: invoicesSummary.data ? fromHalalas(invoicesSummary.data.outstandingHalalas) : 0,
    live: true as const,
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

// ── Financial reports ───────────────────────────────────────────────────────
export function FinancialReports() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data: accounts = [], isLoading: aL, isError: aE, error: aErr, refetch: aR } = useCollection('chartOfAccounts')
  const { data: expenses = [], isLoading: eL } = useCollection('expenses')
  const { data: invoices = [], isLoading: iL } = useCollection('invoices')
  const fixtureTotals = useMemo(
    () => computeLedgerTotals(accounts, expenses, invoices),
    [accounts, expenses, invoices],
  )
  const { isLoading, isError, error, refetch, ...totals } = useHeadlineFigures({
    ...fixtureTotals,
    isLoading: aL || eL || iL,
    isError: aE,
    error: aErr,
    refetch: aR,
  })

  const stats: Stat[] = [
    { label: 'Revenue', value: formatSar(totals.revenue), caption: 'Period to date', highlight: true },
    { label: 'Expenses', value: formatSar(totals.expenseAccounts), caption: 'Period to date', tone: 'warning' },
    { label: 'Net Profit', value: formatSar(totals.profit), caption: 'Revenue less expenses', tone: 'info' },
    { label: 'Receivable', value: formatSar(totals.receivable), caption: 'Outstanding invoices' },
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

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="TrendingUp" title={t('Financial Reports')} />
        {nothingRecorded ? <NothingToReport description={t('No accounts, invoices or expenses are recorded yet, so every figure here is zero.')} /> : null}
        <StatRow stats={stats} />
        <Section title={t('Profit & Loss')} subtitle={t('Derived from the chart of accounts')}>
          <BarList
            rows={[
              { label: 'Revenue', value: totals.revenue },
              { label: 'Expense', value: totals.expenseAccounts },
              { label: 'Net Profit', value: Math.max(0, totals.profit) },
            ]}
          />
        </Section>
        <Section title={t('Expenses by Category')} subtitle={t('Approved and pending claims')}>
          {isLive ? (
            <AggregateGapNotice endpoint="GET /expenses/summary — no endpoint sums expense totals by category" />
          ) : byCategory.length ? (
            <BarList rows={byCategory} />
          ) : (
            <p className="text-[13px] text-muted">{t('No expenses recorded')}</p>
          )}
        </Section>
        <Section title={t('Balance Sheet')} subtitle={t('Assets against liabilities and equity')}>
          <Donut
            segments={[
              { label: 'Assets', value: totals.assets },
              { label: 'Liabilities', value: totals.liabilities },
              { label: 'Equity', value: totals.equity },
            ]}
            centerValue={formatSar(totals.assets).replace('SAR ', '')}
            centerLabel="Assets"
          />
        </Section>
        {isLive ? <ServerLedgerSummary /> : null}
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="TrendingUp"
        title={t('Financial Reports')}
        subtitle={t('Balance sheet, P&L, cash flow and trial balance')}
        actions={<ExportButtons />}
      />
      {nothingRecorded ? <NothingToReport description={t('No accounts, invoices or expenses are recorded yet, so every figure here is zero.')} /> : null}
      <StatRow stats={stats} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Section title={t('Profit & Loss')} subtitle={t('Derived from the chart of accounts')}>
          <BarList
            rows={[
              { label: 'Revenue', value: totals.revenue },
              { label: 'Expense', value: totals.expenseAccounts },
              { label: 'Net Profit', value: Math.max(0, totals.profit) },
            ]}
          />
        </Section>

        <Section title={t('Expenses by Category')} subtitle={t('Approved and pending claims')}>
          {isLive ? (
            <AggregateGapNotice endpoint="GET /expenses/summary — no endpoint sums expense totals by category" />
          ) : byCategory.length ? (
            <BarList rows={byCategory} />
          ) : (
            <p className="text-[13px] text-muted">{t('No expenses recorded')}</p>
          )}
        </Section>
      </div>

      <Section title={t('Balance Sheet')} subtitle={t('Assets against liabilities and equity')}>
        <Donut
          segments={[
            { label: 'Assets', value: totals.assets },
            { label: 'Liabilities', value: totals.liabilities },
            { label: 'Equity', value: totals.equity },
          ]}
          centerValue={formatSar(totals.assets).replace('SAR ', '')}
          centerLabel="Assets"
        />
        {/* Assets must equal liabilities plus equity. Saying so where it fails
            beats letting it pass silently into a statement. */}
        {Math.abs(totals.assets - (totals.liabilities + totals.equity)) > 0.005 ? (
          <p className="flex items-center gap-2 rounded border border-salis-orange/30 bg-salis-orange/[.06] px-3 py-2 text-[13px] text-body">
            <Icon name="AlertTriangle" size={15} className="flex-shrink-0 text-salis-orange-ink" />
            {t('Assets do not equal liabilities plus equity in the seeded ledger.')}
          </p>
        ) : null}
      </Section>

      {isLive ? <ServerLedgerSummary /> : null}
    </>
  )
}

/** The server-computed trial balance and balance sheet, live only (F-028).
 *
 *  The charts above derive from the chart-of-accounts rows the client holds;
 *  this section shows what `GET /accounting/reports/trial-balance` summed in
 *  SQL over the whole tenant scope — the P&L roll-up, the debit/credit totals,
 *  and the balance-sheet identity, which carries F-008's real imbalance
 *  (`balanced:false`). It is rendered honestly, not tied off; the imbalance
 *  banner above stays visible either way. `financeReports` is null on the
 *  fixtures, so this never mounts there. */
function ServerLedgerSummary() {
  const { t } = usePreferences()
  const query = useTrialBalance()

  if (query.isLoading) {
    return (
      <Section title={t('Trial balance (server-computed)')}>
        <Loading label={t('Loading the ledger roll-up…')} />
      </Section>
    )
  }
  if (query.error || !query.data) {
    return (
      <Section title={t('Trial balance (server-computed)')}>
        <ErrorState description={query.error?.message} onRetry={() => void query.refetch()} />
      </Section>
    )
  }

  const tb = query.data
  const bs = tb.balanceSheet
  const rows: readonly { label: string; halalas: number; strong?: boolean; warn?: boolean }[] = [
    { label: t('Total debits'), halalas: tb.totals.debitHalalas },
    { label: t('Total credits'), halalas: tb.totals.creditHalalas },
    { label: t('Assets'), halalas: bs.assetsHalalas },
    { label: t('Liabilities + equity'), halalas: bs.liabilitiesPlusEquityHalalas },
    {
      label: t('Balance-sheet difference'),
      halalas: bs.differenceHalalas,
      strong: true,
      warn: !bs.balanced,
    },
  ]

  return (
    <Section
      title={t('Trial balance (server-computed)')}
      subtitle={t('Summed by the server over your organization, not in the browser')}
    >
      <div className="flex flex-col">
        {rows.map((row) => (
          <div
            key={row.label}
            className={
              'flex items-center justify-between border-0 border-b border-solid border-border py-3 last:border-b-0 ' +
              (row.strong ? 'text-base font-bold text-heading' : 'text-[13px] text-body')
            }
          >
            <span>{row.label}</span>
            <Money
              sar={fromHalalas(row.halalas)}
              className={row.warn ? 'font-semibold text-salis-orange-ink' : row.strong ? 'font-bold' : ''}
            />
          </div>
        ))}
      </div>
      {bs.balanced ? null : (
        <p className="mt-2 flex items-center gap-2 rounded border border-salis-orange/30 bg-salis-orange/[.06] px-3 py-2 text-[13px] text-body">
          <Icon name="AlertTriangle" size={15} className="flex-shrink-0 text-salis-orange-ink" />
          {t('The server confirms assets do not equal liabilities plus equity — the books are not tied off.')}
        </p>
      )}
    </Section>
  )
}

// ── Financial statements ────────────────────────────────────────────────────
export function FinancialStatements() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data: accounts = [], isLoading: aL, isError: aE, error: aErr, refetch: aR } = useCollection('chartOfAccounts')
  const { data: expenses = [], isLoading: eL } = useCollection('expenses')
  const { data: invoices = [], isLoading: iL } = useCollection('invoices')
  const fixtureTotals = useMemo(
    () => computeLedgerTotals(accounts, expenses, invoices),
    [accounts, expenses, invoices],
  )
  const { isLoading, isError, error, refetch, ...totals } = useHeadlineFigures({
    ...fixtureTotals,
    isLoading: aL || eL || iL,
    isError: aE,
    error: aErr,
    refetch: aR,
  })

  const rows: readonly { label: string; value: number; strong?: boolean }[] = [
    { label: 'Revenue', value: totals.revenue },
    { label: 'Expense', value: totals.expenseAccounts },
    { label: 'Net Profit', value: totals.profit, strong: true },
    { label: 'Assets', value: totals.assets },
    { label: 'Liabilities', value: totals.liabilities },
    { label: 'Equity', value: totals.equity, strong: true },
  ]

  /* Nothing recorded at all is said outright rather than left as a page of
   * zeros that reads like a result (BLK-013 pack U). */
  const nothingRecorded = accounts.length === 0 && invoices.length === 0 && expenses.length === 0
  if (isLoading) return <Loading label={t('Loading statements...')} />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="FileText" title={t('Financial Statements')} />
        {nothingRecorded ? <NothingToReport description={t('No accounts, invoices or expenses are recorded yet, so every figure here is zero.')} /> : null}
        <Section title={t('Statement Summary')} subtitle={t('Figures derive from the chart of accounts')}>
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
        </Section>
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="FileText"
        title={t('Financial Statements')}
        subtitle={t('IFRS statements for the current period')}
        actions={<ExportButtons />}
      />
      {nothingRecorded ? <NothingToReport description={t('No accounts, invoices or expenses are recorded yet, so every figure here is zero.')} /> : null}
      <Section title={t('Statement Summary')} subtitle={t('Figures derive from the chart of accounts')}>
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
      </Section>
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
  const jobsQuery = useCollection('jobs')
  const appointmentsQuery = useCollection('appointments')
  const techniciansQuery = useCollection('technicians')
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
    () => technicians.map((tech) => ({ label: tech.name, value: tech.jobs })),
    [technicians],
  )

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
        <Section title={t('Technician Load')}>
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
            label: 'Jobs per Technician',
            value: technicians.length ? (jobs.length / technicians.length).toFixed(1) : '0.0',
            caption: 'Average load',
          },
        ]}
      />

      <Section title={t('Jobs by Status')} subtitle={t('Current distribution')}>
        {jobsByStatus}
      </Section>

      <Section title={t('Technician Load')} subtitle={t('Active jobs per technician')}>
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
