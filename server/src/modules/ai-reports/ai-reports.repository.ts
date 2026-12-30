/** AI assistant usage (§A10): the aggregate queries behind
 *  `GET /ai/reports/usage-summary` — conversation totals, the month
 *  breakdown, and agents by status.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so every
 *  figure is over the caller's RLS scope) and returns the driver's rows:
 *  counts as numbers, bigint sums as strings, which `num()` in the service
 *  turns into figures.
 */
import { sql, type SQL } from 'drizzle-orm'
import { aiAgents, conversations } from '../../db/schema'
import type { Tx } from '../../db/tenant'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** One pass for every conversation figure, so the tiles cannot disagree
 *  with each other. `dated` is counted separately because a conversation
 *  with no date is still a conversation: it belongs in the total and
 *  cannot appear in the month breakdown, and the difference is reported
 *  rather than hidden. */
export async function conversationTotals(tx: Tx) {
  const [totals] = await rows<{
    conversations: number
    messages: number
    dated: number
    first_date: string | Date | null
    last_date: string | Date | null
  }>(
    tx,
    sql`
      select
        count(*)::int                                                  as conversations,
        coalesce(sum(${conversations.messageCount}), 0)::bigint        as messages,
        count(${conversations.conversationDate})::int                  as dated,
        min(${conversations.conversationDate})                         as first_date,
        max(${conversations.conversationDate})                         as last_date
      from ${conversations}
      where ${conversations.deletedAt} is null
    `,
  )
  return totals
}

/** Grouped in SQL on the column, not on the presented string. Ascending,
 *  so a chart reads left to right without the client re-sorting. */
export function conversationsByMonth(tx: Tx) {
  return rows<{ month: string; conversations: number; messages: number }>(
    tx,
    sql`
      select
        to_char(${conversations.conversationDate}, 'YYYY-MM')   as month,
        count(*)::int                                            as conversations,
        coalesce(sum(${conversations.messageCount}), 0)::bigint  as messages
      from ${conversations}
      where ${conversations.deletedAt} is null
        and ${conversations.conversationDate} is not null
      group by 1
      order by 1
    `,
  )
}

/** Agents are a roster, not a measure: every status present is reported
 *  with its own count, rather than assuming which statuses exist. */
export function agentsByStatus(tx: Tx) {
  return rows<{ status: string; agents: number; tasks: number }>(
    tx,
    sql`
      select
        ${aiAgents.status}                              as status,
        count(*)::int                                    as agents,
        coalesce(sum(${aiAgents.tasks}), 0)::bigint      as tasks
      from ${aiAgents}
      where ${aiAgents.deletedAt} is null
      group by 1
      order by 1
    `,
  )
}
