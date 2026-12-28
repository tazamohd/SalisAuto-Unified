/** Technicians and bays board (BOARD-049) — who is at work and on what, and
 *  which jobs wait for a technician.
 *
 *  `GET /workshop/technicians/board` is `technicians:v`, the roster's grant.
 *  Attendance, leave and efficiency inside it follow their own modules' grants
 *  and are `null` for a reader without them. `GET /workshop/unassigned-jobs` is
 *  `jobcards:v`, like the bay board beside it. Both are read by workshop staff:
 *  a customer holds `jobcards:v` for their own portal and is refused.
 *
 *  The rules live in `modules/technician-board/technician-board.service.ts`
 *  and the queries in its repository; this file is the HTTP half.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant, type Principal } from '../../db/tenant'
import { principalOf } from '../../http/context'
import { forbidden } from '../../http/errors'
import { WORKSHOP_FLOOR_STAFF_ONLY } from '../../http/refusals'
import { requirePermission } from '../../security/permissions'
import type { RouteDeps } from '../collections'
import * as board from '../../modules/technician-board/technician-board.service'

function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden(WORKSHOP_FLOOR_STAFF_ONLY)
  }
}

export function registerTechnicianBoardRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/workshop/technicians/board', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'technicians', 'v')
    requireStaff(principal)
    return withTenant(deps.db, principal, (tx) => board.technicianBoard(tx, principal))
  })

  app.get('/workshop/unassigned-jobs', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    requireStaff(principal)
    return withTenant(deps.db, principal, (tx) => board.unassignedJobs(tx, principal))
  })
}
