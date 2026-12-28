/** BOARD-011: the staff customer list. Imported directly by the lazy screen
 *  that needs it, not through `repository.ts`, so it stays out of the entry
 *  chunk. Live only: the demo build has no invoices, visits or reminders to
 *  read these facts from, and invents none. */
import type { CustomerRegisterFacts, CustomerRegisterFigures, CustomerRegisterView } from '@contract'
import { apiUrl, request } from './http'
import { API_URL } from './active'
import type { PageMeta } from './types'
import type { CustomerRow } from './rows'

/** A customer as the list shows them. `facts` is missing on a row this app has
 *  just saved, until the list is read again. */
export type RegisterCustomer = CustomerRow & { facts?: CustomerRegisterFacts }

export interface CustomerRegisterApi {
  list(query: { page: number; pageSize: number; q?: string; view: CustomerRegisterView }): Promise<{
    rows: RegisterCustomer[]
    page: PageMeta
  }>
  figures(): Promise<CustomerRegisterFigures>
}

export function createCustomerRegisterApi(baseUrl: string): CustomerRegisterApi {
  const root = `${baseUrl.replace(/\/$/, '')}/customer-register`
  return {
    async list({ page, pageSize, q, view }) {
      const url = apiUrl(root)
      url.searchParams.set('page', String(page))
      url.searchParams.set('pageSize', String(pageSize))
      url.searchParams.set('view', view)
      if (q) url.searchParams.set('q', q)
      return request(url.toString())
    },
    async figures() {
      return request<CustomerRegisterFigures>(`${root}/figures`)
    },
  }
}

export const customerRegisterApi: CustomerRegisterApi | null = API_URL ? createCustomerRegisterApi(API_URL) : null
