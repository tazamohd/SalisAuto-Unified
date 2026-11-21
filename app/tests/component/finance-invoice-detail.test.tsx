import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { InvoiceDetail } from '@/screens/finance/InvoiceDetail'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** One customer invoice (`D-InvoiceDetail`).
 *
 *  Every figure on the screen is the server's — the subtotal, the VAT, the
 *  total, the paid and the balance — and the line sum is computed only to be
 *  compared with the server's subtotal. The test gives the screen rows it owns
 *  and pins the three states a reader can meet: the invoice, an invoice the
 *  server does not have, and a read the server refused.
 */

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  rejectGet: null as unknown,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list() {
      const rows = h.rows[key] ?? []
      return { rows, page: { page: 1, pageSize: rows.length || 1, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      if (h.rejectGet) throw h.rejectGet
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
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  } as unknown as typeof import('@/data/repository')
})

const INVOICE = {
  _id: 'INV-2026-0142',
  id: 'INV-2026-0142',
  cust: 'Ahmed Al-Rashid',
  due: '2026-07-28',
  status: 'unpaid',
  subtotalHalalas: 200_000,
  taxHalalas: 30_000,
  totalHalalas: 230_000,
  paidHalalas: 100_000,
  balanceHalalas: 130_000,
}

/** Two lines that add up to the server's subtotal, so nothing disagrees. */
const LINES = [
  { _id: 'L1', invoiceId: 'INV-2026-0142', desc: 'Brake Pads (Front)', part: 'BP-001', qty: 1, unitPriceHalalas: 150_000, kind: 'part' },
  { _id: 'L2', invoiceId: 'INV-2026-0142', desc: 'Diagnostics — 1.5h', part: null, qty: 1, unitPriceHalalas: 50_000, kind: 'labour' },
]

const PAYMENT = {
  _id: 'PAY-1',
  invoiceId: 'INV-2026-0142',
  amountHalalas: 100_000,
  method: 'Cash',
  paidOn: '2026-07-20',
}

beforeEach(() => {
  h.rows = {
    invoices: [{ ...INVOICE }],
    invoiceLines: LINES.map((line) => ({ ...line })),
    invoicePayments: [{ ...PAYMENT }],
    journalEntries: [],
  }
  h.rejectGet = null
})

describe('Invoice detail', () => {
  it('prints the invoice and the totals the server computed', async () => {
    renderWithProviders(<InvoiceDetail />, { route: '/invoice-detail?id=INV-2026-0142' })

    expect(await screen.findByText('Customer invoice')).toBeInTheDocument()
    expect(screen.getAllByText('INV-2026-0142').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Ahmed Al-Rashid').length).toBeGreaterThan(0)
    // The server's own subtotal, VAT and total.
    expect(screen.getByText('2,000.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('300.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('2,300.00 SAR')).toBeInTheDocument()
    // And what is still owed.
    expect(screen.getAllByText('1,300.00 SAR').length).toBeGreaterThan(0)
  })

  it('prints the invoice’s own lines', async () => {
    renderWithProviders(<InvoiceDetail />, { route: '/invoice-detail?id=INV-2026-0142' })

    expect(await screen.findByText('Brake Pads (Front)')).toBeInTheDocument()
    expect(screen.getByText('Diagnostics — 1.5h')).toBeInTheDocument()
    expect(screen.getByText('BP-001')).toBeInTheDocument()
  })

  it('says the invoice was not found when the register holds no such row', async () => {
    h.rows = { invoices: [], invoiceLines: [], invoicePayments: [], journalEntries: [] }
    renderWithProviders(<InvoiceDetail />, { route: '/invoice-detail' })

    expect(await screen.findByText('Invoice not found')).toBeInTheDocument()
    expect(screen.getByText('It may have been deleted, or the link is out of date.')).toBeInTheDocument()
  })

  it('shows the load error when the invoice cannot be read', async () => {
    h.rejectGet = new RepositoryError('network', 'The server could not be reached.')
    renderWithProviders(<InvoiceDetail />, { route: '/invoice-detail?id=INV-2026-0142' })

    const alert = await screen.findByTestId('state-error')
    expect(alert).toHaveTextContent("Couldn't load this invoice")
    expect(alert).toHaveTextContent('The server could not be reached.')
  })
})
