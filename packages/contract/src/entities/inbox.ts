/** The staff inbox (BOARD-058, drizzle 0231): one list over staff chats, the
 *  customer portal's messages and logged calls, with whose each conversation
 *  is, whether it is closed, and what the reader has not seen.
 *
 *  Only the portal carries a customer's own words, so only a portal
 *  conversation has unread messages and reopens by itself. A chat keeps the
 *  status it has always had (`chat_threads.status`), and a call is open while
 *  its log says it needs a follow-up. */
import { z } from 'zod'
import { formatSar, halalas, ulid } from '../primitives'
import { jobStage } from './jobCard'

export const inboxChannel = z.enum(['chat', 'portal', 'call'])
export type InboxChannel = z.infer<typeof inboxChannel>

/** The channels a member of staff can answer in. */
export const inboxReplyChannel = z.enum(['chat', 'portal'])
export type InboxReplyChannel = z.infer<typeof inboxReplyChannel>

export const inboxFilter = z.enum(['open', 'mine', 'closed'])
export type InboxFilter = z.infer<typeof inboxFilter>

/** How many conversations one read returns, newest first. */
export const INBOX_PAGE = 200

export const inboxConversation = z.object({
  channel: inboxChannel,
  /** The chat's id, the customer's for the portal, the call's for a call. */
  id: ulid,
  customerId: ulid.nullable(),
  customerName: z.string().nullable(),
  /** A chat's subject, the last portal message, or a call's note. */
  preview: z.string().nullable(),
  at: z.string(),
  open: z.boolean(),
  /** The customer wrote last. Always false for a chat and a call. */
  awaitingReply: z.boolean(),
  /** Customer messages newer than both the reader's last look and the last
   *  reply by anyone. */
  unread: z.number().int().nonnegative(),
  ownerId: ulid.nullable(),
  /** Null with an `ownerId` when the reader may not see that account. */
  ownerName: z.string().nullable(),
  mine: z.boolean(),
  jobCode: z.string().nullable(),
  call: z
    .object({ phone: z.string(), direction: z.string(), disposition: z.string(), status: z.string() })
    .nullable(),
})
export type InboxConversation = z.infer<typeof inboxConversation>

/** `GET /inbox/conversations`. */
export const inboxConversations = z.object({
  /** Every open conversation, and those of them the reader owns. */
  counts: z.object({ open: z.number().int(), mine: z.number().int() }),
  rows: z.array(inboxConversation),
  truncated: z.boolean(),
})
export type InboxConversations = z.infer<typeof inboxConversations>

/** The newest message the reader was shown. A message that arrived after it
 *  stays unread, and reopens a conversation closed on the strength of it. */
export const inboxSeen = z.object({ messageId: ulid }).strict()
export type InboxSeen = z.infer<typeof inboxSeen>

/* ─────────────────────────────────────────────────────── quick replies */

export const INBOX_QUICK_REPLY_MAX_LENGTH = 300
export const INBOX_QUICK_REPLIES_LIMIT = 12

const replyText = z.string().trim().min(1).max(INBOX_QUICK_REPLY_MAX_LENGTH)

export const inboxQuickReplyWrite = z.object({ textAr: replyText, textEn: replyText }).strict()
export type InboxQuickReplyWrite = z.infer<typeof inboxQuickReplyWrite>

export const inboxQuickReply = inboxQuickReplyWrite.extend({ id: ulid })
export type InboxQuickReply = z.infer<typeof inboxQuickReply>

export interface InboxQuickReplies {
  rows: InboxQuickReply[]
}

/* ───────────────────────────────────── what a customer can be sent */

export const inboxNoticeKind = z.enum(['pay-link', 'photos'])
export type InboxNoticeKind = z.infer<typeof inboxNoticeKind>

/** A notice is not repeated to a customer within this time. */
export const INBOX_NOTICE_REPEAT_MS = 60 * 60_000

/** What a notice says, and the page of the customer's app it opens. The same
 *  text is what staff send on WhatsApp. */
export const inboxNotice = z.object({
  title: z.string(),
  body: z.string(),
  link: z.string(),
  /** When this notice was last put in the customer's app. */
  sentAt: z.string().nullable(),
})
export type InboxNotice = z.infer<typeof inboxNotice>

/** `GET /inbox/customers/:id`: the customer's work and what staff can send
 *  them. A part is null when the reader's role may not see it, or when there
 *  is nothing to send. */
export const inboxCustomer = z.object({
  customerId: ulid,
  name: z.string(),
  phone: z.string().nullable(),
  /** The customer can sign in, so a notice in the app would be seen. */
  hasLogin: z.boolean(),
  language: z.enum(['ar', 'en']).nullable(),
  jobs: z
    .array(
      z.object({
        id: ulid,
        code: z.string(),
        stage: jobStage,
        vehicleLabel: z.string().nullable(),
        plate: z.string().nullable(),
        promisedAt: z.string().nullable(),
      }),
    )
    .nullable(),
  payLink: inboxNotice.extend({ invoices: z.number().int(), totalHalalas: halalas }).nullable(),
  photos: inboxNotice.extend({ jobCode: z.string(), photos: z.number().int() }).nullable(),
})
export type InboxCustomer = z.infer<typeof inboxCustomer>

/** What is owed, and where to pay it. */
export function payLinkMessage(
  language: 'en' | 'ar',
  input: { invoiceCode: string | null; invoices: number; totalHalalas: number },
): { title: string; body: string } {
  const total = formatSar(input.totalHalalas)
  if (language === 'ar') {
    return {
      title: 'فاتورتك جاهزة للدفع',
      body: input.invoiceCode
        ? `المتبقي على الفاتورة ${input.invoiceCode}: ${total}. يمكنك دفعه من التطبيق.`
        : `المتبقي عليك ${total}، وعدد الفواتير غير المسددة ${input.invoices}. يمكنك الدفع من التطبيق.`,
    }
  }
  return {
    title: 'Your invoice is ready to pay',
    body: input.invoiceCode
      ? `Left to pay on invoice ${input.invoiceCode}: ${total}. You can pay it in the app.`
      : `You have ${total} left to pay. Unpaid invoices: ${input.invoices}. You can pay in the app.`,
  }
}

/** Where to see the inspection photos of one job. */
export function inspectionPhotosMessage(
  language: 'en' | 'ar',
  input: { jobCode: string; photos: number },
): { title: string; body: string } {
  return language === 'ar'
    ? { title: 'صور فحص سيارتك', body: `عدد صور فحص سيارتك ${input.photos}، على بطاقة العمل ${input.jobCode}. تجدها في التطبيق.` }
    : { title: 'Photos of your car’s inspection', body: `Inspection photos of your car: ${input.photos}, on job card ${input.jobCode}. They are in the app.` }
}
