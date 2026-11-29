import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { repository, seedFixtureRows, type PurchaseOrderRow } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'
import { PurchaseAgentDashboard } from '@/screens/portals/purchase/PurchaseAgentDashboard'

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
