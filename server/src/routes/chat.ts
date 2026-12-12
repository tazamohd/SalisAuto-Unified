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
 *
 *  The rules live in `modules/chat/chat.service.ts` and the queries in
 *  `chat.repository.ts`; this file is the HTTP layer.
 */
import type { FastifyInstance } from 'fastify'
import { chatMessageCreate, chatThreadCreate, chatThreadStatus } from '@salis/contract'
import { z } from 'zod'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { parseBody, requireCustomerPortal } from './crm-loyalty-common'
import * as chat from '../modules/chat/chat.service'

export interface ChatDeps {
  db: Database
}

const statusBody = z.object({ status: chatThreadStatus })

export function registerChatRoutes(app: FastifyInstance, deps: ChatDeps): void {
  app.get('/support/chat/threads', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'callcenter', 'v')
    const status = String((request.query as { status?: unknown }).status ?? '').trim()
    return withTenant(deps.db, principal, (tx) => chat.threadBoard(tx, status))
  })

  app.post('/support/chat/threads', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'callcenter', 'c')
    const input = parseBody(chatThreadCreate, request.body, 'Invalid chat thread.')
    const created = await withTenant(deps.db, principal, (tx) =>
      chat.openThread(tx, principal, input, metaOf(request)),
    )
    reply.code(201)
    return created
  })

  app.get('/support/chat/threads/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'callcenter', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => chat.thread(tx, id))
  })

  app.post('/support/chat/threads/:id/messages', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'callcenter', 'c')
    const input = parseBody(chatMessageCreate, request.body, 'Invalid message.')
    const { id } = request.params as { id: string }
    const created = await withTenant(deps.db, principal, (tx) =>
      chat.postMessage(tx, principal, id, input.body, metaOf(request)),
    )
    reply.code(201)
    return created
  })

  app.post('/support/chat/threads/:id/status', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'callcenter', 'e')
    const input = parseBody(statusBody, request.body, 'Invalid status.')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => chat.setStatus(tx, principal, id, input.status, metaOf(request)))
  })

  /* ---------------------------------------------- the customer's own threads */
  app.get('/portal/chat/threads', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'portalcustomer', 'v')
    requireCustomerPortal(principal)
    /* RLS narrows `chat_threads` to `customer_id = app_customer()` under
     * `self`; no WHERE here does the isolating. */
    return withTenant(deps.db, principal, (tx) => chat.customerThreads(tx))
  })

  app.get('/portal/chat/threads/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'portalcustomer', 'v')
    requireCustomerPortal(principal)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => chat.thread(tx, id))
  })
}
