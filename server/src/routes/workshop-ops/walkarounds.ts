/** Digital vehicle walkarounds (BLK-013 wave 2 · pack AC).
 *
 *  `Digital-Vehicle-Walkaround` was a zero-stat kit whose design showed
 *  walkarounds "shared with the customer" and "awaiting review". Neither exists:
 *  nothing sends a walkaround to a customer and nothing reviews one, so the
 *  summary carries both as untracked rather than as zeros. What IS recorded:
 *  the car's condition at handover (odometer, fuel in eighths, damage marks on
 *  named zones), and the photos that evidence it, stored in the A1 media store.
 *
 *  Gated on `jobcards` with `c` or `e` — the front desk records the check-in
 *  walkaround at the counter, the technician or advisor in the bay.
 *
 *  The rules live in `modules/walkarounds/walkarounds.service.ts` and the
 *  queries in `walkarounds.repository.ts`; this file is the HTTP half.
 */
import type { FastifyInstance } from 'fastify'
import { walkaroundCreate } from '@salis/contract'
import { withTenant } from '../../db/tenant'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import type { MediaStore } from '../../storage/media'
import { acceptWorkshopPhoto } from '../../storage/workshop-photos'
import { presentRow, type RouteDeps } from '../collections'
import { def, parseBody, requireAnyPermission } from './shared'
import * as walkarounds from '../../modules/walkarounds/walkarounds.service'

export interface WalkaroundDeps extends RouteDeps {
  mediaStore: MediaStore
}

const RECORDERS = [
  ['jobcards', 'c'],
  ['jobcards', 'e'],
] as const

export function registerWalkaroundRoutes(app: FastifyInstance, deps: WalkaroundDeps): void {
  app.post('/vehicle-walkarounds', async (request, reply) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, RECORDERS)
    const body = parseBody(walkaroundCreate, request.body, 'Invalid walkaround.')

    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await walkarounds.recordWalkaround(tx, principal, body, metaOf(request))
      return presentRow(def('vehicleWalkarounds'), principal, row as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  /** `POST /vehicle-walkarounds/:id/photos?caption=…` — multipart, field `file`. */
  app.post('/vehicle-walkarounds/:id/photos', async (request, reply) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, RECORDERS)
    const { id } = request.params as { id: string }
    const caption = String((request.query as { caption?: unknown }).caption ?? '').slice(0, 200) || null
    const photo = await acceptWorkshopPhoto(await request.file())

    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await walkarounds.addWalkaroundPhoto(
        tx,
        principal,
        deps.mediaStore,
        id,
        { mimeType: photo.mimeType, bytes: photo.bytes, caption },
        metaOf(request),
      )
      return presentRow(def('workshopPhotos'), principal, row as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  app.get('/workshop/walkarounds/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    return withTenant(deps.db, principal, (tx) => walkarounds.walkaroundSummary(tx))
  })
}
