import { expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { AccountsReceivable } from '@/screens/accounting/AccountsReceivable'
import { renderWithProviders } from '../../helpers/render'

/** The Receivables list holds as many invoices as the «Open Invoices» tile
 *  counts. The server counts them all, and the list used to read only the first
 *  page of the register, so an open invoice behind 25 others was missing. */

const h = vi.hoisted(() => ({
  invoices: [] as Record<string, unknown>[],
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  /* Paged as the server pages: 25 rows unless a page size is asked for. */
  const list = (all: Record<string, unknown>[]) => ({
    async list(query: { page?: number; pageSize?: number } = {}) {
      const { page = 1, pageSize = 25 } = query
      const rows = all.slice((page - 1) * pageSize, page * pageSize)
      return { rows, page: { page, pageSize, total: all.length, totalPages: Math.ceil(all.length / pageSize) } }
    },
  })
  return {
    ...actual,
    isLive: true,
    orgSettingsApi: {
      effective: async () => ({ settings: { timezone: null } }),
    },
    repository: new Proxy({}, { get: (_target, key: string) => list(key === 'invoices' ? h.invoices : []) }),
    financeReports: {
      aging: async () => ({ side: 'receivable', asOf: '2027-01-01', totalHalalas: 0, openCount: 0, buckets: [], partners: [] }),
      /* As the server counts: one row per status, over every invoice. */
      invoicesSummary: async () => ({
        range: { from: null, to: null },
        count: h.invoices.length,
        invoicedHalalas: 0,
        subtotalHalalas: 0,
        vatHalalas: 0,
        discountHalalas: 0,
        paidHalalas: 0,
        outstandingHalalas: 0,
        byStatus: [...new Set(h.invoices.map((r) => r.status))].map((status) => ({
          status,
          count: h.invoices.filter((r) => r.status === status).length,
          invoicedHalalas: 0,
          outstandingHalalas: 0,
        })),
      }),
    },
  } as unknown as typeof import('@/data/repository')
})

const invoice = (id: string, status: string) => ({
  _id: id,
  id,
  cust: 'Fleet Co',
  due: '',
  dueDate: null,
  status,
  totalHalalas: 115_000,
  paidHalalas: 0,
  balanceHalalas: 115_000,
})

it('lists every open invoice, as many as the Open Invoices tile counts', async () => {
  const paid = Array.from({ length: 25 }, (_, i) => invoice(`INV-PAID-${i}`, 'paid'))
  h.invoices = [invoice('INV-FIRST', 'unpaid'), ...paid, invoice('INV-PAGE-TWO', 'partial')]
  renderWithProviders(<AccountsReceivable />, { role: 'owner' })
  const table = await screen.findByRole('table', { name: 'Outstanding receivable invoices' })
  const listed = within(table).getAllByText(/^INV-/).map((cell) => cell.textContent)
  expect(listed).toEqual(['INV-FIRST', 'INV-PAGE-TWO'])
  const tile = await screen.findByRole('group', { name: 'Open Invoices' })
  await waitFor(() => expect(within(tile).getByText(String(listed.length))).toBeInTheDocument())
})
