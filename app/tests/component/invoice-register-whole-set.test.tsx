import { describe, expect, it, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'

/** The invoice register reads the whole register, not its first page (M2).
 *
 *  Every figure on the screen is a figure over the register: the outstanding
 *  balance, the overdue count, the export. They were computed over the API's
 *  default page, so a garage with more invoices than that saw an outstanding
 *  balance that was a fraction of the truth — a total made from one page,
 *  looking like a total — and exported a file of one page from a register of
 *  hundreds.
 *
 *  The server here behaves as the real one does: it honours the requested
 *  `pageSize` and its `total` is the whole count. 250 invoices therefore need
 *  two pages, and a screen that reads only the first shows 200 — which is the
 *  number this test would have seen before the fix.
 */
const { list } = vi.hoisted(() => ({ list: vi.fn() }))

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  repository: { invoices: { list } },
}))

const { Invoices } = await import('@/screens/finance/Invoices')
const { renderWithProviders } = await import('../helpers/render')

const TOTAL = 250

function invoice(index: number) {
  return {
    id: `INV-${String(index).padStart(4, '0')}`,
    cust: `Customer ${index}`,
    due: '2026-12-31',
    status: 'overdue',
    amount: 'SAR 100.00',
    totalHalalas: 10_000,
    paidHalalas: 0,
    balanceHalalas: 10_000,
  }
}

beforeEach(() => {
  list.mockReset()
  list.mockImplementation(async (query?: { page?: number; pageSize?: number }) => {
    const page = query?.page ?? 1
    const pageSize = query?.pageSize ?? 25
    const start = (page - 1) * pageSize
    const rows = Array.from({ length: Math.max(0, Math.min(pageSize, TOTAL - start)) }, (_, i) =>
      invoice(start + i + 1),
    )
    return {
      rows,
      page: {
        page,
        pageSize,
        total: TOTAL,
        totalPages: Math.ceil(TOTAL / pageSize),
        totalIsLowerBound: false,
      },
    }
  })
})

describe('the invoice register', () => {
  it('counts the whole register, not its first page', async () => {
    renderWithProviders(<Invoices />, { role: 'accountant' })

    await waitFor(() => expect(screen.getAllByText(String(TOTAL)).length).toBeGreaterThan(0))
    /* The overdue KPI is a count over the register. */
    expect(screen.getByText(String(TOTAL))).toBeInTheDocument()
  })

  it('reads every page, not only the first', async () => {
    renderWithProviders(<Invoices />, { role: 'accountant' })
    await waitFor(() => expect(list.mock.calls.length).toBeGreaterThan(1))

    const pages = list.mock.calls.map(([query]) => (query as { page?: number })?.page ?? 1)
    expect(pages).toContain(1)
    expect(pages).toContain(2)
  })

  it('paginates the register it holds', async () => {
    renderWithProviders(<Invoices />, { role: 'accountant' })
    await waitFor(() => expect(screen.getAllByText(/of 250/).length).toBeGreaterThan(0))
  })
})
