/** Workshop Flow · inbox — the staff side of the customer-portal thread
 *  (`server/src/routes/portal.ts`, `registerStaffReplyRoutes`).
 *
 *  `GET /crm/portal-messages` lists the newest messages across every customer
 *  this member of staff can see (RLS), or one customer's with `?customerId=`;
 *  `POST /crm/portal-messages` writes a staff reply into that customer's
 *  thread. Both are gated on `crm` (`v` to read, `c` to reply), not on
 *  `callcenter`, so the Inbox treats a refusal here as "this channel is not
 *  yours" rather than as a failed load.
 *
 *  No fixture fallback: a portal message is a record a customer wrote, and an
 *  invented one is exactly what the Inbox must never show.
 */
import { API_URL } from './active'
import { request } from './http'

export interface StaffPortalMessage {
  id: string
  customerId: string
  customerName: string | null
  feedbackId: string | null
  jobCardId: string | null
  jobCode: string | null
  authorKind: 'customer' | 'staff'
  authorName: string
  body: string
  createdAt: string | null
}

export interface StaffPortalMessageList {
  messages: StaffPortalMessage[]
  /** More messages exist than one page holds (the server's page is 200). */
  truncated: boolean
}

export interface StaffPortalReply {
  body: string
  customerId?: string
  feedbackId?: string
  jobCardId?: string
}

export interface PortalInboxApi {
  messages(customerId?: string): Promise<StaffPortalMessageList>
  reply(input: StaffPortalReply): Promise<Omit<StaffPortalMessage, 'customerId' | 'customerName'>>
}

export function createPortalInboxApi(baseUrl: string): PortalInboxApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async messages(customerId) {
      const query = customerId ? `?customerId=${encodeURIComponent(customerId)}` : ''
      return request<StaffPortalMessageList>(`${root}/crm/portal-messages${query}`)
    },
    async reply(input) {
      return request(`${root}/crm/portal-messages`, { method: 'POST', body: JSON.stringify(input) })
    },
  }
}

export const portalInboxApi: PortalInboxApi | null = API_URL ? /* @__PURE__ */ createPortalInboxApi(API_URL) : null
