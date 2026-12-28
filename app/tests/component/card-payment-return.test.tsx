import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Back from the card gateway: the screen says what the server says, whatever
 *  the address claims. */

const live = vi.hoisted(() => ({
  api: null as null | Record<'cardPayments' | 'confirmCardPayment' | 'cancelCardPayment' | 'startCardPayment', ReturnType<typeof vi.fn>>,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get customerWorkApi() {
      return live.api
    },
  }
})

const payment = (status: string, extra: Record<string, unknown> = {}) => ({
  id: 'p1',
  invoiceId: 'i1',
  invoiceCode: 'INV-9',
  status,
  amountHalalas: 20_000,
  currency: 'SAR',
  redirectUrl: null,
  receiptCode: null,
  capturedAt: null,
  createdAt: new Date().toISOString(),
  mock: false,
  ...extra,
})

beforeEach(() => {
  window.localStorage.clear()
  live.api = {
    cardPayments: vi.fn().mockResolvedValue({ online: { available: true, mock: false, invoiceIds: ['i1'] }, rows: [payment('initiated')] }),
    confirmCardPayment: vi.fn(),
    cancelCardPayment: vi.fn(),
    startCardPayment: vi.fn(),
  }
})

async function mount(route = '/customer-app/orders?card-return=1') {
  const { CardPaymentReturn } = await import('@/screens/customer-app/CardPaymentReturn')
  return renderWithProviders(<CardPaymentReturn />, { role: 'customer', route })
}

describe('CardPaymentReturn', () => {
  it('ignores a gateway address claiming success and shows the server answer', async () => {
    live.api!.confirmCardPayment.mockResolvedValue({ payment: payment('failed') })
    await mount('/customer-app/orders?card-return=1&status=paid&id=gateway-thing')
    expect(await screen.findByText('Payment failed')).toBeInTheDocument()
    /* A bare return finds the customer's own newest payment. */
    expect(live.api!.confirmCardPayment).toHaveBeenCalledWith('p1')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('shows the receipt once paid and offers no second payment', async () => {
    live.api!.confirmCardPayment.mockResolvedValue({ payment: payment('paid', { receiptCode: 'RCP-2026-0001' }) })
    await mount('/customer-app/orders?card-return=1&payment=p1')
    expect(await screen.findByText('Payment received')).toBeInTheDocument()
    expect(screen.getByText('RCP-2026-0001')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Try again|Cancel/ })).not.toBeInTheDocument()
  })

  it('cancels a pending payment through the server', async () => {
    live.api!.confirmCardPayment.mockResolvedValue({ payment: payment('initiated') })
    live.api!.cancelCardPayment.mockResolvedValue({ payment: payment('cancelled') })
    await mount('/customer-app/orders?card-return=1&payment=p1')
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel this payment' }))
    expect(await screen.findByText('Payment cancelled')).toBeInTheDocument()
  })
})
