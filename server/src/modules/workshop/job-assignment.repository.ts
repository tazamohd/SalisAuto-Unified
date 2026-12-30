/** Job assignment: every query behind the assignment offer (CC-03) — the live
 *  offer for a job, filing and superseding offers, the technician's answer, and
 *  releasing a rejected card back to the unassigned pool.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Every read runs under
 *  the caller's own RLS context, so a technician only ever sees their own
 *  offers.
 */
import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import { jobAssignmentOffers, jobCards, technicians } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type OfferRow = typeof jobAssignmentOffers.$inferSelect
export type JobRow = typeof jobCards.$inferSelect
export type TechnicianRow = typeof technicians.$inferSelect

/** The live offer for a job — the one row with no `superseded_at` —
 *  optionally locked for update. */
export async function findLiveOffer(tx: Tx, jobCardId: string, forUpdate: boolean): Promise<OfferRow | undefined> {
  const base = tx
    .select()
    .from(jobAssignmentOffers)
    .where(
      and(
        eq(jobAssignmentOffers.jobCardId, jobCardId),
        isNull(jobAssignmentOffers.supersededAt),
        isNull(jobAssignmentOffers.deletedAt),
      ),
    )
    .orderBy(desc(jobAssignmentOffers.createdAt))
    .limit(1)
  const rows = forUpdate ? await base.for('update') : await base
  return rows[0]
}

/** Marks every live offer on the job superseded. */
export async function supersedeLiveOffers(tx: Tx, jobCardId: string, userId: string): Promise<void> {
  await tx
    .update(jobAssignmentOffers)
    .set({ supersededAt: sql`now()`, updatedBy: userId })
    .where(
      and(
        eq(jobAssignmentOffers.jobCardId, jobCardId),
        isNull(jobAssignmentOffers.supersededAt),
        isNull(jobAssignmentOffers.deletedAt),
      ),
    )
}

export async function insertOffer(
  tx: Tx,
  values: typeof jobAssignmentOffers.$inferInsert,
): Promise<OfferRow | undefined> {
  const [row] = await tx.insert(jobAssignmentOffers).values(values).returning()
  return row
}

/** The live technician row linked to this user, if any. */
export async function findTechnicianByUser(tx: Tx, userId: string): Promise<TechnicianRow | undefined> {
  const [row] = await tx
    .select()
    .from(technicians)
    .where(and(eq(technicians.userId, userId), isNull(technicians.deletedAt)))
    .limit(1)
  return row
}

/** Writes the technician's answer, guarded by the version read under the lock;
 *  `undefined` when the offer moved underneath. */
export async function recordResponse(
  tx: Tx,
  offer: Pick<OfferRow, 'id' | 'version'>,
  values: { status: string; reason: string | null; userId: string },
): Promise<OfferRow | undefined> {
  const [row] = await tx
    .update(jobAssignmentOffers)
    .set({
      status: values.status,
      reason: values.reason,
      respondedAt: sql`now()`,
      updatedBy: values.userId,
    })
    .where(and(eq(jobAssignmentOffers.id, offer.id), eq(jobAssignmentOffers.version, offer.version)))
    .returning()
  return row
}

/** Writes the assigner's reply and re-offers the job, guarded by the version
 *  read under the lock; `undefined` when the offer moved underneath. */
export async function recordAnswer(
  tx: Tx,
  offer: Pick<OfferRow, 'id' | 'version'>,
  values: { answer: string; userId: string },
): Promise<OfferRow | undefined> {
  const [row] = await tx
    .update(jobAssignmentOffers)
    .set({
      status: 'offered',
      answer: values.answer,
      answeredAt: sql`now()`,
      updatedBy: values.userId,
    })
    .where(and(eq(jobAssignmentOffers.id, offer.id), eq(jobAssignmentOffers.version, offer.version)))
    .returning()
  return row
}

/** Clears the card's technician, guarded by the card's version; `undefined`
 *  when the card moved underneath. */
export async function releaseJobCard(
  tx: Tx,
  job: Pick<JobRow, 'id' | 'version'>,
  userId: string,
): Promise<JobRow | undefined> {
  const [row] = await tx
    .update(jobCards)
    .set({ assignedTechId: null, updatedBy: userId })
    .where(and(eq(jobCards.id, job.id), eq(jobCards.version, job.version)))
    .returning()
  return row
}
