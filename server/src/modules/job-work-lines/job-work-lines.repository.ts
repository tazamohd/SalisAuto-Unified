/** Job work lines: the writes behind marking an approved line done or taking
 *  it back — the `job_line_progress` row and its soft delete. The approved
 *  lines themselves are read by `stage-gates.repository.ts`, and the job card
 *  by `workshop.repository.ts`.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. RLS confines every one
 *  to the caller's organization.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { jobLineProgress } from '../../db/schema'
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
