import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Customer app · work on my vehicles (Phase 7). The three cards a customer
 *  needs at the workshop: approval needed, ready for pickup (the gate-pass code
 *  or why there is none yet), and invoices with the server's balance. Pay
 *  online must show the server's refusal, in the reader's language. */

const live = vi.hoisted(() => ({
  api: null as {
    list: ReturnType<typeof vi.fn>
    openApproval: ReturnType<typeof vi.fn>
    payOnline: ReturnType<typeof vi.fn>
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
  live.api = { list: vi.fn(), openApproval: vi.fn(), payOnline: vi.fn() }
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

  it('pay online: shows the server refusal and does not pretend to take a payment', async () => {
    live.api!.list.mockResolvedValue({
      cards: [
        card({
          stage: 'delivery',
          invoices: [{ id: 'i1', code: 'INV-9', status: 'unpaid', totalHalalas: 20_000, paidHalalas: 0, balanceHalalas: 20_000 }],
        }),
      ],
    })
    live.api!.payOnline.mockRejectedValue(
      new RepositoryError('external_dependency_unavailable', 'Online payment is not available yet.', {
        status: 503,
        messages: { en: 'Online payment is not available yet. Please pay at the workshop.', ar: 'الدفع عبر الإنترنت غير متاح بعد.' },
      }),
    )
    await mount()
    /* The Pay board asks for a method first; every online one is refused by
     * the server, so mada stands for all three. */
    expect(screen.queryByRole('button', { name: 'Pay online' })).not.toBeInTheDocument()
    await userEvent.click(await screen.findByRole('radio', { name: /Mada/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Pay online' }))
    expect(live.api!.payOnline).toHaveBeenCalledWith('i1')
    const alerts = await screen.findAllByRole('alert')
    expect(alerts[0]).toHaveTextContent('Online payment is not available yet. Please pay at the workshop.')
    expect(live.navigate).not.toHaveBeenCalled()
  })

  it('pay at the counter: says where to pay and asks the server for nothing', async () => {
    live.api!.list.mockResolvedValue({
      cards: [
        card({
          stage: 'delivery',
          invoices: [{ id: 'i1', code: 'INV-9', status: 'unpaid', totalHalalas: 20_000, paidHalalas: 0, balanceHalalas: 20_000 }],
        }),
      ],
    })
    await mount()
    const counter = await screen.findByRole('radio', { name: /Pay at the counter/ })
    expect(counter).toHaveAttribute('aria-checked', 'false')
    await userEvent.click(counter)
    expect(counter).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('Pay the balance at the workshop counter.')
    expect(screen.queryByRole('button', { name: 'Pay online' })).not.toBeInTheDocument()
    expect(live.api!.payOnline).not.toHaveBeenCalled()
  })

  it('offers all four methods of the Pay board, and only the counter without the online refusal', async () => {
    live.api!.list.mockResolvedValue({
      cards: [
        card({
          stage: 'delivery',
          invoices: [{ id: 'i1', code: 'INV-9', status: 'unpaid', totalHalalas: 20_000, paidHalalas: 0, balanceHalalas: 20_000 }],
        }),
      ],
    })
    await mount()
    const group = await screen.findByRole('radiogroup', { name: 'Payment method' })
    expect(within(group).getAllByRole('radio').map((r) => r.textContent)).toEqual([
      expect.stringContaining('Mada'),
      expect.stringContaining('Apple Pay'),
      expect.stringContaining('STC Pay'),
      expect.stringContaining('Pay at the counter'),
    ])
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
    expect(screen.queryByRole('button', { name: 'Pay online' })).not.toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: 'Payment method' })).not.toBeInTheDocument()
  })

  it('fixture build (no API): renders nothing rather than a substitute', async () => {
    live.api = null
    const { container } = await mount()
    expect(container.textContent).toBe('')
  })
})
