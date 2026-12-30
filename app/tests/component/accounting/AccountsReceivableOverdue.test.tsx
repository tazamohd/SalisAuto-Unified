import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AccountsReceivable } from '@/screens/accounting/AccountsReceivable'
import { workshopToday } from '@/lib/workshopTimeZone'
import { renderWithProviders } from '../../helpers/render'

/** Which invoices Receivables lists, and which of them it calls overdue.
 *
 *  The list is of invoices that can still be paid: a draft is not money yet,
 *  and a cancelled or credited invoice is finished. Lateness is the contract's
 *  one rule, counted in the workshop's own day rather than the browser's.
 *  Every date is counted from today, so nothing here expires. */

const h = vi.hoisted(() => ({
  invoices: [] as Record<string, unknown>[],
  timezone: null as string | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    orgSettingsApi: { effective: async () => ({ settings: { timezone: h.timezone } }) },
    repository: new Proxy(
      {},
      {
        get: () => ({
          list: async () => ({
            rows: h.invoices,
            page: { page: 1, pageSize: h.invoices.length || 1, total: h.invoices.length, totalPages: 1 },
          }),
        }),
      },
    ),
  } as unknown as typeof import('@/data/repository')
})

vi.mock('@/screens/accounting/useFinanceReports', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/accounting/useFinanceReports')>()
  const idle = { data: undefined, isLoading: false, isError: false, error: null, refetch: () => undefined }
  return { ...actual, useAging: () => idle, useInvoicesSummary: () => idle }
})

const dayAfter = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)

const invoice = (code: string, status: string, dueDate: string | null) => ({
  _id: code,
  id: code,
  cust: 'Fleet Co',
  due: '',
  dueDate,
  status,
  totalHalalas: 115_000,
  paidHalalas: 0,
  balanceHalalas: 115_000,
})

const table = () => screen.findByRole('table', { name: 'Outstanding receivable invoices' })
async function rowFor(code: string): Promise<HTMLElement> {
  const row = (await within(await table()).findByText(code)).closest('tr')
  if (!row) throw new Error(`no row for ${code}`)
  return row
}

beforeEach(() => {
  h.timezone = null
})
afterEach(() => {
  vi.useRealTimers()
})

describe('Receivables — which invoices are listed', () => {
  it('lists only the invoices that can still be paid', async () => {
    const past = dayAfter(workshopToday(), -5)
    h.invoices = ['unpaid', 'partial', 'overdue', 'draft', 'cancelled', 'credited', 'paid', 'pending_clearance', 'rejected'].map(
      (status) => invoice(`INV-${status}`, status, past),
    )
    renderWithProviders(<AccountsReceivable />, { role: 'owner' })
    await rowFor('INV-unpaid')
    const codes = within(await table())
      .getAllByText(/^INV-/)
      .map((cell) => cell.textContent)
    expect(codes.sort()).toEqual(['INV-overdue', 'INV-partial', 'INV-unpaid'])
  })
})

describe('Receivables — which invoices are overdue', () => {
  it('counts whole days past the due date; due today is not overdue', async () => {
    const today = workshopToday()
    h.invoices = [
      invoice('INV-LATE', 'unpaid', dayAfter(today, -3)),
      invoice('INV-TODAY', 'unpaid', today),
      invoice('INV-UNDATED', 'unpaid', null),
    ]
    renderWithProviders(<AccountsReceivable />, { role: 'owner' })
    const late = await rowFor('INV-LATE')
    expect(within(late).getByText('Overdue')).toBeInTheDocument()
    expect(within(late).getByText('3')).toBeInTheDocument()
    expect(within(await rowFor('INV-TODAY')).getByText('Current')).toBeInTheDocument()
    expect(within(await rowFor('INV-UNDATED')).getByText('Current')).toBeInTheDocument()
  })

  it('keeps an invoice the server marked overdue under Overdue, even with no due date to count from', async () => {
    const user = userEvent.setup()
    h.invoices = [
      invoice('INV-MARKED', 'overdue', null),
      invoice('INV-AHEAD', 'unpaid', dayAfter(workshopToday(), 10)),
    ]
    renderWithProviders(<AccountsReceivable />, { role: 'owner' })
    expect(within(await rowFor('INV-MARKED')).getByText('Overdue')).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'Overdue' }))
    await rowFor('INV-MARKED')
    expect(screen.queryByText('INV-AHEAD')).toBeNull()

    await user.click(screen.getByRole('radio', { name: 'Current' }))
    await rowFor('INV-AHEAD')
    expect(screen.queryByText('INV-MARKED')).toBeNull()
  })
})

describe('Receivables — the day is the workshop’s', () => {
  /* 22:00 UTC is already the next day in Riyadh, and still the same day in
   * New York. */
  const utcDay = new Date().toISOString().slice(0, 10)

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${utcDay}T22:00:00Z`) })
  })

  it('calls an invoice due on the UTC day one day overdue once Riyadh’s day has turned', async () => {
    h.invoices = [invoice('INV-DUE', 'unpaid', utcDay)]
    renderWithProviders(<AccountsReceivable />, { role: 'owner' })
    const row = await rowFor('INV-DUE')
    expect(within(row).getByText('Overdue')).toBeInTheDocument()
    expect(within(row).getByText('1')).toBeInTheDocument()
  })

  it('counts in the zone the workshop has set', async () => {
    h.timezone = 'America/New_York'
    h.invoices = [
      invoice('INV-DUE', 'unpaid', utcDay),
      invoice('INV-LATE', 'unpaid', dayAfter(utcDay, -1)),
    ]
    renderWithProviders(<AccountsReceivable />, { role: 'owner' })
    await waitFor(async () => expect(within(await rowFor('INV-DUE')).getByText('Current')).toBeInTheDocument())
    expect(within(await rowFor('INV-LATE')).getByText('1')).toBeInTheDocument()
  })
})
