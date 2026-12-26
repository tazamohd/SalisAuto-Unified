import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { INVOICE_PAYABLE_STATUSES } from '@contract'
import { renderScreen } from './helpers/render'

/** The accountant's dashboard on a live build: how many invoices are owed and
 *  how many are late are the server's counts (`GET /invoices/summary`), and the
 *  list under them holds the same statuses the count does. */

const api = vi.hoisted(() => ({
  invoicesSummary: vi.fn(),
  rows: [] as Record<string, unknown>[],
  queries: [] as { pageSize?: number; sort?: string; filter?: { status?: string } }[],
}))

vi.mock('@/data/repository', async () => {
  const actual = await vi.importActual<typeof import('@/data/repository')>('@/data/repository')
  return { ...actual, financeReports: { ...actual.financeReports, invoicesSummary: api.invoicesSummary } }
})

vi.mock('@/data/useCollection', async () => {
  const actual = await vi.importActual<typeof import('@/data/useCollection')>('@/data/useCollection')
  return {
    ...actual,
    /* Answers as the server does: the filter, then one page. */
    useCollection: (key: string, query: (typeof api.queries)[number] = {}) => {
      if (key === 'invoices') api.queries.push(query)
      const matching = api.rows.filter((row) => !query.filter?.status || row.status === query.filter.status)
      return {
        data: key === 'invoices' ? matching.slice(0, query.pageSize ?? 25) : [],
        isLoading: false,
        isError: false,
        error: null,
        refetch: () => undefined,
      }
    },
  }
})

const { Dashboard } = await import('@/screens/Dashboard')

function invoice(id: string, status: string, cust: string, dueDate?: string) {
  return { _id: id, id, status, cust, amount: '100.00 SAR', dueDate }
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
  api.queries = []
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

describe('the accountant dashboard list of outstanding invoices', () => {
  it('finds what is owed behind a first page of paid invoices', async () => {
    api.rows = [
      ...Array.from({ length: 30 }, (_, index) => invoice(`INV-P${index}`, 'paid', `Paid ${index}`)),
      invoice('INV-OLD', 'unpaid', 'Owes Since Spring', '2026-03-01'),
    ]
    renderScreen(Dashboard, { role: 'accountant' })
    expect(await screen.findByText('Owes Since Spring')).toBeInTheDocument()
    expect(screen.queryByText('Nothing outstanding')).not.toBeInTheDocument()
    expect(new Set(api.queries.map((query) => query.filter?.status))).toEqual(new Set(INVOICE_PAYABLE_STATUSES))
  })

  it('puts the longest overdue first, and marks a passed due date as overdue', async () => {
    api.rows = [
      invoice('INV-A', 'unpaid', 'Not Due Yet', '2999-01-01'),
      invoice('INV-B', 'partial', 'Late Part-paid', '2026-02-01'),
      invoice('INV-C', 'overdue', 'Marked Overdue', '2026-01-01'),
    ]
    renderScreen(Dashboard, { role: 'accountant' })
    const row = (name: string) => screen.getByText(name).closest('li')!
    await screen.findByText('Not Due Yet')
    expect(within(row('Not Due Yet')).queryByText(/^overdue$/i)).toBeNull()
    expect(within(row('Late Part-paid')).getByText('Overdue')).toBeInTheDocument()
    // One word, not two chips saying it.
    expect(within(row('Marked Overdue')).getAllByText(/^overdue$/i)).toHaveLength(1)
    const names = screen.getAllByText(/Not Due Yet|Late Part-paid|Marked Overdue/).map((node) => node.textContent)
    expect(names).toEqual(['Marked Overdue', 'Late Part-paid', 'Not Due Yet'])
  })
})

describe('the accountant dashboard revenue period', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('starts on the first of the month the workshop is in, not on a UTC day', async () => {
    // 22:00 UTC on 31 October is 01:00 on 1 November in Riyadh.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-31T22:00:00Z') })
    renderScreen(Dashboard, { role: 'accountant' })
    await screen.findByText('41')
    expect(api.invoicesSummary).toHaveBeenCalledWith({ from: '2026-11-01', to: '2026-11-01' })
    expect(api.invoicesSummary).toHaveBeenCalledWith({ from: '2026-10-01', to: '2026-10-31' })
  })
})
