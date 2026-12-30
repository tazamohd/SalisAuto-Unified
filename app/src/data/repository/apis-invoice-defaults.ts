import type { InvoiceBuyerDefault, InvoiceDueDefault } from '@contract'
import { API_URL } from './active'
import { request } from './http'

/** The due date a new invoice starts with, read from
 *  `GET /invoices/default-due-date` (`server/src/routes/invoices.ts`). Live
 *  only, with no fixture mock: the date comes from the customer's own payment
 *  term, else the organization's default one. */
export interface InvoiceDueDefaultApi {
  read(customerId?: string): Promise<InvoiceDueDefault>
}

export function createInvoiceDueDefaultApi(baseUrl: string): InvoiceDueDefaultApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    read: (customerId) =>
      request<InvoiceDueDefault>(
        `${root}/invoices/default-due-date${customerId ? `?customerId=${encodeURIComponent(customerId)}` : ''}`,
      ),
  }
}

export const invoiceDueDefaultApi: InvoiceDueDefaultApi | null = API_URL ? /* @__PURE__ */ createInvoiceDueDefaultApi(API_URL) : null

/** The buyer a new invoice starts with, read from
 *  `GET /invoices/default-buyer`: the VAT number and national address on the
 *  customer's partner record. Live only, as above. */
export interface InvoiceBuyerDefaultApi {
  read(customerId: string): Promise<InvoiceBuyerDefault>
}

export function createInvoiceBuyerDefaultApi(baseUrl: string): InvoiceBuyerDefaultApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    read: (customerId) =>
      request<InvoiceBuyerDefault>(`${root}/invoices/default-buyer?customerId=${encodeURIComponent(customerId)}`),
  }
}

export const invoiceBuyerDefaultApi: InvoiceBuyerDefaultApi | null = API_URL ? /* @__PURE__ */ createInvoiceBuyerDefaultApi(API_URL) : null
