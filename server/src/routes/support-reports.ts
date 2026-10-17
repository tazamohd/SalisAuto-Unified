/** The support queue, counted over every ticket (§A10).
 *
 *  `Support-Chat-Dashboard` showed an honest GAP state naming a collection
 *  called `supportChatDashboard` that does not exist. `support_tickets` does:
 *  it is tenant-owned, under the same FORCE'd RLS policy as every other tenant
 *  table (`drizzle/0001_rls.sql`), and carries a subject, a body, a priority, a
 *  status, an assignee and a `jsonb` thread. Nothing read it.
 *
 *  Why an endpoint rather than a client sum: how many tickets are open, and how
 *  they divide by status and priority, is a cross-record aggregate, and the
 *  list endpoint caps `pageSize` at 200. A dashboard that counted the page it
 *  holds would report a page's worth of backlog as the backlog — the §A10
 *  failure these report endpoints exist to prevent.
 *
 *  **What this deliberately does not report.** First-response time, resolution
 *  time and satisfaction are what a support dashboard is usually judged on, and
 *  none of the three is recorded: a ticket carries `createdAt` and `updatedAt`
 *  and nothing else with a clock in it, no row anywhere rates a ticket, and
 *  `thread`'s entries are `unknown[]` — nothing validates that a message has an
 *  author or a timestamp, so no reply can be dated and no wait can be measured
 *  from it. `firstResponseTracked`, `resolutionTimeTracked` and
 *  `satisfactionTracked` say so, rather than leaving a zero to read as a
 *  measurement.
 *
 *  Statuses and priorities are read from the rows, not assumed: the columns are
 *  `varchar` with a default, not an enum, so a hardcoded list here would go
 *  quietly wrong the first time a value outside it was written.
 *
 *  Gated on `callcenter:v` — the module the collection itself belongs to, so no
 *  cell in the RBAC matrix moves.
 */
import { sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { supportTickets, users } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

export function registerSupportReportRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/support/reports/queue-summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'callcenter', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      /* One pass for every whole-queue figure, so the tiles cannot disagree
       * with each other. `unassigned` is counted here rather than derived from
       * a status: a ticket can be open and assigned, or open and waiting for
       * someone, and those are different backlogs. */
      const [totals] = await rows<{
        tickets: number
        unassigned: number
        with_thread: number
        messages: number
      }>(
        tx,
        sql`
          select
            count(*)::int                                                          as tickets,
            count(*) filter (where ${supportTickets.assignedTo} is null)::int       as unassigned,
            count(*) filter (where jsonb_array_length(${supportTickets.thread}) > 0)::int as with_thread,
            coalesce(sum(jsonb_array_length(${supportTickets.thread})), 0)::bigint  as messages
          from ${supportTickets}
          where ${supportTickets.deletedAt} is null
        `,
      )

      const byStatus = await rows<{ status: string; tickets: number }>(
        tx,
        sql`
          select ${supportTickets.status} as status, count(*)::int as tickets
          from ${supportTickets}
          where ${supportTickets.deletedAt} is null
          group by 1
          order by 1
        `,
      )

      const byPriority = await rows<{ priority: string; tickets: number }>(
        tx,
        sql`
          select ${supportTickets.priority} as priority, count(*)::int as tickets
          from ${supportTickets}
          where ${supportTickets.deletedAt} is null
          group by 1
          order by 1
        `,
      )

      /* Who holds the queue, by name rather than by id.
       *
       * `assigned_to` stores a user id, and `present()` serves it verbatim —
       * so the ticket list alone can only render a ULID, which identifies
       * nobody to the person reading it. The name has to come from `users`,
       * and the generic collection router never joins (see CollectionDef: a
       * `present` is one row's own columns). `audit-log.ts` resolves
       * `actor_id` the same way this does, with a left join inside the tenant
       * transaction, so RLS decides which users are visible rather than the
       * query.
       *
       * Rolled up here rather than per row for two reasons: it covers every
       * assignee in the queue, not the page the client happens to hold — so a
       * row on page three still resolves — and it answers a question of its
       * own, which is who is carrying how much.
       *
       * `name` is null when the id matches no user this tenant can see. That
       * is left as null rather than filled in with the id: a caller that
       * cannot name someone should say so, not print an id dressed up as a
       * name. */
      const assignees = await rows<{ id: string; name: string | null; tickets: number }>(
        tx,
        sql`
          select
            ${supportTickets.assignedTo}  as id,
            ${users.name}                 as name,
            count(*)::int                 as tickets
          from ${supportTickets}
          left join ${users} on ${users.id} = ${supportTickets.assignedTo}
            and ${users.deletedAt} is null
          where ${supportTickets.deletedAt} is null
            and ${supportTickets.assignedTo} is not null
          group by 1, 2
          order by 3 desc, 2 nulls last
        `,
      )

      return {
        tickets: num(totals?.tickets),
        unassigned: num(totals?.unassigned),
        /* Both reported, because they answer different questions: how many
         * tickets have had anything said on them at all, and how much has been
         * said across the queue. */
        withThread: num(totals?.with_thread),
        messages: num(totals?.messages),
        byStatus: byStatus.map((row) => ({ status: row.status, tickets: num(row.tickets) })),
        byPriority: byPriority.map((row) => ({ priority: row.priority, tickets: num(row.tickets) })),
        /* Only the held tickets: an unheld one has no assignee to name, and is
         * already counted by `unassigned` above. */
        assignees: assignees.map((row) => ({
          id: row.id,
          name: row.name,
          tickets: num(row.tickets),
        })),
        /* The three figures a support dashboard is usually judged on, and none
         * of them is recorded anywhere — see this file's header. */
        firstResponseTracked: false,
        resolutionTimeTracked: false,
        satisfactionTracked: false,
      }
    })
  })
}
