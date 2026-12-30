/** Repair guides (BOARD-044, drizzle 0214).
 *
 *    GET   /repair-guides/:id                           jobcards:v      one guide, and where it is in use
 *    POST  /repair-guides                               jobcards:c + e  write one
 *    PUT   /repair-guides/:id                           jobcards:c + e  change one
 *    GET   /jobs/:id/repair-guides                      jobcards:v      the guides followed on a card
 *    GET   /jobs/:id/repair-guides/:guideId             jobcards:v      the steps ticked on a card
 *    PUT   /jobs/:id/repair-guides/:guideId/steps/:key  jobcards:e      tick a step, or take it back
 *
 *  The library itself is the generic `GET /kb/procedures`.
 *
 *  Writing a guide needs both letters: managers and advisors hold them, a
 *  technician (`ve`) and the front desk (`vc`) one each. Staff only — a
 *  customer holds `jobcards:v` on their own card, so portal logins (`self`,
 *  `external`) are refused here, and RLS shows them no row.
 *
 *  The rules live in `modules/repair-guides/repair-guides.service.ts`. */
import type { FastifyInstance } from 'fastify'
import { jobGuideTickWrite, repairGuideUpdate, repairGuideWrite } from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { parseBody } from './workshop-ops/shared'
import * as guides from '../modules/repair-guides/repair-guides.service'

function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden({
      en: 'Repair guides are for workshop staff.',
      ar: 'أدلة الإصلاح مخصصة لموظفي الورشة.',
    })
  }
}

function requireAuthor(principal: Principal): void {
  requireStaff(principal)
  requirePermission(principal, 'jobcards', 'c')
  requirePermission(principal, 'jobcards', 'e')
}

export function registerRepairGuideRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/repair-guides/:id', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => guides.readGuide(tx, id))
  })

  app.post('/repair-guides', async (request, reply) => {
    const principal = principalOf(request)
    requireAuthor(principal)
    const body = parseBody(repairGuideWrite, request.body, 'Invalid repair guide.')
    const created = await withTenant(deps.db, principal, (tx) => guides.createGuide(tx, principal, body, metaOf(request)))
    return reply.status(201).send(created)
  })

  app.put('/repair-guides/:id', async (request) => {
    const principal = principalOf(request)
    requireAuthor(principal)
    const { id } = request.params as { id: string }
    const body = parseBody(repairGuideUpdate, request.body, 'Invalid repair guide.')
    return withTenant(deps.db, principal, (tx) => guides.reviseGuide(tx, principal, id, body, metaOf(request)))
  })

  app.get('/jobs/:id/repair-guides', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => guides.listGuidesOnCard(tx, id))
  })

  app.get('/jobs/:id/repair-guides/:guideId', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'jobcards', 'v')
    const { id, guideId } = request.params as { id: string; guideId: string }
    return withTenant(deps.db, principal, (tx) => guides.readProgress(tx, id, guideId))
  })

  app.put('/jobs/:id/repair-guides/:guideId/steps/:key', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'jobcards', 'e')
    const { id, guideId, key } = request.params as { id: string; guideId: string; key: string }
    const body = parseBody(jobGuideTickWrite, request.body, 'Expected { done, text, textAr }.')
    return withTenant(deps.db, principal, (tx) =>
      guides.tickStep(tx, principal, id, guideId, key, body, metaOf(request)),
    )
  })
}
