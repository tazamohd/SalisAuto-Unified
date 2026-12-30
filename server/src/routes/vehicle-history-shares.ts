/** Vehicle-history share staff routes (Brief 4).
 *
 *  Three endpoints under `vehicles`, so the share of a car is gated by the
 *  same module the car is:
 *
 *  - `POST /vehicles/:id/history-shares` — mint a share. `vehicles:e`: the
 *    owner (or manager) is the person deciding what leaves the building; an
 *    advisor who may *see* a car must not be able to publish its records. The
 *    plaintext token is returned **once**, in this response, and never again —
 *    not by the list, not by the audit trail (which stores the hash).
 *  - `GET /vehicles/:id/history-shares` — the owner's list, `vehicles:v`.
 *    Every state is shown: live, expired, revoked (with its reason). No token
 *    field exists on this shape, so a leaked list response shares nothing.
 *  - `POST /vehicles/:id/history-shares/:shareId/revoke` — kill a live link,
 *    `vehicles:e`, with a required reason. The reason is what the audit row
 *    and the share list both show.
 *
 *  The public, unauthenticated read lives in `routes/public-vehicle-history.ts`
 *  and is the only path a token holder can reach.
 */
import type { FastifyInstance } from 'fastify'
import { vehicleHistoryShareCreate, vehicleHistoryShareRevoke } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { withTenant } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import {
  hashShareToken,
  listShares,
  mintShare,
  revokeShare,
} from '../services/vehicle-history-share-service'
import type { RouteDeps } from './collections'

export interface VehicleHistoryShareRouteDeps extends RouteDeps {
  /** The URL the buyer lands on, minus the token — the route appends
   *  `?token=…`. Same contract as the approval links' `publicUrlBase`. */
  historyUrlBase: string
}

export function registerVehicleHistoryShareRoutes(
  app: FastifyInstance,
  deps: VehicleHistoryShareRouteDeps,
): void {
  app.post('/vehicles/:id/history-shares', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    const { id } = request.params as { id: string }
    const parsed = vehicleHistoryShareCreate.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid body.', issue?.path.join('.'))
    }
    const input = parsed.data
    if (input.vehicleId !== id) {
      /* The vehicle in the body and the vehicle in the URL must be the same
       * one. A mismatch is not "create for the body's vehicle" — it is a
       * request that does not say what it means, and answering it would make
       * the URL decorative. */
      throw badRequest('The vehicle named in the body must be the vehicle in the URL.', 'vehicleId')
    }

    const result = await withTenant(deps.db, principal, async (tx) => {
      const minted = await mintShare(
        tx,
        principal,
        {
          vehicleId: id,
          includePrices: input.includePrices,
          includeGarageIdentity: input.includeGarageIdentity,
          expiresInDays: input.expiresInDays,
        },
        deps.historyUrlBase,
      )

      await writeAudit(tx, {
        actor: principal,
        action: 'issue',
        entity: 'vehicle_history_share',
        entityId: minted.view.id,
        after: {
          vehicleId: id,
          /* The hash identifies the share in the audit trail without making
           * the trail a way to reconstruct the link. */
          tokenHash: hashShareToken(minted.token),
          includePrices: input.includePrices,
          includeGarageIdentity: input.includeGarageIdentity,
          expiresAt: minted.view.expiresAt,
        },
        ...metaOf(request),
      })

      return minted
    })

    reply.code(201)
    return { ...result.view, token: result.token, url: result.url }
  })

  app.get('/vehicles/:id/history-shares', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => listShares(tx, principal, id))
  })

  app.post('/vehicles/:id/history-shares/:shareId/revoke', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    const { id, shareId } = request.params as { id: string; shareId: string }
    const parsed = vehicleHistoryShareRevoke.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid body.', issue?.path.join('.'))
    }

    return withTenant(deps.db, principal, async (tx) => {
      /* Revoke resolves through the vehicle so a share of a *different*
       * vehicle (or a foreign tenant's id) is a 404 under RLS, not a write. */
      const result = await revokeShare(tx, principal, shareId, parsed.data.reason)
      if (!result) throw notFound('Share')

      await writeAudit(tx, {
        actor: principal,
        action: 'command',
        entity: 'vehicle_history_share',
        entityId: result.view.id,
        reason: parsed.data.reason,
        after: { vehicleId: id, action: 'revoked' },
        ...metaOf(request),
      })

      return result.view
    })
  })
}
