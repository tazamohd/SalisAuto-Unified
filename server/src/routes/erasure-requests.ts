/** Data-subject erasure requests — OC-03 (consent and erasure).
 *
 *  Seven named actions, and nothing else:
 *
 *    - GET  /erasure-requests                      the queue
 *    - POST /erasure-requests                      log one
 *    - GET  /erasure-requests/:id                  the request, the preview, the consent state
 *    - POST /erasure-requests/:id/identify         match it to a customer record
 *    - POST /erasure-requests/:id/verify-identity  a staff member's own check
 *    - POST /erasure-requests/:id/verify-identity-official
 *                                                  the official check — refused
 *    - POST /erasure-requests/:id/execute          run the erasure
 *    - POST /erasure-requests/:id/refuse           refuse, with a reason
 *
 *  **`verify-identity-official` is the government boundary.** It exists, it is
 *  routed, and it answers an explicit 503 carrying a localized message: no
 *  access to an authority is configured, so nobody has been asked and no
 *  result has been invented. It runs through the `IdentityVerifier` port
 *  (`gov/ports/identity-verifier.ts`, register row G-01), so the day an
 *  adapter exists it is registered and this route runs it unchanged.
 *
 *  **`execute` is the irreversible one, and it is fenced four times.** The
 *  route checks the status, checks the identity verification, checks a subject
 *  is matched, and requires `admin:x` rather than `admin:e`; the CHECK in
 *  `0105_erasure_requests.sql` refuses a completed row missing any of the
 *  first three. Four fences for one action, because the failure being
 *  prevented is erasing a third party's data on the word of whoever wrote in,
 *  and nobody can put that back.
 *
 *  **Gated on the `admin` module**, like retention: read `v`, write `e`, and
 *  `x` for the erasure itself. That puts the queue in front of `owner`,
 *  `superadmin` and `manager`, the handling in front of `owner` and
 *  `superadmin`, and the irreversible act behind the one grant letter that is
 *  not `e` — so "can edit the admin area" is not by itself "can erase a
 *  customer". The portal scopes are refused outright before the grant is even
 *  read, for the reason `document-verification.ts` states.
 *
 *  Every write is audited, in the same transaction as the act.
 *
 *  The rules live in `modules/erasure-requests/erasure-requests.service.ts`
 *  and the queries in its repository; this file is the HTTP surface.
 */
import type { FastifyInstance } from 'fastify'
import {
  erasureRequestCreate,
  erasureRequestIdentify,
  erasureRequestRefuse,
  erasureRequestVerifyIdentity,
} from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { principalOf } from '../http/context'
import { forbidden } from '../http/errors'
import { requirePermission } from '../security/permissions'
import { registerDefaultIdentityVerifiers } from '../gov/adapters/registry'
import * as erasure from '../modules/erasure-requests/erasure-requests.service'
import { present } from '../modules/erasure-requests/erasure-requests.service'
import type { MediaStore } from '../storage/media'
import type { RouteDeps } from './collections'

const MODULE = 'admin'

/** Refuses the portal scopes outright. A request record holds the staff's
 *  verification note and the per-class refusals — the workshop's own handling
 *  of the matter, not the requester's to read mid-flight. */
function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden({
      en: 'Erasure requests are an administrative view.',
      ar: 'صفحة طلبات محو البيانات مخصصة للإدارة.',
    })
  }
}

export function registerErasureRequestRoutes(app: FastifyInstance, deps: RouteDeps & { mediaStore: MediaStore }): void {
  /* The adapters this build ships with. Registered at route setup, so a test
   * can replace one and put it back. */
  registerDefaultIdentityVerifiers()

  /* ------------------------------------------------------------------ queue */
  app.get('/erasure-requests', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, (tx) => erasure.queue(tx))
  })

  /* ------------------------------------------------------------- log one */
  app.post('/erasure-requests', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const body = erasureRequestCreate.parse(request.body)

    const created = await withTenant(deps.db, principal, (tx) => erasure.create(tx, principal, body))

    reply.code(201)
    return present(created, [])
  })

  /* ------------------------------------------------------------- detail */
  app.get('/erasure-requests/:id', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, (tx) => erasure.detail(tx, id))
  })

  /* ---------------------------------------------------- match to a record */
  app.post('/erasure-requests/:id/identify', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const { id } = request.params as { id: string }
    const body = erasureRequestIdentify.parse(request.body)

    return withTenant(deps.db, principal, (tx) => erasure.identify(tx, principal, id, body))
  })

  /* ------------------------------------------- a staff member's own check */
  app.post('/erasure-requests/:id/verify-identity', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const { id } = request.params as { id: string }
    const body = erasureRequestVerifyIdentity.parse(request.body)

    return withTenant(deps.db, principal, (tx) => erasure.verifyIdentity(tx, principal, id, body))
  })

  /* ------------------------------------- the official check — the boundary */
  app.post('/erasure-requests/:id/verify-identity-official', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, (tx) => erasure.verifyIdentityOfficially(tx, principal, id))
  })

  /* ----------------------------------------------------- run the erasure */
  app.post('/erasure-requests/:id/execute', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    /* `x`, not `e`. The erasure is irreversible, so it sits behind a grant
     * letter that "can edit the admin area" does not carry on its own. */
    requirePermission(principal, MODULE, 'x')

    const { id } = request.params as { id: string }

    const existing = await withTenant(deps.db, principal, (tx) => erasure.loadRequest(tx, id))

    /* The checks that fence the erasure, then the erasure in its own
     * transaction, then the request re-read in a third. */
    const result = await erasure.runErasure(deps.db, deps.mediaStore, principal, existing, request.log)

    return withTenant(deps.db, principal, (tx) => erasure.erasureOutcome(tx, id, result))
  })

  /* --------------------------------------------------------------- refuse */
  app.post('/erasure-requests/:id/refuse', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const { id } = request.params as { id: string }
    const body = erasureRequestRefuse.parse(request.body)

    return withTenant(deps.db, principal, (tx) => erasure.refuse(tx, principal, id, body))
  })
}
