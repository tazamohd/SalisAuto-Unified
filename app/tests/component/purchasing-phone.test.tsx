import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { repository, type PartsNetworkMemberRow, type PartsNetworkOrderRow, type PurchaseOrderRow } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
import { PurchaseAgentDashboard } from '@/screens/portals/purchase/PurchaseAgentDashboard'
import { PurchaseAgentInventory } from '@/screens/portals/purchase/PurchaseAgentInventory'
import { PurchaseAgentOrders } from '@/screens/portals/purchase/PurchaseAgentOrders'
import { PurchaseAgentQuotations } from '@/screens/portals/purchase/PurchaseAgentQuotations'
import { PurchaseAgentSuppliers } from '@/screens/portals/purchase/PurchaseAgentSuppliers'
import { ProcurementPortal } from '@/screens/network/Procurement'
import { PartsNetworkMembers, PartsSupplyNetwork } from '@/screens/network/parts-network/members'
import { PartsNetworkOrders } from '@/screens/network/parts-network/trading'

/** The purchasing and supplier screens on a phone (390 × 844).
 *
 *  Each screen swaps the desktop page header for the compact phone title
 *  (`MobilePageHeader`: 24/32 type beside a blue-tint icon tile) and shows its
 *  rows as cards rather than a table. The desktop composition is checked once
 *  per screen so the phone branch is shown to be a branch, not a replacement. */

const PHONE = 390

/** The phone title is the 24/32 `h1` of `MobilePageHeader`; the desktop
 *  `PageHeader` title does not truncate. */
function expectPhoneTitle(name: string) {
  const heading = screen.getByRole('heading', { level: 1, name })
  expect(heading).toHaveClass('text-2xl', 'truncate')
}

function seedOrder(patch: Partial<PurchaseOrderRow> & { code: string }) {
  return seedFixtureRows(repository.purchaseOrders, [
    {
      supplierId: null,
      supplierName: 'Al Jazira Auto Parts',
      requisitionId: null,
      status: 'sent',
      amount: 'SAR 1,150',
      subtotalHalalas: 100000,
      taxHalalas: 15000,
      totalHalalas: 115000,
      orderedAt: '2026-08-12',
      expectedAt: null,
      submittedBy: null,
      approvedBy: null,
      ...patch,
    } as PurchaseOrderRow,
  ])[0]
}

describe('PurchaseAgentDashboard on a phone', () => {
  it('uses the phone title and shows recent orders as cards', async () => {
    seedOrder({ code: 'PO-PH-0001' })
    setViewportWidth(PHONE)
    renderWithProviders(<PurchaseAgentDashboard />, { route: '/purchase-agent-dashboard', role: 'procurement' })
    expect(await screen.findByText('PO-PH-0001')).toBeInTheDocument()
    expectPhoneTitle('Purchase Dashboard')
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('keeps the desktop header and table on a wide screen', async () => {
    renderWithProviders(<PurchaseAgentDashboard />, { route: '/purchase-agent-dashboard', role: 'procurement' })
    expect(await screen.findByText('PO-PH-0001')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Purchase Dashboard' })).not.toHaveClass('truncate')
    expect(screen.getByRole('table')).toBeInTheDocument()
  })
})

describe('the other purchase-agent lists on a phone', () => {
  it('PurchaseAgentOrders shows orders as cards under the phone title', async () => {
    seedOrder({ code: 'PO-PH-0002', status: 'receiving' })
    setViewportWidth(PHONE)
    renderWithProviders(<PurchaseAgentOrders />, { route: '/purchase-agent-orders', role: 'procurement' })
    expect(await screen.findByText('PO-PH-0002')).toBeInTheDocument()
    expectPhoneTitle('Orders')
    expect(screen.queryByRole('table')).toBeNull()
  })

  it.each([
    ['PurchaseAgentInventory', PurchaseAgentInventory, 'Inventory Overview'],
    ['PurchaseAgentQuotations', PurchaseAgentQuotations, 'Quotations'],
    ['PurchaseAgentSuppliers', PurchaseAgentSuppliers, 'Supplier Directory'],
  ] as const)('%s uses the compact phone title and no table', async (_name, Screen, title) => {
    setViewportWidth(PHONE)
    renderWithProviders(<Screen />, { role: 'procurement' })
    await screen.findByRole('heading', { level: 1, name: title })
    await waitFor(() => expect(screen.queryByText(/^Loading/)).toBeNull())
    expectPhoneTitle(title)
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('PurchaseAgentQuotations stretches the search box across a phone', async () => {
    setViewportWidth(PHONE)
    renderWithProviders(<PurchaseAgentQuotations />, { role: 'procurement' })
    expect(await screen.findByRole('searchbox', { name: 'Search quotations' })).toHaveClass('w-full')
  })
})

describe('ProcurementPortal on a phone', () => {
  it('uses the phone title and puts its actions full width under it', async () => {
    setViewportWidth(PHONE)
    renderWithProviders(<ProcurementPortal />, { route: '/procurement-portal', role: 'procurement' })
    expect(await screen.findByText('Nothing pending')).toBeInTheDocument()
    expectPhoneTitle('Procurement Portal')
    expect(screen.getByRole('button', { name: /Requisitions/ })).toHaveClass('w-full')
  })
})

function seedMember(patch: Partial<PartsNetworkMemberRow> & { name: string }) {
  return seedFixtureRows(repository.partsNetworkMembers, [
    {
      code: `NWM-PH-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'supplier',
      nameAr: null,
      city: 'Riyadh',
      contactName: null,
      contactPhone: null,
      contactEmail: null,
      supplierId: null,
      status: 'active',
      ratingTenths: null,
      rating: null,
      notes: null,
      ...patch,
    } as PartsNetworkMemberRow,
  ])[0]
}

describe('PartsNetworkMembers on a phone', () => {
  it('shows members as cards with a call link, an edit button and a full-width add action', async () => {
    seedMember({ name: 'Phone Parts Depot', contactPhone: '+966500000001' })
    setViewportWidth(PHONE)
    renderWithProviders(<PartsNetworkMembers />, { route: '/parts-network/members', role: 'owner' })
    expect(await screen.findByText('Phone Parts Depot')).toBeInTheDocument()
    expectPhoneTitle('Network Members')
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByRole('link', { name: '+966500000001' })).toHaveAttribute('href', 'tel:+966500000001')
    expect(screen.getByRole('button', { name: /Add Member/ })).toHaveClass('w-full')
    expect(screen.getAllByRole('button', { name: /Edit/ }).length).toBeGreaterThan(0)
  })
})

describe('PartsSupplyNetwork on a phone', () => {
  it('turns the section tabs into the filter rail and the partners into cards', async () => {
    seedMember({ name: 'Rail Partner Co.' })
    setViewportWidth(PHONE)
    renderWithProviders(<PartsSupplyNetwork />, { route: '/parts-supply-network', role: 'owner' })
    expect(await screen.findByText('Rail Partner Co.')).toBeInTheDocument()
    expectPhoneTitle('Parts Supply Network')
    expect(screen.queryByRole('table')).toBeNull()
    const partners = screen.getByRole('tab', { name: /Network Partners/ })
    expect(partners).toHaveAttribute('aria-selected', 'true')
    await userEvent.setup().click(screen.getByRole('tab', { name: /Shipments/ }))
    expect(screen.getByRole('tab', { name: /Shipments/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByText('Rail Partner Co.')).toBeNull()
  })
})

describe('PartsNetworkOrders on a phone', () => {
  it('shows each order as a card carrying its status moves full width', async () => {
    seedFixtureRows(repository.partsNetworkOrders, [
      {
        code: 'NOR-PH-0001',
        requestId: null,
        quotationId: null,
        memberId: null,
        memberName: 'Phone Order Vendor',
        partName: 'Phone Order Spark Plugs',
        direction: 'outbound',
        qty: 4,
        unitPriceHalalas: 2500,
        totalHalalas: 10000,
        total: '100 SAR',
        status: 'placed',
        trackingRef: 'TRK-PH-1',
        expectedAt: null,
        shippedAt: null,
        receivedAt: null,
        cancelledAt: null,
        notes: null,
      } as PartsNetworkOrderRow,
    ])
    setViewportWidth(PHONE)
    renderWithProviders(<PartsNetworkOrders />, { route: '/parts-network/orders', role: 'procurement' })
    expect(await screen.findByText('NOR-PH-0001')).toBeInTheDocument()
    expectPhoneTitle('Orders')
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByText('TRK-PH-1')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Mark Shipped/ })).toHaveClass('w-full')
    expect(screen.getByRole('button', { name: /Cancel/ })).toHaveClass('w-full')
  })
})
