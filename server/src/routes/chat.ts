/** Chat: conversation threads with a customer, and their messages (BLK-013
 *  wave 2, pack AG).
 *
 *  `Chat` showed an honest gap naming a collection that did not exist. The
 *  obvious candidate, `support_tickets.thread`, is deliberately NOT reused: it
 *  is `jsonb` of unvalidated shape, which is exactly why the Support Chat
 *  Dashboard serves it as a count and never as a transcript. `chat_threads`
 *  and `chat_messages` (`drizzle/0044_crm_loyalty.sql`) are a conversation the
 *  platform owns: every message is a row whose author is the authenticated
 *  principal that posted it and whose timestamp the server set, and messages
 *  are append-only in the database — a message said is never edited away.
 *
 *  **Who can take part, stated plainly.** Staff read (`callcenter:v`), open a
 *  thread and reply (`callcenter:c`), and close or reopen one
 *  (`callcenter:e`). A customer can READ their own threads through the portal
 *  (`GET /portal/chat/threads…`, `portalcustomer:v`, narrowed by RLS to
 *  `customer_id = app_customer()`), but cannot post: the customer role holds
 *  no create grant on any module but `appointments`, and
 *  `app/tests/rbac-matrix.test.ts` pins exactly that. Giving a customer a
 *  voice here means widening that grant deliberately, not borrowing another
 *  module's. Until then every message is staff-authored, and the screen says so.
 *
 *  **No real-time transport exists.** There is no websocket or push channel in
 *  this deployment; the screen polls these endpoints and says that it does.
 */
import { and, asc, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { chatMessageCreate, chatThreadCreate, chatThreadStatus } from '@salis/contract'
import { z } from 'zod'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { chatMessages, chatThreads, customers } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { conflict, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { iso, num, parseBody, requireCustomerPortal, rows } from './crm-loyalty-common'
import { loadCustomer } from '../modules/loyalty/loyalty.service'

export interface ChatDeps {
  db: Database
}

const THREAD_LIMIT = 200
const MESSAGE_LIMIT = 500

type ThreadRow = typeof chatThreads.$inferSelect
type MessageRow = typeof chatMessages.$inferSelect

const statusBody = z.object({ status: chatThreadStatus })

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
  const statusFilter = status ? sql`and t.status = ${status}` : sql``
  const found = await rows<{
    id: string
    customer_id: string
    customer_name: string | null
    subject: string
    status: string
    last_message_at: string | Date | null
    created_at: string | Date
    messages: number
  }>(
    tx,
    sql`
      select t.id, t.customer_id, c.name as customer_name, t.subject, t.status, t.last_message_at, t.created_at,
             (select count(*)::int from ${chatMessages} m where m.thread_id = t.id) as messages
        from ${chatThreads} t
        left join ${customers} c on c.id = t.customer_id
       where t.deleted_at is null ${statusFilter}
       order by coalesce(t.last_message_at, t.created_at) desc, t.id desc
       limit ${THREAD_LIMIT}
    `,
  )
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
  const base = tx
    .select()
    .from(chatThreads)
    .where(and(eq(chatThreads.id, id), isNull(chatThreads.deletedAt)))
    .limit(1)
  const found = options.forUpdate ? await base.for('update') : await base
  const row = found[0]
  if (!row) throw notFound('Chat thread')
  return row
}

async function threadDetail(tx: Tx, thread: ThreadRow) {
  const [customer] = await tx
    .select({ name: customers.name })
    .from(customers)
    .where(eq(customers.id, thread.customerId))
    .limit(1)
  const messages = await tx
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.threadId, thread.id))
    .orderBy(asc(chatMessages.createdAt), asc(chatMessages.id))
    .limit(MESSAGE_LIMIT)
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
  const [message] = await tx
    .insert(chatMessages)
    .values({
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
    .returning()
  if (!message) throw notFound('Chat message')
  await tx
    .update(chatThreads)
    .set({ lastMessageAt: message.createdAt, updatedBy: principal.userId })
    .where(eq(chatThreads.id, thread.id))
  return message
}

export function registerChatRoutes(app: FastifyInstance, deps: ChatDeps): void {
  app.get('/support/chat/threads', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'callcenter', 'v')
    const status = String((request.query as { status?: unknown }).status ?? '').trim()
    return withTenant(deps.db, principal, async (tx) => {
      const [counts] = await rows<{ open: number; closed: number }>(
        tx,
        sql`
          select count(*) filter (where status = 'open')::int as open,
                 count(*) filter (where status = 'closed')::int as closed
            from ${chatThreads}
           where deleted_at is null
        `,
      )
      return {
        /* No push channel exists; the screen polls. */
        realtime: false,
        customerCanPost: false,
        summary: { open: num(counts?.open), closed: num(counts?.closed) },
        limit: THREAD_LIMIT,
        rows: await listThreads(tx, status),
      }
    })
  })

  app.post('/support/chat/threads', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'callcenter', 'c')
    const input = parseBody(chatThreadCreate, request.body, 'Invalid chat thread.')
    const created = await withTenant(deps.db, principal, async (tx) => {
      const customer = await loadCustomer(tx, input.customerId)
      const [thread] = await tx
        .insert(chatThreads)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: customer.branchId,
          customerId: customer.id,
          subject: input.subject,
          status: 'open',
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!thread) throw notFound('Chat thread')
      const message = await appendMessage(tx, principal, thread, input.body)
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'chat_thread',
        entityId: thread.id,
        after: { subject: thread.subject, customerId: thread.customerId, firstMessageId: message.id },
        ...metaOf(request),
      })
      return threadDetail(tx, await loadThread(tx, thread.id))
    })
    reply.code(201)
    return created
  })

  app.get('/support/chat/threads/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'callcenter', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => threadDetail(tx, await loadThread(tx, id)))
  })

  app.post('/support/chat/threads/:id/messages', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'callcenter', 'c')
    const input = parseBody(chatMessageCreate, request.body, 'Invalid message.')
    const { id } = request.params as { id: string }
    const created = await withTenant(deps.db, principal, async (tx) => {
      const thread = await loadThread(tx, id, { forUpdate: true })
      if (thread.status === 'closed') throw conflict('This conversation is closed; reopen it to reply.')
      const message = await appendMessage(tx, principal, thread, input.body)
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'chat_message',
        entityId: message.id,
        after: { threadId: thread.id, length: message.body.length },
        ...metaOf(request),
      })
      return presentMessage(message)
    })
    reply.code(201)
    return created
  })

  app.post('/support/chat/threads/:id/status', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'callcenter', 'e')
    const input = parseBody(statusBody, request.body, 'Invalid status.')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const thread = await loadThread(tx, id, { forUpdate: true })
      if (thread.status === input.status) throw conflict(`This conversation is already ${input.status}.`)
      await tx
        .update(chatThreads)
        .set({ status: input.status, updatedBy: principal.userId })
        .where(eq(chatThreads.id, thread.id))
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'chat_thread',
        entityId: thread.id,
        before: { status: thread.status },
        after: { status: input.status },
        ...metaOf(request),
      })
      return threadDetail(tx, await loadThread(tx, thread.id))
    })
  })

  /* ---------------------------------------------- the customer's own threads */
  app.get('/portal/chat/threads', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'portalcustomer', 'v')
    requireCustomerPortal(principal)
    /* RLS narrows `chat_threads` to `customer_id = app_customer()` under
     * `self`; no WHERE here does the isolating. */
    return withTenant(deps.db, principal, async (tx) => ({ rows: await listThreads(tx, '') }))
  })

  app.get('/portal/chat/threads/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'portalcustomer', 'v')
    requireCustomerPortal(principal)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => threadDetail(tx, await loadThread(tx, id)))
  })
}
