import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { CustomerPortal } from '@/screens/portals/CustomerPortal'
import { GlobalSearch } from '@/screens/admin/GlobalSearch'
import { InvoiceStatusBadge } from '@/screens/registry/badges'
import { arabic, renderWithProviders } from '../helpers/render'

/** One invoice reads the same wherever it is listed: late when the server says
 *  so, else its status in words, never the stored value. */

const h = vi.hoisted(() => ({ invoices: [] as Record<string, unknown>[] }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    repository: new Proxy(actual.repository, {
      get: (target, key: string) =>
        key === 'invoices'
          ? {
              list: async () => ({
                rows: h.invoices,
                page: { page: 1, pageSize: 25, total: h.invoices.length, totalPages: 1 },
              }),
            }
          : Reflect.get(target, key),
    }),
  }
})

const invoice = (over: Record<string, unknown>) => ({
  _id: 'INV-9001',
  id: 'INV-9001',
  cust: 'Ahmed Al-Rashid',
  due: '2026-07-28',
  amount: '1,150 SAR',
  status: 'unpaid',
  totalHalalas: 115_000,
  paidHalalas: 0,
  balanceHalalas: 115_000,
  overdue: true,
  ...over,
})

beforeEach(() => {
  h.invoices = [invoice({}), invoice({ _id: 'INV-9002', id: 'INV-9002', overdue: false })]
})

describe('the customer’s home', () => {
  const rowOf = async (id: string) => (await screen.findByText(id)).closest('li')!

  it('says a late invoice is overdue, beside what is still owed', async () => {
    renderWithProviders(<CustomerPortal />, { route: '/customer-portal', role: 'customer' })
    const late = await rowOf('INV-9001')
    expect(late).toHaveTextContent('Overdue')
    expect(late).toHaveTextContent('Balance')
    const onTime = await rowOf('INV-9002')
    expect(onTime).toHaveTextContent('Unpaid')
    expect(onTime).not.toHaveTextContent('Overdue')
  })
})

describe('global search', () => {
  const search = async (language: 'en' | 'ar') => {
    renderWithProviders(<GlobalSearch />, { role: 'owner', language })
    const label = language === 'ar' ? arabic('Global search') : 'Global search'
    fireEvent.change(screen.getByRole('textbox', { name: label }), { target: { value: 'INV-90' } })
    await screen.findByText('INV-9001')
  }

  it('labels an invoice by the same rule', async () => {
    await search('en')
    expect(screen.getByText('Overdue')).toBeInTheDocument()
    expect(screen.getByText('Unpaid')).toBeInTheDocument()
    expect(screen.queryByText('unpaid')).not.toBeInTheDocument()
  })

  it('and in Arabic', async () => {
    await search('ar')
    expect(screen.getByText(arabic('Overdue'))).toBeInTheDocument()
    expect(screen.getByText(arabic('Unpaid'))).toBeInTheDocument()
  })
})

describe('a credited invoice', () => {
  it('reads as a status in Arabic, not as an amount', () => {
    renderWithProviders(<InvoiceStatusBadge value="credited" />, { language: 'ar' })
    expect(screen.getByText('مُلغاة بإشعار دائن')).toBeInTheDocument()
    /* The totals line keeps its own words. */
    expect(arabic('Credited')).toBe('المبلغ الدائن')
  })
})
