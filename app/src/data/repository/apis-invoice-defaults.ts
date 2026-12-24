import type { InvoiceDueDefault } from '@contract'
import { API_URL } from './active'
import { request } from './http'

/** The due date a new invoice starts with, read from
 *  `GET /invoices/default-due-date` (`server/src/routes/invoices.ts`). Live
 *  only, with no fixture mock: the date comes from the organization's own
 *  default payment term. */
export interface InvoiceDueDefaultApi {
  read(): Promise<InvoiceDueDefault>
}

export function createInvoiceDueDefaultApi(baseUrl: string): InvoiceDueDefaultApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    read: () => request<InvoiceDueDefault>(`${root}/invoices/default-due-date`),
  }
}

export const invoiceDueDefaultApi: InvoiceDueDefaultApi | null = API_URL ? createInvoiceDueDefaultApi(API_URL) : null
