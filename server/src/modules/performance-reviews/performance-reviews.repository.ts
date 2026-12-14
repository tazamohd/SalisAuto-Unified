/** Performance reviews: every query behind submitting and acknowledging a
 *  review and reading the reviews about the caller.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Reads are confined by
 *  RLS to what the caller may see; nothing here names the organization
 *  itself, as the route never did.
 */
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { employees, performanceCriteria, performanceReviews } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type ReviewRow = typeof performanceReviews.$inferSelect

/* ───────────────────────────────────────────────────────────────── reviews */

/** The live review, locked `FOR UPDATE` until the transaction ends. */
export async function lockReview(tx: Tx, id: string): Promise<ReviewRow | undefined> {
  const [row] = await tx
    .select()
    .from(performanceReviews)
    .where(and(eq(performanceReviews.id, id), isNull(performanceReviews.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

/** The submitted and acknowledged reviews about `userId`, newest period first. */
export function listReviewsAbout(tx: Tx, userId: string) {
  return tx
    .select()
    .from(performanceReviews)
    .where(
      and(
        eq(performanceReviews.employeeUserId, userId),
        inArray(performanceReviews.status, ['submitted', 'acknowledged']),
        isNull(performanceReviews.deletedAt),
      ),
    )
    .orderBy(desc(performanceReviews.periodEnd))
}

/** draft → submitted, stamped with the database's `now()`. Writes only while
 *  the row is still at `version`; `undefined` when another write got there
 *  first. */
export async function markSubmitted(
  tx: Tx,
  id: string,
  version: number,
  values: { submittedBy: string; employeeUserId: string | null; updatedBy: string },
): Promise<ReviewRow | undefined> {
  const [row] = await tx
    .update(performanceReviews)
    .set({
      status: 'submitted',
      submittedAt: sql`now()`,
      submittedBy: values.submittedBy,
      employeeUserId: values.employeeUserId,
      updatedBy: values.updatedBy,
    })
    .where(and(eq(performanceReviews.id, id), eq(performanceReviews.version, version)))
    .returning()
  return row
}

/** submitted → acknowledged, stamped with the database's `now()`. Writes only
 *  while the row is still at `version`; `undefined` when another write got
 *  there first. */
export async function markAcknowledged(
  tx: Tx,
  id: string,
  version: number,
  values: { employeeComment: string | null; updatedBy: string },
): Promise<ReviewRow | undefined> {
  const [row] = await tx
    .update(performanceReviews)
    .set({
      status: 'acknowledged',
      acknowledgedAt: sql`now()`,
      employeeComment: values.employeeComment,
      updatedBy: values.updatedBy,
    })
    .where(and(eq(performanceReviews.id, id), eq(performanceReviews.version, version)))
    .returning()
  return row
}

/* ─────────────────────────────────────────────────────────────── criteria */

/** Every live criterion's labels, retired ones included, in catalogue order. */
export function listCriterionLabels(tx: Tx) {
  return tx
    .select({
      code: performanceCriteria.code,
      label: performanceCriteria.label,
      labelAr: performanceCriteria.labelAr,
      active: performanceCriteria.active,
    })
    .from(performanceCriteria)
    .where(isNull(performanceCriteria.deletedAt))
    .orderBy(asc(performanceCriteria.sort), asc(performanceCriteria.code))
}

/* ─────────────────────────────────────────────────────────────── employees */

export async function findEmployeeLogin(tx: Tx, employeeId: string) {
  const [employee] = await tx
    .select({ userId: employees.userId })
    .from(employees)
    .where(eq(employees.id, employeeId))
    .limit(1)
  return employee
}
