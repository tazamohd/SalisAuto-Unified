import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { repository, type CollectionKey, type PayablesSummary, type Collection } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** The vendor bill form (`VendorBillView`, Design: VendorBill.dc.html) opened
 *  from Accounts Payable with `?bill=`, and the supplier partner form
 *  (`SupplierForm`, Design: PartnerForm.dc.html) opened from Suppliers with
 *  `?supplier=`.
 *
 *  The bill's match reads the linked order's lines from the procurement API
 *  (mocked here) and draws ordered against received per line; a shortfall is
 *  an orange row, and Post is disabled only when the bill's net exceeds the
 *  received value not yet billed — the post route's own refusal. */

const live = vi.hoisted(() => ({
  isLive: false,
  api: null as Record<string, ReturnType<typeof vi.fn>> | null,
  procurement: null as Record<string, ReturnType<typeof vi.fn>> | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return live.isLive
    },
    get payablesApi() {
      return live.api
    },
    get procurement() {
      return live.procurement
    },
  }
})

const SUMMARY: PayablesSummary = {
  asOf: '2031-06-30',
  openCount: 1,
  outstandingHalalas: 0,
  overdueHalalas: 0,
  dueNext7DaysHalalas: 0,
  buckets: [],
  authority: { ceilingHalalas: null, canCreate: true, canEdit: true, canPost: true, canPay: true, canVoid: true },
}

function bill(overrides: Record<string, unknown>) {
  return {
    supplierId: '01JSUPPLIERXXXXXXXXXXXXXX1',
    supplier: 'Gulf Parts Trading',
    supplierVatNumber: '300000000000003',
    billDate: '2031-05-01',
    dueDate: '2031-06-10',
    purchaseOrderId: '01JPOXXXXXXXXXXXXXXXXXXXX1',
    purchaseOrderCode: 'PO-2031-0007',
    expenseAccountCode: '6000',
    status: 'draft',
    netHalalas: 100_000,
    vatHalalas: 15_000,
    grossHalalas: 115_000,
    paidHalalas: 0,
    balanceHalalas: 115_000,
    accrualClearedHalalas: 0,
    net: '1,000 SAR',
    vat: '150 SAR',
    gross: '1,150 SAR',
    balance: '1,150 SAR',
    postedAt: null,
    voidedAt: null,
    voidReason: null,
    notes: null,
    ...overrides,
  }
}

async function seed(key: CollectionKey, row: Record<string, unknown>): Promise<void> {
  seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>)[key], [row])
}

const LINES = [
  { _id: 'l1', partSku: 'BP-21F', description: 'Front brake pads', descriptionAr: null, qty: 10, receivedQty: 10, unitPriceHalalas: 5_000, lineTotalHalalas: 50_000, sort: 0 },
  { _id: 'l2', partSku: 'OIL-4L', description: 'Engine oil 4L', descriptionAr: null, qty: 10, receivedQty: 6, unitPriceHalalas: 5_000, lineTotalHalalas: 50_000, sort: 1 },
]

beforeEach(() => {
  live.isLive = false
  live.api = null
  live.procurement = null
})

describe('VendorBillView', () => {
  it('draws the match from the order lines, marks the shortfall and allows Post within the received value', async () => {
    await seed('supplierBills', bill({ id: 'BILL-2031-0201', code: 'BILL-2031-0201', supplierBillNumber: 'GP-900', netHalalas: 80_000, vatHalalas: 12_000, grossHalalas: 92_000 }))
    live.isLive = true
    live.api = { summary: vi.fn(async () => SUMMARY) }
    const purchaseOrderLines = vi.fn(async () => ({ rows: LINES }))
    live.procurement = { purchaseOrderLines }
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'accountant', route: '/accounts-payable?bill=BILL-2031-0201' })

    expect(await screen.findByText('Vendor bill')).toBeInTheDocument()
    expect(screen.getAllByText('BILL-2031-0201').length).toBeGreaterThan(0)
    expect(await screen.findByText('Front brake pads')).toBeInTheDocument()
    expect(purchaseOrderLines).toHaveBeenCalledWith('01JPOXXXXXXXXXXXXXXXXXXXX1')
    /* 10 ordered, 6 received: the shortfall is named on an orange row. */
    const short = screen.getByText('4 not received')
    expect(short.closest('tr')?.className).toContain('bg-orange-tint')
    expect(screen.getByText('1 differences to review')).toBeInTheDocument()
    /* Received value 800.00 covers the 800.00 net, so Post is enabled. */
    expect(screen.getByRole('button', { name: 'Post BILL-2031-0201' })).toBeEnabled()
    /* A linked bill clears its net from the receipts: the entry is VAT only. */
    expect(screen.getByText('Entry on post')).toBeInTheDocument()
    expect(screen.getByText('1400')).toBeInTheDocument()
    expect(screen.queryByText('6000', { selector: 'li span' })).toBeNull()
  })

  it('disables Post when the net exceeds the received value not yet billed', async () => {
    await seed('supplierBills', bill({ id: 'BILL-2031-0202', code: 'BILL-2031-0202', supplierBillNumber: 'GP-901', purchaseOrderId: '01JPOXXXXXXXXXXXXXXXXXXXX2', netHalalas: 100_000 }))
    live.isLive = true
    live.api = { summary: vi.fn(async () => SUMMARY) }
    live.procurement = { purchaseOrderLines: vi.fn(async () => ({ rows: LINES })) }
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'accountant', route: '/accounts-payable?bill=BILL-2031-0202' })

    expect(await screen.findByText('This bill cannot be posted yet')).toBeInTheDocument()
    const post = screen.getByRole('button', { name: 'Post BILL-2031-0202' })
    expect(post).toBeDisabled()
    expect(post.getAttribute('title')).toBe('The bill is for more than the received value not yet billed.')
  })

  it('opens the post dialog from the form and posts through the API', async () => {
    const created = bill({ id: 'BILL-2031-0203', code: 'BILL-2031-0203', supplierBillNumber: 'GP-902', purchaseOrderId: null, purchaseOrderCode: null })
    await seed('supplierBills', created)
    live.isLive = true
    const post = vi.fn(async () => ({ ...created, status: 'posted' }))
    live.api = { summary: vi.fn(async () => SUMMARY), post }
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'accountant', route: '/accounts-payable?bill=BILL-2031-0203' })

    expect(await screen.findByText('This bill is not linked to a purchase order, so there is nothing to match it against.')).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: 'Post BILL-2031-0203' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Post bill' }))
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
  })

  it('says the order lines live on the server on the fixture build, inventing none', async () => {
    await seed('supplierBills', bill({ id: 'BILL-2031-0204', code: 'BILL-2031-0204', supplierBillNumber: 'GP-903' }))
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'accountant', route: '/accounts-payable?bill=BILL-2031-0204' })

    expect(await screen.findByText('The purchase order lines live on the server; this build has none.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Post BILL-2031-0204' })).toBeDisabled()
  })

  it('shows a not-found state for an unknown bill', async () => {
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'accountant', route: '/accounts-payable?bill=BILL-NOPE' })
    expect(await screen.findByText('Bill not found')).toBeInTheDocument()
  })
})

describe('railCurrent', () => {
  it('puts posted and partially paid bills on Posted, and only a paid bill on Paid', async () => {
    const { railCurrent } = await import('@/screens/accounting/VendorBillView')
    expect(railCurrent({ status: 'draft' }, false, false)).toBe('Draft')
    expect(railCurrent({ status: 'draft' }, true, false)).toBe('Received')
    expect(railCurrent({ status: 'draft' }, true, true)).toBe('Three-way match')
    expect(railCurrent({ status: 'posted' }, true, true)).toBe('Posted')
    expect(railCurrent({ status: 'partially_paid' }, false, false)).toBe('Posted')
    expect(railCurrent({ status: 'paid' }, true, true)).toBe('Paid')
  })

  it('marks Posted as the current step on a posted bill', async () => {
    await seed('supplierBills', bill({ id: 'BILL-2031-0205', code: 'BILL-2031-0205', supplierBillNumber: 'GP-904', status: 'posted', purchaseOrderId: null, purchaseOrderCode: null }))
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'accountant', route: '/accounts-payable?bill=BILL-2031-0205' })
    const current = await screen.findByRole('group', { current: 'step' })
    expect(current.getAttribute('aria-label')).toContain('Step 2 of 3: Posted')
  })
})

describe('SupplierForm', () => {
  it('opens from ?supplier= and saves an edit through the collection', async () => {
    await seed('suppliers', { id: 'SUP-0901', code: 'SUP-0901', name: 'Gulf Parts Trading', nameAr: null, contact: 'Fahad', contactPhone: null, contactEmail: null, status: 'active' })
    const update = vi.spyOn(repository.suppliers, 'update')
    const { SuppliersList } = await import('@/screens/parts/SuppliersList')
    renderWithProviders(<SuppliersList />, { role: 'procurement', route: '/suppliers?supplier=SUP-0901' })

    expect(await screen.findByRole('heading', { level: 1, name: /Gulf Parts Trading/ })).toBeInTheDocument()
    expect(screen.getByText('SUP-0901')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/Supplier Name/), { target: { value: 'Gulf Parts Trading Co.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    const [, patch] = update.mock.calls[0] as unknown as [string, Record<string, unknown>]
    expect(patch).toMatchObject({ name: 'Gulf Parts Trading Co.', contactName: 'Fahad' })
  })

  it('is read-only for a role without procurement edit', async () => {
    await seed('suppliers', { id: 'SUP-0902', code: 'SUP-0902', name: 'Najd Filters', nameAr: null, contact: null, contactPhone: null, contactEmail: null, status: 'inactive' })
    const { SuppliersList } = await import('@/screens/parts/SuppliersList')
    renderWithProviders(<SuppliersList />, { role: 'accountant', route: '/suppliers?supplier=SUP-0902' })

    expect(await screen.findByRole('heading', { level: 1, name: /Najd Filters/ })).toBeInTheDocument()
    expect(screen.getByText('Inactive')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
  })

  it('keeps unsaved edits: the status action is disabled while the form is dirty', async () => {
    await seed('suppliers', { id: 'SUP-0903', code: 'SUP-0903', name: 'Qassim Tyres', nameAr: null, contact: null, contactPhone: null, contactEmail: null, status: 'active' })
    const update = vi.spyOn(repository.suppliers, 'update')
    update.mockClear()
    const { SuppliersList } = await import('@/screens/parts/SuppliersList')
    renderWithProviders(<SuppliersList />, { role: 'procurement', route: '/suppliers?supplier=SUP-0903' })

    const toggle = await screen.findByRole('button', { name: 'Deactivate supplier' })
    expect(toggle).toBeEnabled()
    fireEvent.change(screen.getByLabelText(/Supplier Name/), { target: { value: 'Qassim Tyres Est.' } })
    expect(toggle).toBeDisabled()
    expect(toggle.getAttribute('title')).toBe('Save your changes before changing the supplier status.')
    fireEvent.click(toggle)
    expect(update).not.toHaveBeenCalled()
    expect((screen.getByLabelText(/Supplier Name/) as HTMLInputElement).value).toBe('Qassim Tyres Est.')
  })
})
