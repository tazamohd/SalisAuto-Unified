/** Equipment warranties (F-169, BLK-004): the whole-scope board for Warranty
 *  Management — status totals against today and the coverage end date,
 *  validated against the contract's `warrantySummary` shape.
 *
 *  The queries live in `equipment-warranties.repository.ts`; the grant is
 *  checked by the route. Read-only, so nothing here is audited. The one
 *  lifecycle move (active -> claimed and back) is a field write through the
 *  generic collection router, not here.
 */
import { warrantySummary, WARRANTY_EXPIRING_WINDOW_DAYS } from '@salis/contract'
import type { Principal, Tx } from '../../db/tenant'
import * as repo from './equipment-warranties.repository'

/** GET /equipment-warranties/summary: the counts, then the day they are as of. */
export async function warrantyStatusBoard(tx: Tx, principal: Principal) {
  const counts = await repo.statusCounts(tx, principal.orgId, WARRANTY_EXPIRING_WINDOW_DAYS)
  const asOf = await repo.riyadhToday(tx)
  const row = counts as repo.WarrantyStatusCounts
  return warrantySummary.parse({
    total: row.total,
    active: row.active,
    expiring: row.expiring,
    claimed: row.claimed,
    expired: row.expired,
    windowDays: WARRANTY_EXPIRING_WINDOW_DAYS,
    asOf,
  })
}
