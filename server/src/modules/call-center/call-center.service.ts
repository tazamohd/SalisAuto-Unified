/** Call center: the follow-up queue for one calendar day — the open
 *  follow-ups due on or before it, with the overdue and due-today counts over
 *  the whole set and whether the row cap cut the list short.
 *
 *  The queries live in `call-center.repository.ts`; the `callcenter:v` grant
 *  is checked, `on` parsed and each row presented by the route. Read-only, so
 *  nothing here is audited.
 */
import type { Tx } from '../../db/tenant'
import * as repo from './call-center.repository'

/** The most rows one response carries. The counts are not capped. */
export const FOLLOW_UP_ROW_LIMIT = 200

/** GET /call-center/follow-ups: the counts, then the capped rows, unpresented. */
export async function followUpQueue(tx: Tx, on: string) {
  const counts = await repo.followUpCounts(tx, on)
  const rows = await repo.listFollowUps(tx, on, FOLLOW_UP_ROW_LIMIT)

  const overdue = Number(counts?.overdue ?? 0)
  const dueToday = Number(counts?.dueToday ?? 0)
  const total = overdue + dueToday
  return {
    on,
    overdue,
    dueToday,
    total,
    truncated: total > rows.length,
    rows,
  }
}
