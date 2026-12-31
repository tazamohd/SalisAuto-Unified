/** The staff inbox: every query behind the conversation list, who holds a
 *  conversation, read marks, quick replies, and what a customer can be sent
 *  (BOARD-058, drizzle 0231).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`); RLS
 *  confines every one to the caller's organization, and a caller held to a
 *  branch to the customers and messages they may read. */
import { and, count, desc, eq, inArray, isNull, ne, sql, type SQL } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  CUSTOMER_VISIBLE_REVIEW_STATUSES,
  INVOICE_PAYABLE_STATUSES,
  type InboxChannel,
  type InboxFilter,
  type InboxQuickReplyWrite,
  type InboxReplyChannel,
} from '@salis/contract'
import {
  callLogs,
  chatThreads,
  customerNotifications,
  customers,
  inboxConversations,
  inboxQuickReplies,
  inboxReads,
  inspectionFindings,
  inspectionMedia,
  invoices,
  jobCards,
  portalMessages,
  users,
  vehicles,
} from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ─────────────────────────────────────────────────────── conversations */

export interface ConversationRow {
  channel: InboxChannel
  id: string
  customer_id: string | null
  customer_name: string | null
  preview: string | null
  at: string | Date
  open: boolean
  awaiting: boolean
  unread: number
  owner_id: string | null
  owner_name: string | null
  job_code: string | null
  phone: string | null
  direction: string | null
  disposition: string | null
  call_status: string | null
}

export interface ConversationScope {
  readerId: string
  /** Chats and calls: the call-centre grant. */
  callcenter: boolean
  /** The customer portal's messages: the CRM grant. */
  portal: boolean
}

/** One row per conversation the reader may see. A portal conversation is every
 *  message to and from one customer. */
function conversations({ readerId, callcenter, portal }: ConversationScope): SQL {
  const portalPart = sql`
    select 'portal' as channel, l.customer_id as id, l.customer_id, coalesce(c.name, l.said_by) as customer_name,
           l.body as preview, l.created_at as at,
           (s.closed_through is null or coalesce(m.last_in > s.closed_through, false)) as open,
           (l.author_kind = 'customer') as awaiting,
           (select count(*)::int from ${portalMessages} u
             where u.customer_id = l.customer_id and u.author_kind = 'customer' and u.deleted_at is null
               and u.created_at > coalesce(m.last_out, '-infinity') and u.created_at > coalesce(r.read_through, '-infinity')) as unread,
           s.owner_id, null::text as agent_name, j.code as job_code,
           null::text as phone, null::text as direction, null::text as disposition, null::text as call_status
      from (select distinct on (p.customer_id) p.customer_id, p.org_id, p.body, p.author_kind, p.job_card_id, p.created_at, p.id,
                   case when p.author_kind = 'customer' then p.author_name end as said_by
              from ${portalMessages} p
             where p.deleted_at is null
             order by p.customer_id, p.created_at desc, p.id desc) l
      join (select customer_id, max(created_at) filter (where author_kind = 'customer') as last_in,
                   max(created_at) filter (where author_kind = 'staff') as last_out
              from ${portalMessages} where deleted_at is null group by customer_id) m on m.customer_id = l.customer_id
      left join ${customers} c on c.id = l.customer_id
      left join ${jobCards} j on j.id = l.job_card_id
      left join ${inboxConversations} s on s.org_id = l.org_id and s.channel = 'portal' and s.subject_id = l.customer_id
      left join ${inboxReads} r on r.org_id = l.org_id and r.user_id = ${readerId} and r.customer_id = l.customer_id`
  const callcenterPart = sql`
    select 'chat' as channel, t.id, t.customer_id, c.name as customer_name, t.subject as preview,
           coalesce(t.last_message_at, t.created_at) as at, t.status = 'open' as open, false as awaiting, 0 as unread,
           s.owner_id, null::text as agent_name, null::text as job_code,
           null::text as phone, null::text as direction, null::text as disposition, null::text as call_status
      from ${chatThreads} t
      left join ${customers} c on c.id = t.customer_id
      left join ${inboxConversations} s on s.org_id = t.org_id and s.channel = 'chat' and s.subject_id = t.id
     where t.deleted_at is null
    union all
    select 'call' as channel, k.id, k.customer_id, k.customer_name, k.notes as preview, k.started_at as at,
           k.status = 'follow_up_required' as open, false as awaiting, 0 as unread, k.agent_id as owner_id, k.agent_name, k.job_code,
           k.phone, k.direction, k.disposition, k.status as call_status
      from ${callLogs} k
     where k.deleted_at is null`
  if (portal && callcenter) return sql`${portalPart} union all ${callcenterPart}`
  return portal ? portalPart : callcenterPart
}

export function listConversations(
  tx: Tx,
  scope: ConversationScope,
  filter: InboxFilter,
  limit: number,
): Promise<ConversationRow[]> {
  const wanted =
    filter === 'closed' ? sql`not a.open` : filter === 'mine' ? sql`a.open and a.owner_id = ${scope.readerId}` : sql`a.open`
  return rows<ConversationRow>(
    tx,
    sql`select a.*, coalesce(o.name, a.agent_name) as owner_name
          from (${conversations(scope)}) a
          left join ${users} o on o.id = a.owner_id
         where ${wanted}
         order by a.at desc, a.id desc
         limit ${limit}`,
  )
}

export async function countConversations(tx: Tx, scope: ConversationScope): Promise<{ open: number; mine: number }> {
  const [row] = await rows<{ open: number; mine: number }>(
    tx,
    sql`select count(*)::int as open, (count(*) filter (where a.owner_id = ${scope.readerId}))::int as mine
          from (${conversations(scope)}) a where a.open`,
  )
  return { open: row?.open ?? 0, mine: row?.mine ?? 0 }
}

export async function findConversation(
  tx: Tx,
  scope: ConversationScope,
  channel: InboxChannel,
  id: string,
): Promise<ConversationRow | undefined> {
  const [row] = await rows<ConversationRow>(
    tx,
    sql`select a.*, coalesce(o.name, a.agent_name) as owner_name
          from (${conversations(scope)}) a
          left join ${users} o on o.id = a.owner_id
         where a.channel = ${channel} and a.id = ${id}`,
  )
  return row
}

/* ────────────────────────────────────────── who holds it, closed, read */

export interface Subject {
  channel: InboxReplyChannel
  subjectId: string
  customerId: string
}

/** The caller holds the conversation: when nobody does yet, or with `takeOver`
 *  whoever holds it now. Two first replies at once leave one owner. */
export async function claim(tx: Tx, principal: Principal, subject: Subject, takeOver = false): Promise<void> {
  await tx
    .insert(inboxConversations)
    .values({
      id: ulid(), orgId: principal.orgId, ...subject, ownerId: principal.userId,
      createdBy: principal.userId, updatedBy: principal.userId,
    })
    .onConflictDoUpdate({
      target: [inboxConversations.orgId, inboxConversations.channel, inboxConversations.subjectId],
      set: {
        ownerId: takeOver ? principal.userId : sql`coalesce(${inboxConversations.ownerId}, excluded.owner_id)`,
        updatedBy: principal.userId,
        updatedAt: sql`now()`,
      },
    })
}

/** A live portal message of this customer, as the caller may read it. */
export async function findPortalMessage(tx: Tx, customerId: string, messageId: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: portalMessages.id })
    .from(portalMessages)
    .where(and(eq(portalMessages.id, messageId), eq(portalMessages.customerId, customerId), isNull(portalMessages.deletedAt)))
    .limit(1)
  return row
}

/** When a message was written, read in the statement that stores it: a
 *  JavaScript date would drop the microseconds and leave the message newer
 *  than its own mark. */
const writtenAt = (messageId: string) => sql`(select created_at from ${portalMessages} where id = ${messageId})`

/** Closes the customer's portal conversation up to `messageId`. */
export async function closePortal(tx: Tx, principal: Principal, customerId: string, messageId: string): Promise<void> {
  await tx
    .insert(inboxConversations)
    .values({
      id: ulid(), orgId: principal.orgId, channel: 'portal', subjectId: customerId, customerId,
      closedThrough: writtenAt(messageId), createdBy: principal.userId, updatedBy: principal.userId,
    })
    .onConflictDoUpdate({
      target: [inboxConversations.orgId, inboxConversations.channel, inboxConversations.subjectId],
      set: { closedThrough: sql`excluded.closed_through`, updatedBy: principal.userId, updatedAt: sql`now()` },
    })
}

export async function reopenPortal(tx: Tx, principal: Principal, customerId: string): Promise<void> {
  await tx
    .update(inboxConversations)
    .set({ closedThrough: null, updatedBy: principal.userId, updatedAt: sql`now()` })
    .where(
      and(
        eq(inboxConversations.orgId, principal.orgId),
        eq(inboxConversations.channel, 'portal'),
        eq(inboxConversations.subjectId, customerId),
      ),
    )
}

/** Moves the caller's read mark forward, never back. */
export async function markRead(tx: Tx, principal: Principal, customerId: string, messageId: string): Promise<void> {
  await tx
    .insert(inboxReads)
    .values({
      id: ulid(), orgId: principal.orgId, customerId, userId: principal.userId, readThrough: writtenAt(messageId),
      createdBy: principal.userId, updatedBy: principal.userId,
    })
    .onConflictDoUpdate({
      target: [inboxReads.orgId, inboxReads.userId, inboxReads.customerId],
      set: { readThrough: sql`greatest(${inboxReads.readThrough}, excluded.read_through)`, updatedAt: sql`now()` },
    })
}

/* ─────────────────────────────────────────────────────── quick replies */

const liveReply = isNull(inboxQuickReplies.deletedAt)

export function listQuickReplies(tx: Tx) {
  return tx
    .select({ id: inboxQuickReplies.id, textAr: inboxQuickReplies.textAr, textEn: inboxQuickReplies.textEn })
    .from(inboxQuickReplies)
    .where(liveReply)
    .orderBy(inboxQuickReplies.createdAt, inboxQuickReplies.id)
}

/** Held until the transaction ends, so the limit is counted by one writer at a
 *  time. */
export async function lockQuickReplies(tx: Tx, orgId: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`inbox_quick_replies:${orgId}`}))`)
}

export async function countQuickReplies(tx: Tx, orgId: string): Promise<number> {
  const [row] = await tx.select({ total: count() }).from(inboxQuickReplies).where(and(eq(inboxQuickReplies.orgId, orgId), liveReply))
  return row?.total ?? 0
}

export async function insertQuickReply(tx: Tx, principal: Principal, text: InboxQuickReplyWrite): Promise<string> {
  const id = ulid()
  await tx
    .insert(inboxQuickReplies)
    .values({ id, orgId: principal.orgId, ...text, createdBy: principal.userId, updatedBy: principal.userId })
  return id
}

/** False when there is no such reply to change. */
export async function changeQuickReply(
  tx: Tx,
  principal: Principal,
  id: string,
  change: InboxQuickReplyWrite | { deletedAt: Date },
): Promise<boolean> {
  const changed = await tx
    .update(inboxQuickReplies)
    .set({ ...change, updatedBy: principal.userId, updatedAt: sql`now()` })
    .where(and(eq(inboxQuickReplies.id, id), liveReply))
    .returning({ id: inboxQuickReplies.id })
  return changed.length > 0
}

/* ───────────────────────────── the customer's work, and what to send */

const live = (customerId: string) => and(eq(customers.id, customerId), isNull(customers.deletedAt))

export async function findCustomer(tx: Tx, customerId: string) {
  const [row] = await tx
    .select({ id: customers.id, orgId: customers.orgId, name: customers.name, phone: customers.phone })
    .from(customers)
    .where(live(customerId))
    .limit(1)
  return row
}

/** Held until the transaction ends, so two presses at once send one notice. */
export async function lockCustomer(tx: Tx, customerId: string): Promise<boolean> {
  const found = await tx.select({ id: customers.id }).from(customers).where(live(customerId)).limit(1).for('update')
  return found.length > 0
}

/** Their job cards still with the workshop, newest first. */
export function listOpenJobs(tx: Tx, customerId: string, limit: number) {
  return tx
    .select({
      id: jobCards.id,
      code: jobCards.code,
      stage: jobCards.stage,
      vehicleLabel: jobCards.vehicleLabel,
      plate: vehicles.plate,
      promisedAt: jobCards.promisedAt,
    })
    .from(jobCards)
    .leftJoin(vehicles, eq(vehicles.id, jobCards.vehicleId))
    .where(
      and(
        eq(jobCards.customerId, customerId),
        isNull(jobCards.deletedAt),
        sql`${jobCards.status} not in ('delivered','cancelled')`,
        ne(jobCards.stage, 'closed'),
      ),
    )
    .orderBy(desc(jobCards.createdAt))
    .limit(limit)
}

/** Issued invoices of theirs with something left to pay, newest first. */
export async function listUnpaidInvoices(tx: Tx, customerId: string) {
  const left = sql<string | number>`(${invoices.totalHalalas} - ${invoices.paidHalalas} - ${invoices.creditAppliedHalalas})`
  const found = await tx
    .select({ id: invoices.id, code: invoices.code, left })
    .from(invoices)
    .where(
      and(
        eq(invoices.customerId, customerId),
        isNull(invoices.deletedAt),
        inArray(invoices.status, [...INVOICE_PAYABLE_STATUSES]),
        sql`${left} > 0`,
      ),
    )
    .orderBy(desc(invoices.createdAt))
  return found.map((row) => ({ ...row, left: Number(row.left) }))
}

/** Their newest job card whose photos are released to them, and how many. */
export async function findReleasedPhotos(tx: Tx, customerId: string) {
  const [row] = await tx
    .select({ code: jobCards.code, photos: count() })
    .from(inspectionMedia)
    .innerJoin(inspectionFindings, eq(inspectionFindings.id, inspectionMedia.findingId))
    .innerJoin(jobCards, eq(jobCards.id, inspectionFindings.jobCardId))
    .where(
      and(
        eq(jobCards.customerId, customerId),
        isNull(jobCards.deletedAt),
        ne(jobCards.status, 'cancelled'),
        inArray(inspectionFindings.reviewStatus, [...CUSTOMER_VISIBLE_REVIEW_STATUSES]),
        ne(inspectionFindings.severity, 'na'),
        isNull(inspectionFindings.deletedAt),
        eq(inspectionMedia.kind, 'photo'),
        eq(inspectionMedia.stage, 'before'),
        isNull(inspectionMedia.deletedAt),
      ),
    )
    .groupBy(jobCards.id)
    .orderBy(desc(jobCards.createdAt))
    .limit(1)
  return row
}

/** When a notice opening `link` was last put in this customer's app. */
export async function lastNoticeAt(tx: Tx, orgId: string, customerId: string, link: string): Promise<Date | null> {
  const [row] = await tx
    .select({ at: customerNotifications.createdAt })
    .from(customerNotifications)
    .where(
      and(
        eq(customerNotifications.orgId, orgId),
        eq(customerNotifications.customerId, customerId),
        eq(customerNotifications.link, link),
      ),
    )
    .orderBy(desc(customerNotifications.createdAt))
    .limit(1)
  return row?.at ?? null
}
