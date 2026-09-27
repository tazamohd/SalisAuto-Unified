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
 */
import { and, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { organizationProfileUpdate } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { organizations } from '../db/schema'
import { withTenant } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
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

    return withTenant(deps.db, principal, async (tx) => {
      const [before] = await tx
        .select()
        .from(organizations)
        .where(and(eq(organizations.id, principal.orgId), isNull(organizations.deletedAt)))
        .limit(1)
      if (!before) throw notFound('Organization')

      const values: Partial<typeof organizations.$inferInsert> = {}
      if (patch.name !== undefined) values.name = patch.name
      if (patch.nameAr !== undefined) values.nameAr = patch.nameAr && patch.nameAr.length > 0 ? patch.nameAr : null
      if (patch.vatNumber !== undefined) values.vatNumber = patch.vatNumber
      if (patch.crNumber !== undefined) values.crNumber = patch.crNumber

      const [after] = await tx
        .update(organizations)
        .set(values)
        .where(eq(organizations.id, before.id))
        .returning()
      if (!after) throw notFound('Organization')

      const pick = (row: typeof before) => ({
        name: row.name,
        nameAr: row.nameAr,
        vatNumber: row.vatNumber,
        crNumber: row.crNumber,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'organization',
        entityId: before.id,
        before: pick(before),
        after: pick(after),
        ...metaOf(request),
      })

      return {
        ...pick(after),
        vatRateBps: deps.env.VAT_RATE_BPS,
        vatRateSource: 'deployment-configuration' as const,
      }
    })
  })
}
