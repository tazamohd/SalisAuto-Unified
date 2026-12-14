/** The support queue (§A10): folds the ticket aggregates into the queue
 *  summary, and states which support figures this system does not record.
 *
 *  The queries live in `support-reports.repository.ts`; the `callcenter:v`
 *  grant is checked by the route, and the "why" (including why response and
 *  resolution times are not reported) is written at the top of
 *  `routes/support-reports.ts`. Read-only, so nothing here is audited.
 */
import type { Tx } from '../../db/tenant'
import * as repo from './support-reports.repository'

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** GET /support/reports/queue-summary: every figure, in one transaction. */
export async function supportQueueSummaryFor(tx: Tx) {
  const totals = await repo.queueTotals(tx)
  const byStatus = await repo.ticketsByStatus(tx)
  const byPriority = await repo.ticketsByPriority(tx)
  const assignees = await repo.ticketsByAssignee(tx)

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
     * of them is recorded anywhere — see the header of
     * `routes/support-reports.ts`. */
    firstResponseTracked: false,
    resolutionTimeTracked: false,
    satisfactionTracked: false,
  }
}
