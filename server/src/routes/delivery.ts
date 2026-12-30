/** Customer sign-off at delivery (Sprint 2, P0 backlog item 4).
 *
 *  One thing lives here that the generic collection router cannot do:
 *  uploading the signature image's bytes. Multipart, not JSON — the generic
 *  writer never sees this shape, which is also why
 *  `WRITERS.deliverySignoffs.create` is `z.never()`. Gated on `jobcards:e`,
 *  the same grant `POST /jobs/:id/transition` already requires — capturing a
 *  customer's sign-off while handing back their vehicle is the advisor's own
 *  edit to the job card, not the creation of a new one.
 *
 *  Everything else about the row (the checklist, the odometer reading) is
 *  filled in afterwards through the generic collection's `PATCH`, once the
 *  advisor has actually walked the hand-off.
 *
 *  The rules live in `modules/delivery/delivery.service.ts` and the queries in
 *  its repository; this file parses, checks the grant and presents. */
import type { FastifyInstance } from 'fastify'
import { DELIVERY_SIGNATURE_MAX_BYTES, DELIVERY_SIGNATURE_MIME_TYPE } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { autoAdvanceJob } from '../modules/stage-gates/stage-gates.service'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import type { MediaStore } from '../storage/media'
import { presentRow, type RouteDeps } from './collections'
import * as delivery from '../modules/delivery/delivery.service'

export interface DeliveryRouteDeps extends RouteDeps {
  mediaStore: MediaStore
}

function signoffsDef() {
  const found = collectionByKey('deliverySignoffs')
  if (!found) throw new Error('collection "deliverySignoffs" is not registered')
  return found
}

export function registerDeliveryRoutes(app: FastifyInstance, deps: DeliveryRouteDeps): void {
  app.post('/job-cards/:id/delivery-signoff', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const { id: jobCardIdParam } = request.params as { id: string }

    const file = await request.file()
    if (!file) throw badRequest('Expected a multipart file upload in field "file".', 'file')
    if (file.mimetype !== DELIVERY_SIGNATURE_MIME_TYPE) {
      throw badRequest(`"${file.mimetype}" is not an accepted signature type.`, 'file')
    }
    const bytes = await file.toBuffer()
    if (bytes.byteLength === 0) throw badRequest('The uploaded signature is empty.', 'file')
    if (bytes.byteLength > DELIVERY_SIGNATURE_MAX_BYTES) {
      throw badRequest(
        `A signature may not exceed ${Math.round(DELIVERY_SIGNATURE_MAX_BYTES / (1024 * 1024))} MB.`,
        'file',
      )
    }

    /* The file is stored before the row commits. If the row does not land, nothing
     * would hold the file's key and no erasure could ever find it. */
    let storedKey: string | null = null
    const mediaStore: MediaStore = {
      ...deps.mediaStore,
      save: async (args) => {
        const saved = await deps.mediaStore.save(args)
        storedKey = saved.storageKey
        return saved
      },
    }
    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await delivery.captureSignoff(
        tx,
        principal,
        mediaStore,
        jobCardIdParam,
        { mimeType: file.mimetype, bytes },
        autoAdvanceJob,
        metaOf(request),
      )
      return presentRow(signoffsDef(), principal, row)
    }).catch(async (error: unknown) => {
      if (storedKey) await deps.mediaStore.remove(storedKey, principal.orgId)
      throw error
    })

    reply.code(201)
    return created
  })

  /** `GET /delivery-signoffs/:id/signature` — the only path to the bytes.
   *  `url` in the presented row always points here rather than at a storage
   *  path, so every read is gated the same way the row is (RLS +
   *  `jobcards:v`). */
  app.get('/delivery-signoffs/:id/signature', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }

    const row = await withTenant(deps.db, principal, (tx) => delivery.loadSignoff(tx, id))
    /* Erased with the customer's personal data: the record stays, the image does not. */
    if (!row.storageKey) throw notFound('Signature')
    const stream = await deps.mediaStore.read(String(row.storageKey), String(row.orgId))
    reply.header('content-type', String(row.mimeType))
    reply.header('content-disposition', 'inline')
    reply.header('cache-control', 'private, max-age=3600')
    return reply.send(stream)
  })
}
