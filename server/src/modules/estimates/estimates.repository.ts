/** Estimates: every query behind creating, editing, approving and rejecting
 *  an estimate, reading its lines, and tracking a declined line.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The rules — what may be
 *  edited, approved or declined, and the errors a refusal is — are in
 *  `estimates.service.ts`.
 */
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { declinedJobs, estimateLines, estimates, jobCards } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type EstimateRow = typeof estimates.$inferSelect
export type EstimateLineRow = typeof estimateLines.$inferSelect
export type DeclinedJobRow = typeof declinedJobs.$inferSelect

/* ──────────────────────────────────────────────────────────── estimates */

/** One live estimate by id or code. With `forUpdate` the row is locked. */
export async function findEstimate(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<EstimateRow | undefined> {
  const base = tx
    .select()
    .from(estimates)
    .where(
      and(isNull(estimates.deletedAt), sql`(${estimates.id} = ${ref} or ${estimates.code} = ${ref})`),
    )
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  return rows[0]
}

export async function insertEstimate(
  tx: Tx,
  values: typeof estimates.$inferInsert,
): Promise<EstimateRow | undefined> {
  const [row] = await tx.insert(estimates).values(values).returning()
  return row
}

/** Writes `patch` only if the row is still at `version`; `undefined` when
 *  someone else changed it first. */
export async function updateEstimateAtVersion(
  tx: Tx,
  id: string,
  version: number,
  patch: Partial<typeof estimates.$inferInsert>,
): Promise<EstimateRow | undefined> {
  const [row] = await tx
    .update(estimates)
    .set(patch)
    .where(and(eq(estimates.id, id), eq(estimates.version, version)))
    .returning()
  return row
}

/** Marks the estimate approved by `userId`, at the database's `now()`, only
 *  if the row is still at `version`; `undefined` when it changed first. */
export async function approveAtVersion(
  tx: Tx,
  id: string,
  version: number,
  userId: string,
): Promise<EstimateRow | undefined> {
  const [row] = await tx
    .update(estimates)
    .set({
      status: 'approved',
      approvedBy: userId,
      approvedAt: sql`now()`,
      updatedBy: userId,
    })
    .where(and(eq(estimates.id, id), eq(estimates.version, version)))
    .returning()
  return row
}

/* ──────────────────────────────────────────────────────────────── lines */

export async function insertLines(tx: Tx, values: (typeof estimateLines.$inferInsert)[]): Promise<void> {
  await tx.insert(estimateLines).values(values)
}

export async function deleteLines(tx: Tx, estimateId: string): Promise<void> {
  await tx.delete(estimateLines).where(eq(estimateLines.estimateId, estimateId))
}

/** The live lines of an estimate, in their stored order. */
export function listLines(tx: Tx, estimateId: string) {
  return tx
    .select()
    .from(estimateLines)
    .where(and(eq(estimateLines.estimateId, estimateId), isNull(estimateLines.deletedAt)))
    .orderBy(estimateLines.sort)
}

/** The live lines of an estimate, unordered (the reject path never sorted). */
export function listLinesUnordered(tx: Tx, estimateId: string) {
  return tx
    .select()
    .from(estimateLines)
    .where(and(eq(estimateLines.estimateId, estimateId), isNull(estimateLines.deletedAt)))
}

export async function findLine(tx: Tx, estimateId: string, lineId: string): Promise<EstimateLineRow | undefined> {
  const [line] = await tx
    .select()
    .from(estimateLines)
    .where(
      and(
        eq(estimateLines.id, lineId),
        eq(estimateLines.estimateId, estimateId),
        isNull(estimateLines.deletedAt),
      ),
    )
    .limit(1)
  return line
}

/* ─────────────────────────────────────────────────────────── job cards */

/** A live job card's customer and vehicle, under the caller's RLS. */
export async function findJobParties(
  tx: Tx,
  jobCardId: string,
): Promise<{ customerId: string | null; vehicleId: string | null } | undefined> {
  const [job] = await tx
    .select({ customerId: jobCards.customerId, vehicleId: jobCards.vehicleId })
    .from(jobCards)
    .where(and(eq(jobCards.id, jobCardId), isNull(jobCards.deletedAt)))
    .limit(1)
  return job
}

/** The job card, if the caller's RLS lets them see it. */
export async function findVisibleJobCard(tx: Tx, jobCardId: string): Promise<{ id: string } | undefined> {
  const [visible] = await tx.select({ id: jobCards.id }).from(jobCards).where(eq(jobCards.id, jobCardId))
  return visible
}

/* ──────────────────────────────────────────────────────── declined jobs */

/** Active (`status = 'declined'`) tracking rows among `lineIds`. */
export function listActiveDeclines(tx: Tx, orgId: string, lineIds: readonly string[]) {
  return tx
    .select({ estimateLineId: declinedJobs.estimateLineId })
    .from(declinedJobs)
    .where(
      and(
        eq(declinedJobs.orgId, orgId),
        eq(declinedJobs.status, 'declined'),
        isNull(declinedJobs.deletedAt),
        inArray(declinedJobs.estimateLineId, lineIds),
      ),
    )
}

export async function insertDeclinedJob(
  tx: Tx,
  values: typeof declinedJobs.$inferInsert,
): Promise<DeclinedJobRow | undefined> {
  const [row] = await tx.insert(declinedJobs).values(values).returning()
  return row
}
