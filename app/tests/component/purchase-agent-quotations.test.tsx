import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PurchaseAgentQuotations } from '@/screens/portals/purchase/PurchaseAgentQuotations'
import {
  repository,
  seedFixtureRows,
  type PartsNetworkQuotationRow,
  type PartsNetworkRequestRow,
} from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Quotations (BLK-013). Previously an honest GAP state (BLK-004 bucket C)
 *  on the belief that `partsNetworkQuotations` had no live collection
 *  behind it — the same collection `PartsNetwork.tsx`'s
 *  `PartsNetworkQuotations` already reads, and a `procurement` principal
 *  already holds full access to the `network` module. This screen reads it
 *  too, read-only, linking each quote back to its request. */

function seedRequest(patch: Partial<PartsNetworkRequestRow> & { partName: string }) {
  return seedFixtureRows(repository.partsNetworkRequests, [
    {
      code: `NRQ-${Math.random().toString(36).slice(2, 8)}`,
      direction: 'outgoing',
      memberId: null,
      memberName: null,
      partSku: null,
      partNumber: null,
      qty: 1,
      urgency: 'normal',
      vehicleInfo: null,
      jobCode: null,
      neededBy: null,
      status: 'open',
      quotationCount: 0,
      quotedAt: null,
      orderedAt: null,
      closedAt: null,
      notes: null,
      ...patch,
    } as PartsNetworkRequestRow,
  ])[0]
}

function seedQuotation(
  patch: Partial<PartsNetworkQuotationRow> & { memberName: string; requestId: string },
) {
  return seedFixtureRows(repository.partsNetworkQuotations, [
    {
      code: `NQT-${Math.random().toString(36).slice(2, 8)}`,
      memberId: null,
      unitPriceHalalas: 8500,
      unitPrice: 'SAR 85',
      qtyAvailable: 10,
      leadTimeDays: 2,
      condition: 'new',
      warrantyMonths: null,
      status: 'pending',
      acceptedAt: null,
      rejectedAt: null,
      notes: null,
      ...patch,
    } as PartsNetworkQuotationRow,
  ])[0]
}

describe('PurchaseAgentQuotations (fixture build)', () => {
  it('lists a real quotation linked to its real request', async () => {
    const request = await seedRequest({ partName: 'Timing Belt Kit' })
    const requestId = (request as { id?: string; _id?: string }).id ?? (request as { _id?: string })._id
    if (!requestId) throw new Error('expected the seeded request to carry an id')
    await seedQuotation({ memberName: 'Al-Rashid Auto Parts', requestId, unitPrice: '210 SAR' })

    renderWithProviders(<PurchaseAgentQuotations />, { role: 'procurement' })

    await waitFor(() => {
      expect(screen.getByText('Al-Rashid Auto Parts')).toBeInTheDocument()
    })
    expect(screen.getByText('Timing Belt Kit')).toBeInTheDocument()
    expect(screen.getByText('210 SAR')).toBeInTheDocument()
  })

  it('filters by search term', async () => {
    const request = await seedRequest({ partName: 'Radiator Fan Assembly' })
    const requestId = (request as { id?: string; _id?: string }).id ?? (request as { _id?: string })._id
    if (!requestId) throw new Error('expected the seeded request to carry an id')
    await seedQuotation({ memberName: 'Gulf Parts Trading', requestId })

    const user = userEvent.setup()
    renderWithProviders(<PurchaseAgentQuotations />, { role: 'procurement' })
    await waitFor(() => {
      expect(screen.getByText('Gulf Parts Trading')).toBeInTheDocument()
    })

    await user.type(screen.getByPlaceholderText('Search quotations...'), 'zzz-no-such-quotation')
    expect(await screen.findByText('No quotations yet')).toBeInTheDocument()
  })
})
