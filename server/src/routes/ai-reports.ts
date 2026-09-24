/** AI assistant usage from what the platform actually records (§A10).
 *
 *  `AIAnalytics` showed an honest GAP state under BLK-013 naming a collection
 *  called `aiAnalytics` that does not exist. Two of the four figures it wanted
 *  still do not: response time and satisfaction are measured nowhere in this
 *  system, and no join produces them. The other two are recorded and were
 *  simply never read here — `conversations` carries a title, the person, a
 *  message count and a date; `aiAgents` carries a status and a task count.
 *
 *  So this reports usage in the narrow sense the data supports: how many
 *  conversations exist, how many messages they hold, how that splits by month,
 *  and how the configured agents divide by status. It does not report query
 *  latency, satisfaction, or a token total, and it says so in the payload
 *  rather than leaving a reader to assume the absence means zero.
 *
 *  Why an endpoint rather than a client sum: message counts across every
 *  conversation is a cross-record aggregate and the list endpoint caps
 *  `pageSize` at 200, so a screen adding up the page it holds would report a
 *  fraction of the history as the whole of it — the §A10 failure these report
 *  endpoints exist to prevent. The month grouping is a second reason: the
 *  collection's `present()` serves `conversationDate` through `dateUS()`, a
 *  display string, so a month can only be derived from the column itself.
 *
 *  **Tokens are deliberately not summed.** `conversations.tokens_label` is a
 *  pre-formatted label (`varchar(24)`, values like `2.4k`), not a number.
 *  Parsing it into arithmetic would invent precision the column never had, so
 *  it is left to the row list to display verbatim and `tokensAggregated:
 *  false` records why no total appears.
 *
 *  Gated on `ai:v` — the module both collections already belong to, so no cell
 *  in the RBAC matrix moves.
 */
import { sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { aiAgents, conversations } from '../db/schema'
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

/** A `date` column comes back as a `YYYY-MM-DD` string from this driver and as
 *  a `Date` from others. Both reduce to the ISO day, and neither is formatted
 *  for a locale here — the client owns presentation. */
function isoDay(value: string | Date | null | undefined): string | null {
  if (value == null) return null
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value).slice(0, 10)
}

export function registerAiReportRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/ai/reports/usage-summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      /* One pass for every conversation figure, so the tiles cannot disagree
       * with each other. `dated` is counted separately because a conversation
       * with no date is still a conversation: it belongs in the total and
       * cannot appear in the month breakdown, and the difference is reported
       * rather than hidden. */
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

      /* Grouped in SQL on the column, not on the presented string. Ascending,
       * so a chart reads left to right without the client re-sorting. */
      const months = await rows<{ month: string; conversations: number; messages: number }>(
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

      /* Agents are a roster, not a measure: every status present is reported
       * with its own count, rather than assuming which statuses exist. */
      const statuses = await rows<{ status: string; agents: number; tasks: number }>(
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

      const agentTotals = statuses.reduce(
        (acc, row) => ({ agents: acc.agents + num(row.agents), tasks: acc.tasks + num(row.tasks) }),
        { agents: 0, tasks: 0 },
      )

      return {
        conversations: {
          total: num(totals?.conversations),
          messages: num(totals?.messages),
          dated: num(totals?.dated),
          /* Counted, not dropped: a conversation with no date holds messages
           * that the month breakdown below cannot show, so the reader is told
           * why the columns need not add up to the total. */
          undated: num(totals?.conversations) - num(totals?.dated),
          firstDate: isoDay(totals?.first_date),
          lastDate: isoDay(totals?.last_date),
        },
        byMonth: months.map((row) => ({
          month: row.month,
          conversations: num(row.conversations),
          messages: num(row.messages),
        })),
        agents: {
          total: agentTotals.agents,
          tasks: agentTotals.tasks,
          byStatus: statuses.map((row) => ({
            status: row.status,
            agents: num(row.agents),
            tasks: num(row.tasks),
          })),
        },
        /* What this endpoint cannot answer, stated rather than implied. Each of
         * these needs a column or a table that does not exist: a per-message
         * timestamp pair for latency, any rating at all for satisfaction, and a
         * numeric token count rather than `tokens_label`'s display string. */
        responseTimeTracked: false,
        satisfactionTracked: false,
        tokensAggregated: false,
      }
    })
  })
}
