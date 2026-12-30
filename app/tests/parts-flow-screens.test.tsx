import { describe, expect, it, vi } from 'vitest'
import type { ComponentType } from 'react'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { GoodsReceipt, planReceipt } from '@/screens/network/GoodsReceipt'
import { PartsQuotes } from '@/screens/network/PartsQuotes'
import { bestQuotation } from '@/screens/network/parts-network/quotations-parts'
import { PartDetail, suppliersFromLines } from '@/screens/parts/PartDetail'
import type { ProcurementApi } from '@/screens/network/Procurement'
import type { MovementApi } from '@/screens/feature/inventory/transport'
import { repository, RepositoryError, type PartRequest, type PartRequestsApi, type PartsNetworkApi, type PartsNetworkQuotationRow, type PartsNetworkRequestRow, type PurchaseOrderLineRow, type PurchaseOrderRow } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { shapeQuotation, shapeRequest } from '@/data/repository/parts-network-shape'
import type { RoleId } from '@/data/types'
import { arabic, renderWithProviders } from './helpers/render'

/** The parts flow's three record screens (Workshop Flow wave 2):
 *
 *  - `GoodsReceipt` (stage 4) books a receipt for one purchase order, routes
 *    an over-receipt through the approval confirmation, and issues to the job
 *    cards waiting on the order's SKUs;
 *  - `PartsQuotes` (stage 2) compares one request's quotations and accepts
 *    the chosen one;
 *  - `PartDetail` reads one part by SKU.
 *
 *  Each is mounted at its real path pattern so the screen reads its own route
 *  parameter. The live transports are injected; `null` proves the honest
 *  fixture-build state rather than a write that cannot land. */

function mount(Screen: ComponentType, pattern: string, url: string, role: RoleId, language: 'en' | 'ar' = 'en') {
  return renderWithProviders(
    <Routes>
      <Route path={pattern} element={<Screen />} />
    </Routes>,
    { role, route: url, language },
  )
}

/* ═══════════════════════════════════════════════════════════ GoodsReceipt */

function poRow(over: Partial<PurchaseOrderRow> = {}): PurchaseOrderRow {
  return {
    _id: 'po-ulid-1',
    id: 'PO-2026-0090',
    code: 'PO-2026-0090',
    supplierId: 'sup-ulid-1',
    supplierName: 'United Auto Parts Co.',
    requisitionId: null,
    status: 'approved',
    amount: '322.00 SAR',
    subtotalHalalas: 28_000,
    taxHalalas: 4_200,
    totalHalalas: 32_200,
    orderedAt: '2026-11-01T08:00:00.000Z',
    expectedAt: null,
    submittedBy: 'user-someone',
    approvedBy: 'user-approver',
    ...over,
  }
}

function poLine(over: Partial<PurchaseOrderLineRow> = {}): PurchaseOrderLineRow {
  return {
    _id: 'poline-ulid-1',
    partSku: 'BP-FR-220',
    description: 'Brake Pads (Front)',
    descriptionAr: null,
    qty: 10,
    receivedQty: 4,
    unitPriceHalalas: 2800,
    lineTotalHalalas: 28_000,
    sort: 0,
    ...over,
  }
}

function fakeProcurement(lines: PurchaseOrderLineRow[], orders: PurchaseOrderRow[] = [poRow()]): ProcurementApi {
  return {
    listRequisitions: vi.fn(async () => []),
    createRequisition: vi.fn(),
    updateRequisition: vi.fn(),
    submitRequisition: vi.fn(),
    approveRequisition: vi.fn(),
    rejectRequisition: vi.fn(),
    requisitionLines: vi.fn(async () => []),
    listSuppliers: vi.fn(async () => []),
    createSupplier: vi.fn(),
    listPurchaseOrders: vi.fn(async () => orders),
    raisePurchaseOrder: vi.fn(),
    approvePurchaseOrder: vi.fn(),
    receivePurchaseOrder: vi.fn(async () => poRow({ status: 'receiving' })),
    purchaseOrderLines: vi.fn(async () => lines),
  } as unknown as ProcurementApi
}

function partRequest(over: Partial<PartRequest> = {}): PartRequest {
  return {
    id: 'pr-1',
    code: 'JPR-AAAAAA',
    status: 'approved',
    jobCardId: 'j1',
    jobCode: 'A3F8B2C1',
    vehicle: 'Toyota Camry 2022',
    technicianName: 'Saeed Al-Zahrani',
    requestedBy: 'u-tech',
    description: 'Brake pads — front',
    partSku: 'BP-FR-220',
    partId: null,
    qty: 2,
    reason: 'Worn below limit',
    decidedBy: 'u-mgr',
    decidedAt: '2026-11-01T09:00:00.000Z',
    decisionNote: null,
    issuedBy: null,
    issuedAt: null,
    issuedPartSku: null,
    createdAt: '2026-11-01T08:00:00.000Z',
    ...over,
  }
}

function fakeRequests(rows: PartRequest[], canIssue = true): PartRequestsApi {
  return {
    list: vi.fn(async () => ({
      rows,
      approval: { decision: 'D-096', key: 'k', configured: true, roles: ['manager'], canDecide: true },
      canIssue,
    })),
    approve: vi.fn(),
    decline: vi.fn(),
    issue: vi.fn(async (id: string) => ({
      request: partRequest({ id, status: 'issued' }),
      part: { id: 'part-1', sku: 'BP-FR-220', onHand: 10 },
    })),
  } as unknown as PartRequestsApi
}

function mountReceipt(
  props: Parameters<typeof GoodsReceipt>[0],
  role: RoleId = 'procurement',
  url = '/goods-receipt/PO-2026-0090',
  language: 'en' | 'ar' = 'en',
) {
  const Screen = () => <GoodsReceipt {...props} />
  return mount(Screen, '/goods-receipt/:poId', url, role, language)
}

describe('GoodsReceipt', () => {
  it('prefills what is outstanding and books it under an idempotency key', async () => {
    const user = userEvent.setup()
    const api = fakeProcurement([poLine()])
    const loadOrder = vi.fn(async () => poRow())
    mountReceipt({ api, loadOrder, partRequests: fakeRequests([]) })

    const input = await screen.findByRole('textbox', { name: /Receiving now: Brake Pads \(Front\)/ })
    expect(loadOrder).toHaveBeenCalledWith('PO-2026-0090')
    expect(input).toHaveValue('6')
    expect(screen.getByRole('navigation', { name: /Parts stages/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Step 4 of 4: Receive & issue/ })).toHaveAttribute('aria-current', 'step')

    await user.click(screen.getByRole('button', { name: /Confirm receipt and update stock/ }))
    await waitFor(() => expect(api.receivePurchaseOrder).toHaveBeenCalledTimes(1))
    const [id, lines, over, key] = (api.receivePurchaseOrder as ReturnType<typeof vi.fn>).mock.calls[0]!
    expect(id).toBe('PO-2026-0090')
    expect(lines).toEqual([{ lineId: 'poline-ulid-1', qty: 6 }])
    expect(over).toBe(false)
    expect(String(key).length).toBeGreaterThanOrEqual(8)
  })

  it('sends the reader back to the purchase-order list, not to the order form', async () => {
    mountReceipt({ api: fakeProcurement([poLine()]), loadOrder: async () => poRow(), partRequests: fakeRequests([]) })
    await screen.findByRole('textbox', { name: /Receiving now/ })

    /* /purchase-order is the order-raising form; the list of orders is at
     * /purchase-orders, and that is where a reader leaving the receipt goes. */
    expect(screen.getByRole('link', { name: /Back to purchase orders/ })).toHaveAttribute(
      'href',
      '/purchase-orders',
    )
  })

  it('asks for over-receipt approval before sending overReceiptApproved', async () => {
    const user = userEvent.setup()
    const api = fakeProcurement([poLine()])
    mountReceipt({ api, loadOrder: async () => poRow(), partRequests: fakeRequests([]) })

    const input = await screen.findByRole('textbox', { name: /Receiving now/ })
    await user.clear(input)
    await user.type(input, '8')
    await user.click(screen.getByRole('button', { name: /Confirm receipt and update stock/ }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/Over-receipt needs approval/)).toBeInTheDocument()
    expect(api.receivePurchaseOrder).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: /Approve Over-Receipt/ }))
    await waitFor(() => expect(api.receivePurchaseOrder).toHaveBeenCalledTimes(1))
    const call = (api.receivePurchaseOrder as ReturnType<typeof vi.fn>).mock.calls[0]!
    expect(call[1]).toEqual([{ lineId: 'poline-ulid-1', qty: 8 }])
    expect(call[2]).toBe(true)
  })

  it('tells a role that may view but not receive why it cannot', async () => {
    /* P1-5: the storekeeper (`parts`) now holds `procurement:e` and books
     *  receipts — the prober for the honest refusal is a role that still
     *  reads the order without the edit: `accountant` (`vax`). */
    mountReceipt({ api: fakeProcurement([poLine()]), loadOrder: async () => poRow(), partRequests: fakeRequests([]) }, 'accountant')

    const input = await screen.findByRole('textbox', { name: /Receiving now/ })
    expect(input).toBeDisabled()
    expect(screen.getByText('Your role can view this order but not receive against it.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Confirm receipt and update stock/ })).toBeDisabled()
  })

  it('issues an approved part request waiting on one of the order SKUs', async () => {
    const user = userEvent.setup()
    const requests = fakeRequests([
      partRequest(),
      partRequest({ id: 'pr-2', code: 'JPR-BBBBBB', partSku: 'OF-TY-118', description: 'Oil filter' }),
    ])
    mountReceipt({ api: fakeProcurement([poLine()]), loadOrder: async () => poRow(), partRequests: requests })

    const table = await screen.findByRole('table', { name: /Job cards waiting on these parts/ })
    expect(await within(table).findByText('JPR-AAAAAA')).toBeInTheDocument()
    expect(within(table).queryByText('JPR-BBBBBB')).not.toBeInTheDocument()
    await user.click(within(table).getByRole('button', { name: /Issue to job card/ }))
    await waitFor(() => expect(requests.issue).toHaveBeenCalledWith('pr-1', 'BP-FR-220'))
  })

  it('issues the part the request recorded, not the SKU it had when it was raised', async () => {
    const user = userEvent.setup()
    const requests = fakeRequests([partRequest({ partId: '01PART0001' })])
    mountReceipt({ api: fakeProcurement([poLine()]), loadOrder: async () => poRow(), partRequests: requests })
    const table = await screen.findByRole('table', { name: /Job cards waiting on these parts/ })
    await user.click(await within(table).findByRole('button', { name: /Issue to job card/ }))
    await waitFor(() => expect(requests.issue).toHaveBeenCalledWith('pr-1', '01PART0001'))
  })

  it("says the server's refusal of an issue in the reader's language", async () => {
    const user = userEvent.setup()
    const requests = fakeRequests([partRequest()])
    const SENTENCE = "The part this request names is no longer in this organization's catalogue."
    vi.mocked(requests.issue).mockRejectedValueOnce(
      new RepositoryError('rule_violated', SENTENCE, { field: 'partId', status: 422 }),
    )
    mountReceipt(
      { api: fakeProcurement([poLine()]), loadOrder: async () => poRow(), partRequests: requests },
      'procurement',
      '/goods-receipt/PO-2026-0090',
      'ar',
    )

    expect(await screen.findAllByText('JPR-AAAAAA')).not.toHaveLength(0)
    await user.click(screen.getAllByRole('button', { name: new RegExp(arabic('Issue to job card')) })[0]!)
    expect(await screen.findByText('القطعة التي يشير إليها هذا الطلب لم تعد ضمن كتالوج هذه المنشأة.')).toBeInTheDocument()
    expect(screen.queryByText(SENTENCE)).toBeNull()
  })

  it('shows the empty state for an order with no lines', async () => {
    mountReceipt({ api: fakeProcurement([]), loadOrder: async () => poRow(), partRequests: fakeRequests([]) })
    expect(await screen.findByText('This order has no lines')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Confirm receipt and update stock/ })).toBeDisabled()
  })

  it('shows a load error with Retry when the order cannot be read', async () => {
    const loadOrder = vi.fn(async () => {
      throw new RepositoryError('internal', 'boom', { status: 500 })
    })
    mountReceipt({ api: fakeProcurement([]), loadOrder, partRequests: null })
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText("Couldn't load the purchase order")).toBeInTheDocument()
    expect(within(alert).getByRole('button', { name: /Retry/ })).toBeInTheDocument()
  })

  it('keeps the barcode scan, short-delivery choice and invoice photo as not-available regions', async () => {
    mountReceipt({ api: fakeProcurement([poLine()]), loadOrder: async () => poRow(), partRequests: fakeRequests([]) })
    await screen.findByRole('textbox', { name: /Receiving now/ })
    for (const title of ['Scan part barcode', 'Short delivery: back-order or credit', 'Invoice photo']) {
      const region = screen.getByRole('group', { name: `${title} · Not available yet` })
      expect(within(region).getByRole('heading', { name: title })).toBeInTheDocument()
    }
    // No dead control stands in for them.
    expect(screen.queryByRole('button', { name: /Scan|Invoice photo|Back-order|Credit/i })).toBeNull()
  })

  /* On a fixture build the board's two steps keep their headings and each
   * says it is not available, in user words — no API URL is printed. */
  it('keeps the board’s two steps as not-available regions on a fixture build', async () => {
    const { container } = mountReceipt({ api: null, partRequests: null })
    for (const title of ['Confirm receipt', 'Issue to job']) {
      const region = await screen.findByRole('group', { name: `${title} · Not available yet` })
      expect(within(region).getByRole('heading', { level: 2, name: title })).toBeInTheDocument()
    }
    expect(screen.queryByRole('button', { name: /Confirm receipt and update stock/ })).not.toBeInTheDocument()
    expect(container.textContent).not.toMatch(/API URL|\bAPI\b/)
  })
})

describe('planReceipt', () => {
  const line = (id: string, qty: number, receivedQty: number) => poLine({ _id: id, qty, receivedQty })
  const lines = [line('blank', 5, 0), line('zero', 5, 0), line('frac', 5, 0), line('within', 5, 1), line('over', 5, 4)]
  const typed: Record<string, string> = { blank: '', zero: '0', frac: '1.5', within: '4', over: '3' }

  it('skips blank and zero, refuses a fraction, books within and approved over', () => {
    const plan = planReceipt(lines, (l) => typed[l._id]!, true)
    expect(plan.refused.map((r) => [r.line._id, r.reason])).toEqual([['frac', 'not_whole']])
    expect(plan.booking).toEqual([
      { lineId: 'within', qty: 4 },
      { lineId: 'over', qty: 3 },
    ])
    expect(plan.overLines.map((o) => [o.line._id, o.overBy])).toEqual([['over', 2]])
  })

  it('refuses the over-receipt instead of booking it when the role cannot approve one', () => {
    const plan = planReceipt(lines, (l) => typed[l._id]!, false)
    expect(plan.refused.map((r) => [r.line._id, r.reason, r.overBy])).toEqual([
      ['frac', 'not_whole', undefined],
      ['over', 'over', 2],
    ])
    expect(plan.booking).toEqual([{ lineId: 'within', qty: 4 }])
    expect(plan.overLines).toEqual([])
  })
})

/* ═════════════════════════════════════════════════════════════ PartsQuotes */

/* The fixture collections refuse writes (D1), so rows are seeded directly, in
 * the shape the server serves: the same `parts-network-shape` functions give
 * a request its lines and a quotation its per-line prices. */
let seedSeq = 0
const seedId = () => `seed-line-${++seedSeq}`

async function seedRequest(partName: string) {
  const row = shapeRequest({
    code: `NRQ-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    direction: 'outgoing',
    memberId: null,
    memberName: null,
    partSku: 'BP-FR-220',
    partName,
    partNumber: null,
    qty: 4,
    urgency: 'normal',
    vehicleInfo: null,
    jobCode: null,
    neededBy: null,
    status: 'quoted',
    quotationCount: 2,
    quotedAt: null,
    orderedAt: null,
    closedAt: null,
    notes: null,
  } as PartsNetworkRequestRow, seedId)
  return seedFixtureRows(repository.partsNetworkRequests, [row])[0]!
}

async function seedQuote(requestId: string, patch: Partial<PartsNetworkQuotationRow> & { memberName: string }) {
  const requests = await repository.partsNetworkRequests.list()
  const request = requests.rows.find((r) => (r as { _id?: string })._id === requestId) ?? null
  const row = shapeQuotation({
    code: `NQT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    requestId,
    memberId: null,
    unitPriceHalalas: 8500,
    unitPrice: '85 SAR',
    qtyAvailable: 10,
    leadTimeDays: 2,
    condition: 'new',
    warrantyMonths: 12,
    status: 'pending',
    acceptedAt: null,
    rejectedAt: null,
    notes: null,
    ...patch,
  } as PartsNetworkQuotationRow, request, seedId)
  return seedFixtureRows(repository.partsNetworkQuotations, [row])[0]!
}

function fakeNetwork(): PartsNetworkApi {
  return {
    acceptQuotation: vi.fn(async (id: string) => ({
      quotation: { id } as PartsNetworkQuotationRow,
      order: { code: 'NOR-0001' } as never,
      rejectedQuotationCodes: [],
    })),
  }
}

function mountQuotes(requestRef: string, props: Parameters<typeof PartsQuotes>[0], role: RoleId = 'procurement') {
  const Screen = () => <PartsQuotes {...props} />
  return mount(Screen, '/parts-quotes/:requestId', `/parts-quotes/${requestRef}`, role)
}

describe('PartsQuotes', () => {
  it('compares the quotations and accepts the cheapest one that covers the quantity', async () => {
    const user = userEvent.setup()
    const request = await seedRequest('Front pads — compare')
    const requestId = request._id as string
    await seedQuote(requestId, { memberName: 'Cheap but short', unitPriceHalalas: 7000, qtyAvailable: 2 })
    const covering = await seedQuote(requestId, { memberName: 'Al-Jazeera Parts', unitPriceHalalas: 8000, qtyAvailable: 6 })
    await seedQuote(requestId, { memberName: 'Pricier Parts', unitPriceHalalas: 9900, leadTimeDays: 1 })
    const api = fakeNetwork()
    mountQuotes(request.code, { api, insights: null })

    const table = await screen.findByRole('table', { name: /Supplier quotations for this request/ })
    expect(await within(table).findByText('Al-Jazeera Parts')).toBeInTheDocument()
    expect(within(table).getByText('Cheap but short')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Step 2 of 4: Supplier quotes/ })).toHaveAttribute('aria-current', 'step')
    // Preselected: the cheapest pending quote that covers the four requested.
    expect(within(table).getByRole('radio', { name: /Al-Jazeera Parts/ })).toBeChecked()

    const accept = screen.getAllByRole('button', { name: /Accept & Order/ })
    expect(accept).toHaveLength(1)
    await user.click(accept[0]!)
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /Accept & Order/ }))
    await waitFor(() => expect(api.acceptQuotation).toHaveBeenCalledWith(covering._id))
  })

  it('lets the user pick another quotation before accepting', async () => {
    const user = userEvent.setup()
    const request = await seedRequest('Front pads — pick')
    const requestId = request._id as string
    await seedQuote(requestId, { memberName: 'First Choice', unitPriceHalalas: 6000 })
    const other = await seedQuote(requestId, { memberName: 'Faster Supplier', unitPriceHalalas: 7500, leadTimeDays: 0 })
    const api = fakeNetwork()
    mountQuotes(request.code, { api, insights: null })

    await user.click(await screen.findByRole('radio', { name: /Faster Supplier/ }))
    await user.click(screen.getByRole('button', { name: /Accept & Order/ }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Accept & Order/ }))
    await waitFor(() => expect(api.acceptQuotation).toHaveBeenCalledWith(other._id))
  })

  it('shows the empty state when no member has quoted yet', async () => {
    const request = await seedRequest('Front pads — none yet')
    mountQuotes(request.code, { api: fakeNetwork(), insights: null })
    expect(await screen.findByText('No quotations yet')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Accept & Order/ })).toBeDisabled()
  })

  it('says the request was not found for an unknown number', async () => {
    mountQuotes('NRQ-NOPE00', { api: fakeNetwork(), insights: null })
    expect(await screen.findByText('Parts request not found')).toBeInTheDocument()
  })

  it('keeps Accept disabled and says why without the live server', async () => {
    const request = await seedRequest('Front pads — offline')
    await seedQuote(request._id as string, { memberName: 'Offline Member' })
    mountQuotes(request.code, { api: null, insights: null })
    const table = await screen.findByRole('table', { name: /Supplier quotations for this request/ })
    expect(await within(table).findByText('Offline Member')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Accept & Order/ })).toBeDisabled()
    expect(screen.getByText(/needs a live connection/)).toBeInTheDocument()
  })

  it('shows a load error with Retry when the quotations fail', async () => {
    const request = await seedRequest('Front pads — failing')
    const spy = vi
      .spyOn(repository.partsNetworkQuotations, 'list')
      .mockRejectedValue(new RepositoryError('internal', 'boom', { status: 500 }))
    try {
      mountQuotes(request.code, { api: fakeNetwork(), insights: null })
      expect(await screen.findByText("Couldn't load the quotations")).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Retry/ })).toBeInTheDocument()
    } finally {
      spy.mockRestore()
    }
  })

  it('bestQuotation prefers covering the quantity, then price, then lead time', () => {
    const request = { lines: [{ id: 'L1', lineNo: 1, partName: 'Pads', partSku: null, partNumber: null, qty: 4, notes: null }] }
    const q = (code: string, unitPriceHalalas: number, qtyAvailable: number, leadTimeDays: number | null) =>
      ({
        code,
        leadTimeDays,
        status: 'pending',
        lines: [{ id: `${code}-1`, requestLineId: 'L1', unitPriceHalalas, qtyAvailable }],
      }) as PartsNetworkQuotationRow
    expect(bestQuotation([q('a', 100, 1, 1), q('b', 200, 5, 3), q('c', 200, 5, 1)], request)?.code).toBe('c')
    expect(bestQuotation([q('a', 100, 1, 1), q('b', 90, 2, 3)], request)?.code).toBe('b')
    expect(bestQuotation([], request)).toBeUndefined()
  })

  it('bestQuotation ranks a quote that prices every line above a cheaper one that leaves a line out', () => {
    const line = (id: string, qty: number) => ({ id, lineNo: 1, partName: id, partSku: null, partNumber: null, qty, notes: null })
    const request = { lines: [line('L1', 2), line('L2', 1)] }
    const partial = {
      code: 'partial',
      leadTimeDays: 1,
      status: 'pending',
      lines: [{ id: 'p1', requestLineId: 'L1', unitPriceHalalas: 100, qtyAvailable: 2 }],
    } as PartsNetworkQuotationRow
    const whole = {
      code: 'whole',
      leadTimeDays: 5,
      status: 'pending',
      lines: [
        { id: 'w1', requestLineId: 'L1', unitPriceHalalas: 150, qtyAvailable: 2 },
        { id: 'w2', requestLineId: 'L2', unitPriceHalalas: 900, qtyAvailable: 1 },
      ],
    } as PartsNetworkQuotationRow
    /* 200 against 1,200: the partial quote is cheaper only because it sells less. */
    expect(bestQuotation([partial, whole], request)?.code).toBe('whole')
  })
})

/* ══════════════════════════════════════════════════════════════ PartDetail */

function fakeMovements(): MovementApi {
  return {
    list: vi.fn(async () => [
      { id: 'mv-1', type: 'in', qty: 50, delta: 50, ref: 'PO-2026-0090', reason: null, toBranchId: null, createdAt: '2026-10-01T08:00:00.000Z', createdBy: null },
      { id: 'mv-2', type: 'out', qty: 8, delta: -8, ref: 'A3F8B2C1', reason: null, toBranchId: null, createdAt: '2026-10-05T08:00:00.000Z', createdBy: null },
    ]),
    record: vi.fn(async () => []),
    reserve: vi.fn(),
    release: vi.fn(),
  }
}

function mountPart(sku: string, props: Parameters<typeof PartDetail>[0], role: RoleId = 'manager') {
  const Screen = () => <PartDetail {...props} />
  return mount(Screen, '/parts/:id', `/parts/${sku}`, role)
}

describe('PartDetail', () => {
  it('reads the fixture part by SKU with its stock figures', async () => {
    mountPart('BP-FR-220', { movements: null, branchStock: null, insights: null, procurement: null, partRequests: null })
    expect(await screen.findByRole('heading', { level: 1, name: 'Brake Pads (Front)' })).toBeInTheDocument()
    expect(screen.getAllByText('BP-FR-220').length).toBeGreaterThan(0)
    expect(screen.getByRole('group', { name: /On hand/ })).toBeInTheDocument()
    // No server: each live-only card says so instead of a zero — in user
    // words, never naming the API or the fixtures.
    expect(screen.getByText(/Branch stock is kept on the workshop's server/)).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/\bAPI\b|design fixtures/)
    expect(screen.getByRole('button', { name: /Adjust stock/ })).toBeDisabled()
    // The one orange action asks the parts network for the part.
    expect(screen.getByRole('link', { name: /Source this part/ })).toHaveAttribute('href', '/parts-network/send-request')
  })

  it('keeps the board’s identity block, bin and reserved figures honest to the part row', async () => {
    mountPart('BP-FR-220', { movements: null, branchStock: null, insights: null, procurement: null, partRequests: null })
    await screen.findByRole('heading', { level: 1, name: 'Brake Pads (Front)' })
    // No photo, category, OEM number or barcode on a part row: regions, never a placeholder.
    for (const region of ['Part image', 'Category, OEM number and barcode', 'Reserved by location']) {
      expect(screen.getByRole('group', { name: new RegExp(`^${region} · Not available yet$`) })).toBeInTheDocument()
    }
    // The bin is the part's own zoneCode (A1 in the fixture build).
    const bin = screen.getByText('Bin').closest('div')!
    expect(bin).toHaveTextContent('A1')
    // «Suggestion only» heads the main column, not the aside.
    const suggestion = screen.getByRole('group', { name: /^Suggestion only · Not available yet$/ })
    expect(suggestion.closest('aside')).toBeNull()
  })

  it('shows the organization-wide reserved total beside the branch split, never a per-branch figure', async () => {
    const branchStock = {
      list: vi.fn(async () => ({
        branches: [
          { id: 'b1', name: 'Olaya main', nameAr: null, isMain: true },
          { id: 'b2', name: 'Malaz branch', nameAr: null, isMain: false },
        ],
        rows: [
          { partId: 'p1', sku: 'BP-FR-220', name: 'Brake Pads (Front)', reorderLevel: 25, totalOnHand: 18, reserved: 4, homeBranchId: 'b1', byBranch: { b1: 12, b2: 6 }, unallocated: 0 },
        ],
      })),
    }
    mountPart('BP-FR-220', { movements: null, branchStock: branchStock as never, insights: null, procurement: null, partRequests: null })
    const table = await screen.findByRole('table', { name: /Stock on each branch shelf/ })
    await within(table).findByText('Malaz branch')
    expect(within(table).queryByText('4')).toBeNull()
    expect(screen.getByText('Reserved').closest('div')!).toHaveTextContent('4')
  })

  it('lists movements newest first with the balance each one left', async () => {
    mountPart('BP-FR-220', { movements: fakeMovements(), branchStock: null, insights: null, procurement: null, partRequests: null })
    const table = await screen.findByRole('table', { name: /Stock movements for this part/ })
    await within(table).findByText('+50')
    const rows = within(table).getAllByRole('row')
    // Header, then the consumption (newest) before the receipt.
    expect(rows[1]).toHaveTextContent('-8')
    expect(rows[2]).toHaveTextContent('+50')
  })

  it('orders the movement columns as the board does', async () => {
    mountPart('BP-FR-220', { movements: fakeMovements(), branchStock: null, insights: null, procurement: null, partRequests: null })
    const table = await screen.findByRole('table', { name: /Stock movements for this part/ })
    await within(table).findByText('+50')
    const headers = within(table).getAllByRole('columnheader').map((cell) => cell.textContent?.trim())
    expect(headers).toEqual(['Date', 'Movement', 'Reference', 'Qty', 'Balance'])
  })

  it('opens the stock ledger dialog from Adjust stock', async () => {
    const user = userEvent.setup()
    mountPart('BP-FR-220', { movements: fakeMovements(), branchStock: null, insights: null, procurement: null, partRequests: null })
    const adjust = await screen.findByRole('button', { name: /Adjust stock/ })
    expect(adjust).toBeEnabled()
    await user.click(adjust)
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('button', { name: /Receive Stock/ })).toBeInTheDocument()
  })

  it('counts the units job cards are waiting for from open part requests', async () => {
    const requests = fakeRequests([
      partRequest({ status: 'requested', qty: 2 }),
      partRequest({ id: 'pr-2', status: 'approved', qty: 1 }),
      partRequest({ id: 'pr-3', status: 'issued', qty: 5 }),
      partRequest({ id: 'pr-4', partSku: 'OF-TY-118', qty: 9 }),
      // Raised for another part that carried this SKU then: the recorded part decides.
      partRequest({ id: 'pr-5', partId: '01OTHERPART', qty: 7 }),
    ])
    mountPart('BP-FR-220', { movements: null, branchStock: null, insights: null, procurement: null, partRequests: requests })
    const needed = await screen.findByRole('group', { name: /Needed by jobs/ })
    await waitFor(() => expect(within(needed).getByText('3')).toBeInTheDocument())
  })

  it('derives suppliers from purchase-order lines that carry the SKU', async () => {
    const api = fakeProcurement([poLine()], [poRow(), poRow({ id: 'PO-2026-0091', code: 'PO-2026-0091', status: 'draft' })])
    mountPart('BP-FR-220', { movements: null, branchStock: null, insights: null, procurement: api, partRequests: null })
    expect(await screen.findByText('United Auto Parts Co.')).toBeInTheDocument()
    // The draft order is not a purchase, so only one lines request is made.
    expect(api.purchaseOrderLines).toHaveBeenCalledTimes(1)
  })

  it('shows not found for an unknown SKU', async () => {
    mountPart('NO-SUCH-SKU', { movements: null, branchStock: null, insights: null, procurement: null, partRequests: null })
    expect(await screen.findByText('Part not found')).toBeInTheDocument()
  })

  it('shows a load error with Retry when the movements fail', async () => {
    const movements = fakeMovements()
    movements.list = vi.fn(async () => {
      throw new RepositoryError('internal', 'boom', { status: 500 })
    })
    mountPart('BP-FR-220', { movements, branchStock: null, insights: null, procurement: null, partRequests: null })
    expect(await screen.findByText("Couldn't load the movements")).toBeInTheDocument()
  })

  it('suppliersFromLines keeps the most recent price per supplier', () => {
    const orders = [
      poRow({ code: 'PO-2', supplierName: 'A' }),
      poRow({ code: 'PO-1', supplierName: 'A' }),
      poRow({ code: 'PO-0', supplierName: 'B' }),
    ]
    const lines = [
      [{ partSku: 'bp-fr-220', unitPriceHalalas: 3000 }],
      [{ partSku: 'BP-FR-220', unitPriceHalalas: 2500 }],
      [{ partSku: 'OTHER', unitPriceHalalas: 100 }],
    ]
    expect(suppliersFromLines('BP-FR-220', orders, lines)).toEqual([
      { supplierName: 'A', orders: 2, lastUnitPriceHalalas: 3000, lastOrderCode: 'PO-2', lastOrderedAt: orders[0]!.orderedAt },
    ])
  })
})

/* ═════════════════════════════════════ the static routes (`?po=` / `?id=`) */

describe('GoodsReceipt on its static route', () => {
  it('reads the order from ?po=', async () => {
    const api = fakeProcurement([poLine()])
    const loadOrder = vi.fn(async () => poRow())
    const Screen = () => <GoodsReceipt api={api} loadOrder={loadOrder} partRequests={fakeRequests([])} />
    mount(Screen, '/goods-receipt', '/goods-receipt?po=PO-2026-0090', 'procurement')

    await screen.findByRole('textbox', { name: /Receiving now: Brake Pads \(Front\)/ })
    expect(loadOrder).toHaveBeenCalledWith('PO-2026-0090')
  })

  it('with no order offers the purchase orders to choose from instead of loading one', async () => {
    const api = fakeProcurement([poLine()])
    const loadOrder = vi.fn(async () => poRow())
    const Screen = () => <GoodsReceipt api={api} loadOrder={loadOrder} partRequests={fakeRequests([])} />
    mount(Screen, '/goods-receipt', '/goods-receipt', 'procurement')

    expect(await screen.findByText('Choose a purchase order to receive')).toBeInTheDocument()
    expect(loadOrder).not.toHaveBeenCalled()
    expect(api.receivePurchaseOrder).not.toHaveBeenCalled()
  })
})

describe('PartDetail on its static route', () => {
  const none = { movements: null, branchStock: null, insights: null, procurement: null, partRequests: null }

  it('reads the part from ?id=', async () => {
    const Screen = () => <PartDetail {...none} />
    mount(Screen, '/part-detail', '/part-detail?id=BP-FR-220', 'manager')
    expect(await screen.findByRole('heading', { level: 1, name: 'Brake Pads (Front)' })).toBeInTheDocument()
  })

  it('with no part offers the parts to choose from rather than the first one', async () => {
    const Screen = () => <PartDetail {...none} />
    mount(Screen, '/part-detail', '/part-detail', 'manager')
    expect(await screen.findByText('Choose a part')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: 'Brake Pads (Front)' })).toBeNull()
  })
})
