import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { Payments } from '@/screens/finance/Payments'
import { InvoiceDetail } from '@/screens/finance/InvoiceDetail'
import { InvoicePreview } from '@/screens/finance/InvoicePreview'
import { SalesReports } from '@/screens/accounting/report-suite/sales'
import { workshopToday } from '@/lib/workshopTimeZone'
import { isInvoiceOverdue } from '@contract/rules/overdue'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

/** RAC4: an invoice past its due date reads Overdue on every staff screen that
 *  draws its status, not only on the register. The payments page asked the
 *  stored status, which nothing ever moves to `overdue`. The rows here carry
 *  `overdue` as the server answers it: the contract's one rule, on today.
 *
 *  Dates are counted from the workshop's today, so nothing here expires. */

const h = vi.hoisted(() => ({ invoices: [] as Record<string, unknown>[] }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => {
    const rows = () => (key === 'invoices' ? h.invoices : [])
    return {
      async list() {
        return { rows: rows(), page: { page: 1, pageSize: 25, total: rows().length, totalPages: 1 } }
      },
      async get(id: string) {
        const row = rows().find((r) => r._id === id)
        if (!row) throw new actual.RepositoryError('not_found', 'No record.')
        return row
      },
    }
  }
  return {
    ...actual,
    isLive: true,
    orgSettingsApi: { effective: async () => ({ settings: { timezone: null } }) },
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  } as unknown as typeof import('@/data/repository')
})

const daysFromToday = (days: number): string => {
  const day = new Date(`${workshopToday()}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}

const invoice = (id: string, status: string, dueDate: string) => ({
  _id: id,
  id,
  cust: `Customer of ${id}`,
  due: dueDate,
  dueDate,
  amount: '1,840 SAR',
  status,
  overdue: isInvoiceOverdue({ dueDate, status, today: workshopToday() }),
  subtotalHalalas: 160_000,
  taxHalalas: 24_000,
  totalHalalas: 184_000,
  paidHalalas: 0,
  balanceHalalas: 184_000,
})

const FINISHED = ['paid', 'credited', 'cancelled', 'draft'] as const

beforeEach(() => {
  h.invoices = [
    invoice('INV-LATE', 'unpaid', daysFromToday(-15)),
    invoice('INV-PART', 'partial', daysFromToday(-1)),
    invoice('INV-TODAY', 'unpaid', daysFromToday(0)),
    invoice('INV-STORED', 'overdue', daysFromToday(-40)),
    ...FINISHED.map((status) => invoice(`INV-${status}`, status, daysFromToday(-15))),
  ]
})

const tableRow = (id: string) =>
  screen.getAllByTestId('data-table-row').find((row) => within(row).queryByText(id) !== null)!

/** The phone card, found from the customer named on it: the first block above
 *  the name that also holds the invoice's code. */
const phoneCard = (id: string): HTMLElement => {
  let card = screen.getByText(`Customer of ${id}`).parentElement!
  while (!within(card).queryByText(id)) card = card.parentElement!
  return card
}

describe('Payments', () => {
  it('says Overdue in the table for what is late, once, and for nothing else', async () => {
    renderWithProviders(<Payments />, { role: 'accountant' })
    await screen.findByText('INV-LATE')

    expect(within(tableRow('INV-LATE')).getByText('Overdue')).toBeInTheDocument()
    expect(within(tableRow('INV-LATE')).getByText('Unpaid')).toBeInTheDocument()
    expect(within(tableRow('INV-PART')).getByText('Overdue')).toBeInTheDocument()
    expect(within(tableRow('INV-STORED')).getAllByText('Overdue')).toHaveLength(1)
    expect(within(tableRow('INV-TODAY')).queryByText('Overdue')).toBeNull()
    for (const status of FINISHED) {
      expect(within(tableRow(`INV-${status}`)).queryByText('Overdue')).toBeNull()
    }
  })

  it('says it on the phone card too, in Arabic', async () => {
    setViewportWidth(390)
    renderWithProviders(<Payments />, { role: 'accountant', language: 'ar' })
    await screen.findByText('INV-LATE')

    expect(screen.queryByRole('table')).toBeNull()
    expect(within(phoneCard('INV-LATE')).getByText('متأخرة')).toBeInTheDocument()
    expect(within(phoneCard('INV-STORED')).getAllByText('متأخرة')).toHaveLength(1)
    expect(within(phoneCard('INV-TODAY')).queryByText('متأخرة')).toBeNull()
  })
})

describe('The other staff screens that draw the same badge', () => {
  it('the invoice page says it', async () => {
    renderWithProviders(<InvoiceDetail />, { role: 'accountant', route: '/invoice-detail?id=INV-LATE' })
    expect((await screen.findAllByText('Overdue')).length).toBeGreaterThan(0)
  })

  it('the invoice page says nothing of an invoice due today', async () => {
    renderWithProviders(<InvoiceDetail />, { role: 'accountant', route: '/invoice-detail?id=INV-TODAY' })
    expect((await screen.findAllByText('INV-TODAY')).length).toBeGreaterThan(0)
    expect(screen.queryByText('Overdue')).toBeNull()
  })

  it('the printable invoice says it', async () => {
    renderWithProviders(<InvoicePreview />, { role: 'accountant', route: '/invoice-preview?id=INV-LATE' })
    expect(await screen.findByText('Overdue')).toBeInTheDocument()
  })

  it('the revenue report says it, in the table and on a phone', async () => {
    const table = renderWithProviders(<SalesReports />, { role: 'accountant' })
    await screen.findAllByText('INV-LATE')
    expect(within(tableRow('INV-LATE')).getByText('Overdue')).toBeInTheDocument()
    expect(within(tableRow('INV-TODAY')).queryByText('Overdue')).toBeNull()
    table.unmount()

    setViewportWidth(390)
    renderWithProviders(<SalesReports />, { role: 'accountant', language: 'ar' })
    expect((await screen.findAllByText('INV-LATE')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('متأخرة', { selector: 'span' }).length).toBeGreaterThanOrEqual(3)
  })
})
