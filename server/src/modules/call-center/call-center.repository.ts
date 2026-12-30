/** Call center: the queries behind the follow-up queue,
 *  GET /call-center/follow-ups.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`; tenant
 *  isolation is the table's FORCE'd RLS) and returns rows. "Open" is one
 *  predicate shared by the counts and the rows, so the tiles and the list
 *  cannot disagree.
 */
import { and, asc, eq, isNull, lte, sql } from 'drizzle-orm'
import { callLogs } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** Every open follow-up (`status = 'follow_up_required'`) due on or before `on`. */
function openFollowUps(on: string) {
  return and(eq(callLogs.status, 'follow_up_required'), lte(callLogs.followUpDue, on), isNull(callLogs.deletedAt))
}

/** Both counts in one pass over the same predicate as the rows. The driver
 *  can hand counts back as strings; the service turns them into numbers. */
export async function followUpCounts(
  tx: Tx,
  on: string,
): Promise<{ overdue: number | string; dueToday: number | string } | undefined> {
  const [row] = await tx
    .select({
      overdue: sql<number | string>`count(*) filter (where ${callLogs.followUpDue} < ${on})`,
      dueToday: sql<number | string>`count(*) filter (where ${callLogs.followUpDue} = ${on})`,
    })
    .from(callLogs)
    .where(openFollowUps(on))
  return row
}

/** The open follow-ups themselves, oldest due first, at most `limit`. */
export async function listFollowUps(tx: Tx, on: string, limit: number): Promise<Record<string, unknown>[]> {
  return (await tx
    .select()
    .from(callLogs)
    .where(openFollowUps(on))
    .orderBy(asc(callLogs.followUpDue), asc(callLogs.startedAt))
    .limit(limit)) as unknown as Record<string, unknown>[]
}
