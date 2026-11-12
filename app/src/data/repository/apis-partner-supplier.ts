/** The supplier portal's calls (`/partner/supplier/**`, and the workshop-side
 *  vendor link). Re-exported from `apis-partner.ts`, the one partner client:
 *  same `request` primitive, same token, same rule that there is no fixture
 *  mock - an invented quotation or a fabricated "paid" invoice is exactly what
 *  these screens exist to prevent. Without `VITE_API_URL` the client is null
 *  and the screen says so.
 *
 *  Types are the contract's, imported type-only. */
import type {
  SupplierCatalogFilter,
  SupplierCatalogItemCreate,
  SupplierCatalogItemUpdate,
  SupplierCatalogItemView,
  SupplierDriverView,
  SupplierFinanceView,
  SupplierInvoiceCreate,
  SupplierInvoiceView,
  SupplierOrderTab,
  SupplierOrderView,
  SupplierOverview,
  SupplierPaymentCreate,
  SupplierQuoteCreate,
  SupplierRequestFilter,
  SupplierRequestView,
  SupplierStatementView,
} from '@contract'
import { API_URL } from './active'
import { request } from './http'

export type {
  SupplierCatalogFilter,
  SupplierCatalogItemCreate,
  SupplierCatalogItemUpdate,
  SupplierCatalogItemView,
  SupplierDriverView,
  SupplierFinanceView,
  SupplierInvoiceCreate,
  SupplierInvoiceView,
  SupplierOrderTab,
  SupplierOrderView,
  SupplierOverview,
  SupplierPaymentCreate,
  SupplierQuoteCreate,
  SupplierRequestFilter,
  SupplierRequestView,
  SupplierStatementView,
}

export interface SupplierRequestList {
  requests: SupplierRequestView[]
  counts: { open: number; urgent: number; answered: number; all: number }
}

export interface SupplierOrderList {
  orders: SupplierOrderView[]
  counts: { confirm: number; deliver: number; delivered: number; declined: number; all: number }
}

export interface SupplierDeliveries {
  toDispatch: SupplierOrderView[]
  onTheWay: SupplierOrderView[]
  delivered: SupplierOrderView[]
}

export interface SupplierCatalogList {
  items: SupplierCatalogItemView[]
  counts: { all: number; low: number; out: number }
}

export interface SupplierApi {
  overview(): Promise<SupplierOverview>
  requests(filter: SupplierRequestFilter): Promise<SupplierRequestList>
  quote(requestId: string, input: SupplierQuoteCreate): Promise<SupplierRequestView>
  declineRequest(requestId: string, note?: string): Promise<SupplierRequestView>
  orders(tab: SupplierOrderTab): Promise<SupplierOrderList>
  confirmOrder(id: string, etaAt?: string): Promise<SupplierOrderView>
  declineOrder(id: string, reason: string): Promise<SupplierOrderView>
  dispatchOrder(id: string, driverMemberId: string, etaAt?: string): Promise<SupplierOrderView>
  deliverOrder(id: string, receivedByName: string, note?: string): Promise<SupplierOrderView>
  deliveries(): Promise<SupplierDeliveries>
  drivers(): Promise<SupplierDriverView[]>
  catalog(filter: SupplierCatalogFilter, q: string): Promise<SupplierCatalogList>
  createItem(input: SupplierCatalogItemCreate): Promise<SupplierCatalogItemView>
  updateItem(id: string, input: SupplierCatalogItemUpdate): Promise<SupplierCatalogItemView>
  deleteItem(id: string): Promise<void>
  finance(): Promise<SupplierFinanceView>
  statement(workshopId: string): Promise<SupplierStatementView>
  createInvoice(input: SupplierInvoiceCreate): Promise<SupplierInvoiceView>
  voidInvoice(id: string, reason: string): Promise<SupplierInvoiceView>
  recordPayment(invoiceId: string, input: SupplierPaymentCreate): Promise<SupplierInvoiceView>
  submitInvoiceToAuthority(invoiceId: string): Promise<SupplierInvoiceView>
}

const root = (path: string): string => `${API_URL.replace(/\/$/, '')}/partner/supplier${path}`
const json = (body: unknown): string => JSON.stringify(body)
const post = <T>(path: string, body: unknown = {}) => request<T>(root(path), { method: 'POST', body: json(body) })

function createSupplierApi(): SupplierApi {
  return {
    async overview() {
      const { overview } = await request<{ overview: SupplierOverview }>(root('/overview'))
      return overview
    },
    requests: (filter) => request<SupplierRequestList>(root(`/requests?filter=${filter}`)),
    async quote(requestId, input) {
      const { request: updated } = await post<{ request: SupplierRequestView }>(`/requests/${requestId}/quotes`, input)
      return updated
    },
    async declineRequest(requestId, note) {
      const { request: updated } = await post<{ request: SupplierRequestView }>(
        `/requests/${requestId}/decline`,
        note ? { note } : {},
      )
      return updated
    },
    orders: (tab) => request<SupplierOrderList>(root(`/orders?tab=${tab}`)),
    async confirmOrder(id, etaAt) {
      return (await post<{ order: SupplierOrderView }>(`/orders/${id}/confirm`, etaAt ? { etaAt } : {})).order
    },
    async declineOrder(id, reason) {
      return (await post<{ order: SupplierOrderView }>(`/orders/${id}/decline`, { reason })).order
    },
    async dispatchOrder(id, driverMemberId, etaAt) {
      return (await post<{ order: SupplierOrderView }>(`/orders/${id}/dispatch`, { driverMemberId, ...(etaAt ? { etaAt } : {}) })).order
    },
    async deliverOrder(id, receivedByName, note) {
      return (await post<{ order: SupplierOrderView }>(`/orders/${id}/deliver`, { receivedByName, ...(note ? { note } : {}) })).order
    },
    deliveries: () => request<SupplierDeliveries>(root('/deliveries')),
    async drivers() {
      return (await request<{ drivers: SupplierDriverView[] }>(root('/drivers'))).drivers
    },
    catalog: (filter, q) => request<SupplierCatalogList>(root(`/catalog?filter=${filter}${q ? `&q=${encodeURIComponent(q)}` : ''}`)),
    async createItem(input) {
      return (await post<{ item: SupplierCatalogItemView }>('/catalog', input)).item
    },
    async updateItem(id, input) {
      const { item } = await request<{ item: SupplierCatalogItemView }>(root(`/catalog/${id}`), { method: 'PATCH', body: json(input) })
      return item
    },
    async deleteItem(id) {
      await request<unknown>(root(`/catalog/${id}`), { method: 'DELETE' })
    },
    finance: () => request<SupplierFinanceView>(root('/finance')),
    statement: (workshopId) => request<SupplierStatementView>(root(`/finance/statement/${workshopId}`)),
    async createInvoice(input) {
      return (await post<{ invoice: SupplierInvoiceView }>('/finance/invoices', input)).invoice
    },
    async voidInvoice(id, reason) {
      return (await post<{ invoice: SupplierInvoiceView }>(`/finance/invoices/${id}/void`, { reason })).invoice
    },
    async recordPayment(invoiceId, input) {
      return (await post<{ invoice: SupplierInvoiceView }>(`/finance/invoices/${invoiceId}/payments`, input)).invoice
    },
    async submitInvoiceToAuthority(invoiceId) {
      return (await post<{ invoice: SupplierInvoiceView }>(`/finance/invoices/${invoiceId}/zatca`)).invoice
    },
  }
}

/** Null without `VITE_API_URL`. */
export const supplierApi: SupplierApi | null = API_URL ? createSupplierApi() : null
