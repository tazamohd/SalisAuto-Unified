import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
import { SupplierPortal } from '@/screens/portals/SupplierPortal'
import { SupplierPortalOrders } from '@/screens/portals/SupplierPortalOrders'

/** The supplier's portal on a phone.
 *
 *  The orders page is a different composition on a phone: the state filter
 *  becomes the shell's filter rail, the orders become cards instead of a
 *  table, and «Export» moves from beside the title into the action bar at
 *  the foot of the screen. The home page already had a phone layout; this
 *  proves it holds the same data. */

const h = vi.hoisted(() => ({
  state: {
    purchaseOrders: [] as Record<string, unknown>[],
    suppliers: [] as Record<string, unknown>[],
    error: null as unknown,
  },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const { state } = h
  const rowsOf = (key: string) =>
    (state as unknown as Record<string, Record<string, unknown>[]>)[key] ?? []

  const collection = (key: string) => ({
    async list() {
      if (state.error) throw state.error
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
    async update() {
      return {}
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
  }
})

const ORDER = {
  _id: 'po-1',
  id: 'PO-2026-0041',
  workshop: 'Al-Salam Workshop',
  items: 'Brake pads, oil filter',
  total: 1840,
  status: 'pending',
  date: '12 Nov 2026',
}
const DELIVERED = {
  _id: 'po-2',
  id: 'PO-2026-0039',
  workshop: 'Al-Salam Workshop',
  items: 'Spark plugs',
  total: 320,
  status: 'delivered',
  date: '04 Nov 2026',
}
const SUPPLIER = { _id: 'sup-1', name: 'Al-Watania Parts', rating: 4.6, totalRevenue: 240000 }

beforeEach(() => {
  h.state.purchaseOrders = [{ ...ORDER }, { ...DELIVERED }]
  h.state.suppliers = [{ ...SUPPLIER }]
  h.state.error = null
})

describe('SupplierPortalOrders — the phone composition', () => {
  it('replaces the table with cards, the filter row with a rail, and moves «Export» to the action bar', async () => {
    renderWithProviders(<SupplierPortalOrders />, {
      role: 'supplier',
      route: '/supplier-portal/orders',
    })
    await screen.findByText('PO-2026-0041')

    act(() => setViewportWidth(390))

    // The table is gone; the orders are cards.
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByText('PO-2026-0041')).toBeInTheDocument()
    expect(screen.getAllByText('Al-Salam Workshop').length).toBeGreaterThan(0)
    // The states are the shell's filter rail.
    expect(screen.getByRole('tablist')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'All' })).toHaveAttribute('aria-selected', 'true')
    // The one action the page has is pinned to the foot of the screen.
    const exportButton = screen.getByRole('button', { name: /Export/ })
    expect(exportButton.closest('.fixed')).not.toBeNull()
  })

  it('filters the orders on a phone, by state and by the search box', async () => {
    const user = userEvent.setup()
    renderWithProviders(<SupplierPortalOrders />, {
      role: 'supplier',
      route: '/supplier-portal/orders',
    })
    await screen.findByText('PO-2026-0041')

    act(() => setViewportWidth(390))

    await user.click(screen.getByRole('tab', { name: 'delivered' }))
    expect(screen.queryByText('PO-2026-0041')).not.toBeInTheDocument()
    expect(screen.getByText('PO-2026-0039')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'All' }))
    await user.type(screen.getByLabelText('Search orders'), 'brake')
    expect(screen.queryByText('PO-2026-0039')).not.toBeInTheDocument()
    expect(screen.getByText('PO-2026-0041')).toBeInTheDocument()
  })

  it('keeps the wide table on a desktop', async () => {
    renderWithProviders(<SupplierPortalOrders />, {
      role: 'supplier',
      route: '/supplier-portal/orders',
    })
    await screen.findByText('PO-2026-0041')

    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    const exportButton = screen.getByRole('button', { name: /Export/ })
    expect(exportButton.closest('.fixed')).toBeNull()
  })

  it('keeps the empty state', async () => {
    h.state.purchaseOrders = []
    renderWithProviders(<SupplierPortalOrders />, {
      role: 'supplier',
      route: '/supplier-portal/orders',
    })
    act(() => setViewportWidth(390))
    expect(await screen.findByText('No orders found')).toBeInTheDocument()
  })
})

describe('SupplierPortal — the phone layout it already had', () => {
  it('holds the same figures in two columns on a phone, four on a desktop', async () => {
    const { container } = renderWithProviders(<SupplierPortal />, {
      role: 'supplier',
      route: '/supplier-portal',
    })
    await screen.findByText('PO-2026-0041')

    const stats = container.querySelector('dl')
    expect(stats?.className).toContain('grid-cols-4')

    act(() => setViewportWidth(390))
    expect(container.querySelector('dl')?.className).toContain('grid-cols-2')
    // The same figures either way.
    expect(screen.getByText('4.6')).toBeInTheDocument()
    expect(screen.getAllByText('Active Orders').length).toBeGreaterThan(0)
  })
})
