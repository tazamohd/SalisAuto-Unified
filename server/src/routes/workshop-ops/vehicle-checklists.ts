/** Vehicle checklists — walking a template on a car (BLK-013 wave 2 · pack AC).
 *
 *  `Vehicle-Checklist` was a zero-stat kit. Templates are an ordinary generic
 *  collection (`checklistTemplates`); walking one is here, because every
 *  answer has to be checked against the template's own points and a
 *  completed checklist has to have answered all of them. Both rules are also
 *  CHECKs in 0029, so a direct write cannot slip past this file either.
 *
 *  The template's points are COPIED onto the checklist when it is started, so
 *  editing a template later never rewrites a checklist that was already walked.
 *
 *  A point may ask for more than a verdict: a reading in millimetres, a short
 *  text, or a required photo (0209). Completion is refused while any of them is
 *  missing, unless the point is answered "not applicable".
 *
 *  Gated on `jobcards` with `c` or `e`: the front desk (`vc`) starts an intake
 *  checklist at the counter, the technician (`ve`) walks one in the bay — the
 *  same "either letter" reasoning the DVHC findings route applies to `e`.
 *
 *  The rules live in `modules/vehicle-checklists/vehicle-checklists.service.ts`,
 *  the queries in `modules/vehicle-checklists/vehicle-checklists.repository.ts`.
 */
import type { FastifyInstance } from 'fastify'
import { vehicleChecklistAnswerBody, vehicleChecklistCreate } from '@salis/contract'
import { withTenant } from '../../db/tenant'
import { metaOf, principalOf } from '../../http/context'
import { badRequest } from '../../http/errors'
import { requirePermission } from '../../security/permissions'
import type { MediaStore } from '../../storage/media'
import { acceptWorkshopPhoto } from '../../storage/workshop-photos'
import { presentRow, type RouteDeps } from '../collections'
import * as checklists from '../../modules/vehicle-checklists/vehicle-checklists.service'
import { def, parseBody, requireAnyPermission } from './shared'

export interface VehicleChecklistDeps extends RouteDeps {
  mediaStore: MediaStore
}

export function registerVehicleChecklistRoutes(app: FastifyInstance, deps: VehicleChecklistDeps): void {
  app.post('/vehicle-checklists', async (request, reply) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, [
      ['jobcards', 'c'],
      ['jobcards', 'e'],
    ])
    const body = parseBody(vehicleChecklistCreate, request.body, 'Invalid checklist.')

    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await checklists.start(tx, principal, body, metaOf(request))
      return presentRow(def('vehicleChecklists'), principal, row as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  app.post('/vehicle-checklists/:id/answers', async (request) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, [
      ['jobcards', 'e'],
      ['jobcards', 'c'],
    ])
    const body = parseBody(vehicleChecklistAnswerBody, request.body, 'Expected { answers }.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const after = await checklists.recordAnswers(tx, principal, id, body, metaOf(request))
      return presentRow(def('vehicleChecklists'), principal, after as Record<string, unknown>)
    })
  })

  /** `POST /vehicle-checklists/:id/photos?item=…` — multipart, field `file`;
   *  `item` is the key of the point the photo shows. */
  app.post('/vehicle-checklists/:id/photos', async (request, reply) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, [
      ['jobcards', 'c'],
      ['jobcards', 'e'],
    ])
    const { id } = request.params as { id: string }
    const itemKey = (request.query as { item?: unknown }).item
    if (typeof itemKey !== 'string' || !itemKey) throw badRequest('Name the point this photo shows.', 'item')
    const photo = await acceptWorkshopPhoto(await request.file())

    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await checklists.addPhoto(tx, principal, deps.mediaStore, id, { itemKey, ...photo }, metaOf(request))
      return presentRow(def('workshopPhotos'), principal, row as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  /** Counted over every checklist in scope (§A10), not a page of them. */
  app.get('/workshop/checklists/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    return withTenant(deps.db, principal, (tx) => checklists.summary(tx))
  })
}
