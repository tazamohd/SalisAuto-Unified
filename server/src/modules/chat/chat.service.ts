/** Chat rules (BLK-013 wave 2, pack AG): the thread list, opening a thread
 *  with its first message, replying, and closing or reopening a thread.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns what the route sends. Queries live in
 *  `chat.repository.ts`. Who may take part — staff on `callcenter`, a
 *  customer reading only, through the portal — is checked in the route before
 *  any of this runs; the "why" is written at the top of `routes/chat.ts`.
 */
import { ulid } from 'ulid'
import type { ChatThreadCreate, ChatThreadStatus } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound } from '../../http/errors'
import { replied } from '../inbox/inbox.service'
import { loadCustomer } from '../loyalty/loyalty.service'
import * as repo from './chat.repository'
import type { MessageRow, ThreadRow } from './chat.repository'

export type { MessageRow, ThreadRow } from './chat.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const THREAD_LIMIT = 200
const MESSAGE_LIMIT = 500

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null
  return new Date(value).toISOString()
}

function presentMessage(row: MessageRow) {
  return {
    id: row.id,
    threadId: row.threadId,
    authorUserId: row.authorUserId,
    authorName: row.authorName,
    authorRole: row.authorRole,
    body: row.body,
    createdAt: iso(row.createdAt) ?? '',
  }
}

async function listThreads(tx: Tx, status: string) {
  const found = await repo.listThreads(tx, status, THREAD_LIMIT)
  return found.map((row) => ({
    id: row.id,
    customerId: row.customer_id,
    customerName: row.customer_name,
    subject: row.subject,
    status: row.status,
    messages: num(row.messages),
    lastMessageAt: iso(row.last_message_at),
    createdAt: iso(row.created_at) ?? '',
  }))
}

async function loadThread(tx: Tx, id: string, options: { forUpdate?: boolean } = {}): Promise<ThreadRow> {
  const row = await repo.findThread(tx, id, options)
  if (!row) throw notFound('Chat thread')
  return row
}

async function threadDetail(tx: Tx, thread: ThreadRow) {
  const customer = await repo.customerName(tx, thread.customerId)
  const messages = await repo.threadMessages(tx, thread.id, MESSAGE_LIMIT)
  return {
    id: thread.id,
    customerId: thread.customerId,
    customerName: customer?.name ?? null,
    subject: thread.subject,
    status: thread.status,
    lastMessageAt: iso(thread.lastMessageAt),
    createdAt: iso(thread.createdAt) ?? '',
    version: thread.version,
    messages: messages.map(presentMessage),
  }
}

async function appendMessage(tx: Tx, principal: Principal, thread: ThreadRow, body: string): Promise<MessageRow> {
  const message = await repo.insertMessage(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: thread.branchId,
    threadId: thread.id,
    authorUserId: principal.userId,
    authorName: principal.name?.trim() || principal.role,
    authorRole: principal.role,
    body,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!message) throw notFound('Chat message')
  await repo.touchThread(tx, thread.id, message.createdAt, principal.userId)
  await replied(tx, principal, { channel: 'chat', subjectId: thread.id, customerId: thread.customerId })
  return message
}

/* ─────────────────────────────────────────────────────────────── reads */

/** The staff thread list, with the open/closed counts over every thread. */
export async function threadBoard(tx: Tx, status: string) {
  const counts = await repo.threadCounts(tx)
  return {
    /* No push channel exists; the screen polls. */
    realtime: false,
    customerCanPost: false,
    summary: { open: num(counts?.open), closed: num(counts?.closed) },
    limit: THREAD_LIMIT,
    rows: await listThreads(tx, status),
  }
}

/** The customer's own threads. RLS narrows `chat_threads` to
 *  `customer_id = app_customer()` under `self`; no WHERE here does the
 *  isolating. */
export async function customerThreads(tx: Tx) {
  return { rows: await listThreads(tx, '') }
}

export async function thread(tx: Tx, id: string) {
  return threadDetail(tx, await loadThread(tx, id))
}

/* ────────────────────────────────────────────────────────────── writes */

export async function openThread(tx: Tx, principal: Principal, input: ChatThreadCreate, meta: AuditMeta = {}) {
  const customer = await loadCustomer(tx, input.customerId)
  const created = await repo.insertThread(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: customer.branchId,
    customerId: customer.id,
    subject: input.subject,
    status: 'open',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!created) throw notFound('Chat thread')
  const message = await appendMessage(tx, principal, created, input.body)
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'chat_thread',
    entityId: created.id,
    after: { subject: created.subject, customerId: created.customerId, firstMessageId: message.id },
    ...meta,
  })
  return threadDetail(tx, await loadThread(tx, created.id))
}

export async function postMessage(tx: Tx, principal: Principal, id: string, body: string, meta: AuditMeta = {}) {
  const found = await loadThread(tx, id, { forUpdate: true })
  if (found.status === 'closed') throw conflict('This conversation is closed; reopen it to reply.')
  const message = await appendMessage(tx, principal, found, body)
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'chat_message',
    entityId: message.id,
    after: { threadId: found.id, length: message.body.length },
    ...meta,
  })
  return presentMessage(message)
}

export async function setStatus(
  tx: Tx,
  principal: Principal,
  id: string,
  status: ChatThreadStatus,
  meta: AuditMeta = {},
) {
  const found = await loadThread(tx, id, { forUpdate: true })
  if (found.status === status) throw conflict(`This conversation is already ${status}.`)
  await repo.setThreadStatus(tx, found.id, status, principal.userId)
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'chat_thread',
    entityId: found.id,
    before: { status: found.status },
    after: { status },
    ...meta,
  })
  return threadDetail(tx, await loadThread(tx, found.id))
}
