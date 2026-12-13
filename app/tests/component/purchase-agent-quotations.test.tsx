import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PurchaseAgentQuotations } from '@/screens/portals/purchase/PurchaseAgentQuotations'
import { repository, type PartsNetworkQuotationRow, type PartsNetworkRequestRow } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { PartsMarketplace } from '@/screens/parts/PartsMarketplace'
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

/* A quotation may price only some lines of a several-line request (migration
 * 0155). Its price and availability are then that line's, so the part named
 * beside them must be that line's part — not the request header's line 1. */
async function threeLineRequest(prefix: string) {
  return seedRequest({
    partName: 'ignored',
    lines: [
      { partName: `${prefix} Rotors`, qty: 4 },
      { partName: `${prefix} Clips`, qty: 2 },
      { partName: `${prefix} Sensor`, qty: 1 },
    ] as PartsNetworkRequestRow['lines'],
  })
}

const priced = (lines: [string, number, number][]) =>
  lines.map(([requestLineId, unitPriceHalalas, qtyAvailable]) => ({ requestLineId, unitPriceHalalas, qtyAvailable })) as PartsNetworkQuotationRow['lines']

describe('a quotation pricing some lines of a several-line request', () => {
  it('PurchaseAgentQuotations names the one later line it prices, and summarises several', async () => {
    const request = await threeLineRequest('Agent Later')
    const [rotors, clips, sensor] = request.lines.map((l) => l.id) as [string, string, string]
    await seedQuotation({ memberName: 'Clips Only Vendor', requestId: request._id, lines: priced([[clips, 2_500, 2]]) })
    await seedQuotation({
      memberName: 'Two Lines Vendor',
      requestId: request._id,
      lines: priced([[sensor, 30_000, 1], [rotors, 12_000, 4]]),
    })

    renderWithProviders(<PurchaseAgentQuotations />, { role: 'procurement' })

    const single = (await screen.findByText('Clips Only Vendor')).closest('tr')!
    expect(within(single).getByText('Agent Later Clips · 1 of 3 lines priced')).toBeInTheDocument()
    expect(within(single).queryByText(/Agent Later Rotors/)).toBeNull()
    expect(within(single).getByText('25 SAR')).toBeInTheDocument()

    /* Ordered by request line, whatever order the quote listed them in. */
    const several = screen.getByText('Two Lines Vendor').closest('tr')!
    expect(within(several).getByText('Agent Later Rotors +1 more · 2 of 3 lines priced')).toBeInTheDocument()
  })

  it('PartsMarketplace names the one later line an offer prices', async () => {
    const request = await threeLineRequest('Market Later')
    const sensor = request.lines[2]!.id
    await seedQuotation({ memberName: 'Sensor Only Vendor', requestId: request._id, lines: priced([[sensor, 30_000, 1]]) })

    renderWithProviders(<PartsMarketplace />, { role: 'procurement' })

    const row = (await screen.findByText('Sensor Only Vendor')).closest('tr')!
    expect(within(row).getByText('Market Later Sensor · 1 of 3 lines priced')).toBeInTheDocument()
    expect(within(row).queryByText(/Market Later Rotors/)).toBeNull()
  })

  it('names a quote that prices every line by its first part and the rest', async () => {
    const request = await threeLineRequest('Agent Whole')
    const [rotors, clips, sensor] = request.lines.map((l) => l.id) as [string, string, string]
    await seedQuotation({
      memberName: 'Every Line Vendor',
      requestId: request._id,
      lines: priced([[rotors, 12_000, 4], [clips, 2_500, 2], [sensor, 30_000, 1]]),
    })

    renderWithProviders(<PurchaseAgentQuotations />, { role: 'procurement' })

    const row = (await screen.findByText('Every Line Vendor')).closest('tr')!
    expect(within(row).getByText('Agent Whole Rotors +2 more')).toBeInTheDocument()
  })
})
