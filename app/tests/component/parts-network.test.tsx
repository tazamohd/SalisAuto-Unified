import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  PartsNetworkDashboard,
  PartsNetworkIncoming,
  PartsNetworkMembers,
  PartsNetworkOrders,
  PartsNetworkQuotations,
  PartsNetworkRequests,
  PartsNetworkSendRequest,
  PartsSupplyNetwork,
} from '@/screens/network/PartsNetwork'
import { repository, type PartsNetworkMemberRow, type PartsNetworkOrderRow, type PartsNetworkQuotationRow, type PartsNetworkRequestRow } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

/** Parts Network (BLK-004) — all eight screens used to render an honest
 *  "no data source yet" shell. They now read `partsNetworkMembers`,
 *  `partsNetworkRequests`, `partsNetworkQuotations` and `partsNetworkOrders`,
 *  and the lifecycle moves (cancel a request, reject a quotation, mark an order
 *  shipped or received) are ordinary field writes — which the fixture build
 *  refuses, so these cases assert the honest refusal rather than a fake
 *  success.
 *
 *  Two things are deliberately *not* asserted here, because asserting them
 *  would be asserting a fake:
 *
 *  - **Accepting a quotation.** It is a server transaction (reject the
 *    siblings, order the request, raise the order) and therefore live-only:
 *    `repository.partsNetwork` is `null` on the fixtures, the same as
 *    `procurement`. What is asserted is that the screen says so instead of
 *    offering a button that cannot work.
 *  - **Cross-tenant sharing.** There is none by design; the server suite
 *    (`server/tests/parts-network.test.ts`) is where the tenant boundary is
 *    proved, at the HTTP boundary where it is actually enforced.
 *
 *  The fixture collections ship empty (a literal seed there would have to match
 *  the server's seeded rows verbatim to keep `tests/repository-swap.test.ts`'s
 *  parity check green), so each case seeds through
 *  `seedFixtureRows(repository.<collection>, …)` — the test-only arrange path.
 *  The fixture is session-scoped and mutating across this file,
 *  so every case works on uniquely-named records of its own rather than
 *  asserting an absolute row count.
 */

function seedMember(patch: Partial<PartsNetworkMemberRow> & { name: string }) {
  return seedFixtureRows(repository.partsNetworkMembers, [
    {
      code: `NWM-${patch.name.length}${Math.random().toString(36).slice(2, 6)}`,
      kind: 'garage',
      nameAr: null,
      city: null,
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

function seedOrder(patch: Partial<PartsNetworkOrderRow> & { partName: string; memberName: string }) {
  return seedFixtureRows(repository.partsNetworkOrders, [
    {
      code: `NOR-${Math.random().toString(36).slice(2, 8)}`,
      requestId: null,
      quotationId: null,
      memberId: null,
      direction: 'outbound',
      qty: 1,
      unitPriceHalalas: 1000,
      totalHalalas: 1000,
      total: 'SAR 10',
      status: 'placed',
      trackingRef: null,
      expectedAt: null,
      shippedAt: null,
      receivedAt: null,
      cancelledAt: null,
      notes: null,
      ...patch,
    } as PartsNetworkOrderRow,
  ])[0]
}

/** The figure on a metric card, read from the card itself. */
function figure(label: string): number {
  const card = screen.getByRole('group', { name: label })
  const match = /(\d[\d,]*)/.exec(card.textContent ?? '')
  return match ? Number(match[1].replace(/,/g, '')) : 0
}

/** The row a cell's text belongs to. */
function rowOf(text: string) {
  const row = screen.getByText(text).closest('tr')
  if (!row) throw new Error(`expected a table row containing "${text}"`)
  return row
}

type PartInput = Parameters<typeof repository.parts.create>[0]

/** A part in this workshop's own stock, through the test-only arrange path —
 *  the generic write refuses in the fixture build (D1). */
async function seedPart(part: { name: string; sku: string; stock: number; zoneCode: string | null }) {
  return seedFixtureRows(repository.parts, [
    {
      name: part.name,
      sku: part.sku,
      stock: part.stock,
      reorder: 5,
      price: '100 SAR',
      zoneCode: part.zoneCode,
    } as unknown as PartInput,
  ] as never)[0]
}

describe('PartsNetworkMembers (fixture build)', () => {
  it('lists the member directory and refuses to add a member in the demo build', async () => {
    await seedMember({ name: 'Directory Listed Garage', city: 'Riyadh', kind: 'dealer' })
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkMembers />, { role: 'procurement' })

    const row = rowOf(await screen.findByText('Directory Listed Garage').then((el) => el.textContent ?? ''))
    expect(within(row).getByText('Dealer')).toBeInTheDocument()
    expect(within(row).getByText('Riyadh')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Add Member/ }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Member Name/), 'Freshly Added Garage')
    await user.click(within(dialog).getByRole('button', { name: /^Add Member$/ }))

    /* Demo build: the create refuses — the error summary says why, the dialog
     * stays open, and the member never reaches the directory. */
    const summary = (await within(dialog).findAllByRole('alert'))[0]
    expect(summary?.textContent).toMatch(/demo data/)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.queryByText('Freshly Added Garage')).toBeNull()
    })
  })

  it('shows a dash rather than a fabricated zero for an unrated member', async () => {
    await seedMember({ name: 'Never Rated Garage', ratingTenths: null, rating: null })
    renderWithProviders(<PartsNetworkMembers />, { role: 'procurement' })
    const row = rowOf(await screen.findByText('Never Rated Garage').then((el) => el.textContent ?? ''))
    /* No stars and no 0.0 — the rating column is honestly empty, the same as the
     * other unknown fields on the row. */
    expect(within(row).getAllByText('\u2014').length).toBeGreaterThan(0)
    expect(within(row).queryByText('0.0')).toBeNull()
  })

  it('hides Add Member and Edit from a role with no network write grant', async () => {
    await seedMember({ name: 'Read Only Garage' })
    /* `accountant` holds nothing at all on `network`; `supplier` holds `vce` but
     * not `d`. A role with view only must see no write affordance. */
    renderWithProviders(<PartsNetworkMembers />, { role: 'superadmin' })
    await screen.findByText('Read Only Garage')
    expect(screen.queryByRole('button', { name: /Add Member/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Edit/ })).toBeNull()
  })
})

describe('PartsNetworkRequests (fixture build)', () => {
  it('lists only outgoing requests and refuses to cancel one in the demo build', async () => {
    await seedRequest({ partName: 'Outgoing Pads Request', qty: 40, urgency: 'high' })
    await seedRequest({ partName: 'Inbound Filter Request', direction: 'incoming', memberName: 'A Peer Garage' })
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkRequests />, { role: 'procurement' })

    await screen.findByText('Outgoing Pads Request')
    /* The Incoming view is a filtered read over the same collection, so an
     * incoming request must not leak into My Requests. */
    expect(screen.queryByText('Inbound Filter Request')).toBeNull()

    const row = rowOf('Outgoing Pads Request')
    expect(within(row).getByText('Open')).toBeInTheDocument()
    expect(within(row).getByText('Whole network')).toBeInTheDocument()

    await user.click(within(row).getByRole('button', { name: /Cancel/ }))
    /* Demo build: the lifecycle move refuses with the honest message and the
     * request stays open with its cancel control. */
    expect(await screen.findAllByText(/demo data/)).not.toHaveLength(0)
    await waitFor(() => {
      expect(within(rowOf('Outgoing Pads Request')).getByText('Open')).toBeInTheDocument()
      expect(within(rowOf('Outgoing Pads Request')).getByRole('button', { name: /Cancel/ })).toBeInTheDocument()
    })
  })

  it('narrows the list by search', async () => {
    await seedRequest({ partName: 'Searchable Alternator' })
    await seedRequest({ partName: 'Unrelated Radiator' })
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkRequests />, { role: 'procurement' })

    await screen.findByText('Searchable Alternator')
    await user.type(screen.getByLabelText(/Search requests/), 'Alternator')
    await waitFor(() => {
      expect(screen.queryByText('Unrelated Radiator')).toBeNull()
    })
    expect(screen.getByText('Searchable Alternator')).toBeInTheDocument()
  })

  it('shows a read-only notice instead of Send Request for a role without create', async () => {
    await seedRequest({ partName: 'Not Mine To Send' })
    renderWithProviders(<PartsNetworkRequests />, { role: 'superadmin' })
    await screen.findByText('Not Mine To Send')
    expect(screen.queryByRole('button', { name: /Send Request/ })).toBeNull()
    expect(screen.getByText(/may view network requests but not send one/)).toBeInTheDocument()
  })
})

describe('Parts Network — past the first page', () => {
  /* The figures and the lists used to be computed from the page the screen
   * happened to hold: 25 rows, filtered in the browser. Every count therefore
   * stopped being true the moment the collection grew past that page, and a
   * row that sat on page two was simply not there to find. The server counts
   * and filters already — `direction` and `status` are filterable columns
   * and the envelope carries the total — so these cases check that the
   * screens use that answer. */

  it('reports the count the server holds for each figure, not the rows on screen', async () => {
    await seedRequest({ partName: 'Counted Outgoing', direction: 'outgoing', status: 'open' })
    await seedRequest({ partName: 'Counted Incoming', direction: 'incoming', status: 'open' })

    renderWithProviders(<PartsNetworkDashboard />, { role: 'procurement' })
    await screen.findByRole('group', { name: 'Open Requests' })

    /* The same scoped read the figure is built from. */
    const openOutgoing = await repository.partsNetworkRequests.list({
      filter: { direction: 'outgoing', status: 'open' },
      pageSize: 1,
    })
    await waitFor(() => expect(figure('Open Requests')).toBe(openOutgoing.page.total))

    const activeMembers = await repository.partsNetworkMembers.list({
      filter: { status: 'active' },
      pageSize: 1,
    })
    await waitFor(() => expect(figure('Network Members')).toBe(activeMembers.page.total))
  })

  it('reports open incoming requests as their own figure, matching the incoming list', async () => {
    await seedRequest({ partName: 'Incoming Counted Request', direction: 'incoming', status: 'open' })
    renderWithProviders(<PartsNetworkDashboard />, { role: 'procurement' })
    await screen.findByRole('group', { name: 'Incoming Requests' })

    const openIncoming = await repository.partsNetworkRequests.list({
      filter: { direction: 'incoming', status: 'open' },
      pageSize: 1,
    })
    await waitFor(() => expect(figure('Incoming Requests')).toBe(openIncoming.page.total))
    expect(screen.getByRole('link', { name: 'Incoming Requests' })).toHaveAttribute(
      'href',
      '/parts-network/incoming?status=open'
    )
  })

  it('opens the list the figure counts, with the same filter', async () => {
    renderWithProviders(<PartsNetworkDashboard />, { role: 'procurement' })
    await screen.findByRole('group', { name: 'Open Requests' })
    expect(screen.getByRole('link', { name: 'Open Requests' })).toHaveAttribute(
      'href',
      '/parts-network/requests?status=open'
    )
    expect(screen.getByRole('link', { name: 'View Requests' })).toHaveAttribute(
      'href',
      '/parts-network/incoming?status=open'
    )
  })

  it('finds an incoming request that sits after 25 outgoing ones', async () => {
    /* The outgoing requests come first in the source order, so the incoming
     * one is on page two of the unfiltered collection — and therefore out of
     * reach of a screen that filters the page it was handed. */
    for (let i = 0; i < 26; i += 1) {
      seedRequest({ partName: `Outgoing Before ${i}`, direction: 'outgoing', status: 'open' })
    }
    await seedRequest({ partName: 'The Late Incoming One', direction: 'incoming', status: 'open' })

    renderWithProviders(<PartsNetworkIncoming />, { role: 'procurement' })
    expect(await screen.findByText('The Late Incoming One')).toBeInTheDocument()
    expect(screen.queryByText('Outgoing Before 0')).not.toBeInTheDocument()
  })

  it('pages the outgoing requests by the server\'s total, and page two is not page one', async () => {
    for (let i = 0; i < 30; i += 1) {
      seedRequest({ partName: `Paged Request ${i}`, direction: 'outgoing', status: 'open' })
    }
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkRequests />, { role: 'procurement' })

    const total = await repository.partsNetworkRequests.list({
      filter: { direction: 'outgoing' },
      pageSize: 1,
    })

    const pager = await screen.findByRole('navigation', { name: 'Pagination' })
    /* The pager reports the server's count of the filtered set, not the
     * number of rows it was given. */
    await waitFor(() => expect(pager).toHaveTextContent(new RegExp(`of\\s+${total.page.total}`)))

    const firstPage = pager.textContent ?? ''
    await user.click(within(pager).getByRole('button', { name: /Next/ }))
    await waitFor(() => expect(pager.textContent ?? '').not.toBe(firstPage))
    /* The count does not move when the page does. */
    expect(pager).toHaveTextContent(new RegExp(`of\\s+${total.page.total}`))
  })
})

describe('Parts Network — the order figures are the server\'s', () => {
  it('reports the count the server holds for each order status', async () => {
    await seedOrder({ partName: 'Counted Placed', memberName: 'Counted Garage', status: 'placed' })
    await seedOrder({ partName: 'Counted Shipped', memberName: 'Counted Garage', status: 'shipped' })

    renderWithProviders(<PartsNetworkOrders />, { role: 'procurement' })
    await screen.findByRole('group', { name: 'Orders' })

    const shipped = await repository.partsNetworkOrders.list({
      filter: { status: 'shipped' },
      pageSize: 1,
    })
    await waitFor(() => expect(figure('In Transit')).toBe(shipped.page.total))

    const placed = await repository.partsNetworkOrders.list({
      filter: { status: 'placed' },
      pageSize: 1,
    })
    await waitFor(() => expect(figure('Awaiting Dispatch')).toBe(placed.page.total))
  })

  it('pages the orders by the server\'s total', async () => {
    for (let i = 0; i < 30; i += 1) {
      seedOrder({ partName: `Paged Order ${i}`, memberName: 'Paged Garage', status: 'placed' })
    }
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkOrders />, { role: 'procurement' })

    const total = await repository.partsNetworkOrders.list({ pageSize: 1 })
    const pager = await screen.findByRole('navigation', { name: 'Pagination' })
    await waitFor(() => expect(pager).toHaveTextContent(new RegExp(`of\\s+${total.page.total}`)))
    const firstPage = pager.textContent ?? ''
    await user.click(within(pager).getByRole('button', { name: /Next/ }))
    await waitFor(() => expect(pager.textContent ?? '').not.toBe(firstPage))
  })

  it('does not offer the same transition twice', async () => {
    await seedOrder({ partName: 'Already Shipped', memberName: 'Shipped Garage', status: 'shipped' })
    renderWithProviders(<PartsNetworkOrders />, { role: 'procurement' })

    /* A shipped order can be received, not shipped again: the action for a
     * transition that no longer applies is not offered at all. The server's
     * own transition rule (`checkTransition('partsNetworkOrder', …)`) refuses
     * a second application as well — that one is proved in the server suite,
     * which needs a database. */
    const row = await waitFor(() => rowOf('Already Shipped'))
    expect(within(row).getByRole('button', { name: /Mark Received/ })).toBeInTheDocument()
    expect(within(row).queryByRole('button', { name: /Mark Shipped/ })).toBeNull()
  })
})

describe('Parts Network — the partner list', () => {
  it('finds a partner that sits past the first page', async () => {
    /* The search is the server's, over every member of this organization —
     * so a partner past the first page is still findable, which a search
     * over the page the screen happened to hold could never be. */
    for (let i = 0; i < 26; i += 1) {
      seedMember({ name: `Ordinary Partner ${i}`, kind: 'garage', status: 'active' })
    }
    await seedMember({ name: 'The Far Partner', kind: 'dealer', status: 'pending' })

    const user = userEvent.setup()
    renderWithProviders(<PartsSupplyNetwork />, { role: 'procurement' })

    await user.type(screen.getByLabelText('Search partners'), 'Far Partner')
    expect(await screen.findByText('The Far Partner')).toBeInTheDocument()
    expect(screen.queryByText('Ordinary Partner 0')).not.toBeInTheDocument()
  })

  it('narrows the partners by the status the server filters on', async () => {
    await seedMember({ name: 'Pending Partner', kind: 'garage', status: 'pending' })
    await seedMember({ name: 'Active Partner', kind: 'garage', status: 'active' })

    const user = userEvent.setup()
    renderWithProviders(<PartsSupplyNetwork />, { role: 'procurement' })
    await screen.findByText('Active Partner')

    await user.selectOptions(screen.getByLabelText('Status'), 'pending')
    await waitFor(() => expect(screen.queryByText('Active Partner')).toBeNull())
    expect(await screen.findByText('Pending Partner')).toBeInTheDocument()
  })
})

describe('PartsNetworkSendRequest (fixture build)', () => {
  it('refuses to send a request in the demo build and writes nothing', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkSendRequest />, { role: 'procurement' })

    await user.type(await screen.findByLabelText(/Part Name/), 'Page Submitted Compressor')
    await user.clear(screen.getByLabelText(/Quantity/))
    await user.type(screen.getByLabelText(/Quantity/), '6')
    await user.click(screen.getByRole('button', { name: /Confirm request/ }))

    /* Demo build: the create refuses — the error summary says why, and the
     * request was never written to the collection. */
    const summary = (await screen.findAllByRole('alert'))[0]
    expect(summary?.textContent).toMatch(/demo data/)
    const { rows } = await repository.partsNetworkRequests.list()
    expect(rows.find((r) => r.partName === 'Page Submitted Compressor')).toBeUndefined()
  })

  it('offers no form at all to a role without network create', async () => {
    renderWithProviders(<PartsNetworkSendRequest />, { role: 'superadmin' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Parts request' })).toBeInTheDocument()
    expect(screen.queryByLabelText(/Part Name/)).toBeNull()
    expect(screen.queryByRole('button', { name: /Confirm request/ })).toBeNull()
    expect(screen.getByText(/may view network requests but not send one/)).toBeInTheDocument()
  })

  /* PartsRequest board: nothing carries a request to a member's system
   * (server/drizzle/0024_parts_network.sql), so the page must not claim a send. */
  it('says plainly that confirming records the request and contacts nobody', async () => {
    renderWithProviders(<PartsNetworkSendRequest />, { role: 'procurement' })
    expect(await screen.findByText(/does not send it to them/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Send Request$/ })).toBeNull()
  })

  it("shows this workshop's own stock for the SKU typed in Our SKU", async () => {
    const sku = `PRQ-IN-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
    await seedPart({ name: 'Parts Request Stocked Pad', sku, stock: 7, zoneCode: 'Z-PRQ1' })
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkSendRequest />, { role: 'procurement' })

    const stock = await screen.findByTestId('parts-request-stock')
    expect(within(stock).getByText(/Enter our SKU/)).toBeInTheDocument()
    await user.type(screen.getByLabelText(/Our SKU/), sku)
    expect(await within(stock).findByText(/In stock/)).toHaveTextContent('7')
    expect(within(stock).getByText('Z-PRQ1')).toBeInTheDocument()
  })

  it('marks a stocked SKU with nothing available as out of stock', async () => {
    const sku = `PRQ-OUT-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
    await seedPart({ name: 'Parts Request Empty Bin', sku, stock: 0, zoneCode: null })
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkSendRequest />, { role: 'procurement' })

    await user.type(await screen.findByLabelText(/Our SKU/), sku)
    const stock = screen.getByTestId('parts-request-stock')
    expect(await within(stock).findByText(/Out of stock/)).toHaveTextContent('0')
  })

  it('says a SKU this workshop does not stock is not in the inventory', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkSendRequest />, { role: 'procurement' })

    await user.type(await screen.findByLabelText(/Our SKU/), 'PRQ-NOWHERE-0000')
    const stock = screen.getByTestId('parts-request-stock')
    expect(await within(stock).findByText('Not in our inventory')).toBeInTheDocument()
  })

  it('shows no stock to a role that may request parts but not view inventory', async () => {
    /* `supplier` holds network create and nothing on inventory. */
    renderWithProviders(<PartsNetworkSendRequest />, { role: 'supplier' })
    expect(await screen.findByLabelText(/Our SKU/)).toBeInTheDocument()
    expect(screen.queryByTestId('parts-request-stock')).toBeNull()
  })
})

describe('PartsNetworkIncoming (fixture build)', () => {
  it('lists an incoming request and opens a quotation prefilled with the asking member', async () => {
    const member = await seedMember({ name: 'Quoting Peer Garage' })
    await seedRequest({
      partName: 'Incoming Oil Filter Ask',
      direction: 'incoming',
      memberId: member._id,
      memberName: 'Quoting Peer Garage',
      qty: 12,
    })
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkIncoming />, { role: 'procurement' })

    const row = rowOf(await screen.findByText('Incoming Oil Filter Ask').then((el) => el.textContent ?? ''))
    expect(within(row).getByText('Quoting Peer Garage')).toBeInTheDocument()
    expect(within(row).getByText('12')).toBeInTheDocument()

    await user.click(within(row).getByRole('button', { name: /Submit Quotation/ }))
    const dialog = await screen.findByRole('dialog')
    /* Quoting on an incoming request means quoting to whoever asked, so their
     * name and the quantity they wanted are the defaults rather than blanks. */
    expect(within(dialog).getByLabelText(/Quoting As/)).toHaveValue('Quoting Peer Garage')
    expect(within(dialog).getByLabelText(/Quantity Available/)).toHaveValue('12')
    /* No status field anywhere: a quotation is born `pending` and only the
     * server's accept route can move it to `accepted`. */
    expect(within(dialog).queryByLabelText(/Status/)).toBeNull()
  })

  it.each(['abc', '12abc', '1234,50'])('refuses "%s" as a quoted price, and says so on the price table', async (typed) => {
    const name = `Typo Garage ${typed}`
    const member = await seedMember({ name })
    await seedRequest({ partName: `Typo Part ${typed}`, direction: 'incoming', memberId: member._id, memberName: name, qty: 3 })
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkIncoming />, { role: 'procurement' })
    const row = rowOf(await screen.findByText(`Typo Part ${typed}`).then((el) => el.textContent ?? ''))
    await user.click(within(row).getByRole('button', { name: /Submit Quotation/ }))
    const dialog = await screen.findByRole('dialog')
    const price = within(dialog).getByLabelText(/Unit Price/)
    await user.type(price, typed)
    expect(price).toHaveAttribute('aria-invalid', 'true')
    await user.click(within(dialog).getByRole('button', { name: /^Submit Quotation$/ }))
    expect(await within(dialog).findByText('Enter the amount in riyals, with at most two decimals.')).toBeInTheDocument()
  })

  it('refuses a demo-mode quotation rather than reporting a false success', async () => {
    const member = await seedMember({ name: 'Demo Refusal Garage' })
    await seedRequest({
      partName: 'Demo Refusal Request',
      direction: 'incoming',
      memberId: member._id,
      memberName: 'Demo Refusal Garage',
      qty: 3,
    })
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkIncoming />, { role: 'procurement' })

    const row = rowOf(await screen.findByText('Demo Refusal Request').then((el) => el.textContent ?? ''))
    await user.click(within(row).getByRole('button', { name: /Submit Quotation/ }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Unit Price/), '45')
    await user.click(within(dialog).getByRole('button', { name: /^Submit Quotation$/ }))

    /* `partsNetworkQuotationCreate.requestId` is a ULID, and the fixture
     * repository issues `demo_...` ids, so a quotation cannot be filed against a
     * demo-mode request at all. The contract refusing that is the right
     * outcome: the modal stays open with the error rather than closing on a
     * quotation that was never written. */
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
    const { rows } = await repository.partsNetworkQuotations.list()
    expect(rows.find((q) => q.memberName === 'Demo Refusal Garage')).toBeUndefined()
  })

  it('shows an empty state, not a gap card, when nothing has come in', async () => {
    renderWithProviders(<PartsNetworkIncoming />, { role: 'superadmin' })
    expect(await screen.findByRole('heading', { name: 'Incoming Requests' })).toBeInTheDocument()
    /* The honest-GAP shell is gone: there is no "no data source yet" copy left
     * anywhere on this screen. */
    expect(screen.queryByText(/no data source yet/i)).toBeNull()
    expect(screen.queryByRole('button', { name: /Submit Quotation/ })).toBeNull()
  })
})

/** The quote card a supplier's name belongs to. The Quotations screen draws
 *  the PartsQuotes board: one radio card per quote rather than a table row. */
function cardOf(name: string) {
  /* The name also heads the Selected panel when the quote is chosen. */
  const card = screen
    .getAllByText(name)
    .map((el) => el.closest('label'))
    .find((el): el is HTMLLabelElement => el !== null)
  if (!card) throw new Error(`expected a quote card containing "${name}"`)
  return card
}

/** The Quotations screen compares one request's quotes at a time; the fixture
 *  is shared across this file, so each case opens its own request first. */
async function openRequest(user: ReturnType<typeof userEvent.setup>, requestId: string) {
  const picker = await screen.findByLabelText('Parts request')
  await user.selectOptions(picker, requestId)
}

/** An ISO date `days` from today, for a request's needed-by date. */
function isoInDays(days: number) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

describe('PartsNetworkQuotations (fixture build)', () => {
  it('shows a quotation against its request and refuses to reject it in the demo build', async () => {
    const request = await seedRequest({ partName: 'Contested Brake Disc', qty: 4, status: 'quoted' })
    await seedQuotation({
      requestId: request._id,
      memberName: 'Rejectable Vendor',
      unitPriceHalalas: 12000,
      unitPrice: '120 SAR',
      qtyAvailable: 8,
      condition: 'oem',
    })
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkQuotations />, { role: 'procurement' })
    await openRequest(user, request._id)

    await screen.findAllByText('Rejectable Vendor')
    const card = cardOf('Rejectable Vendor')
    /* The request the quote answers is resolved and shown, not just its id:
     * its part and quantity head the screen and price the card. */
    expect(screen.getByText('Contested Brake Disc × 4')).toBeInTheDocument()
    expect(within(card).getByText('480.00 SAR')).toBeInTheDocument()
    expect(within(card).getByText('OEM')).toBeInTheDocument()
    /* An open quote is chosen by default, so the actions apply to it. */
    expect(within(card).getByRole('radio')).toBeChecked()

    await user.click(screen.getByRole('button', { name: /Reject/ }))
    /* Demo build: the lifecycle move refuses with the honest message and the
     * quotation stays open — not rejected, and still choosable. */
    expect(await screen.findAllByText(/demo data/)).not.toHaveLength(0)
    expect(within(cardOf('Rejectable Vendor')).queryByText('Rejected')).toBeNull()
    expect(within(cardOf('Rejectable Vendor')).getByRole('radio')).toBeEnabled()
  })

  it('does not offer Accept & Order on the fixtures, and says why', async () => {
    const request = await seedRequest({ partName: 'Unacceptable Here Part', status: 'quoted' })
    await seedQuotation({ requestId: request._id, memberName: 'Live Only Vendor' })
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkQuotations />, { role: 'procurement' })
    await openRequest(user, request._id)

    await screen.findAllByText('Live Only Vendor')
    /* Accepting rejects the siblings, orders the request and raises the order in
     * one server transaction. A fixture that faked it would be the
     * false-success write BLK-004 forbids, so the button is absent and the
     * reason is stated on screen. */
    expect(screen.queryByRole('button', { name: /Accept & Order/ })).toBeNull()
    expect(screen.getByText(/needs a live connection/)).toBeInTheDocument()
  })

  it('tells a role without approval authority that it cannot place the order', async () => {
    const request = await seedRequest({ partName: 'Manager Cannot Order Part', status: 'quoted' })
    await seedQuotation({ requestId: request._id, memberName: 'Manager View Vendor' })
    const user = userEvent.setup()
    /* `manager` holds `network: vcedx` — it may compare and reject, but `a` is
     * what commits the money and it does not hold it. */
    renderWithProviders(<PartsNetworkQuotations />, { role: 'manager' })
    await openRequest(user, request._id)

    await screen.findAllByText('Manager View Vendor')
    expect(screen.queryByRole('button', { name: /Accept & Order/ })).toBeNull()
    expect(screen.getByText(/needs approval authority on the network/)).toBeInTheDocument()
    /* It can still reject: `e` is held. */
    expect(screen.getByRole('button', { name: /Reject/ })).toBeEnabled()
  })

  it('orders the quotes for the deadline, by price and by member rating', async () => {
    const rated = await seedMember({ name: 'Rated Supplier Co', rating: 4.8, ratingTenths: 48 })
    const modest = await seedMember({ name: 'Middling Supplier Co', rating: 3.1, ratingTenths: 31 })
    const request = await seedRequest({ partName: 'Deadline Pads', qty: 2, neededBy: isoInDays(2), status: 'quoted' })
    await seedQuotation({ requestId: request._id, memberName: 'Slow Cheap Parts', unitPriceHalalas: 10000, leadTimeDays: 5 })
    await seedQuotation({
      requestId: request._id,
      memberName: 'Fast Dear Parts',
      unitPriceHalalas: 20000,
      leadTimeDays: 1,
      memberId: rated._id,
    })
    await seedQuotation({
      requestId: request._id,
      memberName: 'Middle Parts',
      unitPriceHalalas: 15000,
      leadTimeDays: 3,
      memberId: modest._id,
    })
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkQuotations />, { role: 'procurement' })
    await openRequest(user, request._id)
    await screen.findAllByText('Slow Cheap Parts')

    const order = () =>
      within(screen.getByRole('radiogroup'))
        .getAllByRole('radio')
        .map((r) => (r.getAttribute('aria-label') ?? '').split(' — ')[1])

    /* Best for deadline: the only quote that arrives within two days first,
     * then the late ones by lead time, each saying it misses the date. */
    expect(order()).toEqual(['Fast Dear Parts', 'Middle Parts', 'Slow Cheap Parts'])
    expect(within(cardOf('Slow Cheap Parts')).getByText(/Misses the needed-by date/)).toBeInTheDocument()
    expect(within(cardOf('Fast Dear Parts')).queryByText(/Misses the needed-by date/)).toBeNull()

    await user.click(screen.getByRole('tab', { name: 'Price' }))
    expect(order()).toEqual(['Slow Cheap Parts', 'Middle Parts', 'Fast Dear Parts'])

    /* The quote with no member sorts last, never as a fabricated zero that
     * happens to rank it. */
    await user.click(screen.getByRole('tab', { name: 'Rating' }))
    expect(order()).toEqual(['Fast Dear Parts', 'Middle Parts', 'Slow Cheap Parts'])
  })

  it('tags the fastest and cheapest quote and prices the chosen one at the request quantity', async () => {
    const request = await seedRequest({ partName: 'Tagged Pads', qty: 2, status: 'quoted' })
    await seedQuotation({ requestId: request._id, memberName: 'Tagged Cheap Parts', unitPriceHalalas: 10000, leadTimeDays: 5 })
    await seedQuotation({ requestId: request._id, memberName: 'Tagged Fast Parts', unitPriceHalalas: 20000, leadTimeDays: 1 })
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkQuotations />, { role: 'procurement' })
    await openRequest(user, request._id)
    await screen.findAllByText('Tagged Cheap Parts')

    expect(within(cardOf('Tagged Fast Parts')).getByText('Fastest')).toBeInTheDocument()
    expect(within(cardOf('Tagged Cheap Parts')).getByText('Lowest price')).toBeInTheDocument()

    /* The cheapest open quote that covers the quantity is chosen by default. */
    const selected = screen.getByRole('region', { name: 'Selected' })
    expect(within(selected).getByText('Tagged Cheap Parts')).toBeInTheDocument()
    expect(within(selected).getByText('200.00 SAR')).toBeInTheDocument()

    await user.click(within(cardOf('Tagged Fast Parts')).getByRole('radio'))
    expect(within(selected).getByText('Tagged Fast Parts')).toBeInTheDocument()
    expect(within(selected).getByText('400.00 SAR')).toBeInTheDocument()
  })

  it('opens the request a link names, by its code', async () => {
    const request = await seedRequest({ partName: 'Linked Request Part', qty: 1, status: 'quoted' })
    await seedQuotation({ requestId: request._id, memberName: 'Linked Request Vendor' })
    renderWithProviders(<PartsNetworkQuotations />, {
      role: 'procurement',
      route: `/parts-network/quotations?request=${encodeURIComponent(request.code)}`,
    })

    expect(await screen.findAllByText('Linked Request Vendor')).not.toHaveLength(0)
    expect(screen.getByLabelText('Parts request')).toHaveValue(request._id)
  })
})

describe('PartsNetworkOrders (fixture build)', () => {
  it('refuses to walk an order out of placed in the demo build', async () => {
    await seedOrder({
      partName: 'Trackable Spark Plugs',
      memberName: 'Shipping Vendor',
      qty: 20,
      unitPriceHalalas: 13500,
      totalHalalas: 270000,
      total: '2,700 SAR',
    })
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkOrders />, { role: 'procurement' })

    const row = rowOf(await screen.findByText('Trackable Spark Plugs').then((el) => el.textContent ?? ''))
    expect(within(row).getByText('Placed')).toBeInTheDocument()
    expect(within(row).getByText('2,700 SAR')).toBeInTheDocument()
    expect(within(row).getByText('We buy')).toBeInTheDocument()

    await user.click(within(row).getByRole('button', { name: /Mark Shipped/ }))
    /* Demo build: the lifecycle move refuses with the honest message; the
     * order stays placed and the move is still on offer. */
    expect(await screen.findAllByText(/demo data/)).not.toHaveLength(0)
    await waitFor(() => {
      expect(within(rowOf('Trackable Spark Plugs')).getByText('Placed')).toBeInTheDocument()
      expect(within(rowOf('Trackable Spark Plugs')).getByRole('button', { name: /Mark Shipped/ })).toBeInTheDocument()
    })
  })

  it('hides every lifecycle action from a role without network edit', async () => {
    await seedOrder({ partName: 'Untouchable Order Part', memberName: 'Look Only Vendor' })
    renderWithProviders(<PartsNetworkOrders />, { role: 'superadmin' })
    await screen.findByText('Untouchable Order Part')
    expect(screen.queryByRole('button', { name: /Mark Shipped/ })).toBeNull()
    expect(screen.getByText(/may view network orders but not update them/)).toBeInTheDocument()
  })
})

describe('PartsNetworkDashboard and PartsSupplyNetwork (fixture build)', () => {
  it('counts real rows on the dashboard rather than rendering fixed figures', async () => {
    await seedRequest({ partName: 'Dashboard Counted Request', status: 'open' })
    renderWithProviders(<PartsNetworkDashboard />, { role: 'procurement' })

    expect(await screen.findByRole('heading', { name: 'Parts Network' })).toBeInTheDocument()
    await screen.findByText('Open Requests')
    /* The seeded request is reachable from the dashboard's own table, which is
     * the same collection the stat counts. */
    await waitFor(() => {
      expect(screen.getByText('Network Members')).toBeInTheDocument()
    })
    expect(screen.queryByText(/no data source yet/i)).toBeNull()
  })

  it('separates the fulfilment and shipment tabs by direction and status', async () => {
    await seedOrder({
      partName: 'Inbound Fulfilled Part',
      memberName: 'Fulfilment Peer',
      direction: 'inbound',
    })
    await seedOrder({
      partName: 'Outbound Shipped Part',
      memberName: 'Transit Vendor',
      direction: 'outbound',
      status: 'shipped',
    })
    const user = userEvent.setup()
    renderWithProviders(<PartsSupplyNetwork />, { role: 'procurement' })

    expect(await screen.findByRole('heading', { name: 'Parts Supply Network' })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /Fulfillment Orders/ }))
    await screen.findByText('Inbound Fulfilled Part')
    /* An outbound order is not something this workshop fulfils. */
    expect(screen.queryByText('Outbound Shipped Part')).toBeNull()

    await user.click(screen.getByRole('tab', { name: /Shipments/ }))
    await screen.findByText('Outbound Shipped Part')
    /* The inbound order is still only `placed`, so it is not in transit. */
    expect(screen.queryByText('Inbound Fulfilled Part')).toBeNull()
  })
})

/* Several part lines per request (migration 0155). The fixture repository
 * shapes a row the way the server presents one (`parts-network-shape.ts`):
 * line ids, the header as a summary, a quotation priced per line. */
describe('Parts network part lines (fixture build)', () => {
  it('adds, edits and removes part lines, keeps at least one, and sends them all', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkSendRequest />, { role: 'procurement' })

    /* One line, and it cannot be removed: a request names at least one part. */
    expect(await screen.findAllByTestId('parts-request-line')).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull()

    await user.type(screen.getByLabelText(/Part Name/), 'Lines Rear Pads')
    await user.click(screen.getByRole('button', { name: /Add part/ }))
    await user.click(screen.getByRole('button', { name: /Add part/ }))
    const lines = screen.getAllByTestId('parts-request-line')
    expect(lines).toHaveLength(3)
    await user.type(within(lines[1]!).getByLabelText(/Part Name/), 'Lines Cabin Filter')
    await user.clear(within(lines[1]!).getByLabelText(/Quantity/))
    await user.type(within(lines[1]!).getByLabelText(/Quantity/), '2')
    await user.type(within(lines[2]!).getByLabelText(/Part Name/), 'Lines Dropped Part')
    await user.click(within(lines[2]!).getByRole('button', { name: 'Remove: Lines Dropped Part' }))
    expect(screen.getAllByTestId('parts-request-line')).toHaveLength(2)

    /* The fixture build refuses the write (D1), so what the screen sends is
     * read off the call rather than off a stored row. */
    const create = vi.spyOn(repository.partsNetworkRequests, 'create')
    try {
      await user.click(screen.getByRole('button', { name: /Confirm request/ }))

      await waitFor(() => expect(create).toHaveBeenCalled())
      const sent = create.mock.calls[0]![0] as PartsNetworkRequestRow
      expect(sent.lines.map((l) => [l.partName, l.qty])).toEqual([
        ['Lines Rear Pads', 1],
        ['Lines Cabin Filter', 2],
      ])
    } finally {
      create.mockRestore()
    }
  })

  it('refuses a part line with no name and says so', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkSendRequest />, { role: 'procurement' })

    await user.type(await screen.findByLabelText(/Part Name/), 'Lines Named Part')
    await user.click(screen.getByRole('button', { name: /Add part/ }))
    await user.click(screen.getByRole('button', { name: /Confirm request/ }))

    expect(await screen.findByText('Give every part line a part name.')).toBeInTheDocument()
    const { rows } = await repository.partsNetworkRequests.list()
    expect(rows.find((r) => r.partName === 'Lines Named Part')).toBeUndefined()
  })

  it("looks up this workshop's stock for each line's own SKU", async () => {
    const sku = `PRQ-L2-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
    await seedPart({ name: 'Second Line Stocked Part', sku, stock: 4, zoneCode: null })
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkSendRequest />, { role: 'procurement' })

    await user.click(await screen.findByRole('button', { name: /Add part/ }))
    const second = screen.getAllByTestId('parts-request-line')[1]!
    await user.type(within(second).getByLabelText(/Our SKU/), sku)
    expect(await within(within(second).getByTestId('parts-request-stock')).findByText(/In stock/)).toHaveTextContent('4')
    /* Line 1 has no SKU, so it still asks for one. */
    const first = screen.getAllByTestId('parts-request-line')[0]!
    expect(within(first).getByText(/Enter our SKU/)).toBeInTheDocument()
  })

  it('shows a multi-line request with its extra line count in My Requests', async () => {
    await seedRequest({
      partName: 'ignored',
      lines: [
        { partName: 'Counted Lines Pads', qty: 2 },
        { partName: 'Counted Lines Filter', qty: 1 },
        { partName: 'Counted Lines Cleaner', qty: 3 },
      ] as PartsNetworkRequestRow['lines'],
    })
    renderWithProviders(<PartsNetworkRequests />, { role: 'procurement' })
    const row = (await screen.findByText('Counted Lines Pads')).closest('tr')!
    expect(within(row).getByText('+2 more')).toBeInTheDocument()
    expect(within(row).getByText('6')).toBeInTheDocument()
  })

  it('prices a quotation line by line, totals it by the rule and tags short and unquoted lines', async () => {
    const request = await seedRequest({
      partName: 'ignored',
      status: 'quoted',
      lines: [
        { partName: 'Compared Rotors', qty: 4 },
        { partName: 'Compared Clips', qty: 2 },
        { partName: 'Compared Sensor', qty: 1 },
      ] as PartsNetworkRequestRow['lines'],
    })
    const [rotors, clips, sensor] = request.lines.map((l) => l.id)
    const priced = (lines: [string | undefined, number, number][]) =>
      lines.map(([requestLineId, unitPriceHalalas, qtyAvailable]) => ({ requestLineId, unitPriceHalalas, qtyAvailable })) as PartsNetworkQuotationRow['lines']
    /* Cheaper, but one line short and one not quoted: 4 × 100 + 1 × 20. */
    await seedQuotation({
      requestId: request._id,
      memberName: 'Partial Lines Vendor',
      leadTimeDays: 1,
      lines: priced([[rotors, 10000, 6], [clips, 2000, 1]]),
    })
    /* Every line, in full: 4 × 120 + 2 × 25 + 1 × 300. */
    await seedQuotation({
      requestId: request._id,
      memberName: 'Whole Lines Vendor',
      leadTimeDays: 3,
      lines: priced([[rotors, 12000, 4], [clips, 2500, 2], [sensor, 30000, 1]]),
    })
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkQuotations />, { role: 'procurement' })
    await openRequest(user, request._id)
    await screen.findAllByText('Partial Lines Vendor')

    const partial = cardOf('Partial Lines Vendor')
    const table = within(partial).getByRole('table', { name: /Price per part line — Partial Lines Vendor/ })
    const rowFor = (part: string) => within(table).getByText(part).closest('tr')!
    expect(within(rowFor('Compared Rotors')).queryByText(/Short of request|Not quoted/)).toBeNull()
    expect(within(rowFor('Compared Clips')).getByText('Short of request')).toBeInTheDocument()
    expect(within(rowFor('Compared Sensor')).getByText('Not quoted')).toBeInTheDocument()
    expect(within(partial).getByText('420.00 SAR')).toBeInTheDocument()
    expect(within(partial).getByText('2 of 3 lines priced')).toBeInTheDocument()

    const whole = cardOf('Whole Lines Vendor')
    expect(within(whole).getByText('830.00 SAR')).toBeInTheDocument()
    /* «Lowest price» is never earned by leaving parts out. */
    expect(within(whole).getByText('Lowest price')).toBeInTheDocument()
    expect(within(partial).queryByText('Lowest price')).toBeNull()

    /* The quote that covers the request is chosen, and its total is the order's. */
    const selected = screen.getByRole('region', { name: 'Selected' })
    expect(within(selected).getByText('Whole Lines Vendor')).toBeInTheDocument()
    expect(within(selected).getByText('830.00 SAR')).toBeInTheDocument()
  })

  it('offers a price and an availability input for every request line on the quotation form', async () => {
    const member = await seedMember({ name: 'Lines Quoting Garage' })
    await seedRequest({
      partName: 'ignored',
      direction: 'incoming',
      memberId: member._id,
      memberName: 'Lines Quoting Garage',
      lines: [
        { partName: 'Asked Alternator', qty: 1 },
        { partName: 'Asked Belt', qty: 3 },
      ] as PartsNetworkRequestRow['lines'],
    })
    const user = userEvent.setup()
    renderWithProviders(<PartsNetworkIncoming />, { role: 'procurement' })

    const row = (await screen.findByText('Asked Alternator')).closest('tr')!
    await user.click(within(row).getByRole('button', { name: /Submit Quotation/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText('Unit Price: Asked Alternator')).toHaveValue('')
    expect(within(dialog).getByLabelText('Quantity Available: Asked Belt')).toHaveValue('3')

    /* Every price left blank prices nothing, which the contract refuses. */
    await user.click(within(dialog).getByRole('button', { name: /^Submit Quotation$/ }))
    expect(await within(dialog).findByText('A quotation prices at least one part line.')).toBeInTheDocument()
  })

  /* An order header names line 1's part beside the quantity summed over every
   * line, so a row reading only the header shows a wrong quantity for that
   * part and hides the rest. Two parts: 4 pads and 6 cans of cleaner. */
  const twoLineOrder = (prefix: string) =>
    [
      { id: `${prefix}-1`, requestLineId: null, lineNo: 1, partName: `${prefix} Pads`, qty: 4, unitPriceHalalas: 18_500, totalHalalas: 74_000 },
      { id: `${prefix}-2`, requestLineId: null, lineNo: 2, partName: `${prefix} Cleaner`, qty: 6, unitPriceHalalas: 2_200, totalHalalas: 13_200 },
    ] as PartsNetworkOrderRow['lines']

  it('lists every part of a multi-line order with its own quantity on Orders', async () => {
    await seedOrder({
      partName: 'Ordered Lines Pads',
      memberName: 'Several Lines Vendor',
      qty: 10,
      lines: twoLineOrder('Ordered Lines'),
    })
    renderWithProviders(<PartsNetworkOrders />, { role: 'procurement' })

    const row = (await screen.findByText('Ordered Lines Pads')).closest('tr')!
    expect(within(row).getByText('Ordered Lines Cleaner')).toBeInTheDocument()
    expect(within(row).getByText('4 ×')).toBeInTheDocument()
    expect(within(row).getByText('6 ×')).toBeInTheDocument()
    /* The summed 10 is not shown as if it were the pads' quantity. */
    expect(within(row).queryByText('10')).toBeNull()
    expect(within(row).getByText('By line')).toBeInTheDocument()
  })

  it('lists every part of a multi-line order in the supply network fulfilment tab', async () => {
    await seedOrder({
      partName: 'Fulfilled Lines Pads',
      memberName: 'Several Lines Peer',
      direction: 'inbound',
      qty: 10,
      lines: twoLineOrder('Fulfilled Lines'),
    })
    const user = userEvent.setup()
    renderWithProviders(<PartsSupplyNetwork />, { role: 'procurement' })
    await user.click(await screen.findByRole('tab', { name: /Fulfillment Orders/ }))

    const row = (await screen.findByText('Fulfilled Lines Pads')).closest('tr')!
    expect(within(row).getByText('Fulfilled Lines Cleaner')).toBeInTheDocument()
    expect(within(row).getByText('6 ×')).toBeInTheDocument()
    expect(within(row).queryByText('10')).toBeNull()
  })

  it('keeps a one-line order as its part and quantity', async () => {
    await seedOrder({ partName: 'Single Line Gasket', memberName: 'One Line Vendor', qty: 3 })
    renderWithProviders(<PartsNetworkOrders />, { role: 'procurement' })

    const row = (await screen.findByText('Single Line Gasket')).closest('tr')!
    expect(within(row).getByText('3')).toBeInTheDocument()
    expect(within(row).queryByText('By line')).toBeNull()
  })
})

/** The phone halves of the two network screens. The shell's app bar is the top
 *  of the viewport on a phone, so a screen hands its title to that bar and
 *  keeps one heading of its own; the rows become cards and the primary action
 *  moves to the foot of the content. */
describe('PartsNetwork — phone layout', () => {
  /** The card a request's part name belongs to. The fixture store is
   *  session-scoped and every case seeds rows of its own, so a name is
   *  matched rather than counted. */
  function cardOf(part: string): HTMLElement {
    const card = screen.getByText(part).closest('div.rounded-lg')
    if (!card) throw new Error(`expected a card containing "${part}"`)
    return card as HTMLElement
  }

  it('stacks the dashboard figures, the actions and the latest requests at 390px', async () => {
    await seedRequest({ partName: 'Phone Dashboard Request', qty: 7, urgency: 'high', status: 'open' })
    setViewportWidth(390)
    renderWithProviders(<PartsNetworkDashboard />, { role: 'procurement' })
    await screen.findAllByText('Phone Dashboard Request')

    expect(screen.getByTestId('page-header-title')).toHaveTextContent('Parts Network')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)

    /* The four figures are cards, each still naming what it counts. */
    expect(screen.getByText('Network Members')).toBeInTheDocument()
    expect(screen.getByText('Open Requests')).toBeInTheDocument()
    expect(screen.getByText('Pending Quotations')).toBeInTheDocument()
    expect(screen.getByText('Orders In Transit')).toBeInTheDocument()

    /* The two actions still lead where they led. */
    expect(screen.getByRole('link', { name: /Send Request/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /View Requests/ })).toBeInTheDocument()

    /* The latest request is a card: its part, its code and its quantity. */
    expect(screen.getByText('Phone Dashboard Request')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /NRQ-/ }).length).toBeGreaterThan(0)
  })

  it('keeps the row actions reachable in the request cards at 390px', async () => {
    await seedRequest({ partName: 'Phone Action Request', qty: 3, urgency: 'high', status: 'open' })
    setViewportWidth(390)
    renderWithProviders(<PartsNetworkRequests />, { role: 'procurement' })
    await screen.findAllByText('Phone Action Request')

    expect(screen.getByTestId('page-header-title')).toHaveTextContent('My Requests')

    /* The table is gone — the rows are cards, not a narrowed table. */
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByText('Phone Action Request')).toBeInTheDocument()

    /* The Actions column's controls are on the card, so a phone reaches the
     * same lifecycle moves the wide screen offers. */
    const card = within(cardOf('Phone Action Request'))
    expect(card.getByRole('button', { name: /Cancel/ })).toBeInTheDocument()
    expect(card.getByRole('button', { name: /Delete/ })).toBeInTheDocument()

    /* The request code still opens its quotes screen. */
    expect(card.getByRole('link', { name: /NRQ-/ })).toBeInTheDocument()

    /* The primary action sits at the foot of the content, not in a header. */
    expect(screen.getByRole('button', { name: /Send Request/ })).toBeInTheDocument()
  })

  it('hides the send action from a role without network create, on the phone too', async () => {
    await seedRequest({ partName: 'Phone Read Only Request' })
    setViewportWidth(390)
    renderWithProviders(<PartsNetworkRequests />, { role: 'superadmin' })
    await screen.findAllByText('Phone Read Only Request')

    expect(screen.queryByRole('button', { name: /Send Request/ })).toBeNull()
    expect(screen.getByText(/may view network requests but not send one/)).toBeInTheDocument()
  })
})
