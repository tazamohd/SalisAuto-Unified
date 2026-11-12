/** The public, unauthenticated vehicle-history read (Brief 4).
 *
 *  A buyer opens a link the owner forwarded. There is no session, no JWT, no
 *  org header — the token in the URL is the entire authentication surface,
 *  and its SHA-256 hash is the only thing the server matches.
 *
 *  The route is deliberately boring to call and expensive to abuse:
 *
 *  - **Rate limited** on its own tight per-IP budget
 *    (`PUBLIC_HISTORY_RATE_LIMIT`, separate from the authenticated API's), so
 *    probing tokens from one address is slow by construction.
 *  - **Two hops, one transaction.** The first finds the share by hash under
 *    the `external` lookup scope (which knows no org); the second re-scopes
 *    the same transaction to the share's own org and branch before anything
 *    else is read. Nothing after the lookup runs cross-tenant.
 *  - **404 for every dead token.** Unknown, expired and revoked are the same
 *    response, so a probed URL cannot distinguish a wrong guess from a link
 *    the owner pulled back.
 *  - **Audited on every access.** The read writes one `audit_log` row under
 *    the share's own org — action `read`, entity `vehicle_history_share`,
 *    carrying the token *hash* (never the plaintext) and the request's ip /
 *    user agent. The owner's screen shows the share's own access count; this
 *    is the ledger behind it.
 *  - **No secrets in logs.** The handler never logs the token; the audit row
 *    and the response carry only its hash-shaped consequences.
 */
import type { FastifyInstance } from 'fastify'
import { shareTokenParam } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { applyTenantContext, withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf } from '../http/context'
import type { Database } from '../db/client'
import {
  ShareNotFound,
  buildPublicView,
  hashShareToken,
  historyLookupPrincipal,
  historyPrincipal,
  recordAccess,
  resolveByToken,
} from '../services/vehicle-history-share-service'
import type { Env } from '../env'

export interface PublicVehicleHistoryRouteDeps {
  db: Database
  env: Env
}

export function registerPublicVehicleHistoryRoutes(
  app: FastifyInstance,
  deps: PublicVehicleHistoryRouteDeps,
): void {
  app.get(
    '/public/vehicle-history/:token',
    {
      config: {
        rateLimit: {
          max: deps.env.PUBLIC_HISTORY_RATE_LIMIT,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      // The token is the `:token` segment, not the params object around it.
      const parsed = shareTokenParam.safeParse((request.params as { token?: unknown }).token)
      if (!parsed.success) throw badRequest('Expected a token in the URL.')

      /* Two hops in one transaction, because they need different scopes — the
       * same shape `loadAndContext` runs for the approval links. The lookup
       * scope finds the org from the hash; `set_config` is transaction-local,
       * so the narrower context replaces it for every read that follows and
       * nothing afterwards runs cross-tenant. A dead token resolves to the
       * same `ShareNotFound` whatever killed it. */
      const resolved = await deps.db.transaction(async (tx) => {
        await applyTenantContext(tx as Tx, historyLookupPrincipal())
        try {
          const share = await resolveByToken(tx, parsed.data)
          const principal = historyPrincipal(share.orgId, share.branchId)
          await applyTenantContext(tx as Tx, principal)
          const view = await buildPublicView(tx, share)
          await recordAccess(tx, share.id)
          return { share, principal, view }
        } catch (error) {
          if (error instanceof ShareNotFound) return null
          throw error
        }
      })

      if (!resolved) return reply.code(404).send(notFoundBody(request.id))

      /* The audit row is written in its own tenant transaction: the lookup
       * transaction has already answered, and the ledger row must survive
       * even if the response is cut off after it. It carries the token hash —
       * identifying the share without handing the plaintext to a log reader —
       * and the request's ip / user agent via `metaOf`. */
      const auditActor: Principal = resolved.principal
      await withTenant(deps.db, auditActor, async (tx) => {
        await writeAudit(tx, {
          actor: auditActor,
          action: 'read',
          entity: 'vehicle_history_share',
          entityId: resolved.share.id,
          after: {
            vehicleId: resolved.share.vehicleId,
            tokenHash: hashShareToken(parsed.data),
            includePrices: resolved.share.includePrices,
            includeGarageIdentity: resolved.share.includeGarageIdentity,
            accessCount: resolved.share.accessCount + 1,
          },
          source: 'api',
          ...metaOf(request),
        })
      })

      return resolved.view
    },
  )
}

/** The one error body this route can produce. No code variant per cause: the
 *  response is identical for an unknown, an expired and a revoked token, so
 *  the only observer who can tell them apart is the owner, on their screen. */
function notFoundBody(requestId: string) {
  return {
    error: {
      code: 'not_found',
      message: 'No such vehicle history link.',
      requestId,
    },
  }
}
