/** AI assistant usage (§A10): folds the conversation and agent aggregates
 *  into the usage summary, and states what this system does not measure.
 *
 *  The queries live in `ai-reports.repository.ts`; the `ai:v` grant is
 *  checked by the route, and the "why" (including why tokens are not summed)
 *  is written at the top of `routes/ai-reports.ts`. Read-only, so nothing here
 *  is audited.
 */
import type { Tx } from '../../db/tenant'
import * as repo from './ai-reports.repository'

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

/** GET /ai/reports/usage-summary: every figure, in one transaction. */
export async function aiUsageSummaryFor(tx: Tx) {
  const totals = await repo.conversationTotals(tx)
  const months = await repo.conversationsByMonth(tx)
  const statuses = await repo.agentsByStatus(tx)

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
}
