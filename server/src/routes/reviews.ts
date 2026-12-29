/** The reviews page (BOARD-029).
 *
 *    GET  /crm/reviews?filter=needs-reply|low|all&page=   `crm:v`
 *    GET  /crm/reviews/:id/callers                        `crm:c`
 *    POST /crm/reviews/:id/call   { assigneeId }          `crm:c`
 *
 *  A review is answered with `POST /crm/portal-messages` (`routes/portal.ts`),
 *  and its totals are `GET /crm/reports/feedback-summary`. The rules live in
 *  `modules/reviews/reviews.service.ts`.
 */
import type { FastifyInstance } from 'fastify'
import { reviewCallAssign, reviewListQuery } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import * as reviews from '../modules/reviews/reviews.service'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { parseBody, requireStaff } from './crm-loyalty-common'

export function registerReviewRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/crm/reviews', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    requireStaff(principal)
    const query = parseBody(reviewListQuery, request.query, 'Invalid review list.')
    return withTenant(deps.db, principal, (tx) => reviews.listReviews(tx, principal, query))
  })

  app.get('/crm/reviews/:id/callers', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'c')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    return { rows: await withTenant(deps.db, principal, (tx) => reviews.reviewCallers(tx, principal, id)) }
  })

  app.post('/crm/reviews/:id/call', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'c')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    const input = parseBody(reviewCallAssign, request.body, 'Choose who is to call.')
    const call = await withTenant(deps.db, principal, (tx) =>
      reviews.assignReviewCall(tx, principal, id, input.assigneeId, metaOf(request)),
    )
    reply.code(201)
    return call
  })
}
