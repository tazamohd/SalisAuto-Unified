import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import type { BankAccountSummaryView, FinanceTotalsApi } from '@/data/repository/apis-finance'
import { expectEndpointKept } from '../helpers/server-gap'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { BankAccountManagement } from '@/screens/accounting/BankAccountManagement'

/** Bank Accounts (F-154 · BLK-013). The directory is the server aggregate
 *  `GET /accounting/bank-accounts/summary`: every count and the signed
 *  movement are summed in SQL over the caller's whole scope. The screen is
 *  live only — with no API it names the read and shows no figure, because a
 *  fixture that answered "what does the whole ledger total" would be the
 *  fabricated number the screen exists to delete. */
const state = vi.hoisted(() => ({ api: null as FinanceTotalsApi | null }))

vi.mock('@/data/repository', async (original) => {
  const actual = await original<typeof import('@/data/repository')>()
  return {
    ...actual,
    get financeTotalsApi() {
      return state.api
    },
  }
})

const { BankAccountManagement } = await import('@/screens/accounting/BankAccountManagement')

function summary(): BankAccountSummaryView {
  return {
    accounts: [
      {
        account: 'ANB Operating',
        lineCount: 2,
        matchedCount: 1,
        unmatchedCount: 1,
        creditHalalas: 100000,
        debitHalalas: 5000,
        netMovementHalalas: 95000,
        matchedNetMovementHalalas: 100000,
        unmatchedNetMovementHalalas: -5000,
        lastStatementDate: '2026-09-05',
      },
      {
        account: 'Al Rajhi Reserve',
        lineCount: 1,
        matchedCount: 0,
        unmatchedCount: 1,
        creditHalalas: 500000,
        debitHalalas: 0,
        netMovementHalalas: 500000,
        matchedNetMovementHalalas: 0,
        unmatchedNetMovementHalalas: 500000,
        lastStatementDate: '2026-09-10',
      },
    ],
    totals: {
      accountCount: 2,
      lineCount: 3,
      matchedCount: 1,
      unmatchedCount: 2,
      creditHalalas: 600000,
      debitHalalas: 5000,
      netMovementHalalas: 595000,
      matchedNetMovementHalalas: 100000,
      unmatchedNetMovementHalalas: 495000,
    },
  }
}

function liveApi(bankAccounts: FinanceTotalsApi['bankAccounts']): FinanceTotalsApi {
  return {
    bankAccounts,
    expenses: vi.fn(),
    warranties: vi.fn(),
    approveExpense: vi.fn(),
    payExpense: vi.fn(),
  }
}

beforeEach(() => {
  state.api = null
})

describe('BankAccountManagement (fixture build)', () => {
  it('names the server read and shows no account or figure without the API', async () => {
    renderWithProviders(<BankAccountManagement />, { role: 'owner' })

    expect(await screen.findByText('Bank balances require the live API')).toBeInTheDocument()
    expect(expectEndpointKept('GET /accounting/bank-accounts/summary')).toBeInTheDocument()
    expect(screen.queryByText('Net Movement')).not.toBeInTheDocument()
    expect(screen.queryByText('Statement Lines')).not.toBeInTheDocument()
  })
})

describe('BankAccountManagement (live)', () => {
  it('lists each account the server grouped, by its real account label', async () => {
    state.api = liveApi(vi.fn().mockResolvedValue(summary()))
    renderWithProviders(<BankAccountManagement />, { role: 'owner' })

    expect(await screen.findByText('ANB Operating')).toBeInTheDocument()
    expect(screen.getByText('Al Rajhi Reserve')).toBeInTheDocument()
    expect(screen.getAllByText('Bank Accounts').length).toBeGreaterThan(0)
  })

  it('shows the server totals in the KPIs and claims movement, not a balance', async () => {
    state.api = liveApi(vi.fn().mockResolvedValue(summary()))
    renderWithProviders(<BankAccountManagement />, { role: 'owner' })
    await screen.findByText('Al Rajhi Reserve')

    expect(screen.getAllByText('Unreconciled').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Statement Lines').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Net Movement').length).toBeGreaterThan(0)
    expect(
      screen.getByText('Imported statement movement — not a verified bank available balance.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Net Balance')).not.toBeInTheDocument()
  })

  it('takes the movement from the server\'s whole-scope total, not from the rows it was given', async () => {
    const server = summary()
    // The two accounts on the page add up to 5,950.00; the server's
    // whole-scope total is 7,000.00, because an account the page does not
    // carry is in the ledger too.
    server.totals.netMovementHalalas = 700000
    state.api = liveApi(vi.fn().mockResolvedValue(server))
    renderWithProviders(<BankAccountManagement />, { role: 'owner' })
    await screen.findByText('Al Rajhi Reserve')

    expect(screen.getAllByText('7,000.00 SAR').length).toBeGreaterThan(0)
    expect(screen.queryByText('5,950.00 SAR')).not.toBeInTheDocument()
  })

  it('never names the movement a balance the screen does not hold', async () => {
    state.api = liveApi(vi.fn().mockResolvedValue(summary()))
    renderWithProviders(<BankAccountManagement />, { role: 'owner' })
    await screen.findByText('Al Rajhi Reserve')

    expect(screen.queryByText('Available Balance')).not.toBeInTheDocument()
    expect(screen.queryByText('Bank Balance')).not.toBeInTheDocument()
    expect(screen.queryByText('Current Balance')).not.toBeInTheDocument()
    expect(
      screen.getByText('Imported statement movement — not a verified bank available balance.'),
    ).toBeInTheDocument()
  })

  it('shows the read failure with a retry', async () => {
    state.api = liveApi(vi.fn().mockRejectedValue(new Error('Network error')))
    renderWithProviders(<BankAccountManagement />, { role: 'owner' })

    expect(await screen.findByText(/Network error/)).toBeInTheDocument()
    expect(screen.queryByText('ANB Operating')).not.toBeInTheDocument()
  })
})
