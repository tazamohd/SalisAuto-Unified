/** Parts that came back unused (`POST /parts/lines/:id/return`) are not billed.
 *
 *  The payer's decision on the estimate line stands as it was given; what
 *  changed is that the part is no longer on the car. Every place that turns
 *  estimate lines into money asks here first, so the release drafts, the
 *  invoice from an estimate and the estimate's own totals leave out the same
 *  lines. An invoice already raised is never edited for a later return: that
 *  correction is a credit note. */
import { and, inArray, isNull } from 'drizzle-orm'
import type { PartsLineState } from '@salis/contract'
import { jobPartRequests } from '../../db/schema'
import type { Tx } from '../../db/tenant'

const RETURNED_STATES: PartsLineState[] = ['returned_to_stock', 'returned_to_supplier']

/** Of these estimate lines, the ones whose part was returned to stock or to
 *  its supplier. */
export async function returnedPartLineIds(tx: Tx, estimateLineIds: readonly string[]): Promise<Set<string>> {
  if (estimateLineIds.length === 0) return new Set()
  const rows = await tx
    .select({ id: jobPartRequests.estimateLineId })
    .from(jobPartRequests)
    .where(
      and(
        inArray(jobPartRequests.estimateLineId, [...estimateLineIds]),
        inArray(jobPartRequests.flowState, RETURNED_STATES),
        isNull(jobPartRequests.deletedAt),
      ),
    )
  return new Set(rows.flatMap((r) => (r.id === null ? [] : [r.id])))
}
