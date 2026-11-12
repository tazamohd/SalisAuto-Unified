/** The workshop's side of the fleet portal — a tenant route, run under the
 *  workshop's own principal and `withTenant`, nothing to do with `withPartner`.
 *
 *    GET  /partner-fleet/accounts                  which customer accounts are tied to which fleets
 *    PUT  /partner-fleet/accounts                  tie one customer account to a linked fleet
 *    GET  /partner-fleet/requests                  service requests fleets have sent this workshop
 *    POST /partner-fleet/requests/:id/respond      accept or decline one
 *    GET  /partner-fleet/approvals                 estimates sent to fleets, and what they decided
 *    POST /partner-fleet/approvals                 send one of this workshop's estimates to a fleet
 *
 *  Why these exist: the fleet portal reads this workshop's invoices, vehicles
 *  and job cards, and its estimates, only through rows the WORKSHOP writes
 *  (`fleet_account_links`, `fleet_estimate_approvals`). A fleet cannot open its
 *  own door. The workshop decides which of its customer accounts is that
 *  fleet, and which estimate goes to it for a decision.
 *
 *  Permissions: tying an account is a link decision (`partnerlinks`, the same
 *  module that links the partner at all); answering a request is too. Sending
 *  an estimate is an estimates act (`estimates` `e`), because that is the
 *  advisor's desk.
 *
 *  A fleet's approval does not change the estimate. The workshop's own
 *  approval (the customer's OTP signature, segregation of duties) is a
 *  separate step the workshop takes on seeing the fleet's yes. */
import { and, desc, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { fleetAccountLink, fleetEstimateSubmit, fleetRequestRespond, type FleetServiceRequest } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import {
  customers,
  estimates,
  fleetAccountLinks,
  fleetEstimateApprovals,
  fleetServiceRequests,
  fleets,
  partnerOrganizations,
  partnerWorkshopLinks,
  users,
} from '../../db/schema'
import { withTenant } from '../../db/tenant'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import { idOf, parse } from './shared'

export interface FleetWorkshopDeps {
  db: Database
}

export function registerFleetWorkshopRoutes(app: FastifyInstance, deps: FleetWorkshopDeps): void {
  const { db } = deps

  app.get('/partner-fleet/accounts', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerlinks', 'v')
    return withTenant(db, principal, async (tx) => {
      const rows = await tx
        .select({
          id: fleetAccountLinks.id,
          partnerOrgId: fleetAccountLinks.partnerOrgId,
          partnerName: partnerOrganizations.name,
          fleetId: fleetAccountLinks.fleetId,
          fleetName: fleets.name,
          customerId: fleetAccountLinks.customerId,
          customerName: customers.name,
        })
        .from(fleetAccountLinks)
        .leftJoin(partnerOrganizations, eq(partnerOrganizations.id, fleetAccountLinks.partnerOrgId))
        .leftJoin(fleets, and(eq(fleets.orgId, fleetAccountLinks.orgId), eq(fleets.id, fleetAccountLinks.fleetId)))
        .leftJoin(customers, and(eq(customers.orgId, fleetAccountLinks.orgId), eq(customers.id, fleetAccountLinks.customerId)))
        .where(and(eq(fleetAccountLinks.orgId, principal.orgId), isNull(fleetAccountLinks.deletedAt)))
      return { accounts: rows.map((r) => ({ ...r, partnerName: r.partnerName ?? '', fleetName: r.fleetName ?? '', customerName: r.customerName ?? '' })) }
    })
  })

  app.put('/partner-fleet/accounts', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerlinks', 'e')
    const input = parse(fleetAccountLink, request.body)
    return withTenant(db, principal, async (tx) => {
      /* The partner must be a fleet this workshop is ACTIVELY linked to. */
      const [link] = await tx
        .select({ id: partnerWorkshopLinks.id, kind: partnerOrganizations.kind })
        .from(partnerWorkshopLinks)
        .innerJoin(partnerOrganizations, eq(partnerOrganizations.id, partnerWorkshopLinks.partnerOrgId))
        .where(
          and(
            eq(partnerWorkshopLinks.orgId, principal.orgId),
            eq(partnerWorkshopLinks.partnerOrgId, input.partnerOrgId),
            eq(partnerWorkshopLinks.status, 'active'),
            isNull(partnerWorkshopLinks.deletedAt),
          ),
        )
        .limit(1)
      if (!link) throw notFound('Partner')
      if (link.kind !== 'fleet') throw ruleViolated('Only a fleet partner can be tied to a customer account.', 'partnerOrgId')

      const [fleet] = await tx.select({ id: fleets.id }).from(fleets).where(and(eq(fleets.id, input.fleetId), isNull(fleets.deletedAt))).limit(1)
      if (!fleet) throw notFound('Fleet')
      const [customer] = await tx
        .select({ id: customers.id, fleetId: customers.fleetId })
        .from(customers)
        .where(and(eq(customers.id, input.customerId), isNull(customers.deletedAt)))
        .limit(1)
      if (!customer) throw notFound('Customer')
      if (customer.fleetId !== input.fleetId) {
        throw ruleViolated('That customer does not belong to that fleet account.', 'customerId')
      }

      const [existing] = await tx
        .select()
        .from(fleetAccountLinks)
        .where(and(eq(fleetAccountLinks.orgId, principal.orgId), eq(fleetAccountLinks.partnerOrgId, input.partnerOrgId), isNull(fleetAccountLinks.deletedAt)))
        .limit(1)
      let id: string
      if (existing) {
        id = existing.id
        await tx
          .update(fleetAccountLinks)
          .set({ fleetId: input.fleetId, customerId: input.customerId, updatedBy: principal.userId })
          .where(eq(fleetAccountLinks.id, id))
      } else {
        id = ulid()
        await tx.insert(fleetAccountLinks).values({
          id,
          orgId: principal.orgId,
          partnerOrgId: input.partnerOrgId,
          fleetId: input.fleetId,
          customerId: input.customerId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
      }
      await writeAudit(tx, {
        actor: principal,
        action: existing ? 'update' : 'create',
        entity: 'fleet_account_link',
        entityId: id,
        before: existing ? { fleetId: existing.fleetId, customerId: existing.customerId } : undefined,
        after: input,
        ...metaOf(request),
      })
      return { id, ...input }
    })
  })

  /* ------------------------------------------------------------- requests */

  app.get('/partner-fleet/requests', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerlinks', 'v')
    return withTenant(db, principal, async (tx) => {
      const rows = await tx
        .select({ r: fleetServiceRequests, partnerName: partnerOrganizations.name })
        .from(fleetServiceRequests)
        .leftJoin(partnerOrganizations, eq(partnerOrganizations.id, fleetServiceRequests.fleetPartnerId))
        .where(and(eq(fleetServiceRequests.orgId, principal.orgId), isNull(fleetServiceRequests.deletedAt)))
        .orderBy(desc(fleetServiceRequests.createdAt))
        .limit(100)
      const requests: FleetServiceRequest[] = rows.map(({ r, partnerName }) => ({
        id: r.id,
        code: r.code,
        workshopOrgId: r.orgId,
        workshopName: '',
        partnerOrgId: r.fleetPartnerId,
        partnerName: partnerName ?? '',
        serviceKind: r.serviceKind as FleetServiceRequest['serviceKind'],
        logistics: r.logistics as FleetServiceRequest['logistics'],
        vehicles: r.vehicles,
        preferredAt: r.preferredAt ? r.preferredAt.toISOString() : null,
        notes: r.notes,
        budgetHalalas: r.budgetHalalas,
        requesterName: r.requesterName,
        status: r.status as FleetServiceRequest['status'],
        responseNote: r.responseNote,
        respondedAt: r.respondedAt ? r.respondedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
      }))
      return { requests }
    })
  })

  app.post('/partner-fleet/requests/:id/respond', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerlinks', 'e')
    const id = idOf(request.params, 'Request')
    const input = parse(fleetRequestRespond, request.body)
    return withTenant(db, principal, async (tx) => {
      const [found] = await tx
        .select()
        .from(fleetServiceRequests)
        .where(and(eq(fleetServiceRequests.id, id), eq(fleetServiceRequests.orgId, principal.orgId), isNull(fleetServiceRequests.deletedAt)))
        .limit(1)
      if (!found) throw notFound('Request')
      if (found.status !== 'submitted') throw conflict('This request has already been answered or withdrawn.')
      const status = input.decision === 'accept' ? 'accepted' : 'declined'
      const done = await tx
        .update(fleetServiceRequests)
        .set({
          status,
          responseNote: input.note ?? null,
          respondedAt: new Date(),
          respondedBy: principal.userId,
          updatedBy: principal.userId,
        })
        .where(and(eq(fleetServiceRequests.id, id), eq(fleetServiceRequests.status, 'submitted')))
        .returning({ id: fleetServiceRequests.id })
      if (done.length === 0) throw conflict('This request has already been answered or withdrawn.')
      await writeAudit(tx, {
        actor: principal,
        action: input.decision === 'accept' ? 'approve' : 'decline',
        entity: 'fleet_service_request',
        entityId: id,
        before: { status: 'submitted' },
        after: { status },
        reason: input.note ?? null,
        ...metaOf(request),
      })
      return { id, status }
    })
  })

  /* ------------------------------------------------------------ approvals */

  app.get('/partner-fleet/approvals', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'v')
    return withTenant(db, principal, async (tx) => {
      const rows = await tx
        .select({
          id: fleetEstimateApprovals.id,
          estimateId: fleetEstimateApprovals.estimateId,
          estimateCode: estimates.code,
          partnerOrgId: fleetEstimateApprovals.fleetPartnerId,
          partnerName: partnerOrganizations.name,
          totalHalalas: fleetEstimateApprovals.totalHalalas,
          status: fleetEstimateApprovals.status,
          decidedAt: fleetEstimateApprovals.decidedAt,
          decidedByName: fleetEstimateApprovals.decidedByName,
          decisionNote: fleetEstimateApprovals.decisionNote,
        })
        .from(fleetEstimateApprovals)
        .innerJoin(estimates, and(eq(estimates.orgId, fleetEstimateApprovals.orgId), eq(estimates.id, fleetEstimateApprovals.estimateId)))
        .leftJoin(partnerOrganizations, eq(partnerOrganizations.id, fleetEstimateApprovals.fleetPartnerId))
        .where(and(eq(fleetEstimateApprovals.orgId, principal.orgId), isNull(fleetEstimateApprovals.deletedAt)))
        .orderBy(desc(fleetEstimateApprovals.createdAt))
        .limit(100)
      return {
        approvals: rows.map((r) => ({
          ...r,
          partnerName: r.partnerName ?? '',
          decidedAt: r.decidedAt ? r.decidedAt.toISOString() : null,
        })),
      }
    })
  })

  app.post('/partner-fleet/approvals', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'e')
    const input = parse(fleetEstimateSubmit, request.body)
    return withTenant(db, principal, async (tx) => {
      const [account] = await tx
        .select()
        .from(fleetAccountLinks)
        .where(and(eq(fleetAccountLinks.orgId, principal.orgId), eq(fleetAccountLinks.partnerOrgId, input.partnerOrgId), isNull(fleetAccountLinks.deletedAt)))
        .limit(1)
      if (!account) throw ruleViolated('Tie a customer account to this fleet before sending it an estimate.', 'partnerOrgId')
      /* The link must still be active: an ended link opens nothing, and sending
       * work into it would leave the estimate invisible to its own recipient. */
      const [link] = await tx
        .select({ id: partnerWorkshopLinks.id })
        .from(partnerWorkshopLinks)
        .where(
          and(
            eq(partnerWorkshopLinks.orgId, principal.orgId),
            eq(partnerWorkshopLinks.partnerOrgId, input.partnerOrgId),
            eq(partnerWorkshopLinks.status, 'active'),
            isNull(partnerWorkshopLinks.deletedAt),
          ),
        )
        .limit(1)
      if (!link) throw ruleViolated('This fleet is no longer linked to your workshop.', 'partnerOrgId')

      const [estimate] = await tx
        .select()
        .from(estimates)
        .where(and(eq(estimates.id, input.estimateId), isNull(estimates.deletedAt)))
        .limit(1)
      if (!estimate) throw notFound('Estimate')
      if (estimate.customerId !== account.customerId) {
        throw ruleViolated("That estimate is not for this fleet's customer account.", 'estimateId')
      }
      if (estimate.status !== 'sent') {
        throw ruleViolated('Only an estimate that has been sent to the customer can go to the fleet for approval.', 'estimateId')
      }
      const [self] = await tx.select({ name: users.name }).from(users).where(eq(users.id, principal.userId)).limit(1)
      const id = ulid()
      await tx.insert(fleetEstimateApprovals).values({
        id,
        orgId: principal.orgId,
        fleetPartnerId: input.partnerOrgId,
        estimateId: estimate.id,
        totalHalalas: estimate.totalHalalas,
        submittedByName: self?.name ?? principal.name ?? null,
        note: input.note ?? null,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'fleet_estimate_approval',
        entityId: id,
        after: { estimateId: estimate.id, partnerOrgId: input.partnerOrgId, totalHalalas: estimate.totalHalalas },
        ...metaOf(request),
      })
      reply.code(201)
      return { id, estimateId: estimate.id, totalHalalas: estimate.totalHalalas, status: 'pending' as const }
    })
  })
}
