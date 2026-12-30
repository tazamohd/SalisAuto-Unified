/** Customer part warranties and supplier/OEM warranty claims (GL-07).
 *
 *    POST /job-cards/:id/part-warranties          record a replaced part on a job card
 *    POST /part-warranties/:id/photos?kind=new|old  the new part before fitting, the old one removed
 *    POST /part-warranties/:id/close              close the part line (pending -> fitted)
 *    POST /part-warranties/:id/claims             raise a claim against the supplier or the OEM
 *    POST /part-warranty-claims/:id/transition    move a claim along its lifecycle
 *    GET  /part-warranty-settings                 is the photo rule on for this garage?
 *    PUT  /part-warranty-settings                 switch it (an org-wide `settings:e` holder)
 *
 *  The two collections are read through the generic router
 *  (`registry/domains/workshop-ops.ts`); every write is here, because each one reads
 *  another row first. A part line takes its job card, vehicle and customer
 *  from the job card in the URL — never from a body — and an invoice line is
 *  accepted only if it belongs to an invoice raised on that same job card.
 *
 *  **The photo rule.** `feature_flags` row `PART_WARRANTY_PHOTOS_FLAG` (0089).
 *  When it is stored `true`, the close refuses a line that lacks a `part_new`
 *  or a `part_old` photo, with a 422 naming what is missing. No row, or a
 *  stored `false`, leaves photos optional — the behaviour before the flag. The
 *  close takes the line `FOR UPDATE` and moves it with a conditional `UPDATE
 *  ... WHERE status = 'pending'`, so two closes produce one fitted line and one
 *  conflict, and a photo upload cannot land on a line mid-close.
 *
 *  Every lookup runs under the caller's RLS, so another tenant's job card,
 *  line, invoice line, part or supplier is a 404 — never a 403.
 *
 *  The rules live in `modules/part-warranties/part-warranties.service.ts` and
 *  the queries in `part-warranties.repository.ts`; this file is the HTTP layer.
 */
import type { FastifyInstance } from 'fastify'
import {
  partPhotoKind,
  partWarrantyClaimCreate,
  partWarrantyClaimTransition,
  partWarrantyCreate,
  partWarrantySettings,
} from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { MediaStore } from '../storage/media'
import { acceptWorkshopPhoto } from '../storage/workshop-photos'
import { presentRow, type RouteDeps } from './collections'
import { def, parseBody, requireAnyPermission } from './workshop-ops/shared'
import * as partWarranties from '../modules/part-warranties/part-warranties.service'

export interface PartWarrantyDeps extends RouteDeps {
  mediaStore: MediaStore
}

/** Scopes that speak for the whole organization. The photo rule is the
 *  garage's, not one branch's, so a branch-scoped manager may read it but not
 *  change it — the same line `org-settings.ts` draws for the org row. */
const ORG_WIDE_SCOPES: readonly string[] = ['all', 'platform']

type Row = Record<string, unknown>

export function registerPartWarrantyRoutes(app: FastifyInstance, deps: PartWarrantyDeps): void {
  /** `POST /job-cards/:id/part-warranties` — a replaced part, on its job card. */
  app.post('/job-cards/:id/part-warranties', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const { id: jobRef } = request.params as { id: string }
    const body = parseBody(partWarrantyCreate, request.body, 'Invalid part warranty.')

    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await partWarranties.createWarranty(tx, principal, jobRef, body, metaOf(request))
      return presentRow(def('partWarranties'), principal, row as Row)
    })
    reply.code(201)
    return created
  })

  /** `POST /part-warranties/:id/photos?kind=new|old`. `jobcards:e` or `a`, as
   *  the QC photo is: the technician photographs the part, and a QC inspector
   *  may add what they checked. Only while the line is open — a photo of the
   *  new part "before fitting" taken after the line closed would not be one. */
  app.post('/part-warranties/:id/photos', async (request, reply) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, [
      ['jobcards', 'e'],
      ['jobcards', 'a'],
    ])
    const { id } = request.params as { id: string }
    const query = request.query as { kind?: unknown; caption?: unknown }
    const kind = partPhotoKind.safeParse(query.kind)
    if (!kind.success) throw badRequest('Say which photo this is: kind=new or kind=old.', 'kind')
    const caption = String(query.caption ?? '').slice(0, 200) || null
    const photo = await acceptWorkshopPhoto(await request.file())

    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await partWarranties.addPhoto(
        tx,
        principal,
        deps.mediaStore,
        id,
        kind.data,
        caption,
        photo,
        metaOf(request),
      )
      return presentRow(def('workshopPhotos'), principal, row as Row)
    })
    reply.code(201)
    return created
  })

  /** `POST /part-warranties/:id/close` — the part is on the car. */
  app.post('/part-warranties/:id/close', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const closed = await partWarranties.closeWarranty(tx, principal, id, metaOf(request))
      return presentRow(def('partWarranties'), principal, closed as Row)
    })
  })

  /** `POST /part-warranties/:id/claims` — against the supplier or the OEM.
   *  `procurement:c`: recovering a failed part's cost is the buying side's
   *  work, and the roles that hold it (owner, manager, parts, procurement)
   *  are the ones who talk to suppliers. */
  app.post('/part-warranties/:id/claims', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'procurement', 'c')
    const { id } = request.params as { id: string }
    const body = parseBody(partWarrantyClaimCreate, request.body, 'Invalid warranty claim.')

    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await partWarranties.raiseClaim(tx, principal, id, body, metaOf(request))
      return presentRow(def('partWarrantyClaims'), principal, row as Row)
    })
    reply.code(201)
    return created
  })

  /** `POST /part-warranty-claims/:id/transition` — `procurement:e` or `a`:
   *  a manager holds `a` and no `e` there, and records the supplier's answer. */
  app.post('/part-warranty-claims/:id/transition', async (request) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, [
      ['procurement', 'e'],
      ['procurement', 'a'],
    ])
    const { id } = request.params as { id: string }
    const body = parseBody(partWarrantyClaimTransition, request.body, 'Invalid claim transition.')

    return withTenant(deps.db, principal, async (tx) => {
      const moved = await partWarranties.transitionClaim(tx, principal, id, body, metaOf(request))
      return presentRow(def('partWarrantyClaims'), principal, moved as Row)
    })
  })

  /** `GET /part-warranty-settings` — any staff member who works part lines
   *  needs to know whether the close will ask for photos. `configured: false`
   *  is the absent row: photos are optional. */
  app.get('/part-warranty-settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    return withTenant(deps.db, principal, (tx) => partWarranties.photoRule(tx, principal))
  })

  /** `PUT /part-warranty-settings` — switch the photo rule. */
  app.put('/part-warranty-settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'settings', 'e')
    if (!ORG_WIDE_SCOPES.includes(principal.scope)) {
      throw forbidden({
        en: 'The part photo rule is set for the whole organization.',
        ar: 'قاعدة صور القطع تُحدَّد للمنشأة كلها، لا لفرع واحد.',
      })
    }
    const body = parseBody(partWarrantySettings, request.body, 'Invalid part warranty settings.')

    return withTenant(deps.db, principal, (tx) => partWarranties.setPhotoRule(tx, principal, body, metaOf(request)))
  })
}
