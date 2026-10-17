/** The signed-in organization's feature toggles — `feature_flags` (drizzle/0089).
 *
 *    GET /feature-flags    { flags: { [featureKey]: boolean } }
 *
 *  Any signed-in principal may read it: a service advisor confined to one
 *  branch still has to know whether the barcode scanner exists, and the table's
 *  own `r_branch` policy (which admits a null branch) is what makes that true.
 *  A customer-portal principal or a supplier reads an empty map, because RLS
 *  returns them no rows — not because this handler special-cases them.
 *
 *  Only keys that have a row appear. An absent key means *not configured*, and
 *  the client leaves the feature as it already behaves; it is never read as
 *  "off". The read is the client's view; the refusal is `registerFeatureGate`
 *  below, which stops requests to a feature that is switched off. */
import { and, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { featureFlags } from '../db/schema'
import { systemPrincipal, withTenant } from '../db/tenant'
import { forbidden } from '../http/errors'
import { principalOf } from '../http/context'
import type { Database } from '../db/client'

/** API path prefixes that belong to a switchable feature, mirrored on the
 *  client as `SCREEN_FEATURE` in `app/src/data/rbac.ts`. A prefix matches the
 *  path itself and anything beneath it, not a longer sibling. */
export const FEATURE_ROUTES: readonly { prefix: string; feature: string }[] = [
  { prefix: '/ai/assistant', feature: 'aiChatbot' },
  { prefix: '/parts-network', feature: 'partsMarketplace' },
  { prefix: '/portal/customer', feature: 'customerPortal' },
]

/** The feature a request path belongs to, or null. `path` is relative to the
 *  API prefix and carries no query string. */
export function featureForPath(path: string): string | null {
  const hit = FEATURE_ROUTES.find((r) => path === r.prefix || path.startsWith(`${r.prefix}/`))
  return hit?.feature ?? null
}

/** Refuses requests to a feature the organization has switched off.
 *
 *  Register this **before** the routes it covers: a Fastify hook only applies
 *  to routes added to the scope after it. Only a stored `false` refuses; no
 *  row means *not configured* and the request goes through untouched, which is
 *  also what happens to a public route that carries no principal.
 *
 *  The flag is read under the organization's own context rather than the
 *  caller's. `feature_flags` is not readable by a customer-portal principal or
 *  a supplier (RLS returns them nothing), and reading as the caller would make
 *  the customer portal's gate silently fail open for the one audience it
 *  exists for. The organization id comes from the verified principal, never
 *  from the request. */
export function registerFeatureGate(app: FastifyInstance, deps: { db: Database }, apiPrefix: string): void {
  app.addHook('preHandler', async (request) => {
    const principal = request.principal
    if (!principal) return
    const path = (request.url.split('?')[0] ?? '').replace(apiPrefix, '')
    const feature = featureForPath(path)
    if (!feature) return

    const reader = systemPrincipal(principal.orgId, principal.userId)
    const [row] = await withTenant(deps.db, reader, (tx) =>
      tx
        .select({ enabled: featureFlags.enabled })
        .from(featureFlags)
        .where(
          and(
            eq(featureFlags.orgId, principal.orgId),
            eq(featureFlags.featureKey, feature),
            isNull(featureFlags.deletedAt),
          ),
        )
        .limit(1),
    )
    if (row && row.enabled === false) {
      throw forbidden('This feature is not enabled for your organization.')
    }
  })
}

export function registerFeatureFlagRoutes(app: FastifyInstance, deps: { db: Database }): void {
  app.get('/feature-flags', async (request) => {
    const principal = principalOf(request)
    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx
        .select({ featureKey: featureFlags.featureKey, enabled: featureFlags.enabled })
        .from(featureFlags)
        .where(and(eq(featureFlags.orgId, principal.orgId), isNull(featureFlags.deletedAt)))
      return { flags: Object.fromEntries(rows.map((r) => [r.featureKey, r.enabled])) }
    })
  })
}
