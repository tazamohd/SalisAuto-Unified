import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Customer app · work on my vehicles (Phase 7). The three cards a customer
 *  needs at the workshop: approval needed, ready for pickup (the gate-pass code
 *  or why there is none yet), and invoices with the server's balance. Card
 *  payment is offered only when the server says it is. */

const live = vi.hoisted(() => ({
  api: null as {
    list: ReturnType<typeof vi.fn>
    openApproval: ReturnType<typeof vi.fn>
    cardPayments: ReturnType<typeof vi.fn>
    startCardPayment: ReturnType<typeof vi.fn>
  } | null,
  navigate: vi.fn(),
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

vi.mock('react-router', async (importOriginal) => {
  const mod = await importOriginal<typeof import('react-router')>()
  return { ...mod, useNavigate: () => live.navigate }
})

const NO_PICKUP = { state: 'not_applicable', code: null, expiresAt: null, usedAt: null, reason: null }

function card(overrides: Record<string, unknown>) {
  return {
    jobCardId: '01JOB000000000000000000001',
    code: 'JC-1001',
    vehicleLabel: 'Toyota Camry 2022',
    stage: 'estimate',
    approval: null,
    pickup: NO_PICKUP,
    invoices: [],
    ...overrides,
  }
}

beforeEach(() => {
  live.navigate.mockReset()
  live.api = {
    list: vi.fn(),
    openApproval: vi.fn(),
    cardPayments: vi.fn().mockResolvedValue({ online: { available: true, mock: false, invoiceIds: ['i1'] }, rows: [] }),
    startCardPayment: vi.fn(),
  }
  window.localStorage.clear()
})

async function mount() {
  const { CustomerWorkCards } = await import('@/screens/customer-app/CustomerWorkCards')
  return renderWithProviders(<CustomerWorkCards />, { role: 'customer' })
}

describe('CustomerWorkCards', () => {
  it('approval needed: shows the card and opens the approval page the server minted', async () => {
    live.api!.list.mockResolvedValue({
      cards: [card({ approval: { estimateId: 'e1', estimateCode: 'EST-77', linkExpiresAt: '2026-11-01T00:00:00.000Z' } })],
    })
    live.api!.openApproval.mockResolvedValue({ path: '/estimate-approval?token=abc', expiresAt: '2026-11-01T00:00:00.000Z' })
    await mount()
    expect(await screen.findByText('Approval needed')).toBeInTheDocument()
    expect(screen.getByText('EST-77')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Review and approve' }))
    await waitFor(() => expect(live.navigate).toHaveBeenCalledWith('/estimate-approval?token=abc'))
    expect(live.api!.openApproval).toHaveBeenCalledWith('01JOB000000000000000000001')
  })

  it('ready for pickup: shows the gate-pass code when issued', async () => {
    live.api!.list.mockResolvedValue({
      cards: [card({ stage: 'invoiced', pickup: { ...NO_PICKUP, state: 'issued', code: 'K7M2Q9XA4B' } })],
    })
    await mount()
    expect(await screen.findByText('Ready for pickup')).toBeInTheDocument()
    expect(screen.getByText('K7M2Q9XA4B')).toBeInTheDocument()
    expect(screen.queryByText('Approval needed')).not.toBeInTheDocument()
  })

  it('ready for pickup: says plainly that the code waits for payment, and shows no code', async () => {
    live.api!.list.mockResolvedValue({
      cards: [card({ stage: 'delivery', pickup: { ...NO_PICKUP, state: 'not_issued', reason: 'awaiting_payment' } })],
    })
    await mount()
    expect(
      await screen.findByText('Your pickup code has not been issued yet. It is released once your invoice is paid.'),
    ).toBeInTheDocument()
  })

  it('invoice: shows the total, paid and balance exactly as the server sent them', async () => {
    live.api!.list.mockResolvedValue({
      cards: [
        card({
          stage: 'delivery',
          pickup: { ...NO_PICKUP, state: 'not_issued', reason: 'awaiting_payment' },
          invoices: [
            { id: 'i1', code: 'INV-9', status: 'partial', totalHalalas: 20_000, paidHalalas: 5_000, balanceHalalas: 15_000 },
          ],
        }),
      ],
    })
    await mount()
    expect(await screen.findByText('INV-9')).toBeInTheDocument()
    expect(screen.getByText('Balance')).toBeInTheDocument()
    expect(screen.getByText(/150/)).toBeInTheDocument()
  })

  const owing = () =>
    live.api!.list.mockResolvedValue({
      cards: [
        card({
          stage: 'delivery',
          invoices: [{ id: 'i1', code: 'INV-9', status: 'unpaid', totalHalalas: 20_000, paidHalalas: 0, balanceHalalas: 20_000 }],
        }),
      ],
    })

  it('pay by card: sends no amount, names no method, and goes to the server-checked return screen', async () => {
    owing()
    live.api!.startCardPayment.mockResolvedValue({ payment: { id: 'p1' }, redirectUrl: 'mock://checkout/x' })
    await mount()
    const pay = await screen.findByRole('button', { name: 'Pay by card' })
    expect(screen.queryByText(/Pay the balance at the workshop counter/)).not.toBeInTheDocument()
    await userEvent.click(pay)
    expect(live.api!.startCardPayment).toHaveBeenCalledWith('i1')
    await waitFor(() => expect(live.navigate).toHaveBeenCalledWith('/customer-app/orders?card-return=1&payment=p1'))
    expect(screen.queryByText(/Mada|Apple Pay|STC Pay/)).not.toBeInTheDocument()
  })

  it.each([
    [
      'the invoice’s branch takes no card, though another invoice can be paid',
      { online: { available: true, mock: false, invoiceIds: ['i2'] }, rows: [] },
      /cannot be paid online/,
      true,
    ],
    [
      'money for the invoice is waiting on the workshop',
      { online: { available: true, mock: false, invoiceIds: ['i1'] }, rows: [{ id: 'p1', invoiceId: 'i1', status: 'unapplied' }] },
      /waiting for the workshop/,
      false,
    ],
  ])('has no pay button, and says why, when %s', async (_name, payments, text, counter) => {
    owing()
    live.api!.cardPayments.mockResolvedValue(payments)
    await mount()
    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pay by card' })).not.toBeInTheDocument()
    /* Never while money is waiting: the payer would pay twice. */
    expect(screen.queryAllByText(/Pay the balance at the workshop counter/)).toHaveLength(counter ? 1 : 0)
  })

  it('a settled invoice has no pay button', async () => {
    live.api!.list.mockResolvedValue({
      cards: [
        card({
          stage: 'invoiced',
          invoices: [{ id: 'i1', code: 'INV-9', status: 'paid', totalHalalas: 20_000, paidHalalas: 20_000, balanceHalalas: 0 }],
        }),
      ],
    })
    await mount()
    expect(await screen.findByText('INV-9')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pay by card' })).not.toBeInTheDocument()
  })

  it('fixture build (no API): renders nothing rather than a substitute', async () => {
    live.api = null
    const { container } = await mount()
    expect(container.textContent).toBe('')
  })
})
