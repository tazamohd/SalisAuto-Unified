import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Customer app · Wallet (BLK-013, pack AH1). Saved payment methods as the
 *  provider's opaque token reference (`GET /customer-app/wallet`). The cases
 *  that matter: no balance is shown without store credit (not even a zero), no card-number
 *  field exists, a method's brand/last four appear only when the tokeniser
 *  reported them, and the unconfigured tokeniser is named with its settings. */

const live = vi.hoisted(() => ({
  api: null as {
    overview: ReturnType<typeof vi.fn>
    attach: ReturnType<typeof vi.fn>
    remove: ReturnType<typeof vi.fn>
  } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get customerWalletApi() {
      return live.api
    },
  }
})

const TOKENISER_UNCONFIGURED = {
  id: 'payments',
  configured: false,
  requires: ['PAYMENT_TOKENISER_URL', 'PAYMENT_TOKENISER_KEY'],
  state: 'unconfigured',
  dependency: 'card tokenisation provider',
  transport: 'unconfigured',
}

function overview(methods: unknown[], tokeniser = TOKENISER_UNCONFIGURED) {
  return { methods, tokeniser, balanceTracked: false, credit: null }
}

const VISA = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FAV',
  provider: 'testpay',
  brand: 'visa',
  last4: '4242',
  label: 'Personal card',
  status: 'active',
  mock: false,
  createdAt: '2026-09-20T09:00:00.000Z',
}

beforeEach(() => {
  live.api = null
})

async function mount() {
  const { CustomerAppWallet } = await import('@/screens/customer-app/CustomerAppWallet')
  return renderWithProviders(<CustomerAppWallet />, { role: 'customer' })
}

describe('CustomerAppWallet', () => {
  it('shows the store credit and its history when the customer has some', async () => {
    live.api = {
      overview: vi.fn().mockResolvedValue({
        ...overview([]),
        balanceTracked: true,
        credit: {
          enabled: true,
          status: 'active',
          balanceHalalas: 12_500,
          movements: [
            { id: '01JX0000000000000000000021', kind: 'refund_credit', amountHalalas: 12_500, balanceAfterHalalas: 12_500, documentCode: 'CN-0004', createdAt: '2026-12-20T09:00:00.000Z' },
          ],
        },
      }),
      attach: vi.fn(),
      remove: vi.fn(),
    }
    await mount()
    expect(await screen.findByText('Refund kept as credit')).toBeInTheDocument()
    expect(screen.getAllByText(/125\.00/).length).toBe(2)
    expect(screen.queryByText(/No wallet balance is shown/)).not.toBeInTheDocument()
  })

  it.each([
    [{ enabled: false, balanceHalalas: 12_500 }, 'It cannot be used on an invoice at the moment. Ask the workshop to pay it out.'],
    [{ enabled: true, balanceHalalas: 0 }, 'You have no credit left at this workshop.'],
  ])('does not tell the customer to use credit they cannot use (%o)', async (facts, advice) => {
    live.api = {
      overview: vi.fn().mockResolvedValue({ ...overview([]), balanceTracked: true, credit: { status: 'active', movements: [], ...facts } }),
      attach: vi.fn(),
      remove: vi.fn(),
    }
    await mount()
    expect(await screen.findByText(advice)).toBeInTheDocument()
  })

  it('fixture build: names the endpoint it needs and shows no balance', async () => {
    const { container } = await mount()
    expect(screen.getByText('customer-app/wallet')).toBeInTheDocument()
    expect(screen.getByText(/No wallet balance is shown/)).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/(?<![\d,.])0(\.\d\d)?\s*SAR/)
  })

  it('loading, then the empty state with the unconfigured tokeniser named', async () => {
    live.api = { overview: vi.fn().mockResolvedValue(overview([])), attach: vi.fn(), remove: vi.fn() }
    await mount()
    expect(await screen.findByText('No saved payment methods')).toBeInTheDocument()
    expect(screen.getByText('PAYMENT_TOKENISER_URL, PAYMENT_TOKENISER_KEY')).toBeInTheDocument()
    /* No mock button when the transport is unconfigured, and no card field anywhere. */
    expect(screen.queryByText('Save a test method (mock)')).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('lists a saved method with the brand and last four the tokeniser reported', async () => {
    live.api = { overview: vi.fn().mockResolvedValue(overview([VISA])), attach: vi.fn(), remove: vi.fn() }
    await mount()
    expect(await screen.findByText('Personal card')).toBeInTheDocument()
    expect(screen.getByText(/VISA ···· 4242/)).toBeInTheDocument()
  })

  it('says the details were not reported rather than inventing a card', async () => {
    live.api = {
      overview: vi.fn().mockResolvedValue(overview([{ ...VISA, brand: null, last4: null, label: null, mock: true }])),
      attach: vi.fn(),
      remove: vi.fn(),
    }
    const { container } = await mount()
    expect(await screen.findByText('Card details not reported by the provider')).toBeInTheDocument()
    expect(screen.getByText('Mock')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/····\s*\d{4}/)
  })

  it('mock transport: saves a test method with a digit-free session token', async () => {
    const attach = vi.fn().mockResolvedValue({ ...VISA, mock: true })
    live.api = {
      overview: vi.fn().mockResolvedValue(overview([], { ...TOKENISER_UNCONFIGURED, transport: 'mock' })),
      attach,
      remove: vi.fn(),
    }
    await mount()
    await userEvent.click(await screen.findByText('Save a test method (mock)'))
    await waitFor(() => expect(attach).toHaveBeenCalledTimes(1))
    const { sessionToken } = attach.mock.calls[0]![0] as { sessionToken: string }
    expect(sessionToken).toMatch(/^mock_session_[a-z]+$/)
  })

  it('removes a method', async () => {
    const remove = vi.fn().mockResolvedValue({ ...VISA, status: 'removed', providerDetached: false })
    live.api = { overview: vi.fn().mockResolvedValue(overview([VISA])), attach: vi.fn(), remove }
    await mount()
    await userEvent.click(await screen.findByRole('button', { name: 'Remove payment method' }))
    await waitFor(() => expect(remove).toHaveBeenCalledWith(VISA.id))
    expect(await screen.findByText(/The payment provider could not be told/)).toBeInTheDocument()
  })

  it('error state: a staff session is told the wallet is the customer\'s own', async () => {
    live.api = {
      overview: vi.fn().mockRejectedValue(new RepositoryError('forbidden', 'nope', { status: 403 })),
      attach: vi.fn(),
      remove: vi.fn(),
    }
    await mount()
    expect(await screen.findByText('This is only visible to the customer account it belongs to.')).toBeInTheDocument()
  })
})
