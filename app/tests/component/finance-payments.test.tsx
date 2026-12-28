import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { Payments } from '@/screens/finance/Payments'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The payments register (`D-Payments`).
 *
 *  Both headline figures and the late part of the first are the server's
 *  (`GET /invoices/summary`), the same read the invoice register shows, so the
 *  two screens cannot disagree. Lateness on a row is the server's `overdue`.
 */

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  reject: null as { key: string; error: unknown } | null,
  /** `GET /invoices/summary`; null fails the read. */
  summary: {} as Record<string, unknown> | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list() {
      if (h.reject?.key === key) throw h.reject.error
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
    financeReports: {
      invoicesSummary: async () => {
        if (h.summary === null) throw new actual.RepositoryError('network', 'The server could not be reached.')
        return h.summary
      },
    },
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  } as unknown as typeof import('@/data/repository')
})

const PART_PAID = {
  _id: 'INV-2026-0142',
  id: 'INV-2026-0142',
  cust: 'Ahmed Al-Rashid',
  due: '2026-07-28',
  status: 'partial',
  subtotalHalalas: 160_000,
  taxHalalas: 24_000,
  totalHalalas: 184_000,
  paidHalalas: 44_000,
  balanceHalalas: 140_000,
}

const SETTLED = {
  _id: 'INV-2026-0141',
  id: 'INV-2026-0141',
  cust: 'Fatima Al-Zahrani',
  due: '2026-07-15',
  status: 'paid',
  subtotalHalalas: 369_565,
  taxHalalas: 55_435,
  totalHalalas: 425_000,
  paidHalalas: 425_000,
  balanceHalalas: 0,
}

beforeEach(() => {
  h.rows = {
    invoices: [{ ...PART_PAID }, { ...SETTLED }],
    accountPayments: [],
  }
  h.reject = null
  h.summary = {
    payableOutstandingHalalas: 140_000,
    paidHalalas: 469_000,
    overdueHalalas: 0,
    byStatus: [],
  }
})

describe('Payments register', () => {
  it('prints the invoices the server holds', async () => {
    renderWithProviders(<Payments />, { role: 'owner' })

    expect(await screen.findByText('INV-2026-0142')).toBeInTheDocument()
    expect(screen.getByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(screen.getByText('INV-2026-0141')).toBeInTheDocument()
  })

  it('adds the outstanding and the collected money from the server figures', async () => {
    renderWithProviders(<Payments />, { role: 'owner' })
    await screen.findByText('INV-2026-0142')

    // Outstanding: 140,000 still owed on the part-paid invoice, nothing on the
    // settled one. Collected: 44,000 taken plus the 425,000 already settled.
    expect(await screen.findByText('1,400.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('4,690.00 SAR')).toBeInTheDocument()
  })

  it('shows the server totals, not the sum of the rows it happens to hold', async () => {
    h.summary = { payableOutstandingHalalas: 900_000, paidHalalas: 1_000_000, overdueHalalas: 250_000, byStatus: [] }
    renderWithProviders(<Payments />, { role: 'owner' })

    expect(await screen.findByText('9,000.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('10,000.00 SAR')).toBeInTheDocument()
    expect(screen.getByText(/of it overdue/)).toHaveTextContent('2,500.00')
  })

  it('says the totals could not be read rather than adding up its own', async () => {
    h.summary = null
    renderWithProviders(<Payments />, { role: 'owner' })
    await screen.findByText('INV-2026-0142')
    expect((await screen.findAllByText('The invoice totals could not be read.', {}, { timeout: 5000 })).length).toBeGreaterThan(0)
    expect(screen.queryByText('1,400.00 SAR')).not.toBeInTheDocument()
  })

  it('marks as overdue the row the server calls late, though it is stored as part-paid', async () => {
    h.rows.invoices = [{ ...PART_PAID, overdue: true }, { ...SETTLED, overdue: false }]
    renderWithProviders(<Payments />, { role: 'owner' })
    await screen.findByText('INV-2026-0142')
    expect(screen.getAllByText('Overdue')).toHaveLength(1)
    expect(screen.getByText('INV-2026-0142').closest('tr')).toHaveTextContent('Overdue')
  })

  it('offers to take money only on an invoice that can still take it', async () => {
    renderWithProviders(<Payments />, { role: 'owner' })
    await screen.findByText('INV-2026-0142')

    expect(screen.getByRole('button', { name: 'Record payment' })).toBeInTheDocument()
  })

  it('says there are no payments yet when no invoice has been raised', async () => {
    h.rows = { invoices: [], accountPayments: [] }
    renderWithProviders(<Payments />, { role: 'owner' })

    expect(await screen.findByText('No payments yet')).toBeInTheDocument()
    expect(screen.getByText('Payments appear here once invoices are raised.')).toBeInTheDocument()
    expect(screen.queryByText('INV-2026-0142')).not.toBeInTheDocument()
  })

  it('shows the load error when the invoices cannot be read', async () => {
    h.reject = {
      key: 'invoices',
      error: new RepositoryError('network', 'The server could not be reached.'),
    }
    renderWithProviders(<Payments />, { role: 'owner' })

    const alert = await screen.findByTestId('state-error')
    expect(alert).toHaveTextContent("Couldn't load the invoices")
    expect(alert).toHaveTextContent('The server could not be reached.')
    expect(screen.queryByText('No payments yet')).not.toBeInTheDocument()
  })

  it('offers the register-payment action only to a role that may record one', async () => {
    const { unmount } = renderWithProviders(<Payments />, { role: 'owner' })
    await screen.findByText('INV-2026-0142')
    // `accounting:c` is the accountant's, not the owner's.
    expect(screen.queryByRole('button', { name: /Register payment/ })).not.toBeInTheDocument()
    unmount()

    renderWithProviders(<Payments />, { role: 'accountant' })
    await screen.findByText('INV-2026-0142')
    expect(screen.getByRole('button', { name: /Register payment/ })).toBeInTheDocument()
  })
})
