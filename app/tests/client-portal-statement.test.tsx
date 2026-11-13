import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { setViewportWidth } from '@/test-setup'

/** `ClientPortalStatement` — the portal's monthly statement.
 *
 *  Invoices are read through a mocked `usePagedCollection`. The statement adds
 *  up the server's per-invoice integer halalas for the chosen month, and only
 *  when the list holds every invoice the account has: a partial page is never
 *  presented as a month. */

const state = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  total: 0,
  lowerBound: false,
}))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    usePagedCollection: () => ({
      data: {
        rows: state.rows,
        page: { page: 1, pageSize: 200, total: state.total, totalPages: 1, totalIsLowerBound: state.lowerBound },
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
  }
})

const { ClientPortalStatement } = await import('@/screens/portals/client/ClientPortalStatement')

function invoice(code: string, issuedAt: string | null, over: Record<string, unknown> = {}) {
  return {
    _id: code,
    id: code,
    cust: 'Gulf Logistics',
    amount: '',
    due: '',
    status: 'unpaid',
    issuedAt,
    subtotalHalalas: 100_000,
    taxHalalas: 15_000,
    totalHalalas: 115_000,
    paidHalalas: 0,
    balanceHalalas: 115_000,
    ...over,
  }
}

beforeEach(() => {
  state.rows = [
    invoice('INV-26-00001', '2026-10-03T08:00:00.000Z'),
    invoice('INV-26-00002', '2026-10-20T08:00:00.000Z', { status: 'paid', paidHalalas: 115_000, balanceHalalas: 0 }),
    invoice('INV-26-00003', '2026-11-02T08:00:00.000Z'),
    invoice('INV-26-00004', null, { status: 'draft' }),
  ]
  state.total = 4
  state.lowerBound = false
})

afterEach(() => {
  vi.clearAllMocks()
  setViewportWidth(1280)
})

const rows = () => within(screen.getByRole('table', { name: 'Monthly statement' }))
const pickMonth = (value: string) => fireEvent.change(screen.getByLabelText('Statement month'), { target: { value } })

describe('ClientPortalStatement', () => {
  it('adds up the chosen month from the server’s per-invoice halalas', () => {
    renderScreen(ClientPortalStatement, { role: 'customer' })
    pickMonth('2026-10')

    expect(rows().getByText('INV-26-00001')).toBeInTheDocument()
    expect(rows().getByText('INV-26-00002')).toBeInTheDocument()
    expect(rows().queryByText('INV-26-00003')).toBeNull()
    expect(within(screen.getByRole('group', { name: 'Invoiced' })).getByText('2,300.00 SAR')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Paid' })).getByText('1,150.00 SAR')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Balance due' })).getByText('1,150.00 SAR')).toBeInTheDocument()
    // VAT is its own line, from the server's tax figures: 2 x 150.00.
    expect(within(screen.getByRole('group', { name: 'VAT 15%' })).getByText('300.00 SAR')).toBeInTheDocument()
  })

  it('leaves a draft off the statement', () => {
    renderScreen(ClientPortalStatement, { role: 'customer' })
    pickMonth('2026-11')

    expect(rows().getByText('INV-26-00003')).toBeInTheDocument()
    expect(rows().queryByText('INV-26-00004')).toBeNull()
  })

  it('says so, and prints nothing, for a month with no issued invoices', () => {
    renderScreen(ClientPortalStatement, { role: 'customer' })
    pickMonth('2026-01')

    expect(screen.getByText('No invoices were issued this month')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Print statement/ })).toBeDisabled()
  })

  it('withholds the totals when the list holds fewer invoices than the account has', () => {
    state.total = 450
    renderScreen(ClientPortalStatement, { role: 'customer' })
    pickMonth('2026-10')

    expect(screen.getByText(/invoices are loaded\. A statement needs all of them/)).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Invoiced' })).getByText('—')).toBeInTheDocument()
    expect(screen.queryByText('2,300.00 SAR')).toBeNull()
    expect(screen.getByRole('button', { name: /Print statement/ })).toBeDisabled()
  })

  it('prints through the browser when the statement is complete', () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined)
    renderScreen(ClientPortalStatement, { role: 'customer' })
    pickMonth('2026-10')

    fireEvent.click(screen.getByRole('button', { name: /Print statement/ }))
    expect(print).toHaveBeenCalledOnce()
    print.mockRestore()
  })
})
