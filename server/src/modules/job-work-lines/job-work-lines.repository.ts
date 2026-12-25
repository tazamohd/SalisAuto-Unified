/** Job work lines: the writes behind marking an approved line done or taking
 *  it back — the `job_line_progress` row and its soft delete. The approved
 *  lines themselves are read by `stage-gates.repository.ts`, and the job card
 *  by `workshop.repository.ts`. Also what is read beside them: the work the
 *  customer declined, and the time already logged on the card.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. RLS confines every one
 *  to the caller's organization.
 */
import { and, asc, eq, exists, gt, isNull, ne, not, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { declinedJobs, estimateLines, estimates, jobLineProgress, jobTimeEntries } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export async function insertLineProgress(tx: Tx, values: typeof jobLineProgress.$inferInsert): Promise<void> {
  await tx.insert(jobLineProgress).values(values)
}

/** Soft-deletes the live progress row of one line on one card; returns it, or
 *  `undefined` when the line had none. */
export async function softDeleteLineProgress(
  tx: Tx,
  jobCardId: string,
  estimateLineId: string,
  userId: string,
): Promise<{ id: string } | undefined> {
  const [undone] = await tx
    .update(jobLineProgress)
    .set({ deletedAt: new Date(), updatedBy: userId })
    .where(
      and(
        eq(jobLineProgress.estimateLineId, estimateLineId),
        eq(jobLineProgress.jobCardId, jobCardId),
        isNull(jobLineProgress.deletedAt),
      ),
    )
    .returning({ id: jobLineProgress.id })
  return undone
}

/** The lines declined on this card and not approved since. Work refused and
 *  quoted again keeps its old row, so a row goes when a *later-approved*
 *  estimate on the card has the same work: same wording, same kind. On the same
 *  estimate only a line added after the refusal answers for it. The Arabic
 *  wording is the estimate line's: a declined line is soft-deleted, never
 *  removed. */
export function listDeclinedWork(tx: Tx, jobCardId: string) {
  const requoted = alias(estimateLines, 'requoted')
  const approvedSince = tx
    .select({ one: sql`1` })
    .from(requoted)
    .innerJoin(estimates, and(eq(estimates.orgId, requoted.orgId), eq(estimates.id, requoted.estimateId)))
    .where(
      and(
        eq(estimates.jobCardId, jobCardId),
        eq(estimates.status, 'approved'),
        gt(estimates.approvedAt, declinedJobs.declinedAt),
        or(ne(estimates.id, declinedJobs.estimateId), gt(requoted.createdAt, declinedJobs.declinedAt)),
        isNull(estimates.deletedAt),
        isNull(requoted.deletedAt),
        sql`lower(btrim(${requoted.description})) = lower(btrim(${declinedJobs.description}))`,
        or(isNull(estimateLines.kind), eq(requoted.kind, estimateLines.kind)),
      ),
    )
  return tx
    .select({
      id: declinedJobs.id,
      description: declinedJobs.description,
      descriptionAr: estimateLines.descriptionAr,
    })
    .from(declinedJobs)
    .leftJoin(
      estimateLines,
      and(eq(estimateLines.orgId, declinedJobs.orgId), eq(estimateLines.id, declinedJobs.estimateLineId)),
    )
    .where(
      and(
        eq(declinedJobs.jobCardId, jobCardId),
        ne(declinedJobs.status, 'approved_later'),
        isNull(declinedJobs.deletedAt),
        not(exists(approvedSince)),
      ),
    )
    .orderBy(asc(declinedJobs.declinedAt), asc(declinedJobs.id))
}

/** Net minutes of the stopped timers on one card that the caller may see. */
export async function sumLoggedMinutes(tx: Tx, jobCardId: string): Promise<number> {
  const [row] = await tx
    .select({ minutes: sql<number>`coalesce(sum(${jobTimeEntries.netMinutes}), 0)::int` })
    .from(jobTimeEntries)
    .where(
      and(
        eq(jobTimeEntries.jobCardId, jobCardId),
        eq(jobTimeEntries.status, 'stopped'),
        isNull(jobTimeEntries.deletedAt),
      ),
    )
  return Number(row?.minutes ?? 0)
}
