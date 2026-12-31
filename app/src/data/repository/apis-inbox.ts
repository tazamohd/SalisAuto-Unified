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
import type {
  InboxChannel,
  InboxConversation,
  InboxConversations,
  InboxCustomer,
  InboxFilter,
  InboxNoticeKind,
  InboxQuickReplies,
  InboxQuickReplyWrite,
} from '@contract'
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

export const portalInboxApi: PortalInboxApi | null = API_URL ? createPortalInboxApi(API_URL) : null

/** The conversation list itself (`server/src/routes/inbox.ts`): open, mine and
 *  closed over every channel the role may read, what each reader has not seen,
 *  the workshop's quick replies, and what a customer can be sent. */
export interface InboxApi {
  conversations(filter: InboxFilter): Promise<InboxConversations>
  conversation(channel: InboxChannel, id: string): Promise<InboxConversation>
  takeOver(channel: InboxChannel, id: string): Promise<InboxConversation>
  /** `messageId` is the newest message on screen. */
  read(customerId: string, messageId: string): Promise<void>
  close(customerId: string, messageId: string): Promise<InboxConversation>
  reopen(customerId: string): Promise<InboxConversation>
  quickReplies(): Promise<InboxQuickReplies>
  addQuickReply(text: InboxQuickReplyWrite): Promise<InboxQuickReplies>
  editQuickReply(id: string, text: InboxQuickReplyWrite): Promise<InboxQuickReplies>
  removeQuickReply(id: string): Promise<InboxQuickReplies>
  customer(id: string): Promise<InboxCustomer>
  send(id: string, kind: InboxNoticeKind): Promise<InboxCustomer>
}

export function createInboxApi(baseUrl: string): InboxApi {
  const root = `${baseUrl.replace(/\/$/, '')}/inbox`
  const part = encodeURIComponent
  const write = <T>(method: string, path: string, body?: unknown) =>
    request<T>(`${root}${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
  return {
    conversations: (filter) => request(`${root}/conversations?filter=${filter}`),
    conversation: (channel, id) => request(`${root}/conversations/${channel}/${part(id)}`),
    takeOver: (channel, id) => write('POST', `/conversations/${channel}/${part(id)}/take`),
    read: (customerId, messageId) => write('POST', `/portal/${part(customerId)}/read`, { messageId }),
    close: (customerId, messageId) => write('POST', `/portal/${part(customerId)}/close`, { messageId }),
    reopen: (customerId) => write('POST', `/portal/${part(customerId)}/reopen`),
    quickReplies: () => request(`${root}/quick-replies`),
    addQuickReply: (text) => write('POST', '/quick-replies', text),
    editQuickReply: (id, text) => write('PUT', `/quick-replies/${part(id)}`, text),
    removeQuickReply: (id) => write('DELETE', `/quick-replies/${part(id)}`),
    customer: (id) => request(`${root}/customers/${part(id)}`),
    send: (id, kind) => write('POST', `/customers/${part(id)}/${kind}`),
  }
}

export const inboxApi: InboxApi | null = API_URL ? createInboxApi(API_URL) : null
