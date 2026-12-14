/** The organization profile write (BLK-013 wave 2, pack AH).
 *
 *  - `PATCH /organization` — the organization's own name and registration
 *    numbers. `routes/organization.ts` is read-only on purpose and says the
 *    write "belongs to whatever owns organization administration"; this is
 *    that. Gated on `admin:e` — tenant administration, owner (and the platform
 *    administrator on its own organization) — not on `settings`, which a
 *    branch-scoped manager can edit: the VAT number is stamped on every
 *    invoice every branch issues, so a branch must not be able to change it.
 *    The VAT and CR numbers are checked against the same formats the invoice
 *    schema uses. The VAT *rate* stays deployment configuration and is not
 *    writable here or anywhere.
 *
 *  The rules live in `modules/organization/organization.service.ts` and the
 *  queries in `organization.repository.ts`; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { organizationProfileUpdate } from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import * as organization from '../modules/organization/organization.service'
import { requirePermission } from '../security/permissions'
import type { Env } from '../env'

export interface OrgAdminDeps {
  db: Database
  env: Env
}

export function registerOrgAdminRoutes(app: FastifyInstance, deps: OrgAdminDeps): void {
  app.patch('/organization', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'e')
    const parsed = organizationProfileUpdate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid organization profile.', issue?.path.join('.') || undefined)
    }
    const patch = parsed.data

    const profile = await withTenant(deps.db, principal, (tx) =>
      organization.updateProfile(tx, principal, patch, metaOf(request)),
    )
    return {
      ...profile,
      vatRateBps: deps.env.VAT_RATE_BPS,
      vatRateSource: 'deployment-configuration' as const,
    }
  })
}
