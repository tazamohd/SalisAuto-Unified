/** Cancelling a job card: the records that forbid it, and the open work it
 *  closes with the card.
 *
 *  Each function takes the caller's `tx`. The service applies the
 *  organization's own system context first, so a record at another branch still
 *  counts and still closes; every query is also held to the card's id. */
import { and, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm'
import {
  auditLog,
  estimates,
  inventoryMovements,
  invoices,
  jobCards,
  jobHolds,
  jobPartRequests,
  jobTimeEntries,
  payments,
  users,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'
import type { JobRow } from './workshop.repository'

const count = sql<string>`count(*)`

/** How many of each record that forbids a cancellation the card carries.
 *  Parts are counted from both places a handover is recorded: the technician's
 *  issued request, and a stock withdrawal booked against the card's code. */
export async function countCancelBlockers(tx: Tx, job: Pick<JobRow, 'id' | 'code' | 'orgId'>) {
  const [invoiced] = await tx
    .select({ n: count })
    .from(invoices)
    .where(and(eq(invoices.jobCardId, job.id), isNull(invoices.deletedAt)))
  const [paid] = await tx
    .select({ n: count })
    .from(payments)
    .innerJoin(invoices, eq(invoices.id, payments.invoiceId))
    .where(and(eq(invoices.jobCardId, job.id), isNull(payments.deletedAt)))
  const [requested] = await tx
    .select({ n: count })
    .from(jobPartRequests)
    .where(
      and(eq(jobPartRequests.jobCardId, job.id), eq(jobPartRequests.status, 'issued'), isNull(jobPartRequests.deletedAt)),
    )
  const [moved] = await tx
    .select({ n: count })
    .from(inventoryMovements)
    .where(
      and(
        eq(inventoryMovements.orgId, job.orgId),
        eq(inventoryMovements.type, 'out'),
        eq(inventoryMovements.ref, job.code),
        isNull(inventoryMovements.deletedAt),
      ),
    )
  const [timers] = await tx
    .select({ n: count })
    .from(jobTimeEntries)
    .where(
      and(
        eq(jobTimeEntries.jobCardId, job.id),
        inArray(jobTimeEntries.status, ['running', 'paused']),
        isNull(jobTimeEntries.deletedAt),
      ),
    )
  const [signed] = await tx
    .select({ n: count })
    .from(estimates)
    .where(and(eq(estimates.jobCardId, job.id), isNotNull(estimates.customerSignedAt), isNull(estimates.deletedAt)))
  return {
    invoices: Number(invoiced?.n ?? 0),
    payments: Number(paid?.n ?? 0),
    issuedParts: Number(requested?.n ?? 0) + Number(moved?.n ?? 0),
    liveTimers: Number(timers?.n ?? 0),
    signedEstimates: Number(signed?.n ?? 0),
  }
}

/** The card's live estimates, locked, with the status each one is in. */
export function lockEstimates(tx: Tx, jobCardId: string) {
  return tx
    .select({ id: estimates.id, status: estimates.status })
    .from(estimates)
    .where(and(eq(estimates.jobCardId, jobCardId), isNull(estimates.deletedAt)))
    .for('update')
}

/** Locks the card's live part requests, so none is issued while the card is
 *  being judged. */
export async function lockPartRequests(tx: Tx, jobCardId: string): Promise<void> {
  await tx
    .select({ id: jobPartRequests.id })
    .from(jobPartRequests)
    .where(and(eq(jobPartRequests.jobCardId, jobCardId), isNull(jobPartRequests.deletedAt)))
    .orderBy(jobPartRequests.id)
    .for('update')
}

export async function closeEstimate(tx: Tx, id: string, userId: string): Promise<void> {
  await tx.update(estimates).set({ status: 'rejected', updatedBy: userId }).where(eq(estimates.id, id))
}

/** Releases every open hold on the card; the ids released. */
export function releaseHolds(tx: Tx, jobCardId: string, userId: string, note: string) {
  return tx
    .update(jobHolds)
    .set({ releasedAt: sql`now()`, releasedBy: userId, releaseNote: note, updatedBy: userId })
    .where(and(eq(jobHolds.jobCardId, jobCardId), isNull(jobHolds.releasedAt), isNull(jobHolds.deletedAt)))
    .returning({ id: jobHolds.id })
}

/** Declines the card's part requests that were not issued; the ids closed.
 *
 *  An approved request keeps the approver who decided it. One still waiting is
 *  decided by whoever cancels, except when they raised it themselves: nobody
 *  decides their own request (a database check), so that one is withdrawn. */
export async function closePartRequests(tx: Tx, jobCardId: string, userId: string, note: string) {
  const open = and(eq(jobPartRequests.jobCardId, jobCardId), isNull(jobPartRequests.deletedAt))
  const approved = await tx
    .update(jobPartRequests)
    .set({ status: 'declined', decisionNote: note, updatedBy: userId })
    .where(and(open, eq(jobPartRequests.status, 'approved')))
    .returning({ id: jobPartRequests.id })
  const declined = await tx
    .update(jobPartRequests)
    .set({ status: 'declined', decidedBy: userId, decidedAt: sql`now()`, decisionNote: note, updatedBy: userId })
    .where(and(open, eq(jobPartRequests.status, 'requested'), sql`${jobPartRequests.requestedBy} <> ${userId}`))
    .returning({ id: jobPartRequests.id })
  const withdrawn = await tx
    .update(jobPartRequests)
    .set({ deletedAt: sql`now()`, updatedBy: userId })
    .where(and(open, eq(jobPartRequests.status, 'requested'), eq(jobPartRequests.requestedBy, userId)))
    .returning({ id: jobPartRequests.id })
  return { declined: [...approved, ...declined].map((row) => row.id), withdrawn: withdrawn.map((row) => row.id) }
}

/** Marks the card cancelled and frees its bay, at the version that was read.
 *  The stage stays: it says how far the card had got. */
export async function markCancelled(
  tx: Tx,
  job: Pick<JobRow, 'id' | 'version'>,
  userId: string,
): Promise<JobRow | undefined> {
  const [after] = await tx
    .update(jobCards)
    .set({ status: 'cancelled', bayId: null, updatedBy: userId })
    .where(and(eq(jobCards.id, job.id), eq(jobCards.version, job.version)))
    .returning()
  return after
}

/** The audit entry of the card's cancellation, with who did it. */
export async function findCancellation(tx: Tx, job: Pick<JobRow, 'id' | 'orgId'>) {
  const [row] = await tx
    .select({ reason: auditLog.reason, at: auditLog.ts, byName: users.name })
    .from(auditLog)
    .leftJoin(users, and(eq(users.id, auditLog.actorId), eq(users.orgId, job.orgId)))
    .where(
      and(
        eq(auditLog.orgId, job.orgId),
        eq(auditLog.entity, 'job_card'),
        eq(auditLog.entityId, job.id),
        eq(auditLog.action, 'cancel'),
      ),
    )
    .orderBy(desc(auditLog.ts))
    .limit(1)
  return row
}
