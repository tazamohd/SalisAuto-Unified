import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from './helpers/render'
import { setViewportWidth } from '@/test-setup'

/** `RecordPayment` (finance/RecordPayment.tsx), the page form of the payment
 *  modal: one `POST /invoices/:id/payments` per method line, each with its own
 *  Idempotency-Key, and the balance afterwards the server's. */

const spies = vi.hoisted(() => ({ recordPayment: vi.fn() }))

vi.mock('@/screens/finance/api', async () => {
  const actual = await vi.importActual<typeof import('@/screens/finance/api')>('@/screens/finance/api')
  return { ...actual, ...spies }
})

const rows = vi.hoisted(() => ({ invoices: [] as Record<string, unknown>[] }))

vi.mock('@/data/useCollection', async () => {
  const actual = await vi.importActual<typeof import('@/data/useCollection')>('@/data/useCollection')
  return {
    ...actual,
    useEntity: (_key: string, id?: string) => ({
      data: id === undefined ? undefined : rows.invoices.find((row) => row.id === id || row._id === id),
      isLoading: false,
      error: null,
      refetch: () => undefined,
    }),
  }
})

function invoice(over: Record<string, unknown> = {}) {
  return {
    _id: '01JX0000000000000000000001',
    id: 'INV-2026-0142',
    cust: 'Ahmed Al-Rashid',
    amount: '1,840 SAR',
    due: 'Jul 28, 2026',
    status: 'unpaid',
    subtotalHalalas: 160_000,
    taxHalalas: 24_000,
    discountHalalas: 0,
    totalHalalas: 184_000,
    paidHalalas: 50_000,
    balanceHalalas: 134_000,
    ...over,
  }
}

async function mount(role = 'accountant' as const, route = '/record-payment?id=INV-2026-0142') {
  const { RecordPayment } = await import('@/screens/finance/RecordPayment')
  return renderWithProviders(<RecordPayment />, { role, route })
}

beforeEach(() => {
  setViewportWidth(1280)
  rows.invoices = [invoice()]
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('the record payment page', () => {
  it('asks for an invoice when none is named', async () => {
    await mount('accountant', '/record-payment')
    expect(screen.getByText('Choose an invoice to take a payment against')).toBeInTheDocument()
  })

  it('names a missing invoice instead of an empty form', async () => {
    rows.invoices = []
    await mount()
    expect(screen.getByText('Invoice not found')).toBeInTheDocument()
  })

  it('refuses a payment on a settled invoice before any amount is typed', async () => {
    rows.invoices = [invoice({ status: 'paid', paidHalalas: 184_000, balanceHalalas: 0 })]
    await mount()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Record payment|Record partial payment/ })).toBeNull()
  })

  it('sends one payment per line, each under its own key, in halalas', async () => {
    spies.recordPayment.mockResolvedValue({ payment: {}, invoice: { balanceHalalas: 0 } })
    const user = userEvent.setup()
    await mount()

    await user.click(screen.getByRole('button', { name: 'Cash' }))
    const amounts = screen.getAllByLabelText(/^Amount /)
    await user.clear(amounts[0]!)
    await user.type(amounts[0]!, '1000.00')
    await user.clear(amounts[1]!)
    await user.type(amounts[1]!, '340.00')
    await user.click(screen.getByRole('button', { name: 'Record payment' }))

    await waitFor(() => expect(spies.recordPayment).toHaveBeenCalledTimes(2))
    const [first, second] = spies.recordPayment.mock.calls
    expect(first![1]).toMatchObject({ amountHalalas: 100_000, method: 'Mada' })
    expect(second![1]).toMatchObject({ amountHalalas: 34_000, method: 'Cash' })
    expect(first![2]).not.toBe(second![2])
    expect(await screen.findByText('Paid in full')).toBeInTheDocument()
  })

  it('will not send a total above the balance', async () => {
    const user = userEvent.setup()
    await mount()
    const amount = screen.getByLabelText(/^Amount /)
    await user.clear(amount)
    await user.type(amount, '5000.00')
    await user.click(screen.getByRole('button', { name: 'Record payment' }))
    expect(spies.recordPayment).not.toHaveBeenCalled()
    expect((await screen.findAllByText('A payment cannot exceed the outstanding balance.')).length).toBeGreaterThan(0)
  })

  it('keeps a recorded line and retries only the one that was refused', async () => {
    spies.recordPayment
      .mockResolvedValueOnce({ payment: {}, invoice: { balanceHalalas: 34_000 } })
      .mockRejectedValueOnce(new Error('Refused'))
      .mockResolvedValueOnce({ payment: {}, invoice: { balanceHalalas: 0 } })
    const user = userEvent.setup()
    await mount()

    await user.click(screen.getByRole('button', { name: 'Cash' }))
    const amounts = screen.getAllByLabelText(/^Amount /)
    await user.clear(amounts[0]!)
    await user.type(amounts[0]!, '1000.00')
    await user.clear(amounts[1]!)
    await user.type(amounts[1]!, '340.00')
    await user.click(screen.getByRole('button', { name: 'Record payment' }))
    await waitFor(() => expect(spies.recordPayment).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('Recorded')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Record payment' }))
    await waitFor(() => expect(spies.recordPayment).toHaveBeenCalledTimes(3))
    expect(spies.recordPayment.mock.calls[2]![1]).toMatchObject({ method: 'Cash', amountHalalas: 34_000 })
    expect(spies.recordPayment.mock.calls[2]![2]).toBe(spies.recordPayment.mock.calls[1]![2])
  })

  it('is read-only for a role that cannot take payments', async () => {
    await mount('callcenter')
    expect(screen.queryByRole('button', { name: 'Record payment' })).toBeNull()
  })
})
