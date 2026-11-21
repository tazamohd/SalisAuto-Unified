import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { CloseTheMonth } from '@/screens/accounting/CloseTheMonth'

/** Close the month (finance F2-11). What is proven is the layer above the
 *  transports: each step shows the figure the server returned and no other, the
 *  endpoints are asked about the right month, the one step with no endpoint says
 *  so instead of showing a number, and the close is offered only where it can be
 *  used. The lock itself and the aging, VAT and match-queue endpoints are proven
 *  against the database in the server suite. */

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
vi.mock('@/screens/finance/api', async () => {
  const actual = await vi.importActual<typeof import('@/screens/finance/api')>('@/screens/finance/api')
  return { ...actual, bankMatchQueue: spies.matchQueue }
})
vi.mock('@/data/repository', async () => {
  const actual = await vi.importActual<typeof import('@/data/repository')>('@/data/repository')
  return {
    ...actual,
    isLive: true,
    financeReports: { aging: spies.aging, taxReturn: spies.taxReturn },
  }
})

const { CloseTheMonth } = await import('@/screens/accounting/CloseTheMonth')

function period(p: string, status: 'open' | 'locked') {
  return { period: p, status, note: null, lockedAt: null, lockedBy: null, reopenedAt: null, reopenReason: null }
}

/** One side of the aging report, as the server sends it: the totals are its
 *  own, and the buckets carry their own counts — nothing here is summed. */
function agingReport(side: 'receivable' | 'payable', overdueCount: number) {
  return {
    side,
    asOf: '2026-10-31',
    totalHalalas: side === 'receivable' ? 400_000 : 250_000,
    openCount: 3,
    buckets: [
      { bucket: 'current', count: 1, balanceHalalas: 100_000 },
      { bucket: 'd90_plus', count: overdueCount, balanceHalalas: overdueCount > 0 ? 300_000 : 0 },
    ],
    partners: [],
  }
}

function seed(over: { periods?: unknown[]; openCount?: number; overdueCount?: number } = {}) {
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
      openCreditHalalas: 700_000,
      openCredit: 'SAR 7,000.00 credit',
      openDebitHalalas: 200_000,
      openDebit: 'SAR 2,000.00 debit',
    },
    linesWithSuggestions: 0,
    truncated: false,
    rows: [],
  })
  spies.aging.mockImplementation(({ side }: { side: 'receivable' | 'payable' }) =>
    Promise.resolve(agingReport(side, over.overdueCount ?? 2)),
  )
  spies.taxReturn.mockResolvedValue({
    range: { from: '2026-10-01', to: '2026-10-31' },
    rateBps: 1500,
    invoiceCount: 2,
    taxableSalesHalalas: 1_000_000,
    grossSalesHalalas: 1_150_000,
    outputVatHalalas: 150_000,
    inputVatModelled: true,
    inputVatStatus: 'not_recorded' as const,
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
    /* The month opens on 2026-10, so the aging report is taken as at its last
     * day and asked once per side — the contract has no "both". */
    await waitFor(() => expect(spies.aging).toHaveBeenCalledTimes(2))
    expect(spies.aging).toHaveBeenCalledWith({ side: 'receivable', asOf: '2026-10-31' })
    expect(spies.aging).toHaveBeenCalledWith({ side: 'payable', asOf: '2026-10-31' })
    expect(await screen.findByText('4,000.00 SAR')).toBeTruthy()
    expect(screen.getByText('2,500.00 SAR')).toBeTruthy()
    await waitFor(() =>
      expect(spies.taxReturn).toHaveBeenCalledWith({ from: '2026-10-01', to: '2026-10-31' }),
    )
    expect(await screen.findByText('1,500.00 SAR')).toBeTruthy()
  })

  it('names the oldest overdue bucket with the label the aging panel uses', async () => {
    seed()
    renderWithProviders(<CloseTheMonth />, { role: 'accountant' })
    const oldest = await screen.findAllByText('Over 90 days overdue · 3,000.00 SAR')
    expect(oldest).toHaveLength(2)
    expect(screen.getAllByText('Overdue items').length).toBeGreaterThan(0)
  })

  it('says nothing is overdue in words when every overdue bucket is empty', async () => {
    seed({ overdueCount: 0 })
    renderWithProviders(<CloseTheMonth />, { role: 'accountant' })
    expect(await screen.findAllByText('Nothing overdue')).toHaveLength(3)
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
    expect(screen.getByText('GET /accounting/unposted')).toBeTruthy()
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

  it('closes the selected month with one tap, then reloads the periods', async () => {
    seed()
    renderWithProviders(<CloseTheMonth />, { role: 'accountant' })
    const close = await screen.findByRole('button', { name: 'Close this month' })
    await userEvent.click(close)
    await waitFor(() => expect(spies.lockPeriod).toHaveBeenCalledWith('2026-10'))
    await waitFor(() => expect(spies.periods).toHaveBeenCalledTimes(2))
  })

  it('offers no close on a month that is already closed', async () => {
    seed({ periods: [period('2026-11', 'open'), period('2026-10', 'locked')] })
    renderWithProviders(<CloseTheMonth />, { role: 'accountant' })
    const picker = await screen.findByRole('combobox', { name: 'Month to close' })
    await userEvent.selectOptions(picker, '2026-10')
    expect(await screen.findByText(/This month is closed\./)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Close this month' })).toBeNull()
    await waitFor(() =>
      expect(spies.aging).toHaveBeenLastCalledWith({ side: 'payable', asOf: '2026-10-31' }),
    )
  })

  it('offers no close to a role without accounting authority', async () => {
    seed()
    renderWithProviders(<CloseTheMonth />, { role: 'manager' })
    expect(
      await screen.findByText('Closing a month needs accounting authority, which your role does not hold.'),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Close this month' })).toBeNull()
  })
})
