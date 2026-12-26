import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Payments screen region: card money held unapplied, for staff to act on. */

const live = vi.hoisted(() => ({
  api: null as null | Record<'attention' | 'apply' | 'refundUnapplied' | 'resolveRefund', ReturnType<typeof vi.fn>>,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get cardPaymentsApi() {
      return live.api
    },
  }
})

const held = {
  _id: 'p1',
  invoiceId: 'i1',
  invoiceCode: 'INV-9',
  customerName: 'Ahmed',
  amountHalalas: 20_000,
  capturedHalalas: 19_000,
  currency: 'SAR',
  failureReason: null,
  createdAt: new Date().toISOString(),
  mock: false,
  refund: null,
}

beforeEach(() => {
  live.api = {
    attention: vi.fn().mockResolvedValue({ available: true, payments: [held], refunds: [], unconfirmed: [] }),
    apply: vi.fn().mockResolvedValue({}),
    refundUnapplied: vi.fn().mockResolvedValue({}),
    resolveRefund: vi.fn().mockResolvedValue({ outcome: 'unknown' }),
  }
})

async function mount(role: 'accountant' | 'advisor' = 'accountant') {
  const { UnappliedCardPayments } = await import('@/screens/finance/UnappliedCardPayments')
  return renderWithProviders(<UnappliedCardPayments />, { role })
}

describe('UnappliedCardPayments', () => {
  it('alerts with the count, and applies or refunds only on the second click', async () => {
    await mount()
    expect(await screen.findByRole('alert')).toHaveTextContent('Card payments needing attention: 1')
    await userEvent.click(screen.getByRole('button', { name: 'Apply to invoice' }))
    expect(live.api!.apply).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Confirm: apply to invoice' }))
    await waitFor(() => expect(live.api!.apply).toHaveBeenCalledWith('p1'))
    await userEvent.click(screen.getByRole('button', { name: 'Refund to card' }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirm: refund to card' }))
    await waitFor(() => expect(live.api!.refundUnapplied).toHaveBeenCalledWith('p1', 'unapplied-p1'))
  })

  it('offers only the gateway check while a refund is unconfirmed, and says when it stays unknown', async () => {
    const refund = { _id: 'r1', gatewayPaymentId: 'p1', amountHalalas: 19_000, status: 'processing', creditNote: false, createdAt: held.createdAt }
    live.api!.attention.mockResolvedValue({ available: true, payments: [{ ...held, refund }], refunds: [refund], unconfirmed: [] })
    await mount()
    await userEvent.click(await screen.findByRole('button', { name: 'Check with the gateway' }))
    expect(live.api!.resolveRefund).toHaveBeenCalledWith('r1')
    expect(await screen.findByText(/has not confirmed this refund/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Apply|Refund to card/ })).not.toBeInTheDocument()
  })

  it('offers to book a refund that went back and is not in the books', async () => {
    const refund = { _id: 'r2', gatewayPaymentId: 'p9', amountHalalas: 4_600, status: 'refunded', creditNote: true, createdAt: held.createdAt }
    live.api!.attention.mockResolvedValue({ available: true, payments: [], refunds: [refund], unconfirmed: [] })
    await mount()
    await userEvent.click(await screen.findByRole('button', { name: 'Record in the books' }))
    expect(live.api!.resolveRefund).toHaveBeenCalledWith('r2')
  })

  it('lists a charge whose outcome was never learned, with nothing to press', async () => {
    const charge = { _id: 'u1', invoiceId: 'i2', invoiceCode: 'INV-12', customerName: 'Sara', amountHalalas: 20_000, currency: 'SAR', createdAt: held.createdAt, mock: false }
    live.api!.attention.mockResolvedValue({ available: true, payments: [], refunds: [], unconfirmed: [charge] })
    await mount()
    expect(await screen.findByRole('alert')).toHaveTextContent('Card payments needing attention: 1')
    expect(screen.getByText(/The card may have been charged/)).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
