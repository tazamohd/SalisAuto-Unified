/** The workshop's side of a supplier partnership: making a linked supplier
 *  partner one of its vendors of record.
 *
 *    POST   /partner-links/:id/vendor     attach (or create) the vendor record
 *    DELETE /partner-links/:id/vendor     detach it
 *
 *  A tenant route, run under the WORKSHOP's principal and `withTenant`; it has
 *  nothing to do with `withPartner`. The foundation's link says «this partner
 *  and this workshop work together»; the vendor record is what lets the
 *  workshop's existing purchase orders and parts requests, which point at
 *  `suppliers`, reach the partner (0155 derives the partner from it). Gated on
 *  `partnerlinks` `e`, like accepting or revoking a link.
 *
 *  Only an ACTIVE link to a partner of kind `supplier` can be attached.
 *  Detaching stops new orders and requests reaching the partner at once; the
 *  partner keeps nothing it could read, because every one of its policies reads
 *  the live column.
 */
import { and, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { supplierVendorLink } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import { partnerOrganizations, partnerWorkshopLinks, suppliers } from '../../db/schema'
import { withTenant } from '../../db/tenant'
import { notFound, ruleViolated } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import { idOf, parse } from './common'

export function registerSupplierVendorLinkRoutes(app: FastifyInstance, deps: { db: Database }): void {
  const { db } = deps

  async function activeSupplierLink(tx: Parameters<Parameters<typeof withTenant>[2]>[0], orgId: string, linkId: string) {
    const [row] = await tx
      .select({ link: partnerWorkshopLinks, name: partnerOrganizations.name, nameAr: partnerOrganizations.nameAr, kind: partnerOrganizations.kind })
      .from(partnerWorkshopLinks)
      .innerJoin(partnerOrganizations, eq(partnerOrganizations.id, partnerWorkshopLinks.partnerOrgId))
      .where(and(eq(partnerWorkshopLinks.id, linkId), eq(partnerWorkshopLinks.orgId, orgId), isNull(partnerWorkshopLinks.deletedAt)))
      .limit(1)
    if (!row) throw notFound('Link')
    return row
  }

  app.post('/partner-links/:id/vendor', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerlinks', 'e')
    const linkId = idOf(request.params, 'Link')
    const input = parse(supplierVendorLink, request.body)
    const result = await withTenant(db, principal, async (tx) => {
      const { link, name, nameAr, kind } = await activeSupplierLink(tx, principal.orgId, linkId)
      if (kind !== 'supplier') throw ruleViolated('Only a supplier partner can be one of your vendors.', 'kind')
      if (link.status !== 'active') throw ruleViolated('The link must be active first.', 'status')

      const [already] = await tx
        .select({ id: suppliers.id })
        .from(suppliers)
        .where(and(eq(suppliers.orgId, principal.orgId), eq(suppliers.partnerOrgId, link.partnerOrgId), isNull(suppliers.deletedAt)))
        .limit(1)
      if (already) return { supplierId: already.id, created: false }

      if (input.supplierId) {
        const [updated] = await tx
          .update(suppliers)
          .set({ partnerOrgId: link.partnerOrgId, updatedBy: principal.userId })
          .where(and(eq(suppliers.id, input.supplierId), eq(suppliers.orgId, principal.orgId), isNull(suppliers.partnerOrgId), isNull(suppliers.deletedAt)))
          .returning({ id: suppliers.id })
        if (!updated) throw notFound('Supplier')
        await writeAudit(tx, { actor: principal, action: 'assign', entity: 'supplier', entityId: updated.id, after: { partnerOrgId: link.partnerOrgId }, ...metaOf(request) })
        return { supplierId: updated.id, created: false }
      }

      const id = ulid()
      await tx.insert(suppliers).values({
        id,
        orgId: principal.orgId,
        code: `PRT-${link.partnerOrgId.slice(-8)}`,
        name,
        nameAr: nameAr ?? null,
        status: 'active',
        partnerOrgId: link.partnerOrgId,
        createdBy: principal.userId,
      })
      await writeAudit(tx, { actor: principal, action: 'assign', entity: 'supplier', entityId: id, after: { partnerOrgId: link.partnerOrgId }, ...metaOf(request) })
      return { supplierId: id, created: true }
    })
    return reply.code(result.created ? 201 : 200).send(result)
  })

  app.delete('/partner-links/:id/vendor', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerlinks', 'e')
    const linkId = idOf(request.params, 'Link')
    return withTenant(db, principal, async (tx) => {
      const { link } = await activeSupplierLink(tx, principal.orgId, linkId)
      const rows = await tx
        .update(suppliers)
        .set({ partnerOrgId: null, updatedBy: principal.userId })
        .where(and(eq(suppliers.orgId, principal.orgId), eq(suppliers.partnerOrgId, link.partnerOrgId), isNull(suppliers.deletedAt)))
        .returning({ id: suppliers.id })
      for (const r of rows) {
        await writeAudit(tx, { actor: principal, action: 'update', entity: 'supplier', entityId: r.id, ...metaOf(request) })
      }
      return { detached: rows.length }
    })
  })
}
