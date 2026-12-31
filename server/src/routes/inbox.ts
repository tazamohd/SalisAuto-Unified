/** The staff inbox (BOARD-058, drizzle 0231).
 *
 *    GET    /inbox/conversations?filter=          callcenter:v or crm:v  open, mine or closed
 *    GET    /inbox/conversations/:channel/:id     as the channel         one of them
 *    POST   /inbox/conversations/:channel/:id/take   as replying         take it over
 *    POST   /inbox/portal/:customerId/read        crm:v                  I have read up to here
 *    POST   /inbox/portal/:customerId/close       crm:e                  close it up to here
 *    POST   /inbox/portal/:customerId/reopen      crm:e
 *    GET    /inbox/quick-replies                  callcenter:v or crm:v
 *    POST   /inbox/quick-replies                  settings:e             and PUT, DELETE /:id
 *    GET    /inbox/customers/:id                  customers:v            their work, and what can be sent
 *    POST   /inbox/customers/:id/pay-link         may reply, invoices:v  put it in their app
 *    POST   /inbox/customers/:id/photos           may reply, jobcards:v
 *
 *  Staff only: a customer's side is `/portal/customer/messages`. Chats and
 *  calls follow the call-centre grant and the customer portal's messages the
 *  CRM grant; the list leaves out what the role may not read. Messages are
 *  still read and written at `/support/chat/threads` and
 *  `/crm/portal-messages`, and a chat is closed there too.
 *
 *  The rules live in `modules/inbox/inbox.service.ts`. */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import {
  fieldHidden,
  inboxChannel,
  inboxFilter,
  inboxQuickReplyWrite,
  inboxReplyChannel,
  inboxSeen,
  type Action,
  type InboxChannel,
  type InboxConversation,
  type InboxNoticeKind,
} from '@salis/contract'
import { notePlatformRead } from '../audit/platform-reads'
import { withTenant, type Principal } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { notFound } from '../http/errors'
import * as inbox from '../modules/inbox/inbox.service'
import type { ConversationScope } from '../modules/inbox/inbox.repository'
import { announceFiled } from '../notifications/customer-inbox'
import { hasPermission, requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { parseBody, requireStaff } from './crm-loyalty-common'

const moduleOf = (channel: InboxChannel) => (channel === 'portal' ? 'crm' : 'callcenter')

function scopeOf(principal: Principal): ConversationScope {
  return {
    readerId: principal.userId,
    callcenter: hasPermission(principal, 'callcenter', 'v'),
    portal: hasPermission(principal, 'crm', 'v'),
  }
}

/** Refuses with the call centre's own refusal a caller who holds neither. */
function requireEither(principal: Principal, action: Action): void {
  if (!hasPermission(principal, 'crm', action)) requirePermission(principal, 'callcenter', action)
}

function sightOf(principal: Principal): inbox.CustomerSight {
  const everything = principal.scope !== 'own' && principal.scope !== 'assigned'
  return {
    contacts: !fieldHidden('Customer contact details', principal.role),
    jobs: everything && hasPermission(principal, 'jobcards', 'v'),
    money: everything && hasPermission(principal, 'invoices', 'v'),
  }
}

/** A path part the contract does not name is an address that does not exist. */
function channelOf<T extends InboxChannel>(schema: { safeParse(value: unknown): { success: boolean; data?: T } }, value: unknown): T {
  const parsed = schema.safeParse(value)
  if (!parsed.success || parsed.data === undefined) throw notFound('Conversation')
  return parsed.data
}

export function registerInboxRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/inbox/conversations', async (request) => {
    const principal = principalOf(request)
    requireEither(principal, 'v')
    requireStaff(principal)
    const filter = inboxFilter.catch('open').parse((request.query as { filter?: unknown }).filter)
    return withTenant(deps.db, principal, (tx) => inbox.board(tx, scopeOf(principal), filter))
  })

  app.get('/inbox/conversations/:channel/:id', async (request): Promise<InboxConversation> => {
    const principal = principalOf(request)
    const { channel, id } = request.params as { channel: string; id: string }
    const known = channelOf(inboxChannel, channel)
    requirePermission(principal, moduleOf(known), 'v')
    requireStaff(principal)
    return withTenant(deps.db, principal, (tx) => inbox.conversation(tx, scopeOf(principal), known, id))
  })

  app.post('/inbox/conversations/:channel/:id/take', async (request): Promise<InboxConversation> => {
    const principal = principalOf(request)
    const { channel, id } = request.params as { channel: string; id: string }
    const known = channelOf(inboxReplyChannel, channel)
    requirePermission(principal, moduleOf(known), 'c')
    requireStaff(principal)
    return withTenant(deps.db, principal, (tx) =>
      inbox.takeOver(tx, principal, scopeOf(principal), known, id, metaOf(request)),
    )
  })

  /* ─────────────────────────────────────── the customer portal's thread */

  app.post('/inbox/portal/:customerId/read', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    requireStaff(principal)
    const { customerId } = request.params as { customerId: string }
    const { messageId } = parseBody(inboxSeen, request.body, 'Invalid message.')
    await withTenant(deps.db, principal, (tx) => inbox.read(tx, principal, customerId, messageId))
    return reply.code(204).send()
  })

  app.post('/inbox/portal/:customerId/close', async (request): Promise<InboxConversation> => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    requireStaff(principal)
    const { customerId } = request.params as { customerId: string }
    const { messageId } = parseBody(inboxSeen, request.body, 'Invalid message.')
    return withTenant(deps.db, principal, (tx) =>
      inbox.close(tx, principal, scopeOf(principal), customerId, messageId, metaOf(request)),
    )
  })

  app.post('/inbox/portal/:customerId/reopen', async (request): Promise<InboxConversation> => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    requireStaff(principal)
    const { customerId } = request.params as { customerId: string }
    return withTenant(deps.db, principal, (tx) =>
      inbox.reopen(tx, principal, scopeOf(principal), customerId, metaOf(request)),
    )
  })

  /* ───────────────────────────────────────────────────── quick replies */

  app.get('/inbox/quick-replies', async (request) => {
    const principal = principalOf(request)
    requireEither(principal, 'v')
    requireStaff(principal)
    return withTenant(deps.db, principal, (tx) => inbox.quickReplies(tx))
  })

  app.post('/inbox/quick-replies', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'settings', 'e')
    requireStaff(principal)
    const text = parseBody(inboxQuickReplyWrite, request.body, 'Invalid reply.')
    const list = await withTenant(deps.db, principal, (tx) => inbox.addQuickReply(tx, principal, text, metaOf(request)))
    return reply.code(201).send(list)
  })

  app.put('/inbox/quick-replies/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'settings', 'e')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    const text = parseBody(inboxQuickReplyWrite, request.body, 'Invalid reply.')
    return withTenant(deps.db, principal, (tx) => inbox.editQuickReply(tx, principal, id, text, metaOf(request)))
  })

  app.delete('/inbox/quick-replies/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'settings', 'e')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => inbox.removeQuickReply(tx, principal, id, metaOf(request)))
  })

  /* ─────────────────────────────── the customer, and what to send them */

  app.get('/inbox/customers/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'v')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    const found = await withTenant(deps.db, principal, (tx) => inbox.customer(tx, principal, id, sightOf(principal)))
    notePlatformRead(request, 'customer', [found.record])
    return found.customer
  })

  const send = async (request: FastifyRequest, kind: InboxNoticeKind) => {
    const principal = principalOf(request)
    requireEither(principal, 'c')
    requirePermission(principal, kind === 'photos' ? 'jobcards' : 'invoices', 'v')
    /* The answer is the customer's own record, as the read above returns it. */
    requirePermission(principal, 'customers', 'v')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    const { sent, row } = await withTenant(deps.db, principal, (tx) =>
      inbox.send(tx, principal, id, kind, sightOf(principal), metaOf(request)),
    )
    await announceFiled(row)
    return sent
  }
  app.post('/inbox/customers/:id/pay-link', (request) => send(request, 'pay-link'))
  app.post('/inbox/customers/:id/photos', (request) => send(request, 'photos'))
}
