import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { setViewportWidth } from '@/test-setup'
import { expectEndpointKept, expectNoServerGap, expectServerGap } from './helpers/server-gap'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { BalanceSheet } from '@/screens/accounting/BalanceSheet'
import { GeneralLedger } from '@/screens/accounting/GeneralLedger'
import { IncomeStatement } from '@/screens/accounting/IncomeStatement'
import { FinancialReports } from '@/screens/accounting/Reports'
import { TrialBalance } from '@/screens/accounting/TrialBalance'

/** The tranche-5 wiring: each report shows the server-computed aggregate on the
 *  live path and keeps the honest AGGREGATE_GAP notice on the fixture path.
 *
 *  Both paths are proven per report. `isLive` is toggled through a mock of
 *  `@/data/repository`; the aggregate hooks are mocked so no real endpoint is
 *  hit — the point under test is that the screen *displays* the server figure
 *  and *drops the gap* only when live, and never sums a money total itself. */

/* `live` switches `isLive` and the finance-reports accessor. `statementsLive`
 * switches the statements accessor on its own: a report that must stay gapped
 * while other finance collections answer (the cash-flow statement) sets the
 * first and not the second. */
const flags = vi.hoisted(() => ({ live: false, statementsLive: false }))
const finance = vi.hoisted(() => ({
  summary: null as Record<string, unknown> | null,
  tax: null as Record<string, unknown> | null,
  tb: null as Record<string, unknown> | null,
  tbp: null as Record<string, unknown> | null,
  gl: null as Record<string, unknown> | null,
  statements: null as Record<string, unknown> | null,
  /** Every period the statements hook was asked for, in order. */
  statementsQueries: [] as unknown[],
}))
const rows = vi.hoisted(() => ({
  invoices: [] as Record<string, unknown>[],
  expenses: [] as Record<string, unknown>[],
  chartOfAccounts: [] as Record<string, unknown>[],
  receipts: [] as Record<string, unknown>[],
  journalEntries: [] as Record<string, unknown>[],
  bankStatements: [] as Record<string, unknown>[],
  savedReports: [] as Record<string, unknown>[],
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return flags.live
    },
    /* Only the null-check matters to the screens under test here — the data
     * itself comes from the mocked `useFinanceReports` hooks below, never
     * from a call through this sentinel. */
    get financeReports() {
      return flags.live ? ({} as unknown) : null
    },
    /* The same sentinel for the statements accessor: only the null-check
     * matters here, and the data comes from the mocked hook below. */
    get financeStatements() {
      return flags.statementsLive ? ({} as unknown) : null
    },
  }
})

vi.mock('@/screens/accounting/useFinanceStatements', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/accounting/useFinanceStatements')>()
  return {
    ...actual,
    /* The real hook fetches once per query key, not once per render; this
     * records the same way, so `statementsQueries` is the list of periods
     * asked for and not a count of renders. */
    useFinancialStatements: (query: unknown) => {
      const last = finance.statementsQueries.at(-1)
      if (JSON.stringify(last) !== JSON.stringify(query)) finance.statementsQueries.push(query)
      return { data: finance.statements, isLoading: false, error: null, refetch: () => undefined }
    },
  }
})

vi.mock('@/screens/accounting/useFinanceReports', () => ({
  useInvoicesSummary: () => ({ data: finance.summary, isLoading: false, error: null, refetch: () => undefined }),
  useTaxReturn: () => ({ data: finance.tax, isLoading: false, error: null, refetch: () => undefined }),
  useTrialBalance: () => ({ data: finance.tb, isLoading: false, error: null, refetch: () => undefined }),
  useTrialBalanceByPeriod: () => ({ data: finance.tbp, isLoading: false, error: null, refetch: () => undefined }),
  useGeneralLedger: () => ({ data: finance.gl, isLoading: false, error: null, refetch: () => undefined }),
}))

vi.mock('@/data/useCollection', async () => {
  const actual = await vi.importActual<typeof import('@/data/useCollection')>('@/data/useCollection')
  const store = () => rows as Record<string, Record<string, unknown>[]>
  return {
    ...actual,
    useCollection: (key: string) => ({
      data: store()[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    useWholeCollection: (key: string) => ({
      data: store()[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    usePagedCollection: (key: string) => ({
      data: {
        rows: store()[key] ?? [],
        page: { page: 1, pageSize: 50, total: (store()[key] ?? []).length, totalPages: 1 },
      },
      isLoading: false,
      error: null,
      refetch: () => undefined,
    }),
  }
})

function serverInvoice(over: Record<string, unknown> = {}) {
  return {
    _id: '01JX0000000000000000000001',
    id: 'INV-2026-0142',
    cust: 'Ahmed Al-Rashid',
    amount: '1,840 SAR',
    due: 'Jul 28, 2026',
    status: 'unpaid',
    subtotalHalalas: 160_000,
    taxHalalas: 24_000,
    discountHalalas: 0,
    totalHalalas: 184_000,
    paidHalalas: 50_000,
    balanceHalalas: 134_000,
    issuedAt: '2026-07-14T09:00:00.000Z',
    ...over,
  }
}

const SUMMARY = {
  range: { from: null, to: null },
  count: 3,
  invoicedHalalas: 500_000,
  subtotalHalalas: 430_000,
  vatHalalas: 75_000,
  discountHalalas: 5_000,
  paidHalalas: 300_000,
  outstandingHalalas: 200_000,
  byStatus: [{ status: 'unpaid', count: 1, invoicedHalalas: 200_000, outstandingHalalas: 200_000 }],
}

const TAX = {
  range: { from: null, to: null },
  rateBps: 1500,
  invoiceCount: 3,
  taxableSalesHalalas: 500_000,
  grossSalesHalalas: 575_000,
  outputVatHalalas: 75_000,
  inputVatModelled: false,
  inputVatHalalas: 0,
  netVatPayableHalalas: 75_000,
}

/* The individual accounts are a separate fixture (`TRIAL_BALANCE_ACCOUNTS`
 * below) used only by the GeneralLedger/TrialBalance/BalanceSheet/
 * IncomeStatement tests; `TRIAL_BALANCE.accounts` stays empty here so the
 * pre-existing FinancialReports/ReportsAnalytics assertions, which only read
 * the roll-up totals, are untouched. */
const TRIAL_BALANCE_ACCOUNTS = [
  { code: '1001', name: 'Cash in Hand', type: 'Assets', debitHalalas: 100_000_000, creditHalalas: 0 },
  { code: '1002', name: 'Accounts Receivable', type: 'Assets', debitHalalas: 168_350_000, creditHalalas: 0 },
  { code: '2001', name: 'Accounts Payable', type: 'Liabilities', debitHalalas: 0, creditHalalas: 200_000_000 },
  { code: '3001', name: 'Owner Capital', type: 'Equity', debitHalalas: 0, creditHalalas: 94_055_000 },
  { code: '4001', name: 'Service Revenue', type: 'Revenue', debitHalalas: 0, creditHalalas: 120_000_000 },
  { code: '5001', name: 'Salaries and Wages', type: 'Expense', debitHalalas: 80_000_000, creditHalalas: 0 },
]

const TRIAL_BALANCE = {
  accounts: [],
  totals: { debitHalalas: 268_350_000, creditHalalas: 294_055_000, differenceHalalas: -25_705_000 },
  balanced: false,
  balanceSheet: {
    assetsHalalas: 268_350_000,
    liabilitiesHalalas: 200_000_000,
    equityHalalas: 94_055_000,
    liabilitiesPlusEquityHalalas: 294_055_000,
    differenceHalalas: -25_705_000,
    balanced: false,
  },
  profitAndLoss: { revenueHalalas: 120_000_000, expenseHalalas: 80_000_000, netHalalas: 40_000_000 },
  journal: { postedDebitHalalas: 268_350_000, postedCreditHalalas: 294_055_000, postedCount: 42, draftCount: 3 },
}

const ALL_TIME = {
  from: null,
  to: null,
  basis: 'all',
  year: null,
  fiscalYearStartMonth: null,
  fiscalYearDecision: 'D-001',
  currentYear: 2026,
}

const CALENDAR_2025 = { ...ALL_TIME, from: '2025-01-01', to: '2025-12-31', basis: 'calendar', year: 2025 }

/** One chart account as the statements route serves it: its closing balance
 *  on its natural side, carried in full because nothing here was posted. */
function statementAccount(code: string, name: string, type: string, closingHalalas: number) {
  return {
    code,
    name,
    type,
    carriedHalalas: closingHalalas,
    openingHalalas: 0,
    debitHalalas: 0,
    creditHalalas: 0,
    movementHalalas: 0,
    closingHalalas,
  }
}

/** A statements payload around a ledger of accounts, its class totals and its
 *  balance-sheet block derived the way the server derives them. */
function statementsOf(accounts: ReturnType<typeof statementAccount>[], period = ALL_TIME) {
  const sum = (type: string) => accounts.filter((a) => a.type === type).reduce((s, a) => s + a.closingHalalas, 0)
  const assets = sum('Assets')
  const liabilities = sum('Liabilities')
  const equity = sum('Equity')
  const unclosedEarnings = sum('Revenue') - sum('Expense')
  const claims = liabilities + equity + unclosedEarnings
  return {
    period,
    carriedBalancesIncluded: true,
    carriedHalalas: accounts.reduce((s, a) => s + a.carriedHalalas, 0),
    accounts,
    classes: Object.fromEntries(
      ['Assets', 'Liabilities', 'Equity', 'Revenue', 'Expense'].map((type) => [
        type,
        { carriedHalalas: sum(type), openingHalalas: 0, movementHalalas: 0, closingHalalas: sum(type) },
      ]),
    ),
    unclassified: [],
    balanceSheet: {
      asOf: period.to,
      assetsHalalas: assets,
      liabilitiesHalalas: liabilities,
      equityHalalas: equity,
      unclosedEarningsHalalas: unclosedEarnings,
      liabilitiesEquityAndEarningsHalalas: claims,
      differenceHalalas: assets - claims,
      balanced: assets === claims,
    },
    profitAndLoss: { revenueHalalas: 0, expenseHalalas: 0, netIncomeHalalas: 0 },
    movementCheck: {
      assetsHalalas: 0,
      liabilitiesHalalas: 0,
      equityHalalas: 0,
      netIncomeHalalas: 0,
      differenceHalalas: 0,
      balanced: true,
    },
    periodClosesTracked: true,
  }
}

/** The same six accounts and balances as `TRIAL_BALANCE_ACCOUNTS`: assets
 *  268,350,000 against liabilities 200,000,000 and equity 94,055,000, with a
 *  profit of 40,000,000 sitting in revenue and expense. This ledger does not
 *  balance — its profit has no asset behind it — and the screen must say so. */
const TRADED_UNBACKED = [
  statementAccount('1001', 'Cash in Hand', 'Assets', 100_000_000),
  statementAccount('1002', 'Accounts Receivable', 'Assets', 168_350_000),
  statementAccount('2001', 'Accounts Payable', 'Liabilities', 200_000_000),
  statementAccount('3001', 'Owner Capital', 'Equity', 94_055_000),
  statementAccount('4001', 'Service Revenue', 'Revenue', 120_000_000),
  statementAccount('5001', 'Salaries and Wages', 'Expense', 80_000_000),
]

/** The same ledger with the profit backed by cash: assets 334,055,000 equal
 *  liabilities 200,000,000 + equity 94,055,000 + profit 40,000,000. Against
 *  liabilities plus equity alone (294,055,000) it is 40,000,000 out — which is
 *  what the trial-balance route used to report as an imbalance. */
const TRADED_AND_BALANCED = [
  statementAccount('1001', 'Cash in Hand', 'Assets', 165_705_000),
  ...TRADED_UNBACKED.slice(1),
]

/* The same roll-up with the journal tied — what the `TRADED_AND_BALANCED`
 *  accounts add up to: debits and credits of 414,055,000 halalas each, and
 *  nothing in draft. Its balance-sheet and P&L blocks are no longer read by
 *  the reports screens; the statements route answers those. */
const TRIAL_BALANCE_TIED = {
  ...TRIAL_BALANCE,
  totals: { debitHalalas: 414_055_000, creditHalalas: 414_055_000, differenceHalalas: 0 },
  balanced: true,
  journal: { postedDebitHalalas: 414_055_000, postedCreditHalalas: 414_055_000, postedCount: 11, draftCount: 0 },
}

const GAP_HEADING = 'Period totals are computed by the server'
const LIVE_HEADING = 'Totals computed by the server'

beforeEach(() => {
  flags.live = false
  flags.statementsLive = false
  finance.summary = null
  finance.tax = null
  finance.tb = null
  finance.tbp = null
  finance.gl = null
  finance.statements = null
  finance.statementsQueries = []
  rows.invoices = [serverInvoice()]
  rows.expenses = []
  rows.chartOfAccounts = [
    { _id: 'A1', code: '1000', name: 'Cash', type: 'Assets', balance: '500,000 SAR', children: 0 },
    { _id: 'A2', code: '2000', name: 'Payables', type: 'Liabilities', balance: '200,000 SAR', children: 0 },
    { _id: 'A3', code: '3000', name: 'Capital', type: 'Equity', balance: '100,000 SAR', children: 0 },
  ]
  rows.receipts = []
  rows.journalEntries = []
  rows.bankStatements = []
  rows.savedReports = []
})

afterEach(() => {
  vi.clearAllMocks()
  setViewportWidth(1280)
})

// ── SalesReports ─────────────────────────────────────────────────────────────

describe('SalesReports — invoicesSummary', () => {
  it('fixture: discloses the period gap, no server total', async () => {
    const { SalesReports } = await import('@/screens/accounting/ReportSuite')
    renderScreen(SalesReports, { role: 'accountant' })
    // The revenue board's totals card is a `NotAvailable` region in plain
    // words; the endpoint path is not printed to the user.
    expect(screen.getByRole('group', { name: 'Period totals · Not available yet' })).toBeInTheDocument()
    expect(screen.queryByText(/GET \/invoices\/summary/)).not.toBeInTheDocument()
    expect(screen.queryByText(LIVE_HEADING)).not.toBeInTheDocument()
  })

  it('live: shows the server-computed invoiced/paid/outstanding/VAT totals and drops the gap', async () => {
    flags.live = true
    finance.summary = SUMMARY
    const { SalesReports } = await import('@/screens/accounting/ReportSuite')
    renderScreen(SalesReports, { role: 'accountant' })
    expect(screen.queryByText(GAP_HEADING)).not.toBeInTheDocument()
    expect(screen.getByText(LIVE_HEADING)).toBeInTheDocument()
    expect(screen.getByText('5,000.00 SAR')).toBeInTheDocument() // invoiced
    expect(screen.getByText('3,000.00 SAR')).toBeInTheDocument() // paid
    expect(screen.getByText('750.00 SAR')).toBeInTheDocument() // output VAT
  })
})

// ── TaxManagement ────────────────────────────────────────────────────────────

describe('TaxManagement — taxReturn', () => {
  it('fixture: discloses the VAT-return gap', async () => {
    const { TaxManagement } = await import('@/screens/finance/TaxManagement')
    renderScreen(TaxManagement, { role: 'accountant' })
    expect(screen.getByText(GAP_HEADING)).toBeInTheDocument()
    expectEndpointKept(/GET \/accounting\/tax\/return/)
  })

  it('live: shows output VAT at the rate and honours inputVatModelled:false (no net payable)', async () => {
    flags.live = true
    finance.tax = TAX
    const { TaxManagement } = await import('@/screens/finance/TaxManagement')
    renderScreen(TaxManagement, { role: 'accountant' })
    expect(screen.queryByText(GAP_HEADING)).not.toBeInTheDocument()
    expect(screen.getByText('750.00 SAR')).toBeInTheDocument() // output VAT figure
    expect(screen.getByText('Not modelled')).toBeInTheDocument()
    expect(screen.getByText(/no net payable is shown/)).toBeInTheDocument()
  })
})

// ── ReportsAnalytics ─────────────────────────────────────────────────────────
//
// The Analytics tab's ledger block reads two routes, each for its own
// question: the balance sheet (with the profit counted) from
// `GET /accounting/reports/statements`, the debits-against-credits from
// `GET /accounting/reports/trial-balance`.

describe('ReportsAnalytics — the statements and the trial balance, each from its own route', () => {
  it('fixture: discloses the ledger gap', async () => {
    const { ReportsAnalytics } = await import('@/screens/accounting/ReportSuite')
    renderScreen(ReportsAnalytics, { role: 'owner' })
    expect(screen.getByText(GAP_HEADING)).toBeInTheDocument()
    expectEndpointKept(/GET \/accounting\/reports\/trial-balance/)
  })

  it('live: renders the balance sheet the statements route computed, with its difference, and drops the gap', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.statements = statementsOf(TRADED_UNBACKED)
    finance.tb = TRIAL_BALANCE
    const { ReportsAnalytics } = await import('@/screens/accounting/ReportSuite')
    renderScreen(ReportsAnalytics, { role: 'owner' })
    expect(screen.queryByText(GAP_HEADING)).not.toBeInTheDocument()
    expect(screen.getByText(LIVE_HEADING)).toBeInTheDocument()
    expectEndpointKept(/GET \/accounting\/reports\/statements/)
    /* Assets 2,683,500.00 against claims of 3,340,550.00: the profit no asset
     * backs, 657,050.00, in the server's own figures. */
    expect(screen.getAllByText('2,683,500.00 SAR').length).toBeGreaterThan(0)
    expect(screen.getByText('3,340,550.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('-657,050.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('Assets do not equal liabilities, equity and unclosed earnings.')).toBeInTheDocument()
    /* Never the fixture's words on a live tenant. */
    expect(screen.queryByText(/in the seeded ledger/)).not.toBeInTheDocument()
  })

  it('live: a workshop that traded and has not closed its year is not called unbalanced', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.statements = statementsOf(TRADED_AND_BALANCED)
    /* The trial balance sets assets against liabilities plus equity alone and
     * calls this same ledger 400,000.00 short. It must not be asked. */
    finance.tb = TRIAL_BALANCE
    const { ReportsAnalytics } = await import('@/screens/accounting/ReportSuite')
    renderScreen(ReportsAnalytics, { role: 'owner' })
    expect(screen.queryByText(/Assets do not equal/)).not.toBeInTheDocument()
    expect(screen.getAllByText('3,340,550.00 SAR').length).toBeGreaterThan(0)
    /* Its own difference is nil, while the trial balance beside it — asked
     * only about debits against credits — still reports its own. */
    expect(screen.getAllByText('0.00 SAR').length).toBeGreaterThan(0)
    expect(screen.getByText('-257,050.00 SAR')).toBeInTheDocument()
  })

  it('live: the trial balance keeps to debits against credits, on its own route', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.statements = statementsOf(TRADED_AND_BALANCED)
    finance.tb = TRIAL_BALANCE
    const { ReportsAnalytics } = await import('@/screens/accounting/ReportSuite')
    renderScreen(ReportsAnalytics, { role: 'owner' })
    /* Debits 2,683,500.00 against credits 2,940,550.00: 257,050.00 out, and
     * said so — figures only the trial-balance route carries. */
    expect(screen.getByText('Total debits')).toBeInTheDocument()
    expect(screen.getByText('Total credits')).toBeInTheDocument()
    expect(screen.getByText('2,940,550.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('-257,050.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('The posted ledger does not balance: debits do not equal credits.')).toBeInTheDocument()
  })
})

// ── FinancialReports ─────────────────────────────────────────────────────────

describe('FinancialReports — the statements route, with the profit counted', () => {
  it('live: reports the balance sheet the server computed, and its difference', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.statements = statementsOf(TRADED_UNBACKED)
    finance.tb = TRIAL_BALANCE
    const { FinancialReports } = await import('@/screens/accounting/Reports')
    renderScreen(FinancialReports, { role: 'accountant' })
    expectEndpointKept(/GET \/accounting\/reports\/statements/)
    /* The identity is the server's, profit counted. The notice and its amount
     * appear under the chart and in the server-computed section. */
    expect(screen.getAllByText('Assets do not equal liabilities, equity and unclosed earnings.').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/-657,050\.00 SAR/).length).toBeGreaterThan(0)
    expect(screen.getByText('Balance sheet (server-computed)')).toBeInTheDocument()
    expect(screen.getByText('3,340,550.00 SAR')).toBeInTheDocument()
    /* The trial balance keeps its own section, on its own question. */
    expect(screen.getByText('Trial balance (server-computed)')).toBeInTheDocument()
    expect(screen.getByText('The posted ledger does not balance: debits do not equal credits.')).toBeInTheDocument()
    /* Never the old words: the balance sheet is no longer read from the trial
     * balance, and a live tenant is not "the seeded ledger". */
    expect(screen.queryByText(/server confirms assets do not equal/)).not.toBeInTheDocument()
    expect(screen.queryByText(/in the seeded ledger/)).not.toBeInTheDocument()
  })

  it('live: a workshop that traded and has not closed its year is not called unbalanced', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.statements = statementsOf(TRADED_AND_BALANCED)
    finance.tb = TRIAL_BALANCE_TIED
    const { FinancialReports } = await import('@/screens/accounting/Reports')
    renderScreen(FinancialReports, { role: 'accountant' })
    expect(screen.queryByText(/Assets do not equal/)).not.toBeInTheDocument()
    expect(screen.getByText('The balance sheet balances.')).toBeInTheDocument()
    expect(screen.queryByText('The posted ledger does not balance')).not.toBeInTheDocument()
  })

  it('live: reads the server-computed P&L, not a paginated client sum', async () => {
    // Regression pin for the page-25 truncation bug: `useLedgerTotals()`
    // sums only the page of `chartOfAccounts` `useCollection` fetched, and
    // the default fixture in `beforeEach` carries no Revenue or Expense
    // accounts at all — a client sum would show 0.00 SAR for both. The server
    // computes the profit and loss over the whole tenant, so its figures show
    // through no matter what page of chartOfAccounts happens to be cached.
    flags.live = true
    flags.statementsLive = true
    finance.statements = {
      ...statementsOf(TRADED_AND_BALANCED),
      profitAndLoss: { revenueHalalas: 120_000_000, expenseHalalas: 80_000_000, netIncomeHalalas: 40_000_000 },
    }
    const { FinancialReports } = await import('@/screens/accounting/Reports')
    renderScreen(FinancialReports, { role: 'accountant' })
    expect(screen.getAllByText('1,200,000.00 SAR').length).toBeGreaterThan(0) // revenue
    expect(screen.getAllByText('800,000.00 SAR').length).toBeGreaterThan(0) // expense
    expect(screen.getAllByText('400,000.00 SAR').length).toBeGreaterThan(0) // net profit
  })

  it('live: gaps the per-category expense chart instead of a paginated sum', async () => {
    // The same class of bug, with no server aggregate to fall back on: a
    // per-category breakdown is a money sum grouped from whatever page of
    // `expenses` was fetched, and there is no `GET /expenses/summary`. Live
    // mode must say so rather than chart an undercount that looks complete.
    flags.live = true
    flags.statementsLive = true
    finance.statements = statementsOf(TRADED_AND_BALANCED)
    rows.expenses = [{ category: 'Rent', amount: '5,000 SAR' }]
    const { FinancialReports } = await import('@/screens/accounting/Reports')
    renderScreen(FinancialReports, { role: 'accountant' })
    expectEndpointKept(/GET \/expenses\/summary/)
    expect(screen.queryByText('Rent')).not.toBeInTheDocument()
  })

  it('live: carries the unclosed earnings as a fourth claim on the assets', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.statements = statementsOf(TRADED_AND_BALANCED)
    const { FinancialReports } = await import('@/screens/accounting/Reports')
    renderScreen(FinancialReports, { role: 'accountant' })
    expect(screen.getByText('Unclosed Earnings')).toBeInTheDocument()
    expect(screen.getByText('Assets against liabilities, equity and unclosed earnings')).toBeInTheDocument()
    expect(screen.getByText('Revenue less expenses posted in the period')).toBeInTheDocument()
  })

  it('fixture: keeps the seeded chart’s own identity — no unclosed earnings, no period to pick', async () => {
    const { FinancialReports } = await import('@/screens/accounting/Reports')
    renderScreen(FinancialReports, { role: 'accountant' })
    expect(screen.queryByLabelText('Reporting period')).not.toBeInTheDocument()
    expect(screen.queryByText('Unclosed Earnings')).not.toBeInTheDocument()
    expect(screen.getByText('Assets against liabilities and equity')).toBeInTheDocument()
    expect(screen.getByText('Derived from the chart of accounts')).toBeInTheDocument()
    expect(screen.getAllByText('Period to date').length).toBe(3)
  })

  it('live: takes the period from the picker, states what the server resolved, and claims no "period to date"', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.statements = statementsOf(TRADED_AND_BALANCED)
    const { FinancialReports } = await import('@/screens/accounting/Reports')
    renderScreen(FinancialReports, { role: 'accountant' })
    /* All time until a period is picked, and said in those words. */
    expect(finance.statementsQueries).toEqual([{}])
    expect(screen.getByText('All posted entries')).toBeInTheDocument()
    expect(screen.queryByText('Period to date')).not.toBeInTheDocument()

    finance.statements = statementsOf(TRADED_AND_BALANCED, CALENDAR_2025)
    fireEvent.change(screen.getByLabelText('Reporting period'), { target: { value: '2025' } })
    expect(finance.statementsQueries).toEqual([{}, { year: 2025 }])
    expect(screen.getByText('2025-01-01 → 2025-12-31')).toBeInTheDocument()
  })
})

// ── FinancialStatements ──────────────────────────────────────────────────────

describe('FinancialStatements — the statements route', () => {
  const PNL = { revenueHalalas: 120_000_000, expenseHalalas: 80_000_000, netIncomeHalalas: 40_000_000 }

  it('fixture: the chart’s own figures, no period to pick and no unclosed earnings', async () => {
    const { FinancialStatements } = await import('@/screens/accounting/Reports')
    renderScreen(FinancialStatements, { role: 'accountant' })
    expect(screen.queryByLabelText('Reporting period')).not.toBeInTheDocument()
    expect(screen.queryByText('Unclosed Earnings')).not.toBeInTheDocument()
    expect(screen.getByText('Figures derive from the chart of accounts')).toBeInTheDocument()
  })

  it('live: states the server’s figures for the period, the unclosed earnings among them', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.statements = { ...statementsOf(TRADED_AND_BALANCED, CALENDAR_2025), profitAndLoss: PNL }
    const { FinancialStatements } = await import('@/screens/accounting/Reports')
    renderScreen(FinancialStatements, { role: 'accountant' })
    expectEndpointKept(/accounting\/reports\/statements/)
    expect(finance.statementsQueries).toEqual([{}])
    expect(screen.getByText('Figures the server computed from the posted ledger')).toBeInTheDocument()
    expect(screen.getByText('2025-01-01 → 2025-12-31')).toBeInTheDocument()
    /* The profit and loss for the period, then the balance sheet as at its
     * end, every figure the server's. */
    expect(screen.getByText('1,200,000.00 SAR')).toBeInTheDocument() // revenue
    expect(screen.getByText('800,000.00 SAR')).toBeInTheDocument() // expense
    /* Net profit and unclosed earnings are the same 400,000.00 while no year
     * has been closed: one row each. */
    expect(screen.getAllByText('400,000.00 SAR')).toHaveLength(2)
    expect(screen.getByText('3,340,550.00 SAR')).toBeInTheDocument() // assets
    expect(screen.getByText('2,000,000.00 SAR')).toBeInTheDocument() // liabilities
    expect(screen.getByText('940,550.00 SAR')).toBeInTheDocument() // equity
    expect(screen.getByText('Unclosed Earnings')).toBeInTheDocument()
    /* The identity holds, so nothing claims otherwise. */
    expect(screen.queryByText(/Assets do not equal/)).not.toBeInTheDocument()
  })

  it('live: reports a difference with the amount the server computed', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.statements = statementsOf(TRADED_UNBACKED)
    const { FinancialStatements } = await import('@/screens/accounting/Reports')
    renderScreen(FinancialStatements, { role: 'accountant' })
    expect(screen.getByText('Assets do not equal liabilities, equity and unclosed earnings.')).toBeInTheDocument()
    expect(screen.getByText(/-657,050\.00 SAR/)).toBeInTheDocument()
    expect(screen.queryByText(/in the seeded ledger/)).not.toBeInTheDocument()
  })
})

// ── GeneralLedger / TrialBalance / BalanceSheet / IncomeStatement ───────────
//
// All four read `GET /accounting/reports/trial-balance`'s `accounts[]` — one
// row per chart-of-accounts entry with its balance already placed on its
// normal debit or credit side. Each used to be a screen full of hand-written
// rows whose own docstring admitted "spec-only build, all amounts are mock
// data." There is no fixture fallback: `financeReports === null` renders the
// honest `ReportGap` state instead.

const TRIAL_BALANCE_WITH_ACCOUNTS = { ...TRIAL_BALANCE, accounts: TRIAL_BALANCE_ACCOUNTS }

/* Finance F1-09 (F2): the Trial Balance and General Ledger read their own
 * endpoints, `trial-balance-by-period` and `general-ledger`. Figures below are
 * one account with a carried-in balance and two posted items, signed debit
 * minus credit as the server sends them. */
const TB_PERIOD = {
  from: '2026-01-01',
  to: null,
  groupLevel: 0,
  branchScoped: false,
  accounts: [
    { accountId: 'acc-cash', code: '1001', name: 'Cash in Hand', nameAr: null, accountType: 'asset_cash', groupId: null, initialHalalas: 50_000, debitHalalas: 30_000, creditHalalas: 10_000, endHalalas: 70_000 },
    { accountId: 'acc-rev', code: '4001', name: 'Service Revenue', nameAr: null, accountType: 'income', groupId: null, initialHalalas: -50_000, debitHalalas: 0, creditHalalas: 20_000, endHalalas: -70_000 },
  ],
  groups: [],
  totals: { initialHalalas: 0, debitHalalas: 30_000, creditHalalas: 30_000, endHalalas: 0 },
  balanced: true,
}

const GENERAL_LEDGER = {
  account: { accountId: 'acc-cash', code: '1001', name: 'Cash in Hand', nameAr: null, accountType: 'asset_cash' },
  from: '2026-01-01',
  to: null,
  openingHalalas: 50_000,
  debitHalalas: 30_000,
  creditHalalas: 10_000,
  closingHalalas: 70_000,
  accountBalanceHalalas: 70_000,
  branchScoped: false,
  lineCount: 2,
  truncated: false,
  lines: [
    { lineId: 'l1', entryId: 'e1', entryCode: 'JE-0001', date: '2026-02-01', journalCode: 'CSH', moveType: 'entry', ref: null, label: 'Counter sale', partnerId: null, matchingNumber: null, debitHalalas: 30_000, creditHalalas: 0, balanceHalalas: 80_000 },
    { lineId: 'l2', entryId: 'e2', entryCode: 'JE-0002', date: '2026-02-03', journalCode: 'CSH', moveType: 'entry', ref: null, label: 'Bank deposit', partnerId: null, matchingNumber: null, debitHalalas: 0, creditHalalas: 10_000, balanceHalalas: 70_000 },
  ],
}

describe('GeneralLedger — one account’s journal items', () => {
  it('fixture: names the gap, invents no lines', async () => {
    const { GeneralLedger } = await import('@/screens/accounting/GeneralLedger')
    renderScreen(GeneralLedger, { role: 'accountant' })
    expectServerGap(/^GET \/accounting\/reports\/trial-balance /)
    expect(screen.queryByText('Counter sale')).not.toBeInTheDocument()
    expect(screen.queryByText(/SAR/)).not.toBeInTheDocument()
  })

  it('live: lists the items with the server running balance, ending on the closing balance', async () => {
    flags.live = true
    finance.tbp = TB_PERIOD
    finance.gl = GENERAL_LEDGER
    const { GeneralLedger } = await import('@/screens/accounting/GeneralLedger')
    renderScreen(GeneralLedger, { role: 'accountant', route: '/general-ledger?accountId=acc-cash' })
    expect(screen.queryByText('Connect the API')).not.toBeInTheDocument()
    expectNoServerGap()
    expectEndpointKept(/accounting\/reports\/general-ledger/)
    expect(screen.getByText('Counter sale')).toBeInTheDocument()
    expect(screen.getByText('Bank deposit')).toBeInTheDocument()
    // Running balance after the first item, and the closing balance it ends on.
    expect(screen.getAllByText('800.00 SAR').length).toBeGreaterThan(0)
    expect(screen.getAllByText('700.00 SAR').length).toBeGreaterThan(0)
  })
})

describe('TrialBalance — by period', () => {
  it('fixture: names the gap, invents no account rows', async () => {
    const { TrialBalance } = await import('@/screens/accounting/TrialBalance')
    renderScreen(TrialBalance, { role: 'accountant' })
    expectServerGap(/accounting\/reports\/trial-balance/)
    expect(screen.queryByText('Owner Equity')).not.toBeInTheDocument()
  })

  it('live: renders initial, period and end balances from the server', async () => {
    flags.live = true
    finance.tbp = TB_PERIOD
    const { TrialBalance } = await import('@/screens/accounting/TrialBalance')
    renderScreen(TrialBalance, { role: 'accountant' })
    expectEndpointKept(/accounting\/reports\/trial-balance-by-period/)
    expect(screen.getByText('Cash in Hand')).toBeInTheDocument()
    expect(screen.getAllByText('500.00 SAR').length).toBeGreaterThan(0) // initial
    expect(
      screen.queryByText('The trial balance does not balance — total debits do not equal total credits.'),
    ).not.toBeInTheDocument()
  })

  it('live: says so when the period does not balance', async () => {
    flags.live = true
    finance.tbp = { ...TB_PERIOD, balanced: false }
    const { TrialBalance } = await import('@/screens/accounting/TrialBalance')
    renderScreen(TrialBalance, { role: 'accountant' })
    expect(
      screen.getByText('The trial balance does not balance — total debits do not equal total credits.'),
    ).toBeInTheDocument()
  })
})

// ── BalanceSheet — the statements route, with the profit counted (RAC12) ──────
//
// The Balance Sheet reads `GET /accounting/reports/statements`, by period. The
// trial balance sets assets against liabilities plus equity and leaves the
// profit out, so a workshop that had traded and not closed its year read
// "Unbalanced" there by exactly its own profit. The statements route carries
// the profit as unclosed earnings beside equity, and the screen checks
// assets = liabilities + equity + unclosed earnings with the server's block.


describe('BalanceSheet — the statements route, with the profit counted', () => {
  it('fixture: names the gap, invents no line items', async () => {
    const { BalanceSheet } = await import('@/screens/accounting/BalanceSheet')
    renderScreen(BalanceSheet, { role: 'accountant' })
    expectServerGap(/accounting\/reports\/statements/)
    expect(screen.queryByText('Fixed Assets')).not.toBeInTheDocument()
    expect(screen.queryByText(/SAR/)).not.toBeInTheDocument()
  })

  it('live: reads the statements route, and no other', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.statements = statementsOf(TRADED_AND_BALANCED)
    /* The trial balance is answering too. If the screen still read it, this
     * ledger would come out "Unbalanced" by its own 40,000,000 of profit. */
    finance.tb = TRIAL_BALANCE_WITH_ACCOUNTS
    const { BalanceSheet } = await import('@/screens/accounting/BalanceSheet')
    renderScreen(BalanceSheet, { role: 'accountant' })
    expectEndpointKept(/accounting\/reports\/statements/)
    expect(screen.queryByText(/trial-balance/)).not.toBeInTheDocument()
    expect(screen.getAllByText('Balanced').length).toBeGreaterThan(0)
  })

  it('live: a workshop that traded and has not closed its year is Balanced once the profit is counted', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.statements = statementsOf(TRADED_AND_BALANCED)
    const { BalanceSheet } = await import('@/screens/accounting/BalanceSheet')
    renderScreen(BalanceSheet, { role: 'accountant' })
    expect(screen.getAllByText('Balanced').length).toBeGreaterThan(0)
    expect(screen.queryByText('Unbalanced')).not.toBeInTheDocument()
    expect(screen.queryByText(/Assets do not equal/)).not.toBeInTheDocument()
    expect(screen.getByText('The balance sheet balances.')).toBeInTheDocument()
  })

  it('live: sections are real accounts, and the identity is the server’s own balanceSheet block', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.statements = statementsOf(TRADED_UNBACKED)
    const { BalanceSheet } = await import('@/screens/accounting/BalanceSheet')
    renderScreen(BalanceSheet, { role: 'accountant' })
    expect(screen.getByText('Cash in Hand')).toBeInTheDocument()
    expect(screen.getByText('Accounts Payable')).toBeInTheDocument()
    expect(screen.getByText('Owner Capital')).toBeInTheDocument()
    /* The profit sits on the claim side, beside equity: 400,000.00 of it. */
    expect(screen.getAllByText('400,000.00 SAR').length).toBeGreaterThan(0)
    /* Liabilities + equity + unclosed earnings = 2,000,000 + 940,550 + 400,000. */
    expect(screen.getByText('3,340,550.00 SAR')).toBeInTheDocument()
    /* The imbalance — the profit no asset backs — is surfaced honestly, with
     * the amount the server computed: 2,683,500 − 3,340,550. */
    expect(screen.getByText('Assets do not equal liabilities, equity and unclosed earnings.')).toBeInTheDocument()
    expect(screen.getAllByText('Unbalanced').length).toBeGreaterThan(0)
    expect(screen.getByText(/-657,050\.00 SAR/)).toBeInTheDocument()
  })

  it('live: the totals are the server’s block, never a sum of the rows on screen', async () => {
    flags.live = true
    flags.statementsLive = true
    const full = statementsOf(TRADED_AND_BALANCED)
    /* One asset account missing from the rows — what a page of accounts looks
     * like. A client sum would come out 1,683,500 short; the block does not. */
    finance.statements = { ...full, accounts: full.accounts.filter((a) => a.code !== '1002') }
    const { BalanceSheet } = await import('@/screens/accounting/BalanceSheet')
    renderScreen(BalanceSheet, { role: 'accountant' })
    expect(screen.queryByText('Accounts Receivable')).not.toBeInTheDocument()
    expect(screen.getAllByText('3,340,550.00 SAR').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Balanced').length).toBeGreaterThan(0)
  })

  it('live: takes the period from the picker, and says what date the balance is as at', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.statements = statementsOf(TRADED_AND_BALANCED, CALENDAR_2025)
    const { BalanceSheet } = await import('@/screens/accounting/BalanceSheet')
    renderScreen(BalanceSheet, { role: 'accountant' })
    /* All time until a period is picked. */
    expect(finance.statementsQueries).toEqual([{}])
    expect(screen.getByText('2025-12-31')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Reporting period'), { target: { value: '2025' } })
    expect(finance.statementsQueries).toEqual([{}, { year: 2025 }])
  })
})

/** A ledger nothing has been posted to: the chart of accounts exists, every
 *  balance is zero, and so is every server total. */
const TRIAL_BALANCE_NOTHING_POSTED = {
  accounts: TRIAL_BALANCE_ACCOUNTS.map((a) => ({ ...a, debitHalalas: 0, creditHalalas: 0 })),
  totals: { debitHalalas: 0, creditHalalas: 0, differenceHalalas: 0 },
  balanced: true,
  balanceSheet: {
    assetsHalalas: 0,
    liabilitiesHalalas: 0,
    equityHalalas: 0,
    liabilitiesPlusEquityHalalas: 0,
    differenceHalalas: 0,
    balanced: true,
  },
  profitAndLoss: { revenueHalalas: 0, expenseHalalas: 0, netHalalas: 0 },
  journal: { postedDebitHalalas: 0, postedCreditHalalas: 0, postedCount: 0, draftCount: 0 },
}

/** A ledger nothing has been posted to: the chart of accounts exists, every
 *  balance is zero, and so is every server total. */
const STATEMENTS_NOTHING_POSTED = statementsOf([
  statementAccount('1001', 'Cash in Hand', 'Assets', 0),
  statementAccount('2001', 'Accounts Payable', 'Liabilities', 0),
  statementAccount('3001', 'Owner Capital', 'Equity', 0),
  statementAccount('4001', 'Service Revenue', 'Revenue', 0),
  statementAccount('5001', 'Salaries and Wages', 'Expense', 0),
])

describe('BalanceSheet — nothing posted', () => {
  it('live: says no balances are posted instead of three sections of zeros', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.statements = STATEMENTS_NOTHING_POSTED
    const { BalanceSheet } = await import('@/screens/accounting/BalanceSheet')
    renderScreen(BalanceSheet, { role: 'accountant' })
    expect(screen.getByText('No balances posted yet')).toBeInTheDocument()
    expect(screen.queryByText('Cash in Hand')).not.toBeInTheDocument()
    expect(screen.queryByText('Balanced')).not.toBeInTheDocument()
  })

  it('live: an account with a balance is never hidden behind the empty state', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.statements = statementsOf([
      statementAccount('1001', 'Cash in Hand', 'Assets', 5_000),
      ...STATEMENTS_NOTHING_POSTED.accounts.slice(1),
    ])
    const { BalanceSheet } = await import('@/screens/accounting/BalanceSheet')
    renderScreen(BalanceSheet, { role: 'accountant' })
    expect(screen.queryByText('No balances posted yet')).not.toBeInTheDocument()
    expect(screen.getByText('Cash in Hand')).toBeInTheDocument()
  })

  it('live: neither is a profit on its own, which sits beside equity rather than in an account section', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.statements = statementsOf([
      ...STATEMENTS_NOTHING_POSTED.accounts.slice(0, 3),
      statementAccount('4001', 'Service Revenue', 'Revenue', 1_000),
      statementAccount('5001', 'Salaries and Wages', 'Expense', 0),
    ])
    const { BalanceSheet } = await import('@/screens/accounting/BalanceSheet')
    renderScreen(BalanceSheet, { role: 'accountant' })
    expect(screen.queryByText('No balances posted yet')).not.toBeInTheDocument()
    expect(screen.getAllByText('10.00 SAR').length).toBeGreaterThan(0)
  })
})

describe('IncomeStatement — nothing posted', () => {
  it('live: says no revenue or expenses are posted instead of a statement of zeros', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.tb = TRIAL_BALANCE_NOTHING_POSTED
    const { IncomeStatement } = await import('@/screens/accounting/IncomeStatement')
    renderScreen(IncomeStatement, { role: 'accountant' })
    expect(screen.getByText('No revenue or expenses posted yet')).toBeInTheDocument()
    expect(screen.queryByText('Service Revenue')).not.toBeInTheDocument()
    expect(screen.queryByText('0.0%')).not.toBeInTheDocument()
  })
})

describe('IncomeStatement — trialBalance accounts', () => {
  it('fixture: names the gap, invents no line items', async () => {
    const { IncomeStatement } = await import('@/screens/accounting/IncomeStatement')
    renderScreen(IncomeStatement, { role: 'accountant' })
    expectServerGap(/accounting\/reports\/trial-balance/)
    expect(screen.queryByText('Parts Sales')).not.toBeInTheDocument()
  })

  it('live: Revenue and Expense sections are real accounts, totals are the server’s P&L', async () => {
    flags.live = true
    flags.statementsLive = true
    finance.tb = TRIAL_BALANCE_WITH_ACCOUNTS
    const { IncomeStatement } = await import('@/screens/accounting/IncomeStatement')
    renderScreen(IncomeStatement, { role: 'accountant' })
    expect(screen.getByText('Service Revenue')).toBeInTheDocument()
    expect(screen.getByText('Salaries and Wages')).toBeInTheDocument()
    expect(screen.getAllByText('1,200,000.00 SAR').length).toBeGreaterThan(0) // total revenue
    expect(screen.getAllByText('400,000.00 SAR').length).toBeGreaterThan(0) // net income
  })
})

// ── CashFlowStatement ────────────────────────────────────────────────────────
//
// No schema field classifies a journal entry as operating, investing or
// financing activity, and that is still true. What changed (BLK-013 wave 2,
// pack AA) is that a direct-method statement grouped by counter account is now
// derived by `GET /accounting/reports/cash-flow`, read through
// `financeStatements` — a different accessor from the `financeReports` this
// file toggles. So here, with `financeStatements` null, both cases must keep
// the gap and invent no activity split; the live wiring is proven in
// tests/component/pack-aa-finance.test.tsx.

describe('CashFlowStatement — no activity classification is invented', () => {
  it('fixture: names the gap, invents no line items', async () => {
    const { CashFlowStatement } = await import('@/screens/accounting/CashFlowStatement')
    renderScreen(CashFlowStatement, { role: 'accountant' })
    expectServerGap(/^GET \/accounting\/reports\/cash-flow /)
    expect(screen.queryByText('Operating Activities')).not.toBeInTheDocument()
    expect(screen.queryByText(/SAR/)).not.toBeInTheDocument()
  })

  it('live finance reports alone do not fill it: the statement has its own endpoint', async () => {
    flags.live = true
    finance.tb = TRIAL_BALANCE_WITH_ACCOUNTS
    const { CashFlowStatement } = await import('@/screens/accounting/CashFlowStatement')
    renderScreen(CashFlowStatement, { role: 'accountant' })
    expectServerGap(/^GET \/accounting\/reports\/cash-flow /)
    expect(screen.queryByText('Operating Activities')).not.toBeInTheDocument()
  })
})

// ── BankReconciliation ───────────────────────────────────────────────────────

describe('BankReconciliation — bankStatements + match', () => {
  it('fixture: honest that no statement source is connected', async () => {
    const { BankReconciliation } = await import('@/screens/finance/BankReconciliation')
    renderScreen(BankReconciliation, { role: 'accountant' })
    expect(screen.getByText('No bank statement source connected')).toBeInTheDocument()
  })

  it('live: renders the imported statement lines with a reconcile action', async () => {
    flags.live = true
    rows.bankStatements = [
      {
        _id: '01JXBANK000000000000000001',
        date: '2026-07-20',
        description: 'MADA settlement',
        reference: 'REF-8842',
        account: 'Main',
        amount: '1,840 SAR',
        amountHalalas: 184_000,
        direction: 'credit',
        matched: false,
        matchedReceiptId: null,
      },
    ]
    rows.receipts = [{ _id: '01JXRCPT000000000000000001', id: 'RCT-9001', status: 'pending' }]
    const { BankReconciliation } = await import('@/screens/finance/BankReconciliation')
    renderScreen(BankReconciliation, { role: 'accountant' })
    expect(screen.queryByText('No bank statement source connected')).not.toBeInTheDocument()
    expect(screen.getByText('MADA settlement')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /Reconcile/ }).length).toBeGreaterThan(0)
  })
})

// ── CustomReports ────────────────────────────────────────────────────────────

describe('CustomReports — savedReports persistence', () => {
  it('fixture: honest that saved definitions need a server collection', async () => {
    const { CustomReports } = await import('@/screens/accounting/ReportSuite')
    renderScreen(CustomReports, { role: 'accountant' })
    expect(screen.getByText(/savedReports collection on the server/)).toBeInTheDocument()
  })

  it('live: offers the saved-reports panel and drops the gap note', async () => {
    flags.live = true
    const { CustomReports } = await import('@/screens/accounting/ReportSuite')
    renderScreen(CustomReports, { role: 'accountant' })
    expect(screen.queryByText(/savedReports collection on the server/)).not.toBeInTheDocument()
    expect(screen.getByText('Saved reports')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Save definition/ })).toBeInTheDocument()
  })
})
