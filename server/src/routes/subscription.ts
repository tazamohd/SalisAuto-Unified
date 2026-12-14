/** `GET /subscription` / `POST /subscription/requests` — the organization's
 *  current plan and its own upgrade/downgrade request history (BLK-013).
 *
 *  `Subscription.tsx` used to render a fabricated plan name, a fabricated
 *  billing amount and fabricated usage stats ("8 / 15 Users", "4.2 / 20 GB
 *  Storage") — disclosed as "simulated demo data" but rendered either way
 *  (BLK-004). Once nothing in the repository backed any of it, the screen was
 *  converted to an honest gap state naming the one collection that could:
 *  `subscription_requests`, a complete review workflow
 *  (`from_plan`/`to_plan`/`direction`/`status`/`reviewed_by`/`reviewed_at`/
 *  `effective_at`), tenant-scoped by RLS (`drizzle/0001_rls.sql`), with zero
 *  routes reading or writing it before this.
 *
 *  **What this does and does not serve.** `GET /subscription` returns
 *  exactly what is real: `organizations.plan`, the string the org is actually
 *  on; that plan's English and Arabic names from the `saas_plans` catalogue
 *  (0088) when it lists the code, null when it does not; and this org's own
 *  `subscription_requests` rows. The catalogue's prices and limits are not
 *  served here — they are NULL (unknown) in the seed, and the old fabricated
 *  numbers are replaced with nothing, not with a differently shaped
 *  fabrication.
 *
 *  **Reviewing a request — approving or rejecting it — is deliberately not
 *  here.** `reviewed_by`/`reviewed_at` exist for that, but a plan decision is
 *  not one a tenant makes about itself; it belongs on the platform side this
 *  table's own RLS policy already carves out (`app_scope() = 'platform'`).
 *  That review is `POST /platform/subscription-requests/:id/review` in
 *  `routes/platform.ts` (BLK-013 wave 2, pack AH), behind the Super Admin
 *  screen and the platform scope. This stays scoped to what the tenant-facing
 *  `/subscription` screen needs: read its plan and its request history, file
 *  a new request.
 *
 *  Gated on `settings`, the module the registry already assigns this screen
 *  (`owner:vcedax`, `manager:ve`, `superadmin:vcedax`) — a manager may view
 *  but not file a request, per the matrix as written.
 *
 *  The rules live in `modules/subscription/subscription.service.ts` and the
 *  queries in its repository; this file parses, checks the grant and presents.
 */
import type { FastifyInstance } from 'fastify'
import { subscriptionRequestCreate } from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as subscription from '../modules/subscription/subscription.service'

const MODULE = 'settings'

export interface SubscriptionDeps {
  db: Database
}

function presentRequest(row: subscription.SubscriptionRequestRow) {
  return {
    id: row.id,
    fromPlan: row.fromPlan,
    toPlan: row.toPlan,
    direction: row.direction,
    reason: row.reason,
    status: row.status,
    reviewedAt: row.reviewedAt ? new Date(row.reviewedAt).toISOString() : null,
    effectiveAt: row.effectiveAt ? new Date(row.effectiveAt).toISOString() : null,
    createdAt: new Date(row.createdAt).toISOString(),
  }
}

export function registerSubscriptionRoutes(app: FastifyInstance, deps: SubscriptionDeps): void {
  app.get('/subscription', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const { requests, ...current } = await subscription.readOrgSubscription(tx, principal)
      return { ...current, requests: requests.map(presentRequest) }
    })
  })

  app.post('/subscription/requests', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const parsed = subscriptionRequestCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid subscription request.', issue?.path.join('.'))
    }
    const input = parsed.data

    const created = await withTenant(deps.db, principal, async (tx) =>
      presentRequest(await subscription.fileSubscriptionRequest(tx, principal, input, metaOf(request))),
    )

    reply.code(201)
    return created
  })
}
