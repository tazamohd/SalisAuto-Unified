import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Close the month (Phase 4C). What is proven is the layer above the
 *  transports: each step shows the figure the server returned and no other,
 *  the endpoints are asked about the right month, the one step with no endpoint
 *  says so instead of showing a number, and the lock is offered only where it
 *  can be used. The lock and the aging, VAT and match-queue endpoints are
 *  proven against the database in the server suite. */

const spies = vi.hoisted(() => ({
  periods: vi.fn(),
  lockPeriod: vi.fn(),
  matchQueue: vi.fn(),
  aging: vi.fn(),
  taxReturn: vi.fn(),
}))

vi.mock('@/screens/accounting/ledger-api', async () => {
  const actual = await vi.importActual<typeof import('@/screens/accounting/ledger-api')>(
    '@/screens/accounting/ledger-api',
  )
  return {
    ...actual,
    ledgerWritable: true,
    ledger: { ...actual.ledger, periods: spies.periods, lockPeriod: spies.lockPeriod },
  }
})
vi.mock('@/screens/finance/bank-api', async () => {
  const actual = await vi.importActual<typeof import('@/screens/finance/bank-api')>('@/screens/finance/bank-api')
  return { ...actual, bankWritable: true, bank: { ...actual.bank, matchQueue: spies.matchQueue } }
})
vi.mock('@/screens/accounting/receivables-api', async () => {
  const actual = await vi.importActual<typeof import('@/screens/accounting/receivables-api')>(
    '@/screens/accounting/receivables-api',
  )
  return { ...actual, receivables: { ...actual.receivables, aging: spies.aging } }
})
vi.mock('@/data/repository', async () => {
  const actual = await vi.importActual<typeof import('@/data/repository')>('@/data/repository')
  return {
    ...actual,
    isLive: true,
    receivablesApi: {},
    financeReports: { taxReturn: spies.taxReturn },
  }
})

const { CloseTheMonth } = await import('@/screens/accounting/CloseTheMonth')

function period(p: string, status: 'open' | 'locked') {
  return { period: p, status, note: null, lockedAt: null, lockedBy: null, reopenedAt: null, reopenReason: null }
}

function side(label: string) {
  return {
    openCount: 3,
    outstandingHalalas: 1,
    outstanding: `SAR ${label} outstanding`,
    overdueHalalas: 1,
    overdue: `SAR ${label} overdue`,
    dueNext7DaysHalalas: 0,
    dueNext7Days: 'SAR 0',
    buckets: [],
  }
}

function seed(over: { periods?: unknown[]; openCount?: number; overdueHalalas?: number } = {}) {
  spies.periods.mockResolvedValue({
    rows: over.periods ?? [period('2026-11', 'open'), period('2026-10', 'open')],
  })
  spies.lockPeriod.mockResolvedValue(period('2026-10', 'locked'))
  spies.matchQueue.mockResolvedValue({
    minScore: 40,
    suggestionLimit: 3,
    totals: {
      openCount: over.openCount ?? 4,
      matchedCount: 9,
      openCreditHalalas: 1,
      openCredit: 'SAR 7,000.00 credit',
      openDebitHalalas: 1,
      openDebit: 'SAR 2,000.00 debit',
    },
    linesWithSuggestions: 0,
    truncated: false,
    rows: [],
  })
  const receivable = { ...side('rec'), overdueHalalas: over.overdueHalalas ?? 1 }
  spies.aging.mockResolvedValue({
    asOf: '2026-10-31',
    buckets: [],
    receivable,
    payable: side('pay'),
  })
  spies.taxReturn.mockResolvedValue({
    range: { from: '2026-10-01', to: '2026-10-31' },
    rateBps: 1500,
    invoiceCount: 2,
    taxableSalesHalalas: 0,
    grossSalesHalalas: 0,
    outputVatHalalas: 150_000,
    inputVatModelled: true,
    inputVatHalalas: null,
    netVatPayableHalalas: null,
  })
}

describe('CloseTheMonth', () => {
  it('asks each endpoint about the chosen month and shows only what came back', async () => {
    seed()
    renderWithProviders(<CloseTheMonth />, { role: 'accountant' })

    expect(await screen.findByText('SAR 7,000.00 credit')).toBeTruthy()
    expect(screen.getByText('SAR 2,000.00 debit')).toBeTruthy()
    expect(screen.getByText('SAR rec overdue')).toBeTruthy()
    expect(screen.getByText('SAR pay outstanding')).toBeTruthy()
    expect(spies.aging).toHaveBeenCalledWith({ side: 'both', asOf: '2026-10-31' })
    await waitFor(() =>
      expect(spies.taxReturn).toHaveBeenCalledWith({ from: '2026-10-01', to: '2026-10-31' }),
    )
    /* Suffix, not prefix: the Workshop Flow master (§9) moved every money figure
       to `1,500.00 SAR`, and `formatSar` followed. */
    expect(await screen.findByText('1,500.00 SAR')).toBeTruthy()
  })

  it('does not print zero for a VAT net the server could not compute', async () => {
    seed()
    renderWithProviders(<CloseTheMonth />, { role: 'accountant' })
    expect(await screen.findByText('Input VAT not recorded')).toBeTruthy()
    expect(screen.getAllByText('Not recorded')).toHaveLength(2)
  })

  it('names the endpoint the unposted step wants rather than showing a number', async () => {
    seed()
    renderWithProviders(<CloseTheMonth />, { role: 'accountant' })
    expect(await screen.findByText('Not served yet')).toBeTruthy()
    expect(screen.getByText(/GET \/accounting\/periods\/:period\/unposted/)).toBeTruthy()
  })

  it('flags an open queue and a clear one in words, not by colour alone', async () => {
    seed({ openCount: 4 })
    const first = renderWithProviders(<CloseTheMonth />, { role: 'accountant' })
    expect(await screen.findByText('Lines still open')).toBeTruthy()
    first.unmount()

    seed({ openCount: 0 })
    renderWithProviders(<CloseTheMonth />, { role: 'accountant' })
    expect(await screen.findByText('Nothing left to match')).toBeTruthy()
  })

  it('locks the selected month with one tap, then reloads the periods', async () => {
    seed()
    renderWithProviders(<CloseTheMonth />, { role: 'accountant' })
    const lock = await screen.findByRole('button', { name: 'Close this month' })
    await userEvent.click(lock)
    await waitFor(() => expect(spies.lockPeriod).toHaveBeenCalledWith('2026-10'))
    await waitFor(() => expect(spies.periods).toHaveBeenCalledTimes(2))
  })

  it('offers no lock on a month that is already closed', async () => {
    seed({ periods: [period('2026-11', 'open'), period('2026-10', 'locked')] })
    renderWithProviders(<CloseTheMonth />, { role: 'accountant' })
    const picker = await screen.findByRole('combobox', { name: 'Month to close' })
    await userEvent.selectOptions(picker, '2026-10')
    expect(await screen.findByText(/This month is closed\./)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Close this month' })).toBeNull()
    expect(spies.aging).toHaveBeenLastCalledWith({ side: 'both', asOf: '2026-10-31' })
  })

  it('offers no lock to a role without accounting authority', async () => {
    seed()
    renderWithProviders(<CloseTheMonth />, { role: 'manager' })
    expect(
      await screen.findByText('Closing a month needs accounting authority, which your role does not hold.'),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Close this month' })).toBeNull()
  })
})
