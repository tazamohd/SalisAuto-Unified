import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { Invoices } from '@/screens/finance/Invoices'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The invoice register (`D-Invoices`).
 *
 *  The register reads the whole invoice collection (`useWholeCollection`, so
 *  the figures it prints are the register's and not page 1's) and the server's
 *  own totals (`GET /invoices/summary`). Both seams are mocked here: the rows
 *  are the test's, and the summary is the server's answer.
 *
 *  What the test pins is the screen's own claim — the outstanding balance is
 *  the summary's figure and not a sum of the rows on screen, an empty register
 *  says so, and a refused read says so rather than pretending the register is
 *  empty.
 */

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  rejectList: null as unknown,
  summary: null as unknown,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list() {
      if (h.rejectList) throw h.rejectList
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
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
    get financeReports() {
      /* One day's figures ("Invoiced today") are not the whole register's. */
      return {
        invoicesSummary: async (range: { from?: string }) =>
          range.from ? { ...(h.summary as object), invoicedHalalas: 0, outstandingHalalas: 0 } : h.summary,
      }
    },
  } as unknown as typeof import('@/data/repository')
})

const INVOICE = {
  _id: 'INV-2026-0142',
  id: 'INV-2026-0142',
  cust: 'Ahmed Al-Rashid',
  due: '2026-07-28',
  amount: '1,840 SAR',
  status: 'unpaid',
  subtotalHalalas: 160_000,
  taxHalalas: 24_000,
  totalHalalas: 184_000,
  paidHalalas: 44_000,
  balanceHalalas: 140_000,
}

/** The server's own totals over the whole scope — two collectable invoices. */
const SUMMARY = {
  range: { from: null, to: null },
  count: 2,
  invoicedHalalas: 609_000,
  subtotalHalalas: 529_565,
  vatHalalas: 79_435,
  discountHalalas: 0,
  paidHalalas: 0,
  outstandingHalalas: 609_000,
  byStatus: [
    { status: 'unpaid', count: 1, invoicedHalalas: 184_000, outstandingHalalas: 184_000 },
    { status: 'overdue', count: 1, invoicedHalalas: 425_000, outstandingHalalas: 425_000 },
  ],
}

beforeEach(() => {
  h.rows = { invoices: [{ ...INVOICE }], jobs: [] }
  h.rejectList = null
  h.summary = SUMMARY
})

describe('Invoice register', () => {
  it('prints the invoices the server holds', async () => {
    renderWithProviders(<Invoices />, { role: 'owner' })

    expect(await screen.findByText('INV-2026-0142')).toBeInTheDocument()
    expect(screen.getByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(screen.getByText('1,840.00 SAR')).toBeInTheDocument()
    // The row's own status chip, not the status filter chip above the table.
    expect(within(screen.getByTestId('data-table-row')).getByText('Unpaid')).toBeInTheDocument()
  })

  it('takes the outstanding balance from the server summary, not from the rows on screen', async () => {
    renderWithProviders(<Invoices />, { role: 'owner' })
    await screen.findByText('INV-2026-0142')

    // 184,000 (unpaid) + 425,000 (overdue) — the summary's figure, printed bare.
    expect(screen.getByText('6,090.00')).toBeInTheDocument()
  })

  it('says there are no invoices yet when the register is empty', async () => {
    h.rows = { invoices: [], jobs: [] }
    renderWithProviders(<Invoices />, { role: 'owner' })

    expect(await screen.findByText('No invoices yet')).toBeInTheDocument()
    expect(screen.getByText('Invoices are raised when a job card is delivered.')).toBeInTheDocument()
    expect(screen.queryByText('INV-2026-0142')).not.toBeInTheDocument()
  })

  it('shows the load error when the register cannot be read', async () => {
    h.rejectList = new RepositoryError('network', 'The server could not be reached.')
    renderWithProviders(<Invoices />, { role: 'owner' })

    const alert = await screen.findByTestId('state-error')
    expect(alert).toHaveTextContent("Couldn't load the invoices")
    expect(alert).toHaveTextContent('The server could not be reached.')
    expect(screen.queryByText('No invoices yet')).not.toBeInTheDocument()
  })

  it('offers an advisor no issue or cancel action on a row', async () => {
    renderWithProviders(<Invoices />, { role: 'advisor' })
    await screen.findByText('INV-2026-0142')

    // `invoices:e` is the owner's and the manager's; an advisor may take the
    // money but may not change the document.
    expect(screen.getByRole('button', { name: 'Record payment' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Issue' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel invoice' })).not.toBeInTheDocument()
  })
})
