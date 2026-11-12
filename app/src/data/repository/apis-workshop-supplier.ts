/** The workshop's side of the supplier flow: offers from partner suppliers,
 *  delivery tracking on purchase orders, and the invoices they send back.
 *
 *  Live only. The offers, the supplier's dispatch and its invoices are other
 *  organisations' answers; a fixture that invented one would be the fabrication
 *  these seams refuse. `workshopSupplierApi` is null without `VITE_API_URL`
 *  and the screens say so. Types are the contract's, type-only. */
import type {
  WorkshopDeliveryFilter,
  WorkshopDeliveryList,
  WorkshopInvoiceFilter,
  WorkshopOrderFulfilment,
  WorkshopSupplierInvoiceDetail,
  WorkshopSupplierInvoiceList,
  WorkshopSupplierOfferAccept,
  WorkshopSupplierOfferAccepted,
  WorkshopSupplierOffers,
} from '@contract'
import { API_URL } from './active'
import { request } from './http'

export type {
  WorkshopDeliveryFilter,
  WorkshopDeliveryList,
  WorkshopDeliveryView,
  WorkshopInvoiceFilter,
  WorkshopOrderFulfilment,
  WorkshopSupplierInvoiceDetail,
  WorkshopSupplierInvoiceList,
  WorkshopSupplierInvoiceView,
  WorkshopSupplierOfferAccept,
  WorkshopSupplierOfferAccepted,
  WorkshopSupplierOfferView,
  WorkshopSupplierOffers,
} from '@contract'

export interface WorkshopSupplierApi {
  /** The partner suppliers' offers on one parts request (id or code). */
  offers(requestRef: string): Promise<WorkshopSupplierOffers>
  /** Accept one offer into a draft purchase order. */
  acceptOffer(offerId: string, input?: WorkshopSupplierOfferAccept): Promise<WorkshopSupplierOfferAccepted>
  /** Send an approved purchase order to its supplier. */
  sendOrder(purchaseOrderRef: string): Promise<{ purchaseOrder: { id: string; code: string; status: string } }>
  deliveries(filter: WorkshopDeliveryFilter): Promise<WorkshopDeliveryList>
  fulfilment(purchaseOrderRef: string): Promise<WorkshopOrderFulfilment>
  invoices(filter: WorkshopInvoiceFilter): Promise<WorkshopSupplierInvoiceList>
  invoice(id: string): Promise<WorkshopSupplierInvoiceDetail>
}

export function createWorkshopSupplierApi(base: string): WorkshopSupplierApi {
  const root = base.replace(/\/$/, '')
  return {
    offers(requestRef) {
      return request<WorkshopSupplierOffers>(`${root}/parts-network/requests/${encodeURIComponent(requestRef)}/supplier-offers`)
    },
    acceptOffer(offerId, input = {}) {
      return request<WorkshopSupplierOfferAccepted>(`${root}/parts-network/supplier-offers/${encodeURIComponent(offerId)}/accept`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
    sendOrder(purchaseOrderRef) {
      return request<{ purchaseOrder: { id: string; code: string; status: string } }>(
        `${root}/procurement/purchase-orders/${encodeURIComponent(purchaseOrderRef)}/send`,
        { method: 'POST', body: '{}' },
      )
    },
    deliveries(filter) {
      return request<WorkshopDeliveryList>(`${root}/procurement/supplier-deliveries?filter=${filter}`)
    },
    fulfilment(purchaseOrderRef) {
      return request<WorkshopOrderFulfilment>(`${root}/procurement/purchase-orders/${encodeURIComponent(purchaseOrderRef)}/fulfilment`)
    },
    invoices(filter) {
      return request<WorkshopSupplierInvoiceList>(`${root}/procurement/supplier-invoices?filter=${filter}`)
    },
    invoice(id) {
      return request<WorkshopSupplierInvoiceDetail>(`${root}/procurement/supplier-invoices/${encodeURIComponent(id)}`)
    },
  }
}

export const workshopSupplierApi: WorkshopSupplierApi | null = API_URL ? createWorkshopSupplierApi(API_URL) : null
