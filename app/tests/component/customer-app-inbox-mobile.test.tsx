import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { setViewportWidth } from '@/test-setup'
import { CustomerAppNotifications } from '@/screens/customer-app/CustomerAppNotifications'
import { CustomerAppOrders } from '@/screens/customer-app/CustomerAppOrders'
import { renderWithProviders } from '../helpers/render'

/** The customer app's two inbox screens on a phone.
 *
 *  Notifications and Orders are the two lists the customer app carries, and
 *  both are lists before they are anything else: on a phone they have to be
 *  cards the finger can read, not rows that need a wide screen. These tests
 *  drive both at 390px and at 1280px, and assert that the phone keeps every
 *  action the desktop has — mark one read, mark all read, the section
 *  headings, the server's own totals.
 */

const h = vi.hoisted(() => ({
  inbox: {
    list: null as ReturnType<typeof vi.fn> | null,
    markRead: null as ReturnType<typeof vi.fn> | null,
    markAllRead: null as ReturnType<typeof vi.fn> | null,
  },
  work: {
    list: null as ReturnType<typeof vi.fn> | null,
    openApproval: null as ReturnType<typeof vi.fn> | null,
    payOnline: null as ReturnType<typeof vi.fn> | null,
  },
  rows: {
    jobs: [] as Record<string, unknown>[],
    estimates: [] as Record<string, unknown>[],
    invoices: [] as Record<string, unknown>[],
  },
  fail: {} as Record<string, Error>,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const rowsOf = (key: string) =>
    (h.rows as unknown as Record<string, Record<string, unknown>[]>)[key] ?? []

  const collection = (key: string) => ({
    async list() {
      const failure = h.fail[key]
      if (failure) throw failure
      const rows = rowsOf(key)
      return { rows, page: { page: 1, pageSize: rows.length || 1, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = rowsOf(key).find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      return { ...input, _id: 'NEW', _version: 1 }
    },
    async update(id: string, patch: Record<string, unknown>) {
      return { _id: id, ...patch }
    },
    async delete() {},
    async bulkCreate() {
      return []
    },
    async bulkUpdate() {
      return []
    },
    async bulkDelete() {},
  })

  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
    get customerInboxApi() {
      return h.inbox.list ? h.inbox : null
    },
    get customerWorkApi() {
      return h.work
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

const JOB = {
  _id: 'J1',
  id: 'A3F8B2C1',
  cust: 'Ahmed Al-Rashid',
  veh: 'Toyota Camry 2022',
  st: 'in_progress',
  stage: 'repair',
}

const ESTIMATE = {
  _id: 'E1',
  id: 'EST-26-00412',
  veh: 'Toyota Camry 2022',
  status: 'sent',
  totalHalalas: 120_000,
}

const INVOICE = {
  _id: 'I1',
  id: 'INV-26-01877',
  status: 'unpaid',
  totalHalalas: 120_000,
  paidHalalas: 0,
  balanceHalalas: 120_000,
}

beforeEach(() => {
  h.fail = {}
  h.rows.jobs = [{ ...JOB }]
  h.rows.estimates = [{ ...ESTIMATE }]
  h.rows.invoices = [{ ...INVOICE }]
  h.inbox.list = vi.fn().mockResolvedValue({
    notifications: [UNREAD],
    total: 40,
    unread: 7,
    pushDelivery: false,
  })
  h.inbox.markRead = vi.fn().mockResolvedValue({ ...UNREAD, read: true })
  h.inbox.markAllRead = vi.fn().mockResolvedValue({ updated: 7 })
  h.work.list = vi.fn().mockResolvedValue({ cards: [] })
  h.work.openApproval = vi.fn()
  h.work.payOnline = vi.fn()
})

describe('CustomerAppNotifications — phone layout', () => {
  it('gives every notification its own card at 390px, with the server\u2019s counts', async () => {
    setViewportWidth(390)
    renderWithProviders(<CustomerAppNotifications />, { role: 'customer', route: '/customer-app/notifications' })

    expect(await screen.findByRole('heading', { level: 1, name: 'Notifications' })).toBeInTheDocument()
    expect(screen.getByText('Ready for collection')).toBeInTheDocument()
    expect(screen.getByText('Your Camry is ready.')).toBeInTheDocument()
    // The unread chip still marks it as new.
    expect(screen.getByText('New')).toBeInTheDocument()
    // The counts are the server\u2019s, not a count of the row on screen.
    expect(screen.getByText('7')).toBeInTheDocument()
    expect(screen.getByText('40')).toBeInTheDocument()
  })

  it('marks one read and then all read from the phone', async () => {
    const user = userEvent.setup()
    setViewportWidth(390)
    renderWithProviders(<CustomerAppNotifications />, { role: 'customer', route: '/customer-app/notifications' })

    await user.click(await screen.findByText('Ready for collection'))
    await waitFor(() => expect(h.inbox.markRead).toHaveBeenCalledWith(UNREAD.id))

    await user.click(screen.getByRole('button', { name: 'Mark all read' }))
    await waitFor(() => expect(h.inbox.markAllRead).toHaveBeenCalledTimes(1))
  })

  it('says so when the inbox is empty', async () => {
    h.inbox.list = vi.fn().mockResolvedValue({ notifications: [], total: 0, unread: 0, pushDelivery: false })
    setViewportWidth(390)
    renderWithProviders(<CustomerAppNotifications />, { role: 'customer', route: '/customer-app/notifications' })

    expect(await screen.findByText('No notifications yet')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mark all read' })).not.toBeInTheDocument()
  })

  it('reports a failed inbox with a way back', async () => {
    h.inbox.list = vi.fn().mockRejectedValue(new Error('inbox down'))
    setViewportWidth(390)
    renderWithProviders(<CustomerAppNotifications />, { role: 'customer', route: '/customer-app/notifications' })

    expect(await screen.findByText('inbox down')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Retry/ })).toBeInTheDocument()
  })

  it('leaves the wide composition to the desktop', async () => {
    setViewportWidth(1280)
    renderWithProviders(<CustomerAppNotifications />, { role: 'customer', route: '/customer-app/notifications' })

    expect(await screen.findByText('Ready for collection')).toBeInTheDocument()
    // The desktop heading is a sub-heading; the phone\u2019s is the page title.
    expect(screen.getByRole('heading', { level: 2, name: 'Notifications' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
  })
})

describe('CustomerAppOrders — phone layout', () => {
  it('gives every job, estimate and invoice its own card at 390px', async () => {
    setViewportWidth(390)
    renderWithProviders(<CustomerAppOrders />, { role: 'customer', route: '/customer-app/orders' })

    expect(await screen.findByRole('heading', { level: 1, name: /My Orders/ })).toBeInTheDocument()
    // The three sections are still there.
    expect(screen.getByText('Service jobs')).toBeInTheDocument()
    expect(screen.getByText('Estimates')).toBeInTheDocument()
    expect(screen.getByText('Invoices')).toBeInTheDocument()
    // Each record carries its money as a labelled line.
    expect(screen.getAllByText('Total')).toHaveLength(2)
    expect(screen.getByText('Balance')).toBeInTheDocument()
    // The identifiers are still on screen.
    expect(screen.getByText('A3F8B2C1')).toBeInTheDocument()
    expect(screen.getByText('EST-26-00412')).toBeInTheDocument()
    expect(screen.getByText('INV-26-01877')).toBeInTheDocument()
  })

  it('opens the service tracking of the job it taps', async () => {
    const user = userEvent.setup()
    setViewportWidth(390)
    renderWithProviders(
      <Routes>
        <Route path="/customer-app/orders" element={<CustomerAppOrders />} />
        <Route path="/customer-app/service-tracking" element={<div>the tracking screen</div>} />
      </Routes>,
      { role: 'customer', route: '/customer-app/orders' },
    )

    await user.click(await screen.findByText('Toyota Camry 2022'))
    expect(await screen.findByText('the tracking screen')).toBeInTheDocument()
  })

  it('says so when there is nothing ordered yet', async () => {
    h.rows.jobs = []
    h.rows.estimates = []
    h.rows.invoices = []
    setViewportWidth(390)
    renderWithProviders(<CustomerAppOrders />, { role: 'customer', route: '/customer-app/orders' })

    expect(await screen.findByText('No orders yet')).toBeInTheDocument()
    expect(screen.queryByText('Total')).not.toBeInTheDocument()
  })

  it('reports a failed collection with a way back', async () => {
    h.fail.jobs = new Error('jobs down')
    setViewportWidth(390)
    renderWithProviders(<CustomerAppOrders />, { role: 'customer', route: '/customer-app/orders' })

    expect(await screen.findByText('jobs down')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Retry/ })).toBeInTheDocument()
  })

  it('leaves the wide composition to the desktop', async () => {
    setViewportWidth(1280)
    renderWithProviders(<CustomerAppOrders />, { role: 'customer', route: '/customer-app/orders' })

    expect(await screen.findByText('A3F8B2C1')).toBeInTheDocument()
    expect(screen.getByText('Service jobs')).toBeInTheDocument()
    // The wide row carries the money in a sub-line, not as a labelled line.
    expect(screen.queryByText('Balance')).not.toBeInTheDocument()
    expect(screen.queryByText('Total')).not.toBeInTheDocument()
  })
})
