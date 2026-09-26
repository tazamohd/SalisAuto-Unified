/** Performance review actions (BLK-013, pack U).
 *
 *  The `performanceReviews` collection is writable through the generic router
 *  for drafting (registry.ts / staff-writers.ts). The two moves are not edits,
 *  and live here, modelled on `routes/leave.ts`:
 *
 *   - submit       POST /performance-reviews/:id/submit        draft → submitted
 *   - acknowledge  POST /performance-reviews/:id/acknowledge   submitted → acknowledged
 *   - mine         GET  /performance-reviews/mine              the caller's own reviews
 *
 *  Who may do what, and why it is not all one grant:
 *
 *   - **submit** needs `performance:e`, and the caller must be the review's
 *     reviewer or hold `performance:a` (HR oversight: submitting a review a
 *     manager left in draft). Submission is where the review is frozen, so it is
 *     also where the two content rules are checked for the last time: every
 *     active criterion rated (drafts may be partial), and the reviewer is not
 *     the person reviewed — `employee_user_id` is re-read from `employees` here,
 *     so a login linked after the draft was written is still caught.
 *   - **acknowledge** needs no module grant. It is authorised by identity: only
 *     the employee reviewed, recognised by `employees.user_id`, may acknowledge
 *     — not their manager, not HR, not the owner. A technician holds no
 *     `performance` grant at all and must still be able to do it.
 *   - **mine** is the same identity rule for reading: any staff principal gets
 *     the reviews *about them* that have been submitted, never a draft (the
 *     query says so and `r_subject_draft` in `drizzle/0040` enforces it under
 *     RLS for every role). A customer or supplier token has no employee record
 *     and is refused outright.
 *
 *  Same-state repeats ("already submitted") are 409 at the route; a wrong-state
 *  move the lifecycle table forbids is the 422 from `assertTransition` — the
 *  split `rules/transitions.ts` documents. Both moves are audited as
 *  `transition` with the before and after status.
 */
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { performanceAcknowledgeBody } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { employees, performanceCriteria, performanceReviews } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { presentPerformanceReview } from '../registry'
import { hasPermission, requirePermission } from '../security/permissions'
import { activeCriterionCodes } from '../staff-writers'
import type { RouteDeps } from './collections'
import { assertTransition } from '../writers'

const MODULE = 'performance'

type ReviewRow = typeof performanceReviews.$inferSelect

/** A portal principal — a customer (`self`) or a supplier (`external`) — has
 *  no employee record, so "my reviews" is not a question it can ask. */
function refuseNonStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden('Performance reviews are for staff accounts.')
  }
}

async function loadForUpdate(tx: Tx, id: string): Promise<ReviewRow> {
  const [row] = await tx
    .select()
    .from(performanceReviews)
    .where(and(eq(performanceReviews.id, id), isNull(performanceReviews.deletedAt)))
    .limit(1)
    .for('update')
  /* Another tenant's review, another branch's for a branch-scoped caller, and a
   * draft about the caller themselves are all invisible under RLS — and all
   * the same 404, never a 403 that would confirm the review exists. */
  if (!row) throw notFound('Performance review')
  return row
}

export function registerPerformanceReviewRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/performance-reviews/mine', async (request) => {
    const principal = principalOf(request)
    refuseNonStaff(principal)

    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx
        .select()
        .from(performanceReviews)
        .where(
          and(
            eq(performanceReviews.employeeUserId, principal.userId),
            inArray(performanceReviews.status, ['submitted', 'acknowledged']),
            isNull(performanceReviews.deletedAt),
          ),
        )
        .orderBy(desc(performanceReviews.periodEnd))
      /* The labels ride along because the employee reading their review holds
       * no `hr:v` and could not read the catalogue themselves; a rating keyed
       * `QUALITY` with no name is not a review anyone can read. Retired
       * criteria are included — an old review was rated against them. */
      const criteria = await tx
        .select({
          code: performanceCriteria.code,
          label: performanceCriteria.label,
          labelAr: performanceCriteria.labelAr,
          active: performanceCriteria.active,
        })
        .from(performanceCriteria)
        .where(isNull(performanceCriteria.deletedAt))
        .orderBy(asc(performanceCriteria.sort), asc(performanceCriteria.code))
      return {
        rows: rows.map((row) => presentPerformanceReview(row)),
        criteria: criteria.map((c) => ({ code: c.code, label: c.label, labelAr: c.labelAr ?? null, active: c.active })),
      }
    })
  })

  app.post('/performance-reviews/:id/submit', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadForUpdate(tx, id)
      if (before.status === 'submitted') throw conflict('This review is already submitted.')
      assertTransition('performanceReview', before.status, 'submitted', { allowSame: false })

      if (before.reviewerId !== principal.userId && !hasPermission(principal, MODULE, 'a')) {
        throw forbidden('Only the reviewer, or HR, may submit this review.')
      }

      /* Re-read the link: it may have been set after the draft was written. */
      const [employee] = await tx
        .select({ userId: employees.userId })
        .from(employees)
        .where(eq(employees.id, before.employeeId))
        .limit(1)
      const employeeUserId = employee?.userId ?? before.employeeUserId ?? null
      if (employeeUserId && employeeUserId === before.reviewerId) {
        throw ruleViolated('You cannot review yourself.', 'employeeId')
      }

      const codes = await activeCriterionCodes(tx)
      if (codes.length === 0) {
        throw ruleViolated(
          'No review criteria are configured. HR sets the criteria reviews are rated on before any can be submitted.',
          'ratings',
        )
      }
      const ratings = (before.ratings ?? {}) as Record<string, number>
      const missing = codes.filter((code) => typeof ratings[code] !== 'number')
      if (missing.length > 0) {
        throw ruleViolated(`Rate every criterion before submitting. Missing: ${missing.join(', ')}.`, 'ratings')
      }

      const [after] = await tx
        .update(performanceReviews)
        .set({
          status: 'submitted',
          submittedAt: sql`now()`,
          submittedBy: principal.userId,
          employeeUserId,
          updatedBy: principal.userId,
        })
        .where(and(eq(performanceReviews.id, before.id), eq(performanceReviews.version, before.version)))
        .returning()
      if (!after) throw conflict('This review changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'performance_review',
        entityId: after.id,
        before: { status: before.status },
        after: { status: after.status, submittedBy: principal.userId },
        ...metaOf(request),
      })
      return presentPerformanceReview(after)
    })
  })

  app.post('/performance-reviews/:id/acknowledge', async (request) => {
    const principal = principalOf(request)
    refuseNonStaff(principal)
    const parsed = performanceAcknowledgeBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid acknowledgement.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadForUpdate(tx, id)
      /* Identity, not grant: the owner holds every `performance` letter and
       * still may not acknowledge on the employee's behalf. */
      if (!before.employeeUserId || before.employeeUserId !== principal.userId) {
        throw forbidden('Only the employee reviewed may acknowledge this review.')
      }
      if (before.status === 'acknowledged') throw conflict('This review is already acknowledged.')
      assertTransition('performanceReview', before.status, 'acknowledged', { allowSame: false })

      const [after] = await tx
        .update(performanceReviews)
        .set({
          status: 'acknowledged',
          acknowledgedAt: sql`now()`,
          employeeComment: parsed.data.employeeComment ?? null,
          updatedBy: principal.userId,
        })
        .where(and(eq(performanceReviews.id, before.id), eq(performanceReviews.version, before.version)))
        .returning()
      if (!after) throw conflict('This review changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'performance_review',
        entityId: after.id,
        before: { status: before.status },
        after: { status: after.status },
        ...metaOf(request),
      })
      return presentPerformanceReview(after)
    })
  })
}
