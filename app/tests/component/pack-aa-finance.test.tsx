import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** Pack AA finance screens (BLK-013 wave 2): Assets, Liabilities, Capital, the
 *  Profit and Loss Account, Partners' Current Account, the Cash Flow Statement,
 *  Accounts Payable and Budget Management.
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
    payables: vi.fn(async () => ({
      period: period(),
      asOf: null,
      carriedBalancesIncluded: true,
      controlAccount: { code: '2000', name: 'Accounts Payable', balanceHalalas: 101_800_00 },
      suppliers: [
        {
          supplierId: 's1',
          supplierName: 'Al-Jazira Auto Parts',
          purchaseOrders: 1,
          billedHalalas: 3_400_00,
          settledHalalas: 0,
          balanceHalalas: 3_400_00,
          firstPostedOn: '2026-08-12',
          lastPostedOn: '2026-08-12',
        },
      ],
      attributedHalalas: 3_400_00,
      unattributedHalalas: 98_400_00,
      totalHalalas: 101_800_00,
      agingTracked: false,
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
    ['AssetsManagement', '@/screens/accounting/AssetsManagement', 'GET /accounting/reports/statements'],
    ['LiabilitiesManagement', '@/screens/accounting/LiabilitiesManagement', 'GET /accounting/reports/statements'],
    ['CapitalManagement', '@/screens/accounting/CapitalManagement', 'GET /accounting/reports/statements'],
    ['LossAccount', '@/screens/accounting/LossAccount', 'GET /accounting/reports/statements'],
    ['PartnersCurrentAccount', '@/screens/accounting/PartnersCurrentAccount', 'GET /accounting/reports/account-activity?type=Equity'],
    ['AccountsPayable', '@/screens/accounting/AccountsPayable', 'GET /accounting/reports/payables'],
    ['BudgetManagement', '@/screens/accounting/BudgetManagement', 'GET /budgets'],
  ]
  for (const [name, path, endpoint] of cases) {
    it(name, async () => {
      const mod = (await import(path)) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      const { container } = renderWithProviders(<Screen />, { role: 'accountant' })
      expect(await screen.findByText('Connect the API')).toBeInTheDocument()
      expect(screen.getByText(endpoint)).toBeInTheDocument()
      expect(container.textContent).not.toMatch(/SAR/)
    })
  }

  it('CashFlowStatement', async () => {
    const { CashFlowStatement } = await import('@/screens/accounting/CashFlowStatement')
    const { container } = renderWithProviders(<CashFlowStatement />, { role: 'accountant' })
    expect(await screen.findByText('Connect the API')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/SAR/)
    expect(container.textContent).not.toContain('Operating Activities')
  })
})

describe('live: statements screens display the server totals', () => {
  it('Assets shows the class total the server computed, not a sum of rows', async () => {
    live.statements = api()
    const { AssetsManagement } = await import('@/screens/accounting/AssetsManagement')
    renderWithProviders(<AssetsManagement />, { role: 'accountant' })
    expect((await screen.findAllByText('SAR 7,777.00')).length).toBeGreaterThan(0)
    expect(screen.getByText('Cash & Bank')).toBeInTheDocument()
    expect(screen.queryByText('Owner\'s Equity')).not.toBeInTheDocument()
    /* The rows add up to 300.00; that figure must not be presented as a total. */
    expect(screen.queryByText('SAR 300.00')).not.toBeInTheDocument()
  })

  it('states that a year is a calendar year while D-001 is unset', async () => {
    live.statements = api({
      statements: vi.fn(async () =>
        statements({ period: period({ basis: 'calendar', year: 2026, from: '2026-01-01', to: '2026-12-31' }) }),
      ),
    })
    const { LiabilitiesManagement } = await import('@/screens/accounting/LiabilitiesManagement')
    renderWithProviders(<LiabilitiesManagement />, { role: 'accountant' })
    expect((await screen.findAllByText('SAR 5,555.00')).length).toBeGreaterThan(0)
    expect(screen.getByText(/Calendar years: the fiscal year start month is not configured/)).toBeInTheDocument()
    expect(screen.getByText('(D-001)')).toBeInTheDocument()
  })

  it('asks the server for a year when one is picked', async () => {
    const client = api()
    live.statements = client
    const { AssetsManagement } = await import('@/screens/accounting/AssetsManagement')
    renderWithProviders(<AssetsManagement />, { role: 'accountant' })
    const picker = await screen.findByLabelText('Reporting period')
    fireEvent.change(picker, { target: { value: '2025' } })
    await waitFor(() => expect(client.statements).toHaveBeenLastCalledWith({ year: 2025 }))
  })

  it('Capital reports an unbalanced balance sheet as unbalanced', async () => {
    live.statements = api()
    const { CapitalManagement } = await import('@/screens/accounting/CapitalManagement')
    renderWithProviders(<CapitalManagement />, { role: 'accountant' })
    expect(await screen.findByText(/The balance sheet does not balance by the difference shown/)).toBeInTheDocument()
    expect(screen.getByText('SAR -611.00')).toBeInTheDocument()
  })

  it('the Profit and Loss Account calls a loss a loss', async () => {
    live.statements = api()
    const { LossAccount } = await import('@/screens/accounting/LossAccount')
    renderWithProviders(<LossAccount />, { role: 'accountant' })
    expect(await screen.findByText('Net Loss')).toBeInTheDocument()
    expect(screen.getAllByText('SAR -500.00').length).toBeGreaterThan(0)
    expect(screen.getByText('Service Revenue')).toBeInTheDocument()
  })

  it('Partners’ Current Account says the chart has no per-partner accounts', async () => {
    live.statements = api()
    const { PartnersCurrentAccount } = await import('@/screens/accounting/PartnersCurrentAccount')
    renderWithProviders(<PartnersCurrentAccount />, { role: 'accountant' })
    expect(await screen.findByText('No per-partner accounts in the chart')).toBeInTheDocument()
    expect(screen.getByText('Owner contribution')).toBeInTheDocument()
    /* The closing total is the server's, not the one line's balance. */
    expect(screen.getByText('SAR 9,999.00')).toBeInTheDocument()
  })

  it('Cash Flow states the method, reconciles, and invents no activity split', async () => {
    live.statements = api()
    const { CashFlowStatement } = await import('@/screens/accounting/CashFlowStatement')
    const { container } = renderWithProviders(<CashFlowStatement />, { role: 'accountant' })
    expect(await screen.findByText('Method: direct, grouped by counter account')).toBeInTheDocument()
    expect(screen.getByText(/Opening cash plus the net flow equals closing cash\./)).toBeInTheDocument()
    expect(screen.getAllByText('SAR 850.00').length).toBeGreaterThan(0)
    for (const invented of ['Operating Activities', 'Investing Activities', 'Financing Activities']) {
      expect(container.textContent).not.toContain(invented)
    }
  })

  it('Accounts Payable shows the unattributed remainder and no aging buckets', async () => {
    live.statements = api()
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    const { container } = renderWithProviders(<AccountsPayable />, { role: 'accountant' })
    expect(await screen.findByText('Al-Jazira Auto Parts')).toBeInTheDocument()
    expect(screen.getByText('SAR 101,800.00')).toBeInTheDocument()
    expect(screen.getByText('SAR 98,400.00')).toBeInTheDocument()
    expect(screen.getByText('Why there are no aging buckets')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/0-30|31-60|90\+/)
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
    expect(screen.getByText('SAR 4,242.00')).toBeInTheDocument()
    expect(screen.getByText('SAR -300.00')).toBeInTheDocument()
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
