/** Deleting the files an erasure leaves behind.
 *
 *  An eraser works inside a database transaction, and a file cannot: deleted
 *  before the commit it is lost if the transaction rolls back, and deleted
 *  after it storage may be down. So the eraser stops serving the file at once
 *  and parks its key on the row (`delivery_signoffs.signature_purge_key`), and
 *  this deletes the file afterwards, clearing the key only when the store
 *  confirms the file is gone. Anything left over is retried by the nightly
 *  retention job (`jobs/retention.ts`).
 *
 *  Never throws: the erasure it follows is already committed, and reporting
 *  that as failed because a file is still queued would be wrong. */
import { and, eq, inArray, isNotNull, sql } from 'drizzle-orm'
import type { FastifyBaseLogger } from 'fastify'
import type { Database } from '../db/client'
import { deliverySignoffs, jobCards } from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import type { MediaStore } from '../storage/media'

export interface PurgeResult {
  purged: number
  /** Files still in storage; the nightly job tries them again. */
  pending: number
}

/** A store refusing this many in a row is down: stop, and leave the rest queued
 *  rather than wait out a timeout for each. */
const GIVE_UP_AFTER = 3

export async function purgeErasedFiles(input: {
  db: Database
  /** At most this many now, for a caller someone is waiting on. */
  limit?: number
  /** Only this customer's files, for their own erasure request. */
  customerId?: string
  principal: Principal
  mediaStore: MediaStore
  log?: FastifyBaseLogger
}): Promise<PurgeResult> {
  const { db, principal, mediaStore, log, limit, customerId } = input
  const result: PurgeResult = { purged: 0, pending: 0 }
  try {
    const rows = await withTenant(db, principal, (tx) => {
      const queued = tx
        .select({ id: deliverySignoffs.id, orgId: deliverySignoffs.orgId, key: deliverySignoffs.signaturePurgeKey })
        .from(deliverySignoffs)
        .where(
          and(
            sql`${deliverySignoffs.orgId} = (select app_org())`,
            isNotNull(deliverySignoffs.signaturePurgeKey),
            customerId
              ? inArray(
                  deliverySignoffs.jobCardId,
                  tx.select({ id: jobCards.id }).from(jobCards).where(eq(jobCards.customerId, customerId)),
                )
              : undefined,
          ),
        )
      return limit === undefined ? queued : queued.limit(limit)
    })
    let refusals = 0
    for (const [index, row] of rows.entries()) {
      try {
        await mediaStore.purge(row.key!, row.orgId)
        await withTenant(db, principal, (tx) =>
          tx
            .update(deliverySignoffs)
            .set({ signaturePurgeKey: null })
            .where(and(eq(deliverySignoffs.id, row.id), eq(deliverySignoffs.orgId, row.orgId))),
        )
        result.purged += 1
        refusals = 0
      } catch (error) {
        result.pending += 1
        refusals += 1
        log?.error({ err: error, deliverySignoffId: row.id }, 'an erased signature file could not be deleted; it will be retried')
        if (refusals === GIVE_UP_AFTER) {
          result.pending += rows.length - index - 1
          break
        }
      }
    }
  } catch (error) {
    log?.error({ err: error, orgId: principal.orgId }, 'the queue of erased files could not be read')
  }
  return result
}
