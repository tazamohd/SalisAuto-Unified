/** AI: agents, conversations and support tickets.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import * as s from '../../db/schema'
import { count, dateUS, meta } from '../../present'
import { define, type CollectionDef } from '../types'

export const AI_COLLECTIONS: readonly CollectionDef[] = [
  /* --------------------------------------------------------------------- AI */
  define({
    key: 'aiAgents',
    path: 'ai/agents',
    table: s.aiAgents,
    module: 'ai',
    entity: 'ai_agent',
    search: ['name', 'role', 'model'],
    sortable: ['name', 'tasks', 'createdAt'],
    filterable: ['status'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      name: row.name,
      role: row.role ?? '',
      model: row.model ?? '',
      status: row.status,
      tasks: count(row.tasks),
      success: row.successRateLabel ?? '',
      icon: row.icon ?? '',
    }),
  }),

  define({
    key: 'conversations',
    path: 'ai/conversations',
    table: s.conversations,
    module: 'ai',
    entity: 'conversation',
    search: ['title', 'userName'],
    sortable: ['title', 'conversationDate', 'messageCount'],
    filterable: [],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      title: row.title,
      user: row.userName ?? '',
      msgs: count(row.messageCount),
      date: dateUS(row.conversationDate),
      tokens: row.tokensLabel ?? '',
    }),
  }),

  /** The support tickets this organization has raised, and the thread each one
   *  carries. Read-only through the generic router: a ticket is opened by a
   *  support flow that does not exist yet, and `thread` is `jsonb` of unverified
   *  shape — writing into it through a generic PATCH would let a client put
   *  anything in a conversation the platform is meant to own.
   *
   *  `messages` is the thread's *length*, not its content. The entries are
   *  `unknown[]`: nothing validates a message's author, body or timestamp, so a
   *  count of recorded entries is the one honest thing to serve from it, and
   *  the screen says as much rather than implying a readable transcript.
   *
   *  Gated on `callcenter` — the module whose principals answer support (the
   *  callcenter role holds `vcedx`, front desk and advisors `v`) rather than a
   *  new module: a ticket is support work, not administration. */
  define({
    key: 'supportTickets',
    path: 'support-tickets',
    table: s.supportTickets,
    module: 'callcenter',
    entity: 'support_ticket',
    search: ['subject', 'body'],
    sortable: ['subject', 'priority', 'status', 'createdAt'],
    filterable: ['status', 'priority'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      subject: row.subject,
      body: row.body ?? '',
      priority: row.priority,
      status: row.status,
      assignee: row.assignedTo ?? '',
      messages: Array.isArray(row.thread) ? row.thread.length : 0,
    }),
  }),
]
