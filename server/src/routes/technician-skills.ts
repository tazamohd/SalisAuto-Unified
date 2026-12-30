/** A technician's skills with levels (BOARD-050, drizzle 0215).
 *
 *    PUT /technicians/:id/skills   technicians:e   the whole list again
 *
 *  They are read with the technician, from the generic `GET /technicians`. The
 *  rules live in `modules/technician-skills/technician-skills.service.ts`. */
import type { FastifyInstance } from 'fastify'
import { technicianSkillsWrite } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { parseBody } from './workshop-ops/shared'
import * as technicianSkills from '../modules/technician-skills/technician-skills.service'

export function registerTechnicianSkillsRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.put('/technicians/:id/skills', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'technicians', 'e')
    const { id } = request.params as { id: string }
    const body = parseBody(technicianSkillsWrite, request.body, 'Expected { skills, expectedVersion }.')
    return withTenant(deps.db, principal, (tx) =>
      technicianSkills.writeSkills(tx, principal, id, body, metaOf(request)),
    )
  })
}
