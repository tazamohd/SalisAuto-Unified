import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ComponentType } from 'react'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import type {
  WorkshopDeliveryView,
  WorkshopSupplierInvoiceDetail,
  WorkshopSupplierInvoiceView,
  WorkshopSupplierOffers,
} from '@/data/repository'
import type { RoleId } from '@/data/types'
import { RepositoryError } from '@/data/repository'
import { WorkshopSupplierDeliveries } from '@/screens/network/workshop-supplier/SupplierDeliveries'
import { WorkshopSupplierInvoice } from '@/screens/network/workshop-supplier/SupplierInvoice'
import { WorkshopSupplierOffers as OffersScreen } from '@/screens/network/workshop-supplier/SupplierOffers'
import { renderWithProviders } from './helpers/render'

/** The workshop's side of the supplier flow (spec ids 290-294). The live
 *  transport is replaced by a spy so each screen is proved against the shapes
 *  the server returns; `null` proves the fixture-build state, where there is
 *  nothing honest to show. */

const holder = vi.hoisted(() => ({ api: null as unknown }))
vi.mock('@/data/repository/apis-workshop-supplier', () => ({
  get workshopSupplierApi() {
    return holder.api
  },
  createWorkshopSupplierApi: vi.fn(),
}))

function fakeApi() {
  return {
    offers: vi.fn(),
    acceptOffer: vi.fn(),
    sendOrder: vi.fn(),
    deliveries: vi.fn(),
    fulfilment: vi.fn(),
    invoices: vi.fn(),
    invoice: vi.fn(),
  }
}

function mount(Screen: ComponentType, pattern: string, url: string, role: RoleId = 'owner', language?: 'ar' | 'en') {
  return renderWithProviders(
    <Routes>
      <Route path={pattern} element={<Screen />} />
    </Routes>,
    { role, route: url, ...(language ? { language } : {}) },
  )
}

const ID = (n: number) => `01HZ${String(n).padStart(22, '0')}`

function offers(over: Partial<WorkshopSupplierOffers> = {}): WorkshopSupplierOffers {
  return {
    request: { id: ID(1), code: 'NRQ-0001', partName: 'Camry rear pads', partNumber: 'RP-100', partSku: null, qty: 2, status: 'quoted' },
    offers: [
      {
        id: ID(11), supplierPartnerId: ID(21), supplierName: 'Gulf Parts', supplierNameAr: 'قطع الخليج', condition: 'oem',
        unitPriceHalalas: 31_000, qtyAvailable: 4, deliveryWindow: '2h', warrantyMonths: 12, status: 'sent', note: null, createdAt: '2026-11-10T08:00:00.000Z',
      },
      {
        id: ID(12), supplierPartnerId: ID(21), supplierName: 'Gulf Parts', supplierNameAr: 'قطع الخليج', condition: 'aftermarket',
        unitPriceHalalas: 19_000, qtyAvailable: 8, deliveryWindow: 'today', warrantyMonths: null, status: 'sent', note: null, createdAt: '2026-11-10T08:00:00.000Z',
      },
    ],
    declined: [{ supplierPartnerId: ID(22), supplierName: 'Hail Auto', supplierNameAr: null, note: 'sold out' }],
    ...over,
  }
}

beforeEach(() => {
  holder.api = null
})

describe('Workshop-Supplier-Offers', () => {
  const url = '/parts-supplier-offers?request=NRQ-0001'

  it('compares the original and commercial price and accepts the cheapest covering offer', async () => {
    const user = userEvent.setup()
    const api = fakeApi()
    api.offers.mockResolvedValue(offers())
    api.acceptOffer.mockResolvedValue({
      offerId: ID(12), purchaseOrder: { id: ID(31), code: 'PO-0007', status: 'draft', totalHalalas: 43_700 }, rejectedOfferCount: 1,
    })
    holder.api = api
    mount(OffersScreen, '/parts-supplier-offers', url)

    const table = await screen.findByRole('table', { name: /Offers from partner suppliers for this request/ })
    expect(within(table).getAllByText('Gulf Parts').length).toBeGreaterThan(0)
    expect(within(table).getByText('Original')).toBeInTheDocument()
    expect(within(table).getByText('Commercial')).toBeInTheDocument()
    // The commercial offer is the cheaper one that covers the two requested.
    expect(within(table).getByRole('radio', { name: /Commercial/ })).toBeChecked()
    expect(screen.getByText(/Hail Auto/)).toBeInTheDocument()

    await user.click(screen.getAllByRole('button', { name: /Accept & raise order/ })[0]!)
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /Accept & raise order/ }))
    await waitFor(() => expect(api.acceptOffer).toHaveBeenCalledWith(ID(12), { qty: 2 }))
    expect(await screen.findByText('PO-0007')).toBeInTheDocument()
  })

  it('refuses a quantity above what the supplier has', async () => {
    const user = userEvent.setup()
    const api = fakeApi()
    api.offers.mockResolvedValue(offers())
    holder.api = api
    mount(OffersScreen, '/parts-supplier-offers', url)
    await screen.findByRole('table', { name: /Offers from partner suppliers/ })
    await user.type(screen.getByLabelText('Quantity to order'), '9')
    expect(screen.getAllByRole('button', { name: /Accept & raise order/ })[0]).toBeDisabled()
    expect(screen.getByText(/Enter a quantity from 1 up to what the supplier has/)).toBeInTheDocument()
  })

  it('shows Arabic supplier names in an Arabic session', async () => {
    const api = fakeApi()
    api.offers.mockResolvedValue(offers())
    holder.api = api
    mount(OffersScreen, '/parts-supplier-offers', url, 'owner', 'ar')
    const table = await screen.findByRole('table')
    expect(within(table).getAllByText('قطع الخليج').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/عروض الموردين الشركاء/).length).toBeGreaterThan(0)
  })

  it('says a role without the parts-network grant cannot open it, and does not ask the server', async () => {
    const api = fakeApi()
    holder.api = api
    mount(OffersScreen, '/parts-supplier-offers', url, 'technician')
    expect(await screen.findByText(/Your role cannot open this screen/)).toBeInTheDocument()
    expect(api.offers).not.toHaveBeenCalled()
  })

  it('says it needs a live connection when there is no API', async () => {
    mount(OffersScreen, '/parts-supplier-offers', url)
    expect(await screen.findByText('Needs a live connection')).toBeInTheDocument()
  })

  it('shows the error state with Retry when the read fails', async () => {
    const user = userEvent.setup()
    const api = fakeApi()
    api.offers.mockRejectedValueOnce(new RepositoryError('internal', 'boom', { status: 500 }))
    api.offers.mockResolvedValue(offers())
    holder.api = api
    mount(OffersScreen, '/parts-supplier-offers', url)
    expect(await screen.findByText(/Couldn't load the supplier offers/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Retry/ }))
    expect(await screen.findByRole('table', { name: /Offers from partner suppliers/ })).toBeInTheDocument()
  })

  it('asks for a request when none is named', async () => {
    holder.api = fakeApi()
    mount(OffersScreen, '/parts-supplier-offers', '/parts-supplier-offers')
    expect(await screen.findByText('Choose a parts request')).toBeInTheDocument()
  })

  it('shows the empty state when no supplier has answered', async () => {
    const api = fakeApi()
    api.offers.mockResolvedValue(offers({ offers: [], declined: [] }))
    holder.api = api
    mount(OffersScreen, '/parts-supplier-offers', url)
    expect(await screen.findByText('No offers yet')).toBeInTheDocument()
  })
})

function delivery(over: Partial<WorkshopDeliveryView> = {}): WorkshopDeliveryView {
  return {
    purchaseOrderId: ID(31), purchaseOrderCode: 'PO-0007', poStatus: 'sent', totalHalalas: 43_700,
    supplierPartnerId: ID(21), supplierName: 'Gulf Parts', supplierNameAr: null,
    orderedAt: '2026-11-10T08:00:00.000Z', expectedAt: null, stage: 'on_the_road', fulfilmentId: ID(41),
    confirmedAt: '2026-11-10T09:00:00.000Z', etaAt: null, declineReason: null, driverName: 'Saad',
    dispatchedAt: '2026-11-10T10:00:00.000Z', deliveredAt: null, receivedByName: null, deliveryNote: null, invoiceId: null,
    ...over,
  }
}

describe('Workshop-Supplier-Deliveries', () => {
  const counts = { all: 2, awaiting: 1, confirmed: 0, on_the_road: 1, delivered: 0, declined: 0 }

  it('lists each order with where the supplier has got to', async () => {
    const api = fakeApi()
    api.deliveries.mockResolvedValue({
      deliveries: [delivery(), delivery({ purchaseOrderId: ID(32), purchaseOrderCode: 'PO-0008', stage: 'awaiting', fulfilmentId: null })],
      counts,
    })
    holder.api = api
    mount(WorkshopSupplierDeliveries, '/supplier-deliveries', '/supplier-deliveries')
    const table = await screen.findByRole('table', { name: /Purchase orders sent to partner suppliers/ })
    expect(within(table).getAllByText('On the road').length).toBeGreaterThan(0)
    expect(within(table).getAllByText('Awaiting supplier').length).toBeGreaterThan(0)
    expect(within(table).getByText('PO-0008')).toBeInTheDocument()
  })

  it('asks the server for the chosen filter', async () => {
    const user = userEvent.setup()
    const api = fakeApi()
    api.deliveries.mockResolvedValue({ deliveries: [], counts })
    holder.api = api
    mount(WorkshopSupplierDeliveries, '/supplier-deliveries', '/supplier-deliveries')
    await screen.findByText('No supplier deliveries')
    await user.click(screen.getByRole('radio', { name: /On the road/ }))
    await waitFor(() => expect(api.deliveries).toHaveBeenCalledWith('on_the_road'))
  })

  it('keeps the screen closed to a role without procurement access', async () => {
    const api = fakeApi()
    holder.api = api
    mount(WorkshopSupplierDeliveries, '/supplier-deliveries', '/supplier-deliveries', 'technician')
    expect(await screen.findByText(/Your role cannot open this screen/)).toBeInTheDocument()
    expect(api.deliveries).not.toHaveBeenCalled()
  })
})

function invoiceView(over: Partial<WorkshopSupplierInvoiceView> = {}): WorkshopSupplierInvoiceView {
  return {
    id: ID(51), number: 'INV-2026-00001', supplierPartnerId: ID(21), supplierName: 'Gulf Parts', supplierNameAr: null,
    purchaseOrderId: ID(31), purchaseOrderCode: 'PO-0007', status: 'partially_paid', issueDate: '2026-11-11', dueDate: '2026-12-11',
    subtotalHalalas: 38_000, taxHalalas: 5_700, totalHalalas: 43_700, paidHalalas: 10_000, outstandingHalalas: 33_700,
    overdue: false, zatcaStatus: 'not_submitted', orderSubtotalHalalas: 38_000, receivedValueHalalas: 38_000, match: 'matched',
    ...over,
  }
}

describe('Workshop-Supplier-Invoice', () => {
  const detail = (over: Partial<WorkshopSupplierInvoiceDetail> = {}): WorkshopSupplierInvoiceDetail => ({
    invoice: invoiceView(),
    lines: [{ id: ID(61), description: 'Camry rear pads', partSku: null, orderedQty: 2, receivedQty: 2, unitPriceHalalas: 19_000 }],
    payments: [{ id: ID(71), amountHalalas: 10_000, receivedOn: '2026-11-12', method: 'bank_transfer', reference: 'TRF-9' }],
    delivery: delivery({ stage: 'delivered', receivedByName: 'Khaled', deliveredAt: '2026-11-11T09:00:00.000Z' }),
    supplierBill: null,
    ...over,
  })

  it('shows the invoice against the order, the receipt and the payments', async () => {
    const api = fakeApi()
    api.invoice.mockResolvedValue(detail())
    holder.api = api
    mount(WorkshopSupplierInvoice, '/supplier-invoice', `/supplier-invoice?id=${ID(51)}`)
    expect(await screen.findByText('Matches receipt')).toBeInTheDocument()
    expect(screen.getByText('TRF-9')).toBeInTheDocument()
    expect(screen.getByText(/Received by: Khaled/)).toBeInTheDocument()
    expect(screen.getByText(/No supplier bill has been recorded/)).toBeInTheDocument()
    expect(screen.getByText(/has not submitted this invoice to the tax authority/)).toBeInTheDocument()
  })

  it('warns, in the attention tone, when the invoice is above what was received', async () => {
    const api = fakeApi()
    api.invoice.mockResolvedValue(detail({ invoice: invoiceView({ match: 'billed_over_received', subtotalHalalas: 50_000, receivedValueHalalas: 38_000 }) }))
    holder.api = api
    mount(WorkshopSupplierInvoice, '/supplier-invoice', `/supplier-invoice?id=${ID(51)}`)
    expect(await screen.findByText('Billed above received')).toBeInTheDocument()
    expect(screen.getByText(/does not equal the value received/)).toBeInTheDocument()
  })

  it('is not found for an invoice of another workshop', async () => {
    const api = fakeApi()
    api.invoice.mockRejectedValue(new RepositoryError('not_found', 'Supplier invoice not found.', { status: 404 }))
    holder.api = api
    mount(WorkshopSupplierInvoice, '/supplier-invoice', `/supplier-invoice?id=${ID(99)}`)
    expect(await screen.findByText(/Couldn't load the invoice/)).toBeInTheDocument()
    expect(screen.getByText(/Supplier invoice not found/)).toBeInTheDocument()
  })
})
