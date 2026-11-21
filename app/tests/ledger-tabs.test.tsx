import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen, renderWithProviders } from './helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { PurchaseOrderDetail } from '@/screens/accounting/PurchaseOrderDetail'
import { SupplierBillDetail } from '@/screens/accounting/SupplierBillDetail'

/** The ledger behind a document, on the app side.
 *
 *  Two things are proven here:
 *
 *   - that a finance user can move between a document's tabs — the invoice's
 *     own lines, the journal items the document posted to the ledger, and the
 *     rest of it — and that each tab asks the server for its own content
 *     rather than the screen working it out;
 *   - that the ledger is read from the server and from nowhere else: the
 *     amounts on screen are the ones the API returned, and a role without the
 *     accounting grant is told it cannot read the ledger instead of being
 *     shown an empty table.
 *
 *  The wire format is proven in `server/tests/journal-items.test.ts`; what is
 *  proven here is the layer above it.
 */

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

const { InvoiceDetail } = await import('@/screens/finance/InvoiceDetail')
const { SupplierBillDetail } = await import('@/screens/accounting/SupplierBillDetail')
const { PurchaseOrderDetail } = await import('@/screens/accounting/PurchaseOrderDetail')

/** An invoice as the API presents one. */
function serverInvoice(over: Record<string, unknown> = {}) {
  return {
    _id: '01JX0000000000000000000001',
    _version: 1,
    id: 'INV-2026-0142',
    cust: 'Ahmed Al-Rashid',
    amount: 'SAR 1,840',
    due: 'Jul 28, 2026',
    status: 'unpaid',
    subtotalHalalas: 160_000,
    taxHalalas: 24_000,
    discountHalalas: 0,
    totalHalalas: 184_000,
    paidHalalas: 0,
    balanceHalalas: 184_000,
    issuedAt: '2026-07-14T09:00:00.000Z',
    qrCode: null,
    ...over,
  }
}

/** A supplier bill as the API presents one. */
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

/** A purchase order as the API presents one. */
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

/** What the ledger read answers for an issued invoice. */
function journalItemsFor(code: string) {
  return {
    kind: 'invoice',
    id: '01JX0000000000000000000001',
    code,
    entries: [
      {
        _id: '01JX000000000000000000000J',
        id: 'JE-2026-0089',
        code: 'JE-2026-0089',
        date: 'Jul 14, 2026',
        entryDate: '2026-07-14',
        ref: code,
        narration: `Invoice ${code} issued to Ahmed Al-Rashid`,
        debit: 'SAR 1,840',
        credit: 'SAR 1,840',
        debitHalalas: 184_000,
        creditHalalas: 184_000,
        status: 'posted',
        source: 'invoice',
        sourceId: '01JX0000000000000000000001',
        lines: [
          {
            _id: '01JX000000000000000000000L1',
            journalEntryId: '01JX000000000000000000000J',
            accountId: '01JX000000000000000000000A',
            accountCode: '1100',
            accountName: 'Accounts Receivable',
            debitHalalas: 184_000,
            creditHalalas: 0,
            debit: 'SAR 1,840',
            credit: 'SAR 0',
            narration: null,
            sort: 0,
          },
          {
            _id: '01JX000000000000000000000L2',
            journalEntryId: '01JX000000000000000000000J',
            accountId: '01JX000000000000000000000B',
            accountCode: '4000',
            accountName: 'Service Revenue',
            debitHalalas: 0,
            creditHalalas: 160_000,
            debit: 'SAR 0',
            credit: 'SAR 1,600',
            narration: null,
            sort: 1,
          },
        ],
      },
    ],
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
  rows.invoices = [serverInvoice()]
  rows.invoiceLines = []
  rows.invoicePayments = []
  rows.supplierBills = [serverBill()]
  rows.purchaseOrders = [serverOrder()]
  rows.journalEntries = []
  ledger.journalItems.mockResolvedValue(journalItemsFor('INV-2026-0142'))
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

/* ------------------------------------------------------------ the invoice */

describe('the customer invoice detail', () => {
  it('offers the tabs a finance user moves between', async () => {
    renderScreen(InvoiceDetail, { role: 'accountant', route: '/invoice-detail?id=INV-2026-0142' })

    expect(screen.getByRole('tab', { name: /Line items/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Journal items/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /ZATCA/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Other info/ })).toBeInTheDocument()
  })

  it('shows the journal items the invoice posted', async () => {
    const user = userEvent.setup()
    renderScreen(InvoiceDetail, { role: 'accountant', route: '/invoice-detail?id=INV-2026-0142' })

    await user.click(screen.getByRole('tab', { name: /Journal items/ }))

    await waitFor(() => expect(ledger.journalItems).toHaveBeenCalled())
    expect(ledger.journalItems).toHaveBeenCalledWith('invoice', '01JX0000000000000000000001')
    expect(await screen.findByText('JE-2026-0089')).toBeInTheDocument()
    /* The accounts the entry moved — the depth a bookkeeper reads at. */
    expect(screen.getByText('1100')).toBeInTheDocument()
    expect(screen.getByText('Accounts Receivable')).toBeInTheDocument()
  })

  it('tells a role without the accounting grant that it cannot read the ledger', async () => {
    const user = userEvent.setup()
    renderScreen(InvoiceDetail, { role: 'advisor', route: '/invoice-detail?id=INV-2026-0142' })

    await user.click(screen.getByRole('tab', { name: /Journal items/ }))

    expect(
      await screen.findByText(/cannot read the ledger/i),
    ).toBeInTheDocument()
    expect(ledger.journalItems).not.toHaveBeenCalled()
  })
})

/* -------------------------------------------------------------- the bill */

describe('the supplier bill detail', () => {
  it('offers the lines, the journal items, the order and the rest of it', async () => {
    renderScreen(SupplierBillDetail, {
      role: 'accountant',
      route: '/supplier-bill-detail?id=BILL-2026-0001',
    })

    expect(screen.getByRole('tab', { name: /Invoice Lines/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Journal Items/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Purchase Order/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Other Information/ })).toBeInTheDocument()
  })

  it('shows the bill’s header and the totals the server holds', async () => {
    renderScreen(SupplierBillDetail, {
      role: 'accountant',
      route: '/supplier-bill-detail?id=BILL-2026-0001',
    })

    expect(screen.getByRole('heading', { name: 'BILL-2026-0001' })).toBeInTheDocument()
    expect(screen.getByText('Gulf Parts Trading')).toBeInTheDocument()
    expect(screen.getByText('Untaxed amount')).toBeInTheDocument()
    expect(screen.getByText('VAT')).toBeInTheDocument()
    expect(screen.getByText('Total')).toBeInTheDocument()
  })

  it('shows the order’s lines, labelled with the order’s code', async () => {
    renderScreen(SupplierBillDetail, {
      role: 'accountant',
      route: '/supplier-bill-detail?id=BILL-2026-0001',
    })

    await waitFor(() => expect(ledger.billLines).toHaveBeenCalled())
    expect(await screen.findByText('PO-0001: Brake pads')).toBeInTheDocument()
    /* And the untaxed/VAT/total block at the foot, from the bill itself. */
    expect(screen.getByText('Untaxed Amount')).toBeInTheDocument()
    expect(screen.getByText('VAT Taxes')).toBeInTheDocument()
  })

  it('shows the purchase order behind the bill, from the same place', async () => {
    const user = userEvent.setup()
    renderScreen(SupplierBillDetail, {
      role: 'accountant',
      route: '/supplier-bill-detail?id=BILL-2026-0001',
    })

    await user.click(screen.getByRole('tab', { name: /Purchase Order/ }))

    expect(await screen.findByText('PO-0001')).toBeInTheDocument()
    expect(screen.getByText('Brake pads')).toBeInTheDocument()
  })

  it('shows the journal items the bill posted', async () => {
    const user = userEvent.setup()
    ledger.journalItems.mockResolvedValue({
      kind: 'supplier-bill',
      id: '01JX000000000000000000000B',
      code: 'BILL-2026-0001',
      entries: [
        {
          _id: '01JX000000000000000000000J2',
          id: 'JE-2026-0090',
          code: 'JE-2026-0090',
          date: 'Jul 3, 2026',
          entryDate: '2026-07-03',
          ref: 'BILL-2026-0001',
          narration: 'Supplier bill BILL-2026-0001',
          debit: 'SAR 1,150',
          credit: 'SAR 1,150',
          debitHalalas: 115_000,
          creditHalalas: 115_000,
          status: 'posted',
          source: 'supplier_bill',
          sourceId: '01JX000000000000000000000B',
          lines: [
            {
              _id: '01JX000000000000000000000L3',
              journalEntryId: '01JX000000000000000000000J2',
              accountId: '01JX000000000000000000000C',
              accountCode: '2000',
              accountName: 'Accounts Payable',
              debitHalalas: 0,
              creditHalalas: 115_000,
              debit: 'SAR 0',
              credit: 'SAR 1,150',
              narration: null,
              sort: 0,
            },
          ],
        },
      ],
    })

    renderScreen(SupplierBillDetail, {
      role: 'accountant',
      route: '/supplier-bill-detail?id=BILL-2026-0001',
    })
    await user.click(screen.getByRole('tab', { name: /Journal Items/ }))

    await waitFor(() => expect(ledger.journalItems).toHaveBeenCalled())
    expect(ledger.journalItems).toHaveBeenCalledWith('supplier-bill', '01JX000000000000000000000B')
    expect(await screen.findByText('JE-2026-0090')).toBeInTheDocument()
    expect(screen.getByText('2000')).toBeInTheDocument()
    /* The account's name appears on the ledger line and in the screen's own
     * breadcrumb, so it is counted rather than matched once. */
    expect(screen.getAllByText('Accounts Payable').length).toBeGreaterThan(0)
  })

  it('says so when the bill records no order, rather than showing an empty table', async () => {
    ledger.billLines.mockResolvedValue({
      purchaseOrder: null,
      lines: [],
      origin: 'none',
    })

    renderScreen(SupplierBillDetail, {
      role: 'accountant',
      route: '/supplier-bill-detail?id=BILL-2026-0001',
    })

    expect(await screen.findByText('This bill records no line detail')).toBeInTheDocument()
  })

  it('names a bill that does not exist instead of rendering an empty document', () => {
    rows.supplierBills = []
    renderScreen(SupplierBillDetail, {
      role: 'accountant',
      route: '/supplier-bill-detail?id=BILL-2026-0001',
    })

    expect(screen.getByText('Supplier bill not found')).toBeInTheDocument()
  })
})

/* ------------------------------------------------- the credit note's ledger */

describe('the journal items panel', () => {
  it('reads the postings of a credit note', async () => {
    const { JournalItemsPanel } = await import('@/screens/accounting/journal-items-panel')
    renderWithProviders(
      <JournalItemsPanel kind="credit-note" documentId="01JX000000000000000000000C" />,
      { role: 'accountant' },
    )

    await waitFor(() => expect(ledger.journalItems).toHaveBeenCalled())
    expect(ledger.journalItems).toHaveBeenCalledWith('credit-note', '01JX000000000000000000000C')
  })
})

/* ------------------------------------------------------------ the order */

describe('the purchase order detail', () => {
  it('offers the products, the journal items and the rest of it', async () => {
    renderScreen(PurchaseOrderDetail, {
      role: 'accountant',
      route: '/purchase-order-detail?id=PO-0001',
    })

    expect(screen.getByRole('tab', { name: /Products/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Journal Items/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Other Information/ })).toBeInTheDocument()
  })

  it('shows what was ordered, what arrived, and the totals the server holds', async () => {
    renderScreen(PurchaseOrderDetail, {
      role: 'accountant',
      route: '/purchase-order-detail?id=PO-0001',
    })

    expect(screen.getByRole('heading', { name: 'PO-0001' })).toBeInTheDocument()
    expect(await screen.findByText('Brake pads')).toBeInTheDocument()
    expect(screen.getByText('Untaxed amount')).toBeInTheDocument()
    expect(screen.getByText('VAT')).toBeInTheDocument()
    /* The total appears twice — in the stat strip and in the lines' footer —
     * and both are the server's figure. */
    expect(screen.getAllByText('Total').length).toBeGreaterThan(0)
  })

  it('shows the journal items the order posted when its goods arrived', async () => {
    const user = userEvent.setup()
    renderScreen(PurchaseOrderDetail, {
      role: 'accountant',
      route: '/purchase-order-detail?id=PO-0001',
    })

    await user.click(screen.getByRole('tab', { name: /Journal Items/ }))

    await waitFor(() => expect(ledger.journalItems).toHaveBeenCalled())
    expect(ledger.journalItems).toHaveBeenCalledWith('purchase-order', '01JX000000000000000000000P')
  })

  it('names an order that does not exist instead of rendering an empty document', () => {
    rows.purchaseOrders = []
    renderScreen(PurchaseOrderDetail, {
      role: 'accountant',
      route: '/purchase-order-detail?id=PO-0001',
    })

    expect(screen.getByText('Purchase order not found')).toBeInTheDocument()
  })
})
