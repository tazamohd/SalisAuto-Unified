import { describe, expect, it, vi, beforeEach } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PurchaseAgentPayments } from '@/screens/portals/purchase/PurchaseAgentPayments'
import { RepositoryError, type OpenPayablesOrder, type OpenPayablesReport } from '@/data/repository'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from './helpers/render'

/** Purchase Agent Payments (F-082) — the open-payables report.
 *
 *  The gap this closes: the screen read one page of purchase orders and
 *  summed it in the browser, so "Total on Open Orders" was a page's worth of
 *  money, and the screen could not tell a commitment from a payment.
 *
 *  Pinned here:
 *
 *  - the committed total and the captured total are two different figures,
 *    both on screen, never one computed from the other;
 *  - an order's total and its bill's balance are two different documents'
 *    figures, and the screen keeps them apart;
 *  - a capture goes through the one boundary that exists for it — the
 *    supplier-bill payment route — with the bill's own id and an idempotency
 *    key;
 *  - where that boundary cannot be used, the action is offered **disabled**
 *    and says which of the four reasons applies;
 *  - money is integer halalas on the wire and exactly two decimals on
 *    screen;
 *  - the screen renders on a phone, in Arabic, and with accessible names. */

const h = vi.hoisted(() => ({
  paid: [] as { id: string; input: Record<string, unknown>; key: string }[],
  fail: null as Error | null,
}))

vi.mock('@/screens/accounting/payables-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/accounting/payables-api')>()
  return {
    ...actual,
    payables: {
      ...actual.payables,
      async pay(id: string, input: Record<string, unknown>, key: string) {
        if (h.fail) throw h.fail
        h.paid.push({ id, input, key })
        return {
          payment: { _id: 'PAY-1', amount: '1,150.00 SAR' },
          bill: { code: 'BILL-0001' },
        }
      },
    },
  }
})

const PAYABLE: OpenPayablesOrder = {
  _id: 'O1',
  code: 'PO-0001',
  supplierId: 'S1',
  supplierName: 'Gulf Motor Supply',
  status: 'approved',
  totalHalalas: 115_000,
  subtotalHalalas: 100_000,
  taxHalalas: 15_000,
  orderedAt: '2026-11-01T00:00:00.000Z',
  expectedAt: '2026-11-20T00:00:00.000Z',
  billId: 'BILL-0001',
  billCode: 'BILL-0001',
  billStatus: 'posted',
  billPaidHalalas: 0,
  billBalanceHalalas: 115_000,
  canCapture: true,
  blockedBy: 'none',
}

const WITHOUT_BILL: OpenPayablesOrder = {
  ...PAYABLE,
  _id: 'O2',
  code: 'PO-0002',
  supplierName: 'Riyadh Parts Co',
  billId: null,
  billCode: null,
  billStatus: null,
  billPaidHalalas: null,
  billBalanceHalalas: null,
  canCapture: false,
  blockedBy: 'no_bill',
}

const ALREADY_PAID: OpenPayablesOrder = {
  ...PAYABLE,
  _id: 'O3',
  code: 'PO-0003',
  supplierName: 'Jeddah Spares',
  billId: 'BILL-0003',
  billCode: 'BILL-0003',
  billStatus: 'paid',
  billPaidHalalas: 115_000,
  billBalanceHalalas: 0,
  canCapture: false,
  blockedBy: 'bill_paid',
}

const BASE: OpenPayablesReport = {
  asOf: '2026-11-18T09:00:00.000Z',
  openOrders: {
    count: 31,
    subtotalHalalas: 100_000,
    taxHalalas: 15_000,
    totalHalalas: 115_000,
    truncated: true,
  },
  capturedPayments: { count: 4, totalHalalas: 40_000 },
  capture: { available: true, blockedBy: 'none', ceilingHalalas: null },
  orders: {
    page: { page: 1, pageSize: 25, total: 31, totalPages: 2 },
    rows: [PAYABLE, WITHOUT_BILL, ALREADY_PAID],
  },
}

function reader(report: Partial<OpenPayablesReport> = {}) {
  const pages: number[] = []
  return {
    pages,
    async openPayables(query: { page?: number } = {}): Promise<OpenPayablesReport> {
      pages.push(query.page ?? 1)
      return { ...BASE, ...report }
    },
  }
}

beforeEach(() => {
  h.paid.length = 0
  h.fail = null
})

describe('the two money figures are two different figures', () => {
  it('shows the committed total and the captured total apart', async () => {
    renderWithProviders(<PurchaseAgentPayments reader={reader()} />, { role: 'procurement' })

    const committed = await screen.findByRole('group', { name: /total on open orders/i })
    /* 115 000 halalas is 1 150 SAR committed; 40 000 halalas is 400 SAR
     * captured. Neither is the other. */
    await waitFor(() => expect(committed).toHaveTextContent('1,150.00'))
    const captured = screen.getByRole('group', { name: /captured payments/i })
    expect(captured).toHaveTextContent('400.00')
    const count = screen.getByRole('group', { name: /^open orders$/i })
    expect(count).toHaveTextContent('31')
  })

  it('keeps an order total and a bill balance apart', async () => {
    renderWithProviders(<PurchaseAgentPayments reader={reader()} />, { role: 'procurement' })

    const row = (await screen.findByText('PO-0001')).closest('tr') as HTMLElement
    /* The order's own total, and the bill's balance, in their own column. */
    expect(within(row).getAllByText(/1,150\.00/).length).toBeGreaterThan(0)
    expect(within(row).getByText('BILL-0001')).toBeInTheDocument()
  })

  it('says the difference in a sentence rather than subtracting it', async () => {
    renderWithProviders(<PurchaseAgentPayments reader={reader()} />, { role: 'procurement' })

    expect(
      await screen.findByText(/total on open orders is what the workshop has committed/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/only a bill can be paid/i)).toBeInTheDocument()
  })
})

describe('the capture goes through the supplier-bill boundary', () => {
  it('records the payment against the bill, with an idempotency key', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PurchaseAgentPayments reader={reader()} />, { role: 'procurement' })

    const action = await screen.findByRole('button', { name: /record payment PO-0001/i })
    await user.click(action)

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('PO-0001')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: /^record payment$/i }))

    await waitFor(() => expect(h.paid).toHaveLength(1))
    expect(h.paid[0]!.id).toBe('BILL-0001')
    expect(h.paid[0]!.input.amountHalalas).toBe(115_000)
    expect(h.paid[0]!.key.length).toBeGreaterThanOrEqual(8)
  })

  it('says why an amount above the balance, or of nothing, cannot be recorded', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PurchaseAgentPayments reader={reader()} />, { role: 'procurement' })
    await user.click(await screen.findByRole('button', { name: /record payment PO-0001/i }))
    const dialog = await screen.findByRole('dialog')
    const amount = within(dialog).getByLabelText('Amount (SAR)')
    expect(within(dialog).queryByRole('alert')).toBeNull()
    await user.clear(amount)
    expect(within(dialog).getByRole('alert')).toHaveTextContent('A payment must be greater than zero.')
    await user.type(amount, '1150.01')
    expect(within(dialog).getByRole('alert')).toHaveTextContent('A payment cannot exceed the outstanding balance.')
    await user.clear(amount)
    await user.type(amount, '1,5')
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Enter the amount in riyals, with at most two decimals.')
    expect(within(dialog).getByRole('button', { name: /^record payment$/i })).toBeDisabled()
  })

  it('offers the action disabled, with the reason, where no bill exists', async () => {
    renderWithProviders(<PurchaseAgentPayments reader={reader()} />, { role: 'procurement' })

    const action = await screen.findByRole('button', { name: /record payment PO-0002/i })
    expect(action).toBeDisabled()
    expect(
      screen.getByText(/no supplier bill for this order yet/i),
    ).toBeInTheDocument()
  })

  it('offers the action disabled, with the reason, for a bill already paid', async () => {
    renderWithProviders(<PurchaseAgentPayments reader={reader()} />, { role: 'procurement' })

    const action = await screen.findByRole('button', { name: /record payment PO-0003/i })
    expect(action).toBeDisabled()
    expect(screen.getByText(/this bill is already paid/i)).toBeInTheDocument()
  })

  it('offers the action disabled, with the reason, to a role that may not capture', async () => {
    const report: Partial<OpenPayablesReport> = {
      capture: { available: false, blockedBy: 'no_permission', ceilingHalalas: 0 },
      orders: {
        page: { page: 1, pageSize: 25, total: 1, totalPages: 1 },
        rows: [{ ...PAYABLE, canCapture: false, blockedBy: 'no_permission' }],
      },
    }
    renderWithProviders(<PurchaseAgentPayments reader={reader(report)} />, { role: 'procurement' })

    const action = await screen.findByRole('button', { name: /record payment PO-0001/i })
    expect(action).toBeDisabled()
    expect(screen.getByText(/your role may not capture supplier payments/i)).toBeInTheDocument()
  })

  it('says so when the server refuses the capture, and keeps the dialog open', async () => {
    const user = userEvent.setup()
    h.fail = new RepositoryError('rule_violated', 'This bill has already been paid.')
    renderWithProviders(<PurchaseAgentPayments reader={reader()} />, { role: 'procurement' })

    const action = await screen.findByRole('button', { name: /record payment PO-0001/i })
    await user.click(action)
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /^record payment$/i }))

    expect(await within(dialog).findByText(/this bill has already been paid/i)).toBeInTheDocument()
  })
})

describe('the list pages through the server', () => {
  it('asks the server for the next page', async () => {
    const user = userEvent.setup()
    const fake = reader()
    renderWithProviders(<PurchaseAgentPayments reader={fake} />, { role: 'procurement' })
    await screen.findByText('PO-0001')

    await user.click(screen.getByRole('button', { name: /next page/i }))
    await waitFor(() => expect(fake.pages).toContain(2))
  })
})

describe('on a phone, in Arabic, and for a screen reader', () => {
  it('renders at 390px', async () => {
    setViewportWidth(390)
    renderWithProviders(<PurchaseAgentPayments reader={reader()} />, { role: 'procurement' })

    expect(await screen.findByText('PO-0001')).toBeInTheDocument()
    expect(screen.getByText('Total on Open Orders')).toBeInTheDocument()
    // The phone title, the orders as cards, and the capture action on the card.
    expect(screen.getByRole('heading', { level: 1, name: 'Payments' })).toHaveClass('text-2xl', 'truncate')
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByRole('button', { name: 'Record payment PO-0001' })).toHaveClass('w-full')
  })

  it('renders in Arabic, right to left', async () => {
    renderWithProviders(<PurchaseAgentPayments reader={reader()} />, { role: 'procurement', language: 'ar' })

    expect(await screen.findByText(arabic('Total on Open Orders'))).toBeInTheDocument()
    expect(screen.getByText(arabic('Captured Payments'))).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('names the capture action after the order it belongs to', async () => {
    renderWithProviders(<PurchaseAgentPayments reader={reader()} />, { role: 'procurement' })

    const action = await screen.findByRole('button', { name: /record payment PO-0001/i })
    expect(action).toHaveAccessibleName(/record payment PO-0001/i)
  })

  it('gives the table an accessible caption', async () => {
    renderWithProviders(<PurchaseAgentPayments reader={reader()} />, { role: 'procurement' })

    const table = await screen.findByRole('table')
    expect(table).toHaveAccessibleName(/open purchase orders/i)
  })
})
