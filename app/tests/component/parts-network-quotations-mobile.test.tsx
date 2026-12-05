import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { PartsNetworkQuotations } from '@/screens/network/PartsNetwork'
import { repository, type Collection, type PartsNetworkQuotationRow, type PartsNetworkRequestRow } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** The phone composition of the Quotations screen (`PartsQuotes.Mobile`):
 *  title block, request picker and reply count, the compact quote cards, and an
 *  action bar carrying the chosen quote's order total. jsdom has no viewport,
 *  so the phone branch is selected by pinning `useIsMobile`; the four-quadrant
 *  e2e (`e2e/quadrants/PartsQuotes.spec.ts`) proves the real layout. */
vi.mock('@/lib/useMediaQuery', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/useMediaQuery')>()),
  useIsMobile: () => true,
}))

/** One row through the test-only arrange path: the generic write refuses in
 *  the fixture build (D1), and seeding shapes the row as the server would. */
function seedOne<TRow>(collection: Collection<TRow>, row: unknown): TRow {
  return seedFixtureRows(collection, [row as TRow])[0]!
}

describe('PartsNetworkQuotations — phone', () => {
  it('draws the title block, the cards and the order total in the action bar', async () => {
    const request = (seedOne(repository.partsNetworkRequests, {
      code: 'NRQ-PHONE1',
      direction: 'outgoing',
      memberId: null,
      memberName: null,
      partSku: null,
      partNumber: null,
      partName: 'Phone Board Pads',
      qty: 3,
      urgency: 'normal',
      vehicleInfo: null,
      jobCode: null,
      neededBy: null,
      status: 'quoted',
      quotationCount: 1,
      quotedAt: null,
      orderedAt: null,
      closedAt: null,
      notes: null,
    } as Partial<PartsNetworkRequestRow>)) as PartsNetworkRequestRow & { _id: string }
    seedOne(repository.partsNetworkQuotations, {
      code: 'NQT-PHONE1',
      requestId: request._id,
      memberId: null,
      memberName: 'Phone Board Vendor',
      unitPriceHalalas: 4250,
      unitPrice: '42.50 SAR',
      qtyAvailable: 5,
      leadTimeDays: 0,
      condition: 'new',
      warrantyMonths: 6,
      status: 'pending',
      acceptedAt: null,
      rejectedAt: null,
      notes: null,
    } as Partial<PartsNetworkQuotationRow>)

    renderWithProviders(<PartsNetworkQuotations />, { role: 'procurement' })

    await screen.findAllByText('Phone Board Vendor')
    /* The page's title block: the one h1, with the request under it. The way
     * back is the shell app bar's, so the screen draws no back link of its
     * own and no second navy header. */
    const header = screen.getByRole('banner')
    expect(within(header).getByRole('heading', { level: 1, name: /Supplier quotes/ })).toBeInTheDocument()
    expect(within(header).getByText('Phone Board Pads × 3')).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.queryByRole('link', { name: 'Back' })).toBeNull()

    const radios = within(screen.getByRole('radiogroup')).getAllByRole('radio')
    expect(radios).toHaveLength(1)
    expect(radios[0]).toBeChecked()
    expect(screen.getByText('Same day')).toBeInTheDocument()
    expect(screen.getByText(/Warranty 6 months/)).toBeInTheDocument()
    expect(screen.getByText(/Available/)).toHaveTextContent('Available 5')
    expect(screen.queryByText('Short of request')).toBeNull()

    /* 3 × 42.50 — the figure the accept route will compute for the order —
     * appears on the card and again beside the action bar's label. */
    expect(screen.getByText('Order total')).toBeInTheDocument()
    expect(screen.getAllByText('127.50 SAR')).toHaveLength(2)
    /* No sort rail on the phone board. */
    expect(screen.queryByRole('tablist')).toBeNull()
  })

  it('flags a quote that cannot cover the requested quantity', async () => {
    const request = (seedOne(repository.partsNetworkRequests, {
      code: 'NRQ-PHONE2',
      direction: 'outgoing',
      memberId: null,
      memberName: null,
      partSku: null,
      partNumber: null,
      partName: 'Phone Short Rotors',
      qty: 4,
      urgency: 'normal',
      vehicleInfo: null,
      jobCode: null,
      neededBy: null,
      status: 'quoted',
      quotationCount: 1,
      quotedAt: null,
      orderedAt: null,
      closedAt: null,
      notes: null,
    } as Partial<PartsNetworkRequestRow>)) as PartsNetworkRequestRow & { _id: string }
    seedOne(repository.partsNetworkQuotations, {
      code: 'NQT-PHONE2',
      requestId: request._id,
      memberId: null,
      memberName: 'Phone Short Vendor',
      unitPriceHalalas: 10000,
      unitPrice: '100.00 SAR',
      qtyAvailable: 2,
      leadTimeDays: 1,
      condition: 'new',
      warrantyMonths: null,
      status: 'pending',
      acceptedAt: null,
      rejectedAt: null,
      notes: null,
    } as Partial<PartsNetworkQuotationRow>)

    renderWithProviders(<PartsNetworkQuotations />, { role: 'procurement', route: '/parts-network/quotations?request=NRQ-PHONE2' })

    await screen.findAllByText('Phone Short Vendor')
    /* 2 on hand against 4 requested: the accept route would refuse this
     * order, so the phone card says so before the user picks it. */
    expect(screen.getByText(/Available/)).toHaveTextContent('Available 2')
    expect(screen.getByText('Short of request')).toBeInTheDocument()
  })

  it('lists every request line on the phone card, tagging short and unquoted lines', async () => {
    const request = (seedOne(repository.partsNetworkRequests, {
      code: 'NRQ-PHONE3',
      direction: 'outgoing',
      memberId: null,
      memberName: null,
      urgency: 'normal',
      vehicleInfo: null,
      jobCode: null,
      neededBy: null,
      status: 'quoted',
      quotationCount: 1,
      quotedAt: null,
      orderedAt: null,
      closedAt: null,
      notes: null,
      lines: [
        { partName: 'Phone Lines Pads', qty: 2 },
        { partName: 'Phone Lines Shims', qty: 4 },
        { partName: 'Phone Lines Grease', qty: 1 },
      ] as PartsNetworkRequestRow['lines'],
    } as Partial<PartsNetworkRequestRow>)) as PartsNetworkRequestRow & { _id: string }
    const [pads, shims] = request.lines.map((l) => l.id)
    seedOne(repository.partsNetworkQuotations, {
      code: 'NQT-PHONE3',
      requestId: request._id,
      memberId: null,
      memberName: 'Phone Lines Vendor',
      leadTimeDays: 2,
      condition: 'new',
      warrantyMonths: null,
      status: 'pending',
      acceptedAt: null,
      rejectedAt: null,
      notes: null,
      lines: [
        { requestLineId: pads, unitPriceHalalas: 5000, qtyAvailable: 2 },
        { requestLineId: shims, unitPriceHalalas: 1000, qtyAvailable: 3 },
      ],
    } as Partial<PartsNetworkQuotationRow>)

    renderWithProviders(<PartsNetworkQuotations />, { role: 'procurement', route: '/parts-network/quotations?request=NRQ-PHONE3' })

    await screen.findAllByText('Phone Lines Vendor')
    const lineOf = (part: string) => screen.getByText(part).parentElement!
    expect(within(lineOf('Phone Lines Pads')).queryByText(/Short of request|Not quoted/)).toBeNull()
    expect(within(lineOf('Phone Lines Shims')).getByText('Short of request')).toBeInTheDocument()
    expect(within(lineOf('Phone Lines Grease')).getByText('Not quoted')).toBeInTheDocument()
    /* 2 × 50 + 3 × 10: on the card and beside the action bar's label. */
    expect(screen.getAllByText('130.00 SAR')).toHaveLength(2)
  })
})
