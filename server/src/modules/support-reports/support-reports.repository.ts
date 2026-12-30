/** The support queue (§A10): the aggregate queries behind
 *  `GET /support/reports/queue-summary` — whole-queue totals, tickets by
 *  status and by priority, and who holds them.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so every
 *  count is over the caller's RLS scope) and returns the driver's rows:
 *  counts as numbers, bigint sums as strings, which `num()` in the service
 *  turns into figures. Statuses and priorities are read from the rows, not
 *  assumed.
 */
import { sql, type SQL } from 'drizzle-orm'
import { supportTickets, users } from '../../db/schema'
import type { Tx } from '../../db/tenant'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** One pass for every whole-queue figure, so the tiles cannot disagree
 *  with each other. `unassigned` is counted here rather than derived from
 *  a status: a ticket can be open and assigned, or open and waiting for
 *  someone, and those are different backlogs. */
export async function queueTotals(tx: Tx) {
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
  return totals
}

export function ticketsByStatus(tx: Tx) {
  return rows<{ status: string; tickets: number }>(
    tx,
    sql`
      select ${supportTickets.status} as status, count(*)::int as tickets
      from ${supportTickets}
      where ${supportTickets.deletedAt} is null
      group by 1
      order by 1
    `,
  )
}

export function ticketsByPriority(tx: Tx) {
  return rows<{ priority: string; tickets: number }>(
    tx,
    sql`
      select ${supportTickets.priority} as priority, count(*)::int as tickets
      from ${supportTickets}
      where ${supportTickets.deletedAt} is null
      group by 1
      order by 1
    `,
  )
}

/** Who holds the queue, by name rather than by id.
 *
 *  `assigned_to` stores a user id, and `present()` serves it verbatim —
 *  so the ticket list alone can only render a ULID, which identifies
 *  nobody to the person reading it. The name has to come from `users`,
 *  and the generic collection router never joins (see CollectionDef: a
 *  `present` is one row's own columns). `audit-log.ts` resolves
 *  `actor_id` the same way this does, with a left join inside the tenant
 *  transaction, so RLS decides which users are visible rather than the
 *  query.
 *
 *  Rolled up here rather than per row for two reasons: it covers every
 *  assignee in the queue, not the page the client happens to hold — so a
 *  row on page three still resolves — and it answers a question of its
 *  own, which is who is carrying how much.
 *
 *  `name` is null when the id matches no user this tenant can see. That
 *  is left as null rather than filled in with the id: a caller that
 *  cannot name someone should say so, not print an id dressed up as a
 *  name. */
export function ticketsByAssignee(tx: Tx) {
  return rows<{ id: string; name: string | null; tickets: number }>(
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
}
