/** The workshop's side of a partner relationship - a tenant route, run under
 *  the workshop's own principal and `withTenant`, nothing to do with
 *  `withPartner`.
 *
 *    GET  /partner-links                  this workshop's partners and invitations
 *    GET  /partner-directory              active partners it can invite
 *    POST /partner-links                  invite a partner
 *    POST /partner-links/:id/respond      accept / decline a partner's invitation
 *    POST /partner-links/:id/revoke       end a link, or withdraw an invitation
 *
 *  Gated on `partnerlinks` (owner `vcedax`, manager `vce`). The row's tenant
 *  column IS this workshop, so RLS (`p_tenant`) is what confines every query
 *  here to its own links; the directory is the one cross-tenant read
 *  (`p_directory`, active partners: a name, a kind, a city). The other half of
 *  "who may accept" is the `partner_links_guard` trigger (0152): this workshop
 *  can answer only the invitations a PARTNER sent.
 *
 *  Revoking closes the partner's reach at once: the portal tables' `p_partner`
 *  policies read ACTIVE links on every statement.
 */
import { and, asc, desc, eq, ilike, isNotNull, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { ulid } from 'ulid'
import {
  partnerKind,
  partnerLinkInviteByWorkshop,
  partnerLinkRespond,
  type PartnerKind,
  type PartnerLinkStatus,
  ulid as ulidSchema,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { partnerOrganizations, partnerWorkshopLinks, suppliers, users } from '../db/schema'
import { withTenant } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'

export interface WorkshopPartnerRouteDeps {
  db: Database
}

function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
  }
  return parsed.data
}

function idOf(params: unknown): string {
  const parsed = ulidSchema.safeParse((params as { id?: string }).id ?? '')
  if (!parsed.success) throw notFound('Link')
  return parsed.data
}

export function registerWorkshopPartnerRoutes(app: FastifyInstance, deps: WorkshopPartnerRouteDeps): void {
  const { db } = deps

  app.get('/partner-links', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerlinks', 'v')
    return withTenant(db, principal, async (tx) => {
      const rows = await tx
        .select({
          link: partnerWorkshopLinks,
          partnerName: partnerOrganizations.name,
          partnerKind: partnerOrganizations.kind,
        })
        .from(partnerWorkshopLinks)
        .leftJoin(partnerOrganizations, eq(partnerOrganizations.id, partnerWorkshopLinks.partnerOrgId))
        .where(and(eq(partnerWorkshopLinks.orgId, principal.orgId), isNull(partnerWorkshopLinks.deletedAt)))
        .orderBy(desc(partnerWorkshopLinks.createdAt))
      /* The vendor-of-record rows already tied to a partner (0155), so the
       * screen can offer "tie" or "untie" truthfully. One row per partner at
       * most is the route's own rule; RLS keeps this to the workshop's rows. */
      const tied = await tx
        .select({ id: suppliers.id, partnerOrgId: suppliers.partnerOrgId })
        .from(suppliers)
        .where(and(eq(suppliers.orgId, principal.orgId), isNotNull(suppliers.partnerOrgId), isNull(suppliers.deletedAt)))
      const vendorOf = new Map(tied.map((s) => [s.partnerOrgId, s.id]))
      return {
        links: rows.map(({ link, partnerName, partnerKind: kind }) => ({
          id: link.id,
          partnerOrgId: link.partnerOrgId,
          partnerName: partnerName ?? '',
          partnerKind: (kind ?? 'supplier') as PartnerKind,
          workshopOrgId: link.orgId,
          status: link.status as PartnerLinkStatus,
          initiatedBy: link.initiatedBy as 'partner' | 'workshop',
          invitedByName: link.invitedByName,
          respondedAt: link.respondedAt ? link.respondedAt.toISOString() : null,
          createdAt: link.createdAt.toISOString(),
          vendorSupplierId: vendorOf.get(link.partnerOrgId) ?? null,
        })),
      }
    })
  })

  app.get('/partner-directory', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerlinks', 'v')
    const query = parse(z.object({ q: z.string().trim().max(80).optional(), kind: partnerKind.optional() }), request.query)
    return withTenant(db, principal, async (tx) => {
      const like = query.q ? `%${query.q.replace(/[%_\\]/g, '\\$&')}%` : undefined
      const rows = await tx
        .select({
          id: partnerOrganizations.id,
          name: partnerOrganizations.name,
          nameAr: partnerOrganizations.nameAr,
          kind: partnerOrganizations.kind,
          city: partnerOrganizations.city,
        })
        .from(partnerOrganizations)
        .where(
          and(
            eq(partnerOrganizations.status, 'active'),
            isNull(partnerOrganizations.deletedAt),
            query.kind ? eq(partnerOrganizations.kind, query.kind) : undefined,
            like ? ilike(partnerOrganizations.name, like) : undefined,
          ),
        )
        .orderBy(asc(partnerOrganizations.name))
        .limit(25)
      return { partners: rows }
    })
  })

  app.post('/partner-links', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerlinks', 'c')
    const input = parse(partnerLinkInviteByWorkshop, request.body)
    const result = await withTenant(db, principal, async (tx) => {
      const [partner] = await tx
        .select({ id: partnerOrganizations.id })
        .from(partnerOrganizations)
        .where(and(eq(partnerOrganizations.id, input.partnerOrgId), eq(partnerOrganizations.status, 'active'), isNull(partnerOrganizations.deletedAt)))
        .limit(1)
      if (!partner) throw notFound('Partner')
      const [self] = await tx.select({ name: users.name }).from(users).where(eq(users.id, principal.userId)).limit(1)

      const [existing] = await tx
        .select()
        .from(partnerWorkshopLinks)
        .where(and(eq(partnerWorkshopLinks.orgId, principal.orgId), eq(partnerWorkshopLinks.partnerOrgId, partner.id)))
        .limit(1)
      let linkId: string
      if (existing) {
        if (existing.status === 'active') throw conflict('This partner is already linked.')
        if (existing.status === 'pending_partner') throw conflict('An invitation to this partner is already waiting for its reply.')
        if (existing.status === 'pending_workshop') throw conflict('This partner has already invited you. Accept its invitation instead.')
        await tx
          .update(partnerWorkshopLinks)
          .set({ status: 'pending_partner', initiatedBy: 'workshop', invitedByName: self?.name ?? null, respondedAt: null, respondedBy: null, updatedBy: principal.userId })
          .where(eq(partnerWorkshopLinks.id, existing.id))
        linkId = existing.id
      } else {
        linkId = ulid()
        await tx.insert(partnerWorkshopLinks).values({
          id: linkId,
          orgId: principal.orgId,
          partnerOrgId: partner.id,
          status: 'pending_partner',
          initiatedBy: 'workshop',
          invitedByName: self?.name ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
      }
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'partner_workshop_link',
        entityId: linkId,
        after: { event: 'invited_partner', partnerOrgId: partner.id },
        ...metaOf(request),
      })
      return { id: linkId, status: 'pending_partner' as const }
    })
    return reply.code(201).send(result)
  })

  app.post('/partner-links/:id/respond', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerlinks', 'e')
    const id = idOf(request.params)
    const { decision } = parse(partnerLinkRespond, request.body)
    return withTenant(db, principal, async (tx) => {
      const [found] = await tx
        .select()
        .from(partnerWorkshopLinks)
        .where(and(eq(partnerWorkshopLinks.id, id), isNull(partnerWorkshopLinks.deletedAt)))
        .limit(1)
      if (!found) throw notFound('Link')
      if (found.status !== 'pending_workshop') throw ruleViolated('Only an invitation from a partner can be answered here.', 'status')
      const status: PartnerLinkStatus = decision === 'accept' ? 'active' : 'declined'
      await tx
        .update(partnerWorkshopLinks)
        .set({ status, respondedAt: new Date(), respondedBy: principal.userId, updatedBy: principal.userId })
        .where(eq(partnerWorkshopLinks.id, id))
      await writeAudit(tx, { actor: principal, action: decision === 'accept' ? 'approve' : 'decline', entity: 'partner_workshop_link', entityId: id, after: { status }, ...metaOf(request) })
      return { id, status }
    })
  })

  app.post('/partner-links/:id/revoke', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerlinks', 'd')
    const id = idOf(request.params)
    return withTenant(db, principal, async (tx) => {
      const [found] = await tx
        .select()
        .from(partnerWorkshopLinks)
        .where(and(eq(partnerWorkshopLinks.id, id), isNull(partnerWorkshopLinks.deletedAt)))
        .limit(1)
      if (!found) throw notFound('Link')
      if (!['active', 'pending_partner', 'pending_workshop'].includes(found.status)) {
        throw ruleViolated('This link is already closed.', 'status')
      }
      await tx.update(partnerWorkshopLinks).set({ status: 'revoked', updatedBy: principal.userId }).where(eq(partnerWorkshopLinks.id, id))
      await writeAudit(tx, { actor: principal, action: 'cancel', entity: 'partner_workshop_link', entityId: id, before: { status: found.status }, after: { status: 'revoked' }, ...metaOf(request) })
      return { id, status: 'revoked' as const }
    })
  })
}
