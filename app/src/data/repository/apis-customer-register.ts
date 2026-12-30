/** BOARD-011: the staff customer list, and BOARD-012: one customer's profile. Imported directly by the lazy screen
 *  that needs it, not through `repository.ts`, so it stays out of the entry
 *  chunk. Live only: the demo build has no invoices, visits or reminders to
 *  read these facts from, and invents none. */
import type { CustomerNotes, CustomerProfile, CustomerRegisterFacts, CustomerRegisterFigures, CustomerRegisterView } from '@contract'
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
  /** What one customer's profile adds to their row. */
  profile(id: string): Promise<CustomerProfile>
  /** What staff wrote about the customer, newest first. */
  notes(id: string): Promise<CustomerNotes>
  /** Adds one, and answers with the notes as they now stand. */
  addNote(id: string, body: string): Promise<CustomerNotes>
  /** Texts the owner of the car a due service reminder is about. */
  sendReminder(id: string): Promise<unknown>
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
    async profile(id) {
      return request<CustomerProfile>(`${root}/${encodeURIComponent(id)}`)
    },
    async notes(id) {
      return request<CustomerNotes>(`${root}/${encodeURIComponent(id)}/notes`)
    },
    async addNote(id, body) {
      return request<CustomerNotes>(`${root}/${encodeURIComponent(id)}/notes`, { method: 'POST', body: JSON.stringify({ body }) })
    },
    async sendReminder(id) {
      return request(`${baseUrl.replace(/\/$/, '')}/service-reminders/${encodeURIComponent(id)}/send`, { method: 'POST' })
    },
  }
}

export const customerRegisterApi: CustomerRegisterApi | null = API_URL ? /* @__PURE__ */ createCustomerRegisterApi(API_URL) : null
