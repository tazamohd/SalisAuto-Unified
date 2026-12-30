/** The waiting-room board: every query behind `GET /public/waiting-room/:token`.
 *
 *  Each function takes the caller's `tx`, already moved to the right tenant
 *  context by the service, and returns rows, or `undefined` when nothing
 *  matched. The selects name only the columns a public screen may show.
 */
import { and, asc, eq, inArray, isNull, ne, sql } from 'drizzle-orm'
import { jobCards, receptionQueueEntries, waitingRoomDisplays } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** The display a token hash names, revoked or not. Runs cross-tenant under the
 *  lookup principal. */
export async function findDisplayByTokenHash(tx: Tx, tokenHash: string) {
  const [display] = await tx
    .select({
      orgId: waitingRoomDisplays.orgId,
      branchId: waitingRoomDisplays.branchId,
      label: waitingRoomDisplays.label,
      revokedAt: waitingRoomDisplays.revokedAt,
    })
    .from(waitingRoomDisplays)
    .where(and(eq(waitingRoomDisplays.tokenHash, tokenHash), isNull(waitingRoomDisplays.deletedAt)))
    .limit(1)
  return display
}

/** The branch's jobs in one of the given stages, oldest first. */
export function listBoardJobs(tx: Tx, branchId: string, stages: readonly string[], limit: number) {
  return tx
    .select({ code: jobCards.code, stage: jobCards.stage })
    .from(jobCards)
    .where(
      and(
        eq(jobCards.branchId, branchId),
        isNull(jobCards.deletedAt),
        ne(jobCards.status, 'cancelled'),
        inArray(jobCards.stage, [...stages]),
      ),
    )
    .orderBy(asc(jobCards.createdAt))
    .limit(limit)
}

/** Today's (Riyadh) reception tickets of the branch in one of the given statuses. */
export function listBoardTickets(tx: Tx, branchId: string, statuses: readonly string[]) {
  return tx
    .select({ ticketNumber: receptionQueueEntries.ticketNumber, status: receptionQueueEntries.status })
    .from(receptionQueueEntries)
    .where(
      and(
        eq(receptionQueueEntries.branchId, branchId),
        eq(receptionQueueEntries.serviceDate, sql`(now() at time zone 'Asia/Riyadh')::date`),
        isNull(receptionQueueEntries.deletedAt),
        inArray(receptionQueueEntries.status, [...statuses]),
      ),
    )
    .orderBy(asc(receptionQueueEntries.ticketNumber))
}
