import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Restaurant management · the branch configuration panel.
 *
 *  The operator turns capabilities on and off, and the panel shows what the
 *  server derived from them. The derived panels must come from the server,
 *  never from a calculation drawn here, and the money is Canadian cents. */

const live = vi.hoisted(() => ({
  api: null as {
    getProfile: ReturnType<typeof vi.fn>
    createBranch: ReturnType<typeof vi.fn>
    setCapability: ReturnType<typeof vi.fn>
    getOrderFlow: ReturnType<typeof vi.fn>
  } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get restaurantApi() {
      return live.api
    },
  }
})

function baseDerived(overrides: Record<string, unknown> = {}) {
  return {
    archetype: 'two_person_pizza_shop',
    channels: ['pickup', 'dine_in'],
    kitchens: 1,
    tables: 6,
    staff: [{ role: 'cashier', station: 'counter', device: 'Till 1' }],
    stations: [{ station: 'kitchen_one', ticket: 'K1 ticket', printer: 'Kitchen printer', items: 'Pizza, Salads' }],
    sessions: ['client', 'kitchen'],
    payments: ['cash', 'debit'],
    tipMode: 'fixed_value',
    tipValue: 500,
    promotions: [],
    ...overrides,
  }
}

function profile(overrides: Record<string, unknown> = {}) {
  return {
    branchId: 'br_1',
    name: 'Kensington Pizza',
    province: 'ON',
    templateId: 'pizza_two_staff',
    source: 'template',
    capabilities: ['channel_pickup', 'channel_dine_in', 'kitchen_one', 'station_cashier'],
    derived: baseDerived(),
    ...overrides,
  }
}

beforeEach(() => {
  live.api = {
    getProfile: vi.fn(),
    createBranch: vi.fn(),
    setCapability: vi.fn(),
    getOrderFlow: vi.fn(),
  }
  live.api.getOrderFlow.mockResolvedValue({ steps: [], tickets: [] })
})

async function mount() {
  const { RestaurantBranchPanel } = await import('@/screens/restaurant-app/RestaurantBranchPanel')
  return renderWithProviders(
    <RestaurantBranchPanel restaurantId="rest_1" branchId="br_1" />,
    { role: 'customer' },
  )
}

describe('RestaurantBranchPanel', () => {
  it('shows the branch the server sent, with the archetype it derived', async () => {
    live.api.getProfile.mockResolvedValue(profile())
    await mount()
    expect(await screen.findByText('Kensington Pizza')).toBeInTheDocument()
    expect(screen.getByText('ON')).toBeInTheDocument()
    expect(screen.getByText('two_person_pizza_shop')).toBeInTheDocument()
  })

  it('turning a capability on calls the server and replaces the derived panels', async () => {
    live.api.getProfile.mockResolvedValue(profile())
    live.api.setCapability.mockResolvedValue(
      profile({
        capabilities: ['channel_pickup', 'channel_dine_in', 'kitchen_one', 'station_cashier', 'station_waiter'],
        derived: baseDerived({
          staff: [
            { role: 'cashier', station: 'counter', device: 'Till 1' },
            { role: 'waiter', station: 'dining room', device: 'Handheld' },
          ],
        }),
      }),
    )
    await mount()
    const chip = await screen.findByRole('button', { name: 'Waiter station' })
    expect(chip).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(chip)
    await waitFor(() => expect(live.api.setCapability).toHaveBeenCalledWith('br_1', 'station_waiter', true))
    expect(await screen.findByRole('button', { name: 'Waiter station' })).toHaveAttribute('aria-pressed', 'true')
    const staffing = screen.getByRole('table', { name: 'Staffing' })
    expect(within(staffing).getByText('waiter')).toBeInTheDocument()
    expect(within(staffing).getByText('Handheld')).toBeInTheDocument()
  })

  it('a refused capability puts the chip back and shows the error', async () => {
    live.api.getProfile.mockResolvedValue(profile())
    live.api.setCapability.mockRejectedValue(
      new RepositoryError('conflict', 'The server refused the change.', {
        status: 409,
        messages: {
          en: 'The server refused the change.',
          ar: 'رفض الخادم التغيير.',
        },
      }),
    )
    await mount()
    const chip = await screen.findByRole('button', { name: 'Waiter station' })
    await userEvent.click(chip)
    expect(await screen.findByText('The server refused the change.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Waiter station' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('shows the loading state while the profile is on its way', async () => {
    live.api.getProfile.mockReturnValue(new Promise(() => {}))
    await mount()
    expect(await screen.findByText('Loading...')).toBeInTheDocument()
  })

  it('shows the error state when the profile cannot be loaded', async () => {
    live.api.getProfile.mockRejectedValue(
      new RepositoryError('not_found', 'Branch not found.', {
        status: 404,
        messages: { en: 'Branch not found.', ar: 'لم يتم العثور على الفرع.' },
      }),
    )
    await mount()
    expect(await screen.findByText('Branch not found.')).toBeInTheDocument()
  })

  it('shows the empty state when the branch takes no orders', async () => {
    live.api.getProfile.mockResolvedValue(profile({ derived: baseDerived({ channels: [] }) }))
    await mount()
    expect(await screen.findByText('No order channels yet')).toBeInTheDocument()
  })

  it('shows the tip as Canadian money', async () => {
    live.api.getProfile.mockResolvedValue(profile())
    await mount()
    expect(await screen.findByText(/\$5\.00/)).toBeInTheDocument()
  })

  it('starts the branch from a template the operator picked', async () => {
    live.api.getProfile.mockResolvedValue(profile())
    live.api.createBranch.mockResolvedValue({ branchId: 'br_2' })
    await mount()
    await userEvent.selectOptions(screen.getByRole('combobox'), 'ghost_kitchen')
    await waitFor(() =>
      expect(live.api.createBranch).toHaveBeenCalledWith({
        restaurantId: 'rest_1',
        name: 'Restaurant branch',
        province: 'ON',
        templateId: 'ghost_kitchen',
      }),
    )
  })

  it('starts the branch from scratch with no capabilities', async () => {
    live.api.getProfile.mockResolvedValue(profile())
    live.api.createBranch.mockResolvedValue({ branchId: 'br_2' })
    await mount()
    await userEvent.click(screen.getByRole('radio', { name: 'Scratch' }))
    await waitFor(() =>
      expect(live.api.createBranch).toHaveBeenCalledWith({
        restaurantId: 'rest_1',
        name: 'Restaurant branch',
        province: 'ON',
        capabilities: [],
      }),
    )
  })

  it('shows the order flow and the tickets the server routed', async () => {
    live.api.getProfile.mockResolvedValue(profile())
    live.api.getOrderFlow.mockResolvedValue({
      steps: [
        { key: 'intake', label: 'Order intake', actor: 'cashier', detail: 'The order is taken at the counter.' },
        { key: 'payment', label: 'Payment and tip', actor: 'cashier', detail: 'The customer pays and tips.' },
      ],
      tickets: [{ station: 'grill', printer: 'Grill printer', items: 'Steak' }],
    })
    await mount()
    expect(await screen.findByText('Order intake')).toBeInTheDocument()
    expect(screen.getByText('The customer pays and tips.')).toBeInTheDocument()
    expect(screen.getByText(/Grill printer/)).toBeInTheDocument()
  })

  it('fixture build (no API): renders nothing rather than a substitute', async () => {
    live.api = null
    const { container } = await mount()
    expect(container.textContent).toBe('')
  })
})
