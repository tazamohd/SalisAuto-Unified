/** The inventory writers the spare parts flow uses, bound to one request's
 *  transaction. They are inventory's own use cases, so a part held or issued
 *  for a job obeys the row lock, the stock rule, the shelf split, the ledger
 *  posting and the audit row of a counter movement. */
import type { Database } from '../../db/client'
import type { Principal, Tx } from '../../db/tenant'
import { bookMovement, releaseReservation, reserveStock, type AuditMeta } from '../../modules/inventory/inventory.service'
import type { StockOps } from './flow'

/** Holds and releases only, for a caller that moves no stock through it. */
export function stockHolds(tx: Tx, principal: Principal, meta: AuditMeta): Pick<StockOps, 'hold'> {
  return {
    async hold(ref, qty, action, why) {
      if (action === 'reserve') await reserveStock(tx, principal, ref, { qty, ...why }, meta)
      else await releaseReservation(tx, principal, ref, { qty, ...why }, meta)
    },
  }
}

export function stockOps(db: Database, tx: Tx, principal: Principal, meta: AuditMeta): StockOps {
  return {
    ...stockHolds(tx, principal, meta),
    async move(ref, input) {
      const booked = await bookMovement(db, tx, principal, meta, ref, input)
      return { movementId: booked.movementId, partId: booked.updated.id, sku: booked.updated.sku }
    },
  }
}
