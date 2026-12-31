import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
import { expectServerGap } from '../helpers/server-gap'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { BudgetManagement } from '@/screens/accounting/BudgetManagement'
import { CapitalManagement } from '@/screens/accounting/CapitalManagement'
import { CashFlowStatement } from '@/screens/accounting/CashFlowStatement'
import { LossAccount } from '@/screens/accounting/LossAccount'
import { PartnersCurrentAccount } from '@/screens/accounting/PartnersCurrentAccount'

/** Pack AA finance screens (BLK-013 wave 2): Assets, Liabilities, Capital, the
 *  Profit and Loss Account, Partners' Current Account, the Cash Flow Statement
 *  and Budget Management.
 *
 *  Each is proven on both paths. With no API the screen names the endpoint it
 *  would read and shows no money at all. Live, it displays the server's figures
 *  — and the mocked class totals deliberately differ from any sum of the mocked
 *  rows, so a screen that ever starts adding up its own rows fails here (§A10). */

const live = vi.hoisted(() => ({
  statements: null as Record<string, unknown> | null,
  budgets: null as Record<string, unknown> | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get financeStatements() {
      return live.statements
    },
    get budgetsApi() {
      return live.budgets
    },
  }
})

const period = (over: Record<string, unknown> = {}) => ({
  from: null,
  to: null,
  basis: 'all',
  year: null,
  fiscalYearStartMonth: null,
  fiscalYearDecision: 'D-001',
  currentYear: 2026,
  ...over,
})

const account = (code: string, name: string, type: string, closing: number, over: Record<string, unknown> = {}) => ({
  code,
  name,
  type,
  carriedHalalas: 0,
  openingHalalas: closing,
  debitHalalas: 0,
  creditHalalas: 0,
  movementHalalas: 0,
  closingHalalas: closing,
  ...over,
})

const cls = (closing: number, over: Record<string, unknown> = {}) => ({
  carriedHalalas: 0,
  openingHalalas: closing,
  movementHalalas: 0,
  closingHalalas: closing,
  ...over,
})

function statements(over: Record<string, unknown> = {}) {
  return {
    period: period(),
    carriedBalancesIncluded: true,
    carriedHalalas: 0,
    accounts: [
      account('1000', 'Cash & Bank', 'Assets', 100_00),
      account('1100', 'Accounts Receivable', 'Assets', 200_00),
      account('2000', 'Accounts Payable', 'Liabilities', 50_00),
      account('3000', "Owner's Equity", 'Equity', 250_00),
      account('4000', 'Service Revenue', 'Revenue', 0, { movementHalalas: 400_00 }),
      account('6000', 'Operating Expenses', 'Expense', 0, { movementHalalas: 900_00 }),
    ],
    /* Not the sum of the rows above, on purpose. */
    classes: {
      Assets: cls(7_777_00, { movementHalalas: 12_00 }),
      Liabilities: cls(5_555_00),
      Equity: cls(3_333_00),
      Revenue: cls(0),
      Expense: cls(0),
    },
    unclassified: [],
    balanceSheet: {
      asOf: null,
      assetsHalalas: 7_777_00,
      liabilitiesHalalas: 5_555_00,
      equityHalalas: 3_333_00,
      unclosedEarningsHalalas: -500_00,
      liabilitiesEquityAndEarningsHalalas: 8_388_00,
      differenceHalalas: -611_00,
      balanced: false,
    },
    profitAndLoss: { revenueHalalas: 400_00, expenseHalalas: 900_00, netIncomeHalalas: -500_00 },
    movementCheck: {
      assetsHalalas: 0,
      liabilitiesHalalas: 0,
      equityHalalas: 0,
      netIncomeHalalas: 0,
      differenceHalalas: 0,
      balanced: true,
    },
    periodClosesTracked: false,
    ...over,
  }
}

function api(overrides: Record<string, unknown> = {}) {
  return {
    statements: vi.fn(async () => statements()),
    cashFlow: vi.fn(async () => ({
      period: period({ basis: 'calendar', year: 2026, from: '2026-01-01', to: '2026-12-31' }),
      method: 'direct',
      carriedBalancesIncluded: true,
      cashAccounts: [{ code: '1000', name: 'Cash & Bank' }],
      byClass: [
        { type: 'Assets', inflowHalalas: 1150_00, outflowHalalas: 0, netHalalas: 1150_00 },
        { type: 'Expense', inflowHalalas: 0, outflowHalalas: 300_00, netHalalas: -300_00 },
      ],
      byAccount: [
        { code: '1100', name: 'Accounts Receivable', type: 'Assets', inflowHalalas: 1150_00, outflowHalalas: 0, netHalalas: 1150_00, entryCount: 1 },
      ],
      totals: { inflowHalalas: 1150_00, outflowHalalas: 300_00, netHalalas: 850_00 },
      reconciliation: {
        openingCashHalalas: 1_000_00,
        closingCashHalalas: 1_850_00,
        changeHalalas: 850_00,
        netFlowHalalas: 850_00,
        differenceHalalas: 0,
        reconciled: true,
      },
      activityClassificationTracked: false,
    })),
    accountActivity: vi.fn(async () => ({
      period: period(),
      type: 'Equity',
      carriedBalancesIncluded: true,
      accounts: [account('3000', "Owner's Equity", 'Equity', 5_000_00)],
      totals: { openingHalalas: 0, debitHalalas: 0, creditHalalas: 5_000_00, closingHalalas: 9_999_00 },
      lines: [
        {
          accountCode: '3000',
          entryCode: 'JE-2026-0001',
          entryDate: '2026-06-01',
          ref: null,
          narration: 'Owner contribution',
          debitHalalas: 0,
          creditHalalas: 5_000_00,
          balanceHalalas: 5_000_00,
        },
      ],
      truncated: false,
      lineLimit: 500,
      partnerAccountsTracked: false,
    })),
    ...overrides,
  }
}

beforeEach(() => {
  live.statements = null
  live.budgets = null
})

describe('fixture build: every screen names its endpoint and shows no money', () => {
  const cases: [string, string, string][] = [
    ['CapitalManagement', '@/screens/accounting/CapitalManagement', 'GET /accounting/reports/statements'],
    ['LossAccount', '@/screens/accounting/LossAccount', 'GET /accounting/reports/statements'],
    ['PartnersCurrentAccount', '@/screens/accounting/PartnersCurrentAccount', 'GET /accounting/reports/account-activity?type=Equity'],
    ['BudgetManagement', '@/screens/accounting/BudgetManagement', 'GET /budgets'],
  ]
  for (const [name, path, endpoint] of cases) {
    it(name, async () => {
      const mod = (await import(path)) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      const { container } = renderWithProviders(<Screen />, { role: 'accountant' })
      expect(await screen.findByRole('group', { name: / · Not available yet$/ })).toBeInTheDocument()
      expectServerGap(endpoint)
      expect(container.textContent).not.toMatch(/SAR/)
    })
  }

  it('CashFlowStatement', async () => {
    const { CashFlowStatement } = await import('@/screens/accounting/CashFlowStatement')
    const { container } = renderWithProviders(<CashFlowStatement />, { role: 'accountant' })
    expect(await screen.findByRole('group', { name: / · Not available yet$/ })).toBeInTheDocument()
    expectServerGap(/^GET \/accounting\/reports\/cash-flow /)
    expect(container.textContent).not.toMatch(/SAR/)
    expect(container.textContent).not.toContain('Operating Activities')
  })
})

describe('live: statements screens display the server totals', () => {
  it('states that a year is a calendar year while D-001 is unset', async () => {
    live.statements = api({
      statements: vi.fn(async () =>
        statements({ period: period({ basis: 'calendar', year: 2026, from: '2026-01-01', to: '2026-12-31' }) }),
      ),
    })
    const { CapitalManagement } = await import('@/screens/accounting/CapitalManagement')
    renderWithProviders(<CapitalManagement />, { role: 'accountant' })
    expect(await screen.findByText(/Calendar years: the fiscal year start month is not configured/)).toBeInTheDocument()
    expect(screen.queryByText(/D-001/)).toBeNull()
  })

  it('asks the server for a year when one is picked', async () => {
    const client = api()
    live.statements = client
    const { CapitalManagement } = await import('@/screens/accounting/CapitalManagement')
    renderWithProviders(<CapitalManagement />, { role: 'accountant' })
    const picker = await screen.findByLabelText('Reporting period')
    fireEvent.change(picker, { target: { value: '2025' } })
    await waitFor(() => expect(client.statements).toHaveBeenLastCalledWith({ year: 2025 }))
  })

  it('Capital reports an unbalanced balance sheet as unbalanced', async () => {
    live.statements = api()
    const { CapitalManagement } = await import('@/screens/accounting/CapitalManagement')
    renderWithProviders(<CapitalManagement />, { role: 'accountant' })
    expect(await screen.findByText(/The balance sheet does not balance by the difference shown/)).toBeInTheDocument()
    expect(screen.getByText('-611.00 SAR')).toBeInTheDocument()
  })

  it('the Profit and Loss Account calls a loss a loss', async () => {
    live.statements = api()
    const { LossAccount } = await import('@/screens/accounting/LossAccount')
    renderWithProviders(<LossAccount />, { role: 'accountant' })
    expect(await screen.findByText('Net Loss')).toBeInTheDocument()
    expect(screen.getAllByText('-500.00 SAR').length).toBeGreaterThan(0)
    expect(screen.getByText('Service Revenue')).toBeInTheDocument()
  })

  it('Partners’ Current Account says the chart has no per-partner accounts', async () => {
    live.statements = api()
    const { PartnersCurrentAccount } = await import('@/screens/accounting/PartnersCurrentAccount')
    renderWithProviders(<PartnersCurrentAccount />, { role: 'accountant' })
    expect(await screen.findByText('No per-partner accounts in the chart')).toBeInTheDocument()
    expect(screen.getByText('Owner contribution')).toBeInTheDocument()
    /* The closing total is the server's, not the one line's balance. */
    expect(screen.getByText('9,999.00 SAR')).toBeInTheDocument()
  })

  it('Partners’ Current Account search narrows the lines, never the server totals', async () => {
    live.statements = api()
    const { PartnersCurrentAccount } = await import('@/screens/accounting/PartnersCurrentAccount')
    renderWithProviders(<PartnersCurrentAccount />, { role: 'accountant' })
    fireEvent.change(await screen.findByLabelText('Search journal items'), { target: { value: 'no such line' } })
    expect(await screen.findByText('No line matches the search.')).toBeInTheDocument()
    expect(screen.queryByText('Owner contribution')).toBeNull()
    expect(screen.getByText('9,999.00 SAR')).toBeInTheDocument()
  })

  it('Cash Flow states the method, reconciles, and invents no activity split', async () => {
    live.statements = api()
    const { CashFlowStatement } = await import('@/screens/accounting/CashFlowStatement')
    const { container } = renderWithProviders(<CashFlowStatement />, { role: 'accountant' })
    expect(await screen.findByText('Method: direct, grouped by counter account')).toBeInTheDocument()
    expect(screen.getByText(/Opening cash plus the net flow equals closing cash\./)).toBeInTheDocument()
    expect(screen.getAllByText('850.00 SAR').length).toBeGreaterThan(0)
    for (const invented of ['Operating Activities', 'Investing Activities', 'Financing Activities']) {
      expect(container.textContent).not.toContain(invented)
    }
  })
})

describe('live: Budget Management', () => {
  const row = (over: Record<string, unknown>) => ({
    id: 'b1',
    code: 'BUD-0001',
    accountCode: '6000',
    accountName: 'Operating Expenses',
    accountType: 'Expense',
    periodStart: '2026-01-01',
    periodEnd: '2026-12-31',
    amountHalalas: 600_00,
    status: 'draft',
    notes: null,
    submittedBy: null,
    submittedAt: null,
    approvedBy: null,
    approvedAt: null,
    closedBy: null,
    closedAt: null,
    version: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    actualHalalas: 300_00,
    varianceHalalas: -300_00,
    ...over,
  })

  function budgets(rows: Record<string, unknown>[]) {
    return {
      list: vi.fn(async () => ({
        period: period(),
        actualsScope: 'organization',
        rows,
        totals: {
          count: rows.length,
          byStatus: [{ status: 'draft', count: 1, amountHalalas: 600_00 }],
          approvedBudgetHalalas: 4_242_00,
          approvedActualHalalas: 2_121_00,
        },
      })),
      create: vi.fn(),
      update: vi.fn(),
      transition: vi.fn(async (_id: string, to: string) => row({ status: to })),
    }
  }

  it('shows each budget with its derived actual and variance, and the server totals', async () => {
    live.statements = api()
    live.budgets = budgets([row({})])
    const { BudgetManagement } = await import('@/screens/accounting/BudgetManagement')
    renderWithProviders(<BudgetManagement />, { role: 'accountant' })
    expect(await screen.findByText('BUD-0001')).toBeInTheDocument()
    expect(screen.getByText('4,242.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('-300.00 SAR')).toBeInTheDocument()
  })

  it('marks a budget amount typed with a decimal comma', async () => {
    live.statements = api()
    live.budgets = budgets([])
    const { BudgetManagement } = await import('@/screens/accounting/BudgetManagement')
    renderWithProviders(<BudgetManagement />, { role: 'accountant' })
    fireEvent.click((await screen.findAllByRole('button', { name: /New Budget/ }))[0]!)
    const amount = await screen.findByLabelText('Amount (SAR)')
    fireEvent.change(amount, { target: { value: '1234,50' } })
    expect(amount).toHaveAccessibleDescription('Enter the amount in riyals, with at most two decimals.')
    fireEvent.change(amount, { target: { value: '1234.50' } })
    expect(amount).not.toHaveAttribute('aria-describedby')
  })

  it('offers the accountant Submit on a draft, and sends the transition to the server', async () => {
    live.statements = api()
    const client = budgets([row({})])
    live.budgets = client
    const { BudgetManagement } = await import('@/screens/accounting/BudgetManagement')
    renderWithProviders(<BudgetManagement />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(client.transition).toHaveBeenCalledWith('b1', 'submitted', undefined))
  })

  it('offers approval only to a role holding accounting:a', async () => {
    live.statements = api()
    live.budgets = budgets([row({ status: 'submitted', submittedBy: 'someone-else' })])
    const { BudgetManagement } = await import('@/screens/accounting/BudgetManagement')
    const first = renderWithProviders(<BudgetManagement />, { role: 'owner' })
    expect(await screen.findByRole('button', { name: 'Approve' })).toBeEnabled()
    first.unmount()

    renderWithProviders(<BudgetManagement />, { role: 'manager' })
    expect(await screen.findByText('BUD-0001')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'New Budget' })).not.toBeInTheDocument()
  })
})
