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
 *
 *  The rules live in `modules/performance-reviews/performance-reviews.service.ts`
 *  and the queries in its repository; this file parses, checks the grant and
 *  presents.
 */
import type { FastifyInstance } from 'fastify'
import { performanceAcknowledgeBody } from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { presentPerformanceReview } from '../registry'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as reviews from '../modules/performance-reviews/performance-reviews.service'

const MODULE = 'performance'

/** A portal principal — a customer (`self`) or a supplier (`external`) — has
 *  no employee record, so "my reviews" is not a question it can ask. */
function refuseNonStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden({
      en: 'Performance reviews are for staff accounts.',
      ar: 'تقييمات الأداء متاحة لحسابات الموظفين فقط.',
    })
  }
}

export function registerPerformanceReviewRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/performance-reviews/mine', async (request) => {
    const principal = principalOf(request)
    refuseNonStaff(principal)

    return withTenant(deps.db, principal, async (tx) => {
      const mine = await reviews.reviewsAboutCaller(tx, principal)
      return {
        rows: mine.rows.map((row) => presentPerformanceReview(row)),
        criteria: mine.criteria,
      }
    })
  })

  app.post('/performance-reviews/:id/submit', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) =>
      presentPerformanceReview(await reviews.submitPerformanceReview(tx, principal, id, metaOf(request))),
    )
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

    return withTenant(deps.db, principal, async (tx) =>
      presentPerformanceReview(
        await reviews.acknowledgePerformanceReview(tx, principal, id, parsed.data, metaOf(request)),
      ),
    )
  })
}
