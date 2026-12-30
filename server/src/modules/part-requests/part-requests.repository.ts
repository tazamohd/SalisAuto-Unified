/** Part requests: every query behind a technician's request for more parts on
 *  a job, the approval and issue queue, and the decided and issued states
 *  (GL-05, `drizzle/0135_job_part_requests.sql`).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Row level security (the
 *  `r_own_*` policies for a technician, the branch policies for staff) decides
 *  which rows can answer. Nothing here selects a price.
 */
import { and, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm'
import { estimateLines, estimates, jobCards, jobPartRequests, technicians } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type RequestRow = typeof jobPartRequests.$inferSelect

/* ─────────────────────────────────────────────────────────────── reads */

/** The requests one person raised, newest first.
 *
 *  Named, not left to row level security: a technician can also read parts
 *  issued to their job at somebody else's request (`0206`), and those are not
 *  requests of theirs. */
export function listOwnRequests(tx: Tx, userId: string): Promise<RequestRow[]> {
  return tx
    .select()
    .from(jobPartRequests)
    .where(and(eq(jobPartRequests.requestedBy, userId), isNull(jobPartRequests.deletedAt)))
    .orderBy(sql`${jobPartRequests.createdAt} desc`, sql`${jobPartRequests.id} desc`)
}

/** The requests issued to the workshop for one job card, oldest first.
 *
 *  Only the `issued` ones: a request that is still `requested` or
 *  `approved` was asked for and agreed to, but nothing was handed over yet,
 *  so it is not a part the job consumed. A declined one never was.
 *
 *  Whoever asked for them: a job reassigned after its parts were handed over
 *  still has them. `r_own_select` (`0206`) lets a technician read the issued
 *  requests of any card they can read, and of no other. */
export async function listIssuedRequestsOnJob(tx: Tx, jobCardId: string): Promise<RequestRow[]> {
  return tx
    .select()
    .from(jobPartRequests)
    .where(
      and(
        eq(jobPartRequests.jobCardId, jobCardId),
        eq(jobPartRequests.status, 'issued'),
        isNull(jobPartRequests.deletedAt),
      ),
    )
    .orderBy(jobPartRequests.issuedAt, jobPartRequests.id)
}

/** The queue, oldest first, optionally narrowed to one status. */
export function listRequests(tx: Tx, status: string | undefined): Promise<RequestRow[]> {
  const filters: SQL[] = [isNull(jobPartRequests.deletedAt)]
  if (status) filters.push(eq(jobPartRequests.status, status))
  return tx
    .select()
    .from(jobPartRequests)
    .where(and(...filters))
    .orderBy(jobPartRequests.createdAt, jobPartRequests.id)
}

/** The part lines of a card's approved estimates: SKU and quantity, no price. */
export function listApprovedPartLines(tx: Tx, jobCardId: string) {
  return tx
    .select({ partSku: estimateLines.partSku, qty: estimateLines.qty })
    .from(estimateLines)
    .innerJoin(estimates, eq(estimates.id, estimateLines.estimateId))
    .where(
      and(
        eq(estimates.jobCardId, jobCardId),
        eq(estimates.status, 'approved'),
        eq(estimateLines.kind, 'part'),
        isNull(estimates.deletedAt),
        isNull(estimateLines.deletedAt),
      ),
    )
}

/** Which of these cards have an approved estimate. */
export async function jobsWithApprovedEstimate(tx: Tx, jobCardIds: readonly string[]): Promise<Set<string>> {
  if (jobCardIds.length === 0) return new Set()
  const rows = await tx
    .selectDistinct({ jobCardId: estimates.jobCardId })
    .from(estimates)
    .where(
      and(
        inArray(estimates.jobCardId, [...jobCardIds]),
        eq(estimates.status, 'approved'),
        isNull(estimates.deletedAt),
      ),
    )
  return new Set(rows.flatMap((row) => (row.jobCardId ? [row.jobCardId] : [])))
}

/** Every open or issued request on these cards, for spotting a repeat. */
export async function listLiveRequestsOnJobs(tx: Tx, jobCardIds: readonly string[]): Promise<RequestRow[]> {
  if (jobCardIds.length === 0) return []
  return tx
    .select()
    .from(jobPartRequests)
    .where(
      and(
        inArray(jobPartRequests.jobCardId, [...jobCardIds]),
        inArray(jobPartRequests.status, ['requested', 'approved', 'issued']),
        isNull(jobPartRequests.deletedAt),
      ),
    )
    .orderBy(jobPartRequests.createdAt, jobPartRequests.id)
}

export async function findRequestForUpdate(tx: Tx, id: string): Promise<RequestRow | undefined> {
  const [row] = await tx
    .select()
    .from(jobPartRequests)
    .where(and(eq(jobPartRequests.id, id), isNull(jobPartRequests.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

/** The card a request is raised on, locked: a cancellation at the same moment
 *  either closes the request or is seen by it. */
export async function findJob(tx: Tx, id: string) {
  const [job] = await tx
    .select({
      id: jobCards.id,
      code: jobCards.code,
      vehicleLabel: jobCards.vehicleLabel,
      branchId: jobCards.branchId,
      status: jobCards.status,
    })
    .from(jobCards)
    .where(and(eq(jobCards.id, id), isNull(jobCards.deletedAt)))
    .limit(1)
    .for('no key update')
  return job
}

/** The technician record linked to a user account. */
export async function findTechnicianByUser(tx: Tx, userId: string) {
  const [tech] = await tx
    .select({ name: technicians.name })
    .from(technicians)
    .where(and(eq(technicians.userId, userId), isNull(technicians.deletedAt)))
    .limit(1)
  return tech
}

/* ────────────────────────────────────────────────────────────── writes */

export async function insertRequest(
  tx: Tx,
  values: typeof jobPartRequests.$inferInsert,
): Promise<RequestRow | undefined> {
  const [row] = await tx.insert(jobPartRequests).values(values).returning()
  return row
}

/** Records an approval or a decline, stamped with the database's `now()`.
 *  Matches only the version that was locked and checked. */
export async function markDecided(
  tx: Tx,
  row: Pick<RequestRow, 'id' | 'version'>,
  values: { status: 'approved' | 'declined'; decidedBy: string; decisionNote: string | null; updatedBy: string },
): Promise<RequestRow | undefined> {
  const [after] = await tx
    .update(jobPartRequests)
    .set({
      status: values.status,
      decidedBy: values.decidedBy,
      decidedAt: sql`now()`,
      decisionNote: values.decisionNote,
      updatedBy: values.updatedBy,
    } as never)
    .where(and(eq(jobPartRequests.id, row.id), eq(jobPartRequests.version, row.version)))
    .returning()
  return after
}

/** Records the issue against the stock movement that was booked for it. */
export async function markIssued(
  tx: Tx,
  row: Pick<RequestRow, 'id' | 'version'>,
  values: { issuedBy: string; issuedPartId: string; issuedPartSku: string; movementId: string; updatedBy: string },
): Promise<RequestRow | undefined> {
  const [after] = await tx
    .update(jobPartRequests)
    .set({
      status: 'issued',
      issuedBy: values.issuedBy,
      issuedAt: sql`now()`,
      issuedPartId: values.issuedPartId,
      issuedPartSku: values.issuedPartSku,
      movementId: values.movementId,
      updatedBy: values.updatedBy,
    } as never)
    .where(and(eq(jobPartRequests.id, row.id), eq(jobPartRequests.version, row.version)))
    .returning()
  return after
}
