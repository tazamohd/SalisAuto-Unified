import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** The accountant's dashboard on a live build: how many invoices are owed and
 *  how many are late are the server's counts (`GET /invoices/summary`), and the
 *  list under them holds the same statuses the count does. */

const api = vi.hoisted(() => ({ invoicesSummary: vi.fn(), rows: [] as Record<string, unknown>[] }))

vi.mock('@/data/repository', async () => {
  const actual = await vi.importActual<typeof import('@/data/repository')>('@/data/repository')
  return { ...actual, financeReports: { ...actual.financeReports, invoicesSummary: api.invoicesSummary } }
})

vi.mock('@/data/useCollection', async () => {
  const actual = await vi.importActual<typeof import('@/data/useCollection')>('@/data/useCollection')
  return {
    ...actual,
    useCollection: (key: string) => ({
      data: key === 'invoices' ? api.rows : [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
  }
})

const { Dashboard } = await import('@/screens/Dashboard')

function invoice(id: string, status: string, cust: string) {
  return { _id: id, id, status, cust, amount: '100.00 SAR' }
}

/** The label of the card a figure stands in: the first of the two receivables
 *  labels met walking up from the figure. */
function labelOf(value: string): string | undefined {
  for (let node = screen.getByText(value).parentElement; node; node = node.parentElement) {
    const found = ['Outstanding Invoices', 'Overdue'].filter((label) => node!.textContent?.includes(label))
    if (found.length > 0) return found.join()
  }
  return undefined
}

beforeEach(() => {
  api.rows = [
    invoice('INV-1', 'unpaid', 'Unpaid Customer'),
    invoice('INV-2', 'partial', 'Part-paid Customer'),
    invoice('INV-3', 'paid', 'Paid Customer'),
  ]
  api.invoicesSummary.mockReset().mockResolvedValue({ payableCount: 41, overdueCount: 17, byStatus: [] })
})

describe('the accountant dashboard receivables', () => {
  it('shows the counts the server computed, not a count of the page', async () => {
    renderScreen(Dashboard, { role: 'accountant' })
    await screen.findByText('41')
    expect(labelOf('41')).toBe('Outstanding Invoices')
    expect(labelOf('17')).toBe('Overdue')
  })

  it('lists a partly paid invoice as outstanding, and not a paid one', async () => {
    renderScreen(Dashboard, { role: 'accountant' })
    expect(await screen.findByText('Unpaid Customer')).toBeInTheDocument()
    expect(screen.getByText('Part-paid Customer')).toBeInTheDocument()
    expect(screen.queryByText('Paid Customer')).not.toBeInTheDocument()
  })

  it('shows no figure when the server gives none, rather than a zero', async () => {
    api.invoicesSummary.mockRejectedValue(new Error('down'))
    renderScreen(Dashboard, { role: 'accountant' })
    expect(await screen.findByText('Unpaid Customer')).toBeInTheDocument()
    expect(screen.queryByText('0')).not.toBeInTheDocument()
  })
})
