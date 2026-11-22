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

/* Both screens read the supplier's own overview (`GET /portal/supplier/overview`),
 * so the mock is the portal client, not the staff collections. */
const live = vi.hoisted(() => ({
  overview: null as unknown,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    portalApi: { supplierOverview: async () => live.overview },
  }
})

const SUPPLIER = { id: 's1', code: 'SUP-0001', name: 'Al Jazira Auto Parts', nameAr: null, status: 'active' }
const OPEN = { id: 'p1', code: 'PO-0001', status: 'receiving', totalHalalas: 681950, orderedAt: '2026-08-12T10:00:00.000Z', expectedAt: '2026-08-20T00:00:00.000Z', lines: 2, qty: 100, receivedQty: 40 }
const RECEIVED = { id: 'p2', code: 'PO-0002', status: 'received', totalHalalas: 115000, orderedAt: '2026-07-01T10:00:00.000Z', expectedAt: null, lines: 1, qty: 10, receivedQty: 10 }

const overview = (purchaseOrders: unknown[]) => ({
  supplier: SUPPLIER,
  purchaseOrders,
  ordersByStatus: [],
  openRequests: [],
  quotations: [],
})

beforeEach(() => {
  live.overview = overview([{ ...OPEN }, { ...RECEIVED }])
})

describe('SupplierPortalOrders — the phone composition', () => {
  it('replaces the table with cards, the filter row with a rail, and moves «Export» to the action bar', async () => {
    renderWithProviders(<SupplierPortalOrders />, {
      role: 'supplier',
      route: '/supplier-portal/orders',
    })
    await screen.findByText('PO-0001')

    act(() => setViewportWidth(390))

    // The table is gone; the orders are cards.
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByText('PO-0001')).toBeInTheDocument()
    expect(screen.getAllByText('40 / 100').length).toBeGreaterThan(0)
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
    await screen.findByText('PO-0001')

    act(() => setViewportWidth(390))

    await user.click(screen.getByRole('tab', { name: 'received' }))
    expect(screen.queryByText('PO-0001')).not.toBeInTheDocument()
    expect(screen.getByText('PO-0002')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'All' }))
    await user.type(screen.getByLabelText('Search orders'), '0001')
    expect(screen.queryByText('PO-0002')).not.toBeInTheDocument()
    expect(screen.getByText('PO-0001')).toBeInTheDocument()
  })

  it('keeps the wide table on a desktop', async () => {
    renderWithProviders(<SupplierPortalOrders />, {
      role: 'supplier',
      route: '/supplier-portal/orders',
    })
    await screen.findByText('PO-0001')

    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    const exportButton = screen.getByRole('button', { name: /Export/ })
    expect(exportButton.closest('.fixed')).toBeNull()
  })

  it('keeps the empty state', async () => {
    live.overview = overview([])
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
    await screen.findByText('Welcome, Al Jazira Auto Parts')

    const stats = container.querySelector('dl')
    expect(stats?.className).toContain('grid-cols-4')

    act(() => setViewportWidth(390))
    expect(container.querySelector('dl')?.className).toContain('grid-cols-2')
    // The same figures either way.
    expect(screen.getAllByText('6,819.50 SAR').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Open orders').length).toBeGreaterThan(0)
  })
})
