import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Invoices } from '@/screens/finance/Invoices'
import { workshopToday } from '@contract/rules/calendar'
import { renderWithProviders } from '../helpers/render'

/** The invoice register's overdue badge and its overdue filter.
 *
 *  The register used to answer "is this invoice late?" with the row's own
 *  status. But `overdue` is a status only an ageing job writes, and no route
 *  performs one — so an invoice that passed its due date last night was still
 *  `unpaid`, and the board said it was not late on the day it was.
 *
 *  Lateness is a fact about a date: the due date has passed and the money
 *  can still be paid. The rule that says so lives in the contract, and the
 *  day it counts in is the workshop's own — Riyadh.
 *
 *  The dates here are counted from today rather than written down, so the
 *  test cannot expire: a date written into a test stops meaning "late" on
 *  the day it passes, and the test would then pass for the wrong reason.
 */

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  timezone: null as string | null,
  summary: {} as Record<string, unknown>,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list() {
      const rows = h.rows[key] ?? []
      return { rows, page: { page: 1, pageSize: rows.length || 1, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = (h.rows[key] ?? []).find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      return { ...input, _id: 'NEW1', _version: 1 }
    },
    async update() {
      return {}
    },
    async delete() {},
  })
  return {
    ...actual,
    isLive: true,
    orgSettingsApi: { effective: async () => ({ settings: { timezone: h.timezone } }) },
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
    get financeReports() {
      return {
        invoicesSummary: async () => ({
          range: { from: null, to: null },
          count: 0,
          invoicedHalalas: 0,
          subtotalHalalas: 0,
          vatHalalas: 0,
          discountHalalas: 0,
          paidHalalas: 0,
          outstandingHalalas: 0,
          byStatus: [],
          ...h.summary,
        }),
      }
    },
  } as unknown as typeof import('@/data/repository')
})

/** A day counted from today, as the server sends it. */
const daysFromToday = (days: number): string => {
  const day = new Date(`${workshopToday()}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}

const invoice = (over: Record<string, unknown> = {}) => ({
  _id: 'INV-2026-0142',
  id: 'INV-2026-0142',
  cust: 'Ahmed Al-Rashid',
  due: '2026-07-28',
  amount: '1,840 SAR',
  status: 'unpaid',
  subtotalHalalas: 160_000,
  taxHalalas: 24_000,
  totalHalalas: 184_000,
  paidHalalas: 0,
  balanceHalalas: 184_000,
  ...over,
})

beforeEach(() => {
  h.timezone = null
  h.summary = {}
  h.rows = {
    invoices: [
      invoice({ _id: 'INV-LATE', id: 'INV-LATE', dueDate: daysFromToday(-1) }),
      invoice({ _id: 'INV-DUE-TODAY', id: 'INV-DUE-TODAY', dueDate: daysFromToday(0) }),
      invoice({ _id: 'INV-AHEAD', id: 'INV-AHEAD', dueDate: daysFromToday(10) }),
    ],
    jobs: [],
  }
})

/** The table row that carries an invoice id. */
const rowFor = (id: string) => {
  const row = screen
    .getAllByTestId('data-table-row')
    .find((r) => within(r).queryByText(id) !== null)
  if (!row) throw new Error(`no row for ${id}`)
  return row
}

describe('The invoice register — which invoices are late', () => {
  it('badges an invoice whose due date has passed, though its status still says unpaid', async () => {
    renderWithProviders(<Invoices />, { role: 'owner' })
    await screen.findByText('INV-LATE')

    /* The ageing job has not run, so the row still says "Unpaid" — and the
     * badge says the truth about the date. */
    expect(within(rowFor('INV-LATE')).getByText('Overdue')).toBeInTheDocument()
    expect(within(rowFor('INV-LATE')).getByText('Unpaid')).toBeInTheDocument()
  })

  it('badges nothing on an invoice that is due today or not yet due', async () => {
    renderWithProviders(<Invoices />, { role: 'owner' })
    await screen.findByText('INV-LATE')

    /* Due today is not late: the day has not passed. */
    expect(within(rowFor('INV-DUE-TODAY')).queryByText('Overdue')).toBeNull()
    expect(within(rowFor('INV-AHEAD')).queryByText('Overdue')).toBeNull()
  })

  it('filters the register down to the invoices that are late', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Invoices />, { role: 'owner' })
    await screen.findByText('INV-LATE')

    await user.click(screen.getByRole('radio', { name: 'Overdue' }))

    /* The one that is late, and only it — the stored status would have
     * found none, because it still says "Unpaid". */
    expect(within(rowFor('INV-LATE')).getByText('Overdue')).toBeInTheDocument()
    expect(screen.queryByText('INV-DUE-TODAY')).toBeNull()
    expect(screen.queryByText('INV-AHEAD')).toBeNull()
  })
})

describe('The invoice register — how much of the balance is late', () => {
  it('reads the server\'s late balance, not the invoices already marked overdue', async () => {
    h.summary = {
      overdueHalalas: 2_616_500,
      byStatus: [
        { status: 'unpaid', count: 3, invoicedHalalas: 2_321_500, outstandingHalalas: 2_191_500 },
        { status: 'overdue', count: 1, invoicedHalalas: 425_000, outstandingHalalas: 425_000 },
      ],
    }
    renderWithProviders(<Invoices />, { role: 'accountant' })
    const line = await screen.findByText(/of it overdue/)
    expect(line).toHaveTextContent('26,165.00')
    expect(line).not.toHaveTextContent('4,250.00')
  })
})

describe('The invoice register — a workshop outside Riyadh', () => {
  /* One instant, two calendar days: 22:00 UTC is already the next day in
   * Riyadh and still the same day in London, summer or winter. The day itself
   * is counted from the real one, so nothing here expires. */
  const utcDay = new Date().toISOString().slice(0, 10)

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${utcDay}T22:00:00Z`) })
    h.rows = {
      invoices: [
        invoice({ _id: 'INV-DUE', id: 'INV-DUE', dueDate: utcDay, issuedAt: `${utcDay}T12:00:00.000Z` }),
      ],
      jobs: [],
    }
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('calls an invoice late on the day the workshop is in, not on Riyadh\'s', async () => {
    h.timezone = 'Europe/London'
    renderWithProviders(<Invoices />, { role: 'owner' })
    await screen.findByText('INV-DUE')
    await waitFor(() => expect(within(rowFor('INV-DUE')).queryByText('Overdue')).toBeNull())
  })

  it('counts "Today" in the workshop\'s own day too', async () => {
    h.timezone = 'Europe/London'
    const user = userEvent.setup()
    renderWithProviders(<Invoices />, { role: 'owner' })
    await screen.findByText('INV-DUE')
    await user.selectOptions(screen.getByDisplayValue('All time'), 'today')
    expect(await screen.findByText('INV-DUE')).toBeInTheDocument()
  })

  it('keeps Riyadh\'s day when the workshop has set no zone', async () => {
    renderWithProviders(<Invoices />, { role: 'owner' })
    await screen.findByText('INV-DUE')
    expect(within(rowFor('INV-DUE')).getByText('Overdue')).toBeInTheDocument()
  })
})
