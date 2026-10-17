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
 *  "off". This is a read of state, not a gate: hiding a sidebar entry does not
 *  stop a request, and the routes behind a feature still decide for themselves. */
import { and, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { featureFlags } from '../db/schema'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import type { Database } from '../db/client'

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
