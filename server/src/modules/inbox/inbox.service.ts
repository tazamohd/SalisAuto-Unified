/** The staff inbox: the conversation list, who holds a conversation, closing
 *  and reopening, read marks, the workshop's quick replies, and the notices
 *  staff put in a customer's app (BOARD-058).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route), which has already checked the grant. A conversation, reply or
 *  customer the caller cannot read, another organization's included, reads as
 *  not found. */
import {
  INBOX_NOTICE_REPEAT_MS,
  INBOX_PAGE,
  INBOX_QUICK_REPLIES_LIMIT,
  inspectionPhotosMessage,
  jobStage,
  payLinkMessage,
  type InboxChannel,
  type InboxConversation,
  type InboxConversations,
  type InboxCustomer,
  type InboxFilter,
  type InboxNotice,
  type InboxNoticeKind,
  type InboxQuickReplies,
  type InboxQuickReplyWrite,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { systemPrincipal, type Principal, type Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { fileCustomerNotification, type CustomerNotificationRow } from '../../notifications/customer-inbox'
import { NOTIFIER_USER_ID } from '../../notifications/events'
import { listLogins } from '../fleet-account/fleet-account.repository'
import { asSystem } from '../fleet-portal/fleet-portal.service'
import * as repo from './inbox.repository'

export type AuditMeta = Partial<RequestMeta>

const OPEN_JOBS = 3

/* ─────────────────────────────────────────────────────── conversations */

function present(row: repo.ConversationRow, readerId: string): InboxConversation {
  return {
    channel: row.channel,
    id: row.id,
    customerId: row.customer_id,
    customerName: row.customer_name,
    preview: row.preview,
    at: new Date(row.at).toISOString(),
    open: row.open,
    awaitingReply: row.awaiting,
    unread: row.unread,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    mine: row.owner_id === readerId,
    jobCode: row.job_code,
    call: row.channel === 'call'
      ? { phone: row.phone ?? '', direction: row.direction ?? '', disposition: row.disposition ?? '', status: row.call_status ?? '' }
      : null,
  }
}

export async function board(tx: Tx, scope: repo.ConversationScope, filter: InboxFilter): Promise<InboxConversations> {
  const counts = await repo.countConversations(tx, scope)
  const found = await repo.listConversations(tx, scope, filter, INBOX_PAGE + 1)
  return {
    counts,
    rows: found.slice(0, INBOX_PAGE).map((row) => present(row, scope.readerId)),
    truncated: found.length > INBOX_PAGE,
  }
}

export async function conversation(tx: Tx, scope: repo.ConversationScope, channel: InboxChannel, id: string): Promise<InboxConversation> {
  const row = await repo.findConversation(tx, scope, channel, id)
  if (!row) throw notFound('Conversation')
  return present(row, scope.readerId)
}

/** The caller takes the conversation from whoever holds it. */
export async function takeOver(
  tx: Tx,
  principal: Principal,
  scope: repo.ConversationScope,
  channel: 'chat' | 'portal',
  id: string,
  meta: AuditMeta = {},
): Promise<InboxConversation> {
  const before = await conversation(tx, scope, channel, id)
  if (before.mine) return before
  if (!before.customerId || !(await repo.findCustomer(tx, before.customerId))) throw notFound('Conversation')
  await repo.claim(tx, principal, { channel, subjectId: id, customerId: before.customerId }, true)
  await writeAudit(tx, {
    actor: principal, action: 'update', entity: 'inbox_conversation', entityId: id,
    before: { channel, ownerId: before.ownerId }, after: { channel, ownerId: principal.userId }, ...meta,
  })
  return conversation(tx, scope, channel, id)
}

/** The message the reader was shown, in a conversation of a customer they may
 *  read. */
async function seen(tx: Tx, customerId: string, messageId: string): Promise<void> {
  if (!(await repo.findCustomer(tx, customerId)) || !(await repo.findPortalMessage(tx, customerId, messageId))) {
    throw notFound('Conversation')
  }
}

export async function read(tx: Tx, principal: Principal, customerId: string, messageId: string): Promise<void> {
  await seen(tx, customerId, messageId)
  await repo.markRead(tx, principal, customerId, messageId)
}

/** Closes a portal conversation up to the message the reader was shown. A
 *  message the customer sent meanwhile leaves it open, and the answer says so. */
export async function close(
  tx: Tx,
  principal: Principal,
  scope: repo.ConversationScope,
  customerId: string,
  messageId: string,
  meta: AuditMeta = {},
): Promise<InboxConversation> {
  await seen(tx, customerId, messageId)
  await repo.closePortal(tx, principal, customerId, messageId)
  await auditStatus(tx, principal, customerId, 'closed', meta)
  return conversation(tx, scope, 'portal', customerId)
}

export async function reopen(
  tx: Tx,
  principal: Principal,
  scope: repo.ConversationScope,
  customerId: string,
  meta: AuditMeta = {},
): Promise<InboxConversation> {
  const before = await conversation(tx, scope, 'portal', customerId)
  if (before.open) return before
  await repo.reopenPortal(tx, principal, customerId)
  await auditStatus(tx, principal, customerId, 'open', meta)
  return conversation(tx, scope, 'portal', customerId)
}

function auditStatus(tx: Tx, principal: Principal, customerId: string, status: 'open' | 'closed', meta: AuditMeta) {
  return writeAudit(tx, {
    actor: principal, action: 'transition', entity: 'inbox_conversation', entityId: customerId,
    after: { channel: 'portal', status }, ...meta,
  })
}

/** Called by the services that write a reply: the first to reply holds the
 *  conversation, and a reply reopens a closed portal one. */
export async function replied(tx: Tx, principal: Principal, subject: repo.Subject): Promise<void> {
  await repo.claim(tx, principal, subject)
  if (subject.channel === 'portal') await repo.reopenPortal(tx, principal, subject.customerId)
}

/* ─────────────────────────────────────────────────────── quick replies */

export async function quickReplies(tx: Tx): Promise<InboxQuickReplies> {
  return { rows: await repo.listQuickReplies(tx) }
}

export async function addQuickReply(tx: Tx, principal: Principal, text: InboxQuickReplyWrite, meta: AuditMeta = {}): Promise<InboxQuickReplies> {
  await repo.lockQuickReplies(tx, principal.orgId)
  if ((await repo.countQuickReplies(tx, principal.orgId)) >= INBOX_QUICK_REPLIES_LIMIT) {
    throw ruleViolated('The list of quick replies is full.', undefined, {
      en: `The list holds ${INBOX_QUICK_REPLIES_LIMIT} quick replies. Delete one first.`,
      ar: `تتسع القائمة لـ${INBOX_QUICK_REPLIES_LIMIT} ردًا سريعًا. احذف ردًا أولًا.`,
    })
  }
  const id = await repo.insertQuickReply(tx, principal, text)
  await writeAudit(tx, { actor: principal, action: 'create', entity: 'inbox_quick_reply', entityId: id, after: text, ...meta })
  return quickReplies(tx)
}

export async function editQuickReply(tx: Tx, principal: Principal, id: string, text: InboxQuickReplyWrite, meta: AuditMeta = {}): Promise<InboxQuickReplies> {
  if (!(await repo.changeQuickReply(tx, principal, id, text))) throw notFound('Quick reply')
  await writeAudit(tx, { actor: principal, action: 'update', entity: 'inbox_quick_reply', entityId: id, after: text, ...meta })
  return quickReplies(tx)
}

export async function removeQuickReply(tx: Tx, principal: Principal, id: string, meta: AuditMeta = {}): Promise<InboxQuickReplies> {
  if (!(await repo.changeQuickReply(tx, principal, id, { deletedAt: new Date() }))) throw notFound('Quick reply')
  await writeAudit(tx, { actor: principal, action: 'delete', entity: 'inbox_quick_reply', entityId: id, ...meta })
  return quickReplies(tx)
}

/* ───────────────────────────── the customer's work, and what to send */

/** Which parts the reader's role may see. */
export interface CustomerSight {
  contacts: boolean
  jobs: boolean
  money: boolean
}

export async function customer(
  tx: Tx,
  principal: Principal,
  customerId: string,
  sight: CustomerSight,
): Promise<{ record: { id: string; orgId: string }; customer: InboxCustomer }> {
  const found = await repo.findCustomer(tx, customerId)
  if (!found) throw notFound('Customer')
  /* Logins and the customer's notices are closed to most staff. */
  const [login] = await asSystem(tx, principal, () => listLogins(tx, found.orgId, [found.id]), found.orgId)
  const language = login?.language === 'ar' || login?.language === 'en' ? login.language : null

  const unpaid = sight.money ? await repo.listUnpaidInvoices(tx, found.id) : []
  const totalHalalas = unpaid.reduce((sum, invoice) => sum + invoice.left, 0)
  const [first] = unpaid
  const only = unpaid.length === 1 ? first : undefined
  const photos = sight.jobs ? await repo.findReleasedPhotos(tx, found.id) : undefined
  const jobs = sight.jobs ? await repo.listOpenJobs(tx, found.id, OPEN_JOBS) : null

  const notice = async (text: { title: string; body: string }, link: string): Promise<InboxNotice> => ({
    ...text,
    link,
    sentAt: (await asSystem(tx, principal, () => repo.lastNoticeAt(tx, found.orgId, found.id, link), found.orgId))?.toISOString() ?? null,
  })

  return {
    record: { id: found.id, orgId: found.orgId },
    customer: {
      customerId: found.id,
      name: found.name,
      phone: sight.contacts ? found.phone : null,
      hasLogin: login !== undefined,
      language,
      jobs: jobs?.map((job) => ({ ...job, stage: jobStage.parse(job.stage), promisedAt: job.promisedAt?.toISOString() ?? null })) ?? null,
      payLink: first
        ? {
            ...(await notice(
              payLinkMessage(language ?? 'ar', { invoiceCode: only?.code ?? null, invoices: unpaid.length, totalHalalas }),
              only ? `/customer-app-payments?invoice=${only.id}` : '/customer-app-payments',
            )),
            invoices: unpaid.length,
            totalHalalas,
          }
        : null,
      photos: photos
        ? {
            ...(await notice(
              inspectionPhotosMessage(language ?? 'ar', { jobCode: photos.code, photos: photos.photos }),
              `/customer-app/service-tracking?job=${encodeURIComponent(photos.code)}`,
            )),
            jobCode: photos.code,
            photos: photos.photos,
          }
        : null,
    },
  }
}

const NOTHING_TO_SEND: Record<InboxNoticeKind, { en: string; ar: string }> = {
  'pay-link': { en: 'This customer has nothing left to pay.', ar: 'لا يوجد مبلغ متبقٍ على هذا العميل.' },
  photos: { en: 'No inspection photos are released to this customer yet.', ar: 'لم تُتح لهذا العميل أي صور فحص بعد.' },
}

/** Puts a notice in the customer's app that opens what they owe, or the photos
 *  released to them. The row is for `announceFiled` after the commit. */
export async function send(
  tx: Tx,
  principal: Principal,
  customerId: string,
  kind: InboxNoticeKind,
  sight: CustomerSight,
  meta: AuditMeta = {},
  now: Date = new Date(),
): Promise<{ sent: InboxCustomer; row: CustomerNotificationRow }> {
  if (!(await repo.lockCustomer(tx, customerId))) throw notFound('Customer')
  const { customer: found } = await customer(tx, principal, customerId, sight)
  const notice = kind === 'photos' ? found.photos : found.payLink
  if (!notice) throw ruleViolated(NOTHING_TO_SEND[kind].en, undefined, NOTHING_TO_SEND[kind])
  if (!found.hasLogin) {
    throw ruleViolated('This customer cannot sign in to the app.', undefined, {
      en: 'This customer cannot sign in to the app, so they would not see it there.',
      ar: 'لا يستطيع هذا العميل تسجيل الدخول إلى التطبيق، فلن يراه فيه.',
    })
  }
  if (notice.sentAt && now.getTime() - Date.parse(notice.sentAt) < INBOX_NOTICE_REPEAT_MS) {
    throw conflict('This was sent within the last hour.', {
      en: 'This was sent within the last hour.',
      ar: 'أُرسل هذا خلال الساعة الماضية.',
    })
  }
  const row = await asSystem(tx, principal, () =>
    fileCustomerNotification(tx, systemPrincipal(principal.orgId, NOTIFIER_USER_ID), {
      customerId,
      category: kind === 'photos' ? 'service' : 'invoice',
      title: notice.title,
      body: notice.body,
      link: notice.link,
    }),
  )
  await writeAudit(tx, {
    actor: principal, action: 'create', entity: 'customer_notification', entityId: row.id,
    after: { kind, customerId, link: notice.link }, ...meta,
  })
  return { sent: (await customer(tx, principal, customerId, sight)).customer, row }
}
