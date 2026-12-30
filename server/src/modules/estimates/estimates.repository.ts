/** Estimates: every query behind creating, editing, approving and rejecting
 *  an estimate, reading its lines, and tracking a declined line.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The rules — what may be
 *  edited, approved or declined, and the errors a refusal is — are in
 *  `estimates.service.ts`.
 */
import { and, asc, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import { declinedJobs, estimateLines, estimates, inspectionFindings, jobCards } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type EstimateRow = typeof estimates.$inferSelect
export type EstimateLineRow = typeof estimateLines.$inferSelect
export type FindingRow = typeof inspectionFindings.$inferSelect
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

/** Takes lines off the estimate. The rows stay, marked deleted: a declined
 *  job or an answered finding still names the line it was about. */
export async function retireLines(
  tx: Tx,
  estimateId: string,
  lineIds: readonly string[],
  updatedBy: string,
): Promise<void> {
  await tx
    .update(estimateLines)
    .set({ deletedAt: new Date(), updatedBy })
    .where(and(eq(estimateLines.estimateId, estimateId), inArray(estimateLines.id, [...lineIds])))
}

/** Rewrites one line in place, keeping its id. */
export async function updateLine(
  tx: Tx,
  estimateId: string,
  lineId: string,
  patch: Partial<typeof estimateLines.$inferInsert>,
): Promise<void> {
  await tx
    .update(estimateLines)
    .set(patch)
    .where(and(eq(estimateLines.id, lineId), eq(estimateLines.estimateId, estimateId)))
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

/* ───────────────────────────────────────────────── inspection findings */

/** A live finding on this job card, locked. */
export async function lockFindingOnJob(
  tx: Tx,
  findingId: string,
  jobCardId: string,
): Promise<FindingRow | undefined> {
  const [row] = await tx
    .select()
    .from(inspectionFindings)
    .where(
      and(
        eq(inspectionFindings.id, findingId),
        eq(inspectionFindings.jobCardId, jobCardId),
        isNull(inspectionFindings.deletedAt),
      ),
    )
    .limit(1)
    .for('update')
  return row
}

/** Locks every finding an edit may touch — those behind the stored lines and
 *  those it names — in id order, so two edits cannot each hold the finding the
 *  other wants. */
export async function lockFindingsInOrder(
  tx: Tx,
  lineIds: readonly string[],
  findingIds: readonly string[],
): Promise<void> {
  await tx
    .select({ id: inspectionFindings.id })
    .from(inspectionFindings)
    .where(
      or(inArray(inspectionFindings.estimateLineId, [...lineIds]), inArray(inspectionFindings.id, [...findingIds])),
    )
    .orderBy(asc(inspectionFindings.id))
    .for('update')
}

/** Whether a line still stands on some estimate. Older saves replaced every
 *  line, so a finding can name one that is gone. */
export async function isLiveLine(tx: Tx, lineId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: estimateLines.id })
    .from(estimateLines)
    .where(and(eq(estimateLines.id, lineId), isNull(estimateLines.deletedAt)))
    .limit(1)
  return row !== undefined
}

/** The live findings raised on any of these lines, locked. */
export function lockFindingsOnLines(tx: Tx, lineIds: readonly string[]): Promise<FindingRow[]> {
  return tx
    .select()
    .from(inspectionFindings)
    .where(and(inArray(inspectionFindings.estimateLineId, [...lineIds]), isNull(inspectionFindings.deletedAt)))
    .orderBy(asc(inspectionFindings.id))
    .for('update')
}

/** Writes to a finding the caller already holds the lock on. */
export async function updateFinding(
  tx: Tx,
  id: string,
  patch: Partial<typeof inspectionFindings.$inferInsert>,
): Promise<void> {
  await tx.update(inspectionFindings).set(patch).where(eq(inspectionFindings.id, id))
}

/* ─────────────────────────────────────────────────────────── job cards */

/** A live job card's customer, vehicle and status, under the caller's RLS.
 *  Locked, so an estimate is not opened on a card being cancelled. */
export async function findJobParties(
  tx: Tx,
  jobCardId: string,
): Promise<{ customerId: string | null; vehicleId: string | null; status: string } | undefined> {
  const [job] = await tx
    .select({ customerId: jobCards.customerId, vehicleId: jobCards.vehicleId, status: jobCards.status })
    .from(jobCards)
    .where(and(eq(jobCards.id, jobCardId), isNull(jobCards.deletedAt)))
    .limit(1)
    .for('no key update')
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

/** The unresolved tracking row of one line on this estimate, whatever stage
 *  its follow-up has reached. */
export async function findOpenDecline(
  tx: Tx,
  estimateId: string,
  lineId: string,
): Promise<DeclinedJobRow | undefined> {
  const [row] = await tx
    .select()
    .from(declinedJobs)
    .where(
      and(
        eq(declinedJobs.estimateId, estimateId),
        eq(declinedJobs.estimateLineId, lineId),
        inArray(declinedJobs.status, ['declined', 'follow_up_scheduled', 'contacted', 'reconsidering']),
        isNull(declinedJobs.deletedAt),
      ),
    )
    .limit(1)
  return row
}

export async function insertDeclinedJob(
  tx: Tx,
  values: typeof declinedJobs.$inferInsert,
): Promise<DeclinedJobRow | undefined> {
  const [row] = await tx.insert(declinedJobs).values(values).returning()
  return row
}
