import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen, renderWithProviders } from './helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form). */
import { PartsDesk } from '@/screens/parts/PartsDesk'
import { PartsApproval } from '@/screens/parts/PartsApproval'
import { PartsReceiving } from '@/screens/parts/PartsReceiving'

/** The spare parts flow screens P1–P3 (`screens/parts/Parts{Desk,Approval,
 *  Receiving}.tsx`). The server's answers are mocked at the repository seam, so
 *  what is proven is the screens' own behaviour: a suggestion is never applied
 *  by itself, a refusal blocks in the server's words, the customer's totals are
 *  computed from sale prices, and a damaged delivery ends in an expected credit
 *  note rather than an edited invoice. */

const api = vi.hoisted(() => ({
  createRequest: vi.fn(),
  requestsForJob: vi.fn(),
  getRequest: vi.fn(),
  createRfq: vi.fn(),
  recordQuote: vi.fn(),
  pickQuote: vi.fn(),
  sendToCustomer: vi.fn(),
  offer: vi.fn(),
  decide: vi.fn(),
  match: vi.fn(),
  receive: vi.fn(),
  issue: vi.fn(),
  returnDamaged: vi.fn(),
  returnLine: vi.fn(),
}))
const paged = vi.hoisted(() => ({ calls: [] as unknown[], state: { data: { rows: [] as Record<string, unknown>[] }, isLoading: false, isError: false, error: null as unknown, refetch: () => undefined } }))
const procurementApi = vi.hoisted(() => ({ purchaseOrderLines: vi.fn() }))
const rows = vi.hoisted(
  () => ({ suppliers: [], technicians: [], jobs: [], purchaseOrders: [] }) as Record<string, Record<string, unknown>[]>,
)

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, partsFlowApi: api, procurement: procurementApi, adminRemainderApi: null }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    usePagedCollection: (_key: string, query: unknown) => {
      paged.calls.push(query)
      return paged.state
    },
    useCollection: (key: string) => ({ data: rows[key] ?? [], isLoading: false, isError: false, error: null, refetch: () => undefined }),
    useEntity: (key: string, id: string | undefined) => ({
      data: (rows[key] ?? []).find((row) => row._id === id),
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
  }
})

const { RepositoryError } = await import('@/data/repository')
const { PARTS_FLOW_MESSAGES } = await import('@contract')

const ID = (n: number) => `01HZZZZZZZZZZZZZZZZZZZZ${String(n).padStart(3, '0')}`

/** Prices in halalas: 380.00 + 45.00 + 460.00 + 720.00 = 1,605.00. */
function offer(overrides: Record<string, unknown> = {}) {
  return {
    id: ID(1),
    code: 'PR-2026-0187',
    jobCode: 'JC-2026-04418',
    vehicleLabel: 'Toyota Camry 2021',
    status: 'sent_to_customer',
    priceValidUntil: '2099-01-01T20:59:59.000Z',
    expired: false,
    keepOldParts: false,
    workshopPhone: null,
    totals: { subtotalHalalas: 160500, vatHalalas: 24075, totalHalalas: 184575 },
    lines: [
      { lineId: ID(11), description: 'Front brake pads', partSku: '04465-33471', qty: 1, source: 'stock', partKind: null, etaDays: null, saleUnitHalalas: 38000, lineTotalHalalas: 38000, state: 'reserved' },
      { lineId: ID(12), description: 'Oil filter', partSku: '90915-YZZD2', qty: 1, source: 'stock', partKind: null, etaDays: null, saleUnitHalalas: 4500, lineTotalHalalas: 4500, state: 'reserved' },
      { lineId: ID(13), description: 'Front-right ABS sensor', partSku: '89542-06070', qty: 1, source: 'supplier', partKind: 'oem', etaDays: 1, saleUnitHalalas: 46000, lineTotalHalalas: 46000, state: 'picked' },
      { lineId: ID(14), description: 'Front brake disc', partSku: '43512-06190', qty: 2, source: 'supplier', partKind: 'oem', etaDays: 1, saleUnitHalalas: 36000, lineTotalHalalas: 72000, state: 'picked' },
    ],
    ...overrides,
  }
}

function quote(n: number, supplierName: string, partKind: 'oem' | 'aftermarket', unitCostHalalas: number, etaDays: number) {
  return { id: ID(100 + n), rfqId: ID(90), supplierId: ID(200 + n), supplierName, partKind, unitCostHalalas, etaDays, note: null, recordedAt: '2026-11-29T08:00:00Z' }
}

function request(overrides: Record<string, unknown> = {}) {
  const quotes = [
    quote(1, 'Al Rayyan Spare Parts', 'oem', 48500, 0),
    quote(2, 'United Gulf Parts', 'oem', 46000, 1),
    quote(3, 'Al Masar Trading', 'aftermarket', 31200, 2),
  ]
  return {
    id: ID(1),
    code: 'PR-2026-0187',
    jobCardId: ID(2),
    jobCode: 'JC-2026-04418',
    vehicleLabel: 'Toyota Camry 2021',
    status: 'open',
    step: 'pick',
    markupBps: null,
    sentAt: null,
    priceValidUntil: null,
    keepOldParts: false,
    totals: null,
    lines: [
      { id: ID(11), code: 'L1', partSku: '04465-33471', partId: ID(21), description: 'Front brake pads', qty: 1, onHandAtRequest: 12, state: 'reserved', status: 'reserved', saleUnitHalalas: 38000, chosenQuoteId: null, chosenBy: null, chosenAt: null, purchaseOrderLineId: null, rfq: null },
      {
        id: ID(13), code: 'L3', partSku: '89542-06070', partId: ID(23), description: 'Front-right ABS sensor', qty: 1, onHandAtRequest: 0,
        state: 'rfq', status: 'rfq', saleUnitHalalas: null, chosenQuoteId: null, chosenBy: null, chosenAt: null, purchaseOrderLineId: null,
        rfq: {
          id: ID(90), code: 'RFQ-2026-0342', supplierIds: quotes.map((q) => q.supplierId), quotes,
          suggestion: { quoteId: quotes[1]!.id, suggestionOnly: true, label: 'اقتراح فقط · Suggestion only', reason: 'Lowest price for a genuine (OEM) part, delivered 1 day(s).', reasonAr: 'أقل سعر لقطعة أصلية مع توريد خلال 1 يوم.' },
        },
      },
    ],
    ...overrides,
  }
}

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset()
  procurementApi.purchaseOrderLines.mockReset()
  for (const key of Object.keys(rows)) rows[key] = []
  window.localStorage.clear()
})
afterEach(() => vi.restoreAllMocks())

/* ═══════════════════════════════════════════════════════════════ P1 */

describe('P1 · Parts desk', () => {
  it('shows the server suggestion as a suggestion only and never picks it by itself', async () => {
    api.getRequest.mockResolvedValue(request())
    renderScreen(PartsDesk, { role: 'parts', route: `/parts-desk?id=${ID(1)}` })

    const card = await screen.findByRole('region', { name: 'Suggestion only' })
    expect(within(card).getByText(/Suggested: United Gulf Parts/)).toBeInTheDocument()
    expect(within(card).getByText(/Lowest price for a genuine/)).toBeInTheDocument()
    /* The suggestion carries its fixed label on the suggested quote too. */
    expect(screen.getAllByText('اقتراح فقط · Suggestion only').length).toBeGreaterThan(0)

    /* Nothing is chosen: no quote button is pressed, and no pick was sent. */
    for (const button of screen.getAllByRole('button', { name: /Choose · / })) {
      expect(button).toHaveAttribute('aria-pressed', 'false')
    }
    expect(api.pickQuote).not.toHaveBeenCalled()
  })

  it('picks a supplier only when the storekeeper presses Choose', async () => {
    api.getRequest.mockResolvedValue(request())
    api.pickQuote.mockResolvedValue(request())
    renderScreen(PartsDesk, { role: 'parts', route: `/parts-desk?id=${ID(1)}` })

    fireEvent.click(await screen.findByRole('button', { name: /Choose.*Al Masar Trading/ }))
    await waitFor(() => expect(api.pickQuote).toHaveBeenCalledWith(ID(13), ID(103)))
  })

  it('blocks sending while the parts markup is unset, in the server’s own words', async () => {
    api.getRequest.mockResolvedValue(request())
    api.sendToCustomer.mockRejectedValue(
      new RepositoryError('rule_violated', PARTS_FLOW_MESSAGES.markupUnset.en, {
        status: 422,
        field: 'markupBps',
        messages: PARTS_FLOW_MESSAGES.markupUnset,
      }),
    )
    renderScreen(PartsDesk, { role: 'parts', route: `/parts-desk?id=${ID(1)}` })

    fireEvent.click(await screen.findByRole('button', { name: /Send to customer for approval/ }))
    const blocked = await screen.findByTestId('parts-refusal-markupUnset')
    expect(blocked).toHaveTextContent(PARTS_FLOW_MESSAGES.markupUnset.en)
    expect(screen.getByRole('link', { name: 'Open settings' })).toHaveAttribute('href', '/settings')
  })

  it('renders the Arabic wording of the same refusal in an Arabic session', async () => {
    api.getRequest.mockResolvedValue(request())
    api.sendToCustomer.mockRejectedValue(
      new RepositoryError('rule_violated', PARTS_FLOW_MESSAGES.markupUnset.en, {
        status: 422,
        field: 'markupBps',
        messages: PARTS_FLOW_MESSAGES.markupUnset,
      }),
    )
    renderScreen(PartsDesk, { role: 'parts', language: 'ar', route: `/parts-desk?id=${ID(1)}` })

    fireEvent.click(await screen.findByRole('button', { name: /إرسال للعميل للموافقة/ }))
    expect(await screen.findByTestId('parts-refusal-markupUnset')).toHaveTextContent(PARTS_FLOW_MESSAGES.markupUnset.ar)
  })

  it('names a supplier-cost-free table: sale price is empty until a supplier is chosen', async () => {
    api.getRequest.mockResolvedValue(request())
    renderScreen(PartsDesk, { role: 'parts', route: `/parts-desk?id=${ID(1)}` })
    await screen.findByText('Front-right ABS sensor')
    expect(screen.getByText('After the supplier is chosen')).toBeInTheDocument()
    expect(screen.getByText('380.00 SAR')).toBeInTheDocument()
  })
})

/* ═══════════════════════════════════════════════════════════════ P2 */

describe('P2 · Customer approves parts', () => {
  const route = `/customer-app/parts-approval?id=${ID(1)}`

  it('dials the workshop only when the offer carries its number', async () => {
    api.offer.mockResolvedValue(offer())
    const first = renderScreen(PartsApproval, { role: 'customer', route })
    await screen.findByText('Front brake pads')
    expect(screen.getByText(/Contact your workshop/)).toBeInTheDocument()
    expect(document.querySelector('a[href^="tel:"]')).toBeNull()
    first.unmount()

    api.offer.mockResolvedValue(offer({ workshopPhone: '+966 11 555 0142' }))
    renderScreen(PartsApproval, { role: 'customer', route })
    await screen.findByText('Front brake pads')
    const call = document.querySelector('a[href^="tel:"]')
    expect(call).toHaveAttribute('href', 'tel:+966115550142')
    expect(call?.querySelector('[dir="ltr"].font-mono')).toHaveTextContent('+966 11 555 0142')
  })

  it('computes subtotal, VAT and total from the sale prices: 1,605.00 / 240.75 / 1,845.75', async () => {
    api.offer.mockResolvedValue(offer())
    renderScreen(PartsApproval, { role: 'customer', route })

    await screen.findByText('Front brake pads')
    expect(screen.getByText('1,605.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('240.75 SAR')).toBeInTheDocument()
    expect(screen.getByText('1,845.75 SAR')).toBeInTheDocument()
    /* Sale prices only: nothing about suppliers reaches this screen. */
    expect(screen.queryByText(/Gulf|Rayyan|Masar/)).not.toBeInTheDocument()
  })

  it('shows the expired state and offers no approval once the price has lapsed', async () => {
    api.offer.mockResolvedValue(offer({ expired: true, priceValidUntil: '2026-11-28T20:59:59.000Z' }))
    renderScreen(PartsApproval, { role: 'customer', route })

    expect(await screen.findByTestId('parts-offer-expired')).toHaveTextContent(PARTS_FLOW_MESSAGES.priceExpired.en)
    expect(screen.queryByRole('button', { name: /Approve parts/ })).not.toBeInTheDocument()
    expect(api.decide).not.toHaveBeenCalled()
  })

  it('does not send a rejection without a reason', async () => {
    api.offer.mockResolvedValue(offer())
    renderScreen(PartsApproval, { role: 'customer', route })

    fireEvent.click(await screen.findByRole('button', { name: /Reject or modify/, expanded: false }))
    fireEvent.click(screen.getByRole('button', { name: /Reject all parts/ }))
    expect(await screen.findByText('Say why the parts are rejected or what to change.')).toBeInTheDocument()
    expect(api.decide).not.toHaveBeenCalled()

    api.decide.mockResolvedValue({ offer: offer({ status: 'customer_rejected' }) })
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Too expensive' } })
    fireEvent.click(screen.getByRole('button', { name: /Reject all parts/ }))
    await waitFor(() => expect(api.decide).toHaveBeenCalledWith(ID(1), { decision: 'reject', keepOldParts: false, note: 'Too expensive' }))
    expect(await screen.findByTestId('parts-offer-rejected')).toBeInTheDocument()
  })

  it('approves with the keep-old-parts choice and then shows the approved state', async () => {
    api.offer.mockResolvedValue(offer())
    api.decide.mockResolvedValue({ offer: offer({ status: 'customer_approved', keepOldParts: true }) })
    renderScreen(PartsApproval, { role: 'customer', route })

    fireEvent.click(await screen.findByRole('checkbox', { name: /Keep my old parts/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Approve parts/ }))
    await waitFor(() => expect(api.decide).toHaveBeenCalledWith(ID(1), { decision: 'approve', keepOldParts: true }))
    expect(await screen.findByTestId('parts-offer-approved')).toBeInTheDocument()
  })

  it('renders right-to-left in Arabic with the mockup wording and the same totals', async () => {
    api.offer.mockResolvedValue(offer())
    renderScreen(PartsApproval, { role: 'customer', language: 'ar', route })

    await screen.findByText('Front brake pads')
    expect(screen.getByRole('button', { name: /موافقة على القطع/ })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /احتفظ بالقطع القديمة لي/ })).toBeInTheDocument()
    expect(screen.getByText('1,845.75 SAR')).toBeInTheDocument()
    expect(document.documentElement).toHaveAttribute('dir', 'rtl')
  })

  it('renders left-to-right in English', async () => {
    api.offer.mockResolvedValue(offer())
    renderWithProviders(<PartsApproval />, { role: 'customer', language: 'en', route })
    await screen.findByText('Front brake pads')
    expect(document.documentElement).toHaveAttribute('dir', 'ltr')
  })
})

/* ═══════════════════════════════════════════════════════════════ P3 */

const poLines = [
  { _id: ID(31), partSku: '89542-06070', description: 'Front-right ABS sensor', descriptionAr: null, qty: 1, receivedQty: 0, unitPriceHalalas: 46000, lineTotalHalalas: 46000, sort: 1 },
  { _id: ID(32), partSku: '43512-06190', description: 'Front brake disc', descriptionAr: null, qty: 2, receivedQty: 0, unitPriceHalalas: 36000, lineTotalHalalas: 72000, sort: 2 },
]

function matchOf(status: 'matched' | 'mismatch' | 'awaiting_invoice') {
  const mismatch = status === 'mismatch'
  return {
    purchaseOrderId: ID(30),
    purchaseOrderCode: 'PO-2026-0291',
    status,
    lines: [
      { purchaseOrderLineId: ID(32), partSku: '43512-06190', description: 'Front brake disc', orderedQty: 2, orderedUnitHalalas: 36000, receivedQty: 2, acceptedQty: 1, damagedQty: 1, invoicedQty: mismatch ? 1 : null, invoicedUnitHalalas: mismatch ? 36000 : null, qtyMismatch: mismatch, priceMismatch: false, status },
    ],
  }
}

describe('P3 · Receive, issue & returns', () => {
  const route = `/parts-receiving?po=${ID(30)}`
  beforeEach(() => {
    rows.purchaseOrders = [{ _id: ID(30), code: 'PO-2026-0291', supplierName: 'United Gulf Parts', status: 'sent' }]
    procurementApi.purchaseOrderLines.mockResolvedValue({ rows: poLines })
  })

  it('flags a 3-way mismatch in words, not by colour alone', async () => {
    api.match.mockResolvedValue(matchOf('mismatch'))
    renderScreen(PartsReceiving, { role: 'parts', route })

    expect(await screen.findByTestId('parts-match-status')).toHaveTextContent('Mismatch')
    expect(screen.getByText('Quantity differs from the receipt')).toBeInTheDocument()
    expect(screen.getByText(/never by editing the invoice/)).toBeInTheDocument()
  })

  it('lists orders newest first by a field the server can sort, and shows the error state when the list fails', async () => {
    paged.calls.length = 0
    paged.state.data = { rows: [{ _id: ID(30), code: 'PO-2026-0291', supplierName: 'United Gulf Parts', status: 'sent' }] }
    renderScreen(PartsReceiving, { role: 'parts', route: '/parts-receiving' })
    expect(await screen.findByText('PO-2026-0291')).toBeInTheDocument()
    expect(paged.calls[0]).toMatchObject({ sort: 'createdAt:desc' })
    cleanup()

    paged.state.isError = true
    paged.state.error = new RepositoryError('validation', 'bad request', { status: 400, messages: { en: 'Cannot sort on that field.', ar: 'لا يمكن الترتيب بهذا الحقل.' } })
    renderScreen(PartsReceiving, { role: 'parts', route: '/parts-receiving' })
    expect(await screen.findByText(/Couldn't load the purchase orders/)).toBeInTheDocument()
    expect(screen.queryByText(/Loading purchase orders/)).not.toBeInTheDocument()
    paged.state.isError = false
    paged.state.error = null
  })

  it('says the invoice is still awaited when none is recorded', async () => {
    api.match.mockResolvedValue(matchOf('awaiting_invoice'))
    renderScreen(PartsReceiving, { role: 'parts', route })
    expect((await screen.findAllByText('Waiting for the invoice')).length).toBeGreaterThan(0)
  })

  it('splits a damaged delivery, returns it, and shows the expected credit note', async () => {
    api.match.mockResolvedValue(matchOf('awaiting_invoice'))
    api.receive.mockResolvedValue({
      goodsReceipt: {
        id: ID(40), code: 'GRN-2026-0233', purchaseOrderId: ID(30), photoRefs: [], receivedValueHalalas: 118000,
        lines: [{ id: ID(41), purchaseOrderLineId: ID(32), jobPartRequestId: null, receivedQty: 2, damagedQty: 1, acceptedQty: 1, binLocation: 'B-11-1', unitCostHalalas: 36000, receivedValueHalalas: 72000 }],
      },
    })
    api.returnDamaged.mockResolvedValue({
      id: ID(50), code: 'RET-2026-0007', reason: 'damaged_on_arrival', qty: 1, goodsReceiptLineId: ID(41), jobPartRequestId: null, status: 'requested',
      expectedCreditNote: { id: ID(51), supplierReturnId: ID(50), supplierId: ID(200), amountHalalas: 36000, subtotalHalalas: 36000, vatHalalas: 5400, totalHalalas: 41400, status: 'expected' },
    })
    renderScreen(PartsReceiving, { role: 'parts', route })

    const damaged = await screen.findByRole('textbox', { name: /Damaged on arrival · Front brake disc/ })
    fireEvent.change(damaged, { target: { value: '1' } })
    await waitFor(() => expect(document.body.textContent).toMatch(/1 good · 1 damaged/))
    fireEvent.change(screen.getByRole('textbox', { name: /Bin location · Front brake disc/ }), { target: { value: 'B-11-1' } })

    fireEvent.click(screen.getByRole('button', { name: /Confirm receipt/ }))
    await waitFor(() => expect(api.receive).toHaveBeenCalled())
    const [, body, key] = api.receive.mock.calls[0]!
    expect(body.lines).toContainEqual({ lineId: ID(32), qty: 2, damagedQty: 1, binLocation: 'B-11-1' })
    expect(String(key).length).toBeGreaterThanOrEqual(8)

    const panel = await screen.findByTestId('parts-return')
    fireEvent.click(within(panel).getByRole('button', { name: /Create return request/ }))
    await waitFor(() => expect(api.returnDamaged).toHaveBeenCalledWith(ID(41), { qty: 1 }))
    const credit = await screen.findByTestId('parts-expected-credit')
    expect(credit).toHaveTextContent('360.00 SAR')
    expect(credit).toHaveTextContent('54.00 SAR')
    expect(credit).toHaveTextContent('414.00 SAR')
    expect(credit).toHaveTextContent('VAT 15%')
    expect(credit).toHaveTextContent('Expected credit note')
    expect(screen.getByText(/The supplier invoice is never edited/)).toBeInTheDocument()
  })

  it('offers to record a replacement wait only while a line is still missing units', async () => {
    api.match.mockResolvedValue(matchOf('awaiting_invoice'))
    const [first] = request().lines
    api.getRequest.mockResolvedValue(
      request({
        lines: [
          { ...first, id: ID(61), description: 'Fully received part', state: 'received' },
          { ...first, id: ID(62), description: 'Part still on order', state: 'ordered' },
        ],
      }),
    )
    renderScreen(PartsReceiving, { role: 'parts', route: `${route}&request=${ID(1)}` })

    const list = await screen.findByRole('list', { name: 'Parts to issue' })
    const [received, ordered] = within(list).getAllByRole('listitem')
    expect(within(received!).getByRole('button', { name: 'Issue' })).toBeInTheDocument()
    expect(received).not.toHaveTextContent('Waiting for replacement')
    expect(within(received!).queryByRole('button', { name: 'Record waiting' })).not.toBeInTheDocument()
    expect(within(ordered!).getByRole('button', { name: 'Record waiting' })).toBeInTheDocument()
  })

  it('renders in Arabic with the mockup’s section names', async () => {
    api.match.mockResolvedValue(matchOf('mismatch'))
    renderScreen(PartsReceiving, { role: 'parts', language: 'ar', route })
    expect(await screen.findByText('بنود الاستلام')).toBeInTheDocument()
    expect(screen.getAllByText('مطابقة ثلاثية').length).toBeGreaterThan(0)
    expect(document.documentElement).toHaveAttribute('dir', 'rtl')
  })
})
