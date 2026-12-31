import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { CustomerAppNotifications } from '@/screens/customer-app/CustomerAppNotifications'

/** Customer app · Notifications (BLK-013, pack AH1). The customer's own inbox
 *  (`customer_notifications`), not the staff feed. Counts are the server's; no
 *  push delivery is claimed. */

const live = vi.hoisted(() => ({
  api: null as {
    list: ReturnType<typeof vi.fn>
    markRead: ReturnType<typeof vi.fn>
    markAllRead: ReturnType<typeof vi.fn>
  } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get customerInboxApi() {
      return live.api
    },
  }
})

const UNREAD = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FAV',
  category: 'service',
  title: 'Ready for collection',
  body: 'Your Camry is ready.',
  link: null,
  read: false,
  readAt: null,
  createdAt: '2026-09-20T09:00:00.000Z',
}

beforeEach(() => {
  live.api = null
})

async function mount() {
  const { CustomerAppNotifications } = await import('@/screens/customer-app/CustomerAppNotifications')
  return renderWithProviders(<CustomerAppNotifications />, { role: 'customer' })
}

describe('CustomerAppNotifications', () => {
  it('fixture build: names the endpoint and invents no notification', async () => {
    await mount()
    expect(screen.getByText('customer-app/notifications')).toBeInTheDocument()
    expect(screen.queryByText('New')).not.toBeInTheDocument()
  })

  it('empty inbox', async () => {
    live.api = {
      list: vi.fn().mockResolvedValue({ notifications: [], total: 0, unread: 0, pushDelivery: false }),
      markRead: vi.fn(),
      markAllRead: vi.fn(),
    }
    await mount()
    expect(await screen.findByText('No notifications yet')).toBeInTheDocument()
    expect(screen.getByText(/Push alerts to your phone are not set up yet/)).toBeInTheDocument()
  })

  it('shows the server\'s counts, not a count of the rows on screen, and marks one read', async () => {
    const markRead = vi.fn().mockResolvedValue({ ...UNREAD, read: true })
    live.api = {
      /* One row on screen, but the server counts 7 unread of 40. */
      list: vi.fn().mockResolvedValue({ notifications: [UNREAD], total: 40, unread: 7, pushDelivery: false }),
      markRead,
      markAllRead: vi.fn(),
    }
    await mount()
    expect(await screen.findByText('Ready for collection')).toBeInTheDocument()
    expect(screen.getByText('7')).toBeInTheDocument()
    expect(screen.getByText('40')).toBeInTheDocument()
    await userEvent.click(screen.getByText('Ready for collection'))
    await waitFor(() => expect(markRead).toHaveBeenCalledWith(UNREAD.id))
  })

  it('a notice about a page of the app opens that page, read or not', async () => {
    const markRead = vi.fn().mockResolvedValue({})
    const ask = { ...UNREAD, title: 'How was your visit?', link: '/customer-app/orders' }
    live.api = {
      list: vi.fn().mockResolvedValue({
        notifications: [ask, { ...ask, id: '01ARZ3NDEKTSV4RRFFQ69G5FAW', title: 'Read already', read: true }],
        total: 2, unread: 1, pushDelivery: false,
      }),
      markRead,
      markAllRead: vi.fn(),
    }
    renderWithProviders(
      <Routes>
        <Route path="/" element={<CustomerAppNotifications />} />
        <Route path="/customer-app/orders" element={<p>Invoices page</p>} />
      </Routes>,
      { role: 'customer' },
    )
    expect(await screen.findByRole('button', { name: /Read already/ })).toBeInTheDocument()
    await userEvent.click(screen.getByText('How was your visit?'))
    expect(await screen.findByText('Invoices page')).toBeInTheDocument()
    expect(markRead).toHaveBeenCalledWith(UNREAD.id)
  })

  it('opens the fleet portal from a statement sent to the fleet’s manager', async () => {
    live.api = {
      list: vi.fn().mockResolvedValue({
        notifications: [{ ...UNREAD, title: 'Your fleet’s statement', link: '/fleet-portal' }],
        total: 1, unread: 1, pushDelivery: false,
      }),
      markRead: vi.fn().mockResolvedValue({}),
      markAllRead: vi.fn(),
    }
    renderWithProviders(
      <Routes>
        <Route path="/" element={<CustomerAppNotifications />} />
        <Route path="/fleet-portal" element={<p>Fleet page</p>} />
      </Routes>,
      { role: 'customer' },
    )
    await userEvent.click(await screen.findByText('Your fleet’s statement'))
    expect(await screen.findByText('Fleet page')).toBeInTheDocument()
  })

  it('marks all read', async () => {
    const markAllRead = vi.fn().mockResolvedValue({ updated: 1 })
    live.api = {
      list: vi.fn().mockResolvedValue({ notifications: [UNREAD], total: 1, unread: 1, pushDelivery: false }),
      markRead: vi.fn(),
      markAllRead,
    }
    await mount()
    await userEvent.click(await screen.findByText('Mark all read'))
    await waitFor(() => expect(markAllRead).toHaveBeenCalledTimes(1))
  })

  it('error state', async () => {
    live.api = { list: vi.fn().mockRejectedValue(new Error('inbox down')), markRead: vi.fn(), markAllRead: vi.fn() }
    await mount()
    expect(await screen.findByText('inbox down')).toBeInTheDocument()
  })
})

describe('the bell in the customer app header', () => {
  async function shell(role: 'customer' | 'manager' = 'customer') {
    const { CustomerAppShell } = await import('@/components/shell/CustomerAppShell')
    return renderWithProviders(<CustomerAppShell>content</CustomerAppShell>, { role })
  }

  it('says how many are new', async () => {
    live.api = { list: vi.fn().mockResolvedValue({ notifications: [UNREAD], unread: 1, total: 1 }), markRead: vi.fn(), markAllRead: vi.fn() }
    const { container } = await shell()
    expect(await screen.findByRole('link', { name: 'Notifications, 1 new' })).toHaveAttribute('href', '/customer-app/notifications')
    expect(container.querySelector('header .bg-salis-orange')).not.toBeNull()
  })

  it('has no dot when nothing is new', async () => {
    live.api = { list: vi.fn().mockResolvedValue({ notifications: [], unread: 0, total: 0 }), markRead: vi.fn(), markAllRead: vi.fn() }
    const { container } = await shell()
    await waitFor(() => expect(live.api!.list).toHaveBeenCalled())
    expect(screen.getByRole('link', { name: 'Notifications' })).toBeInTheDocument()
    expect(container.querySelector('header .bg-salis-orange')).toBeNull()
  })

  it('never asks for a staff member’s inbox', async () => {
    live.api = { list: vi.fn(), markRead: vi.fn(), markAllRead: vi.fn() }
    await shell('manager')
    expect(live.api.list).not.toHaveBeenCalled()
  })
})
