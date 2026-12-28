import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { renderScreen } from '../helpers/render'
import { PurchaseOrderDetail } from '@/screens/accounting/PurchaseOrderDetail'
import { SupplierBillDetail } from '@/screens/accounting/SupplierBillDetail'

/** The purchase order and the supplier bill on a phone (390 × 844).
 *
 *  Both are `DetailPage` documents: the lines turn into cards, and what this
 *  proves is the screens' own phone branch — the totals under the cards stack
 *  one full-width line each, the facts sit two to a row, and the bill's link to
 *  its order becomes a thumb-sized button. The data seams are mocked the way
 *  `tests/ledger-tabs.test.tsx` mocks them. */

const ledger = vi.hoisted(() => ({
  journalItems: vi.fn(),
  billLines: vi.fn(),
  purchaseOrderLines: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    /* The procurement seam the purchase-order screen reads its lines through. */
    procurement: { purchaseOrderLines: ledger.purchaseOrderLines },
  }
})

vi.mock('@/screens/accounting/ledger-documents-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/accounting/ledger-documents-api')>()
  return { ...actual, journalItems: ledger.journalItems, billLines: ledger.billLines }
})

const rows = vi.hoisted(() => ({
  invoices: [] as Record<string, unknown>[],
  invoiceLines: [] as Record<string, unknown>[],
  invoicePayments: [] as Record<string, unknown>[],
  supplierBills: [] as Record<string, unknown>[],
  purchaseOrders: [] as Record<string, unknown>[],
  journalEntries: [] as Record<string, unknown>[],
}))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  const find = (key: string, ref?: string) =>
    (rows[key] ?? []).find((row) => row.id === ref || row._id === ref)
  return {
    ...actual,
    useCollection: (key: string) => ({
      data: rows[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    useEntity: (key: string, id?: string) => ({
      data: find(key, id),
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    useRecord: (key: string, ref?: string) => ({
      data: find(key, ref),
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
  }
})

function serverBill(over: Record<string, unknown> = {}) {
  return {
    _id: '01JX000000000000000000000B',
    _version: 1,
    id: 'BILL-2026-0001',
    code: 'BILL-2026-0001',
    supplierId: '01JX000000000000000000000S',
    supplier: 'Gulf Parts Trading',
    supplierBillNumber: 'SUP-INV-8821',
    supplierVatNumber: '300000000000003',
    billDate: '2026-07-02',
    dueDate: '2026-08-01',
    purchaseOrderId: '01JX000000000000000000000P',
    purchaseOrderCode: 'PO-0001',
    expenseAccountCode: '6000',
    status: 'posted',
    netHalalas: 100_000,
    vatHalalas: 15_000,
    grossHalalas: 115_000,
    paidHalalas: 0,
    balanceHalalas: 115_000,
    accrualClearedHalalas: 0,
    net: 'SAR 1,000',
    vat: 'SAR 150',
    gross: 'SAR 1,150',
    balance: 'SAR 1,150',
    postedAt: '2026-07-03T08:00:00.000Z',
    voidedAt: null,
    voidReason: null,
    notes: null,
    ...over,
  }
}

function serverOrder(over: Record<string, unknown> = {}) {
  return {
    _id: '01JX000000000000000000000P',
    _version: 1,
    id: 'PO-0001',
    code: 'PO-0001',
    supplierId: '01JX000000000000000000000S',
    supplierName: 'Gulf Parts Trading',
    requisitionId: null,
    status: 'received',
    amount: 'SAR 1,150',
    subtotalHalalas: 100_000,
    taxHalalas: 15_000,
    totalHalalas: 115_000,
    orderedAt: '2026-06-30T08:00:00.000Z',
    expectedAt: '2026-07-05T00:00:00.000Z',
    submittedBy: null,
    approvedBy: null,
    branchId: null,
    approvedAt: '2026-06-30T09:00:00.000Z',
    receivedAt: '2026-07-04T10:00:00.000Z',
    ...over,
  }
}

/** What the bill's lines read answers: the linked order's lines. */
function billLinesFor(code: string) {
  return {
    purchaseOrder: {
      id: '01JX000000000000000000000P',
      code: 'PO-0001',
      status: 'received',
      supplierName: 'Gulf Parts Trading',
      expectedAt: '2026-07-05T00:00:00.000Z',
      subtotalHalalas: 100_000,
      taxHalalas: 15_000,
      totalHalalas: 115_000,
    },
    lines: [
      {
        label: `${code}: Brake pads`,
        product: 'BP-1',
        description: 'Brake pads',
        descriptionAr: null,
        qty: 2,
        receivedQty: 2,
        unitPriceHalalas: 50_000,
        lineTotalHalalas: 100_000,
        purchaseOrderCode: code,
      },
    ],
    origin: 'purchase_order' as const,
  }
}

beforeEach(() => {
  rows.supplierBills = [serverBill()]
  rows.purchaseOrders = [serverOrder()]
  ledger.journalItems.mockResolvedValue({ kind: 'bill', id: 'x', code: 'x', entries: [] })
  ledger.billLines.mockResolvedValue(billLinesFor('PO-0001'))
  ledger.purchaseOrderLines.mockResolvedValue({
    rows: [
      {
        _id: '01JX000000000000000000000PL',
        partSku: 'BP-1',
        description: 'Brake pads',
        descriptionAr: null,
        qty: 2,
        receivedQty: 2,
        unitPriceHalalas: 50_000,
        lineTotalHalalas: 100_000,
        sort: 0,
      },
    ],
  })
})

afterEach(() => vi.clearAllMocks())

/** The stacked totals block: the element holding the «Untaxed Amount» line. */
function totalsBlock() {
  return screen.getByText('Untaxed Amount').parentElement!.parentElement!
}

describe('PurchaseOrderDetail on a phone', () => {
  it('shows the lines as cards and stacks the totals under them', async () => {
    setViewportWidth(390)
    renderScreen(PurchaseOrderDetail, { role: 'accountant', route: '/purchase-order-detail?id=PO-0001' })
    expect(await screen.findByText('Brake pads')).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
    expect(totalsBlock()).toHaveClass('flex-col')
  })

  it('offers Receive to a role that may, for an order goods can come in against', async () => {
    setViewportWidth(390)
    rows.purchaseOrders = [serverOrder({ status: 'sent' })]
    const route = '/purchase-order-detail?id=PO-0001'
    const { unmount } = renderScreen(PurchaseOrderDetail, { role: 'procurement', route })
    expect(await screen.findByRole('button', { name: 'Receive goods' })).toBeInTheDocument()
    unmount()

    const reader = renderScreen(PurchaseOrderDetail, { role: 'accountant', route })
    expect(await screen.findByText('Brake pads')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Receive goods' })).toBeNull()
    reader.unmount()

    rows.purchaseOrders = [serverOrder({ status: 'draft' })]
    renderScreen(PurchaseOrderDetail, { role: 'procurement', route })
    expect(await screen.findByText('Brake pads')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Receive goods' })).toBeNull()
  })

  it('keeps the totals in one row on a wide screen', async () => {
    renderScreen(PurchaseOrderDetail, { role: 'accountant', route: '/purchase-order-detail?id=PO-0001' })
    expect(await screen.findByText('Brake pads')).toBeInTheDocument()
    expect(totalsBlock()).toHaveClass('justify-end')
  })
})

describe('SupplierBillDetail on a phone', () => {
  it('stacks the totals and turns the link to the order into a full-width button', async () => {
    const user = userEvent.setup()
    setViewportWidth(390)
    renderScreen(SupplierBillDetail, { role: 'accountant', route: '/supplier-bill-detail?id=BILL-2026-0001' })
    expect((await screen.findAllByText(/Brake pads/)).length).toBeGreaterThan(0)
    expect(screen.queryByRole('table')).toBeNull()
    expect(totalsBlock()).toHaveClass('flex-col')

    await user.click(screen.getByRole('tab', { name: /Purchase Order/ }))
    expect(await screen.findByRole('link', { name: /Open the purchase order/ })).toHaveClass('w-full', 'min-h-11')
  })
})
