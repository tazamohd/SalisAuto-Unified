/** The fleet's dealings with its workshops (module `partnerfleet`).
 *
 *    GET  /partner/fleet/overview                      the home board
 *    GET  /partner/fleet/workshops                     linked workshops this fleet can send work to
 *    GET  /partner/fleet/requests                      service requests this fleet raised
 *    POST /partner/fleet/requests                      raise one to a linked workshop
 *    POST /partner/fleet/requests/:id/cancel           withdraw one the workshop has not answered
 *    GET  /partner/fleet/approvals                     estimates sent for this fleet's approval
 *    POST /partner/fleet/approvals/:id/decision        approve or decline one
 *    GET  /partner/fleet/billing                       invoices, statements, contracts, cost centres
 *    POST /partner/fleet/billing/invoices/:id/pay-online  refused: no payment provider (503)
 *
 *  Everything here reads or writes WORKSHOP-owned rows, so it is RLS that
 *  decides what exists for this partner: a workshop that is not actively linked
 *  is invisible (404, never 403), and a second fleet linked to the same
 *  workshop sees none of this fleet's rows (`fleet_partner_id`, and the
 *  `fleet_account_links` predicate on the workshop's own tables, 0160-0164).
 *  The `WHERE` clauses below are for the planner and for clarity; none of them
 *  is the control.
 *
 *  Money is halalas. The approval limit is the member's OWN
 *  (`mayApproveHalalas`), compared with the total the workshop sent, which the
 *  database holds fixed (`fleet_approvals_guard`). */
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  fleetApprovalDecision,
  partnerCan,
  fleetServiceRequestCreate,
  type FleetApproval,
  type FleetAttention,
  type FleetBilling,
  type FleetContract,
  type FleetCostCenter,
  type FleetInvoice,
  type FleetOverview,
  type FleetServiceRequest,
  type FleetStatement,
  type FleetWorkshop,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import {
  estimateLines,
  estimates,
  fleetAccountLinks,
  fleetEstimateApprovals,
  fleetServiceRequests,
  fleetVehicles,
  fleets,
  invoices,
  organizations,
  partnerWorkshopLinks,
  users,
  vehicles,
} from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import { GovAccessNotConfigured } from '../../gov/ports/document-verifier'
import { onlinePaymentProvider } from '../../gov/ports/online-payment'
import { conflict, externalDependencyUnavailable, forbidden, notFound, ruleViolated } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import { mayApproveHalalas, requirePartnerGrant, requirePartnerKind, withPartner, type PartnerContext } from '..'
import { loadSettings, loadVehicles } from './read'
import { idOf, isConfined, monthStartUtc, parse, plateKey, vehicleScopeOf } from './shared'

export interface FleetWorkDeps {
  db: Database
}

/** The request limit is the requester's equivalent of the approval limit:
 *  `null` pre-authorises nothing, except for the account owner. */
function mayRequestHalalas(ctx: PartnerContext, amountHalalas: number): boolean {
  if (ctx.role === 'partner_owner') return true
  return ctx.requestLimitHalalas !== null && amountHalalas <= ctx.requestLimitHalalas
}

async function memberName(tx: Tx, principal: Principal, ctx: PartnerContext): Promise<string> {
  const [row] = await tx.select({ name: users.name }).from(users).where(eq(users.id, principal.userId)).limit(1)
  return row?.name ?? principal.name ?? ctx.partnerName
}

/** The workshops with an ACTIVE link to this partner, and the contract the
 *  workshop has tied to this fleet's account, when it has. */
async function linkedWorkshops(tx: Tx, ctx: PartnerContext) {
  const rows = await tx
    .select({
      workshopOrgId: partnerWorkshopLinks.orgId,
      name: organizations.name,
      accountId: fleetAccountLinks.id,
      fleetName: fleets.name,
      contractType: fleets.contractType,
      contractStatus: fleets.contractStatus,
      contractStartDate: fleets.contractStartDate,
      contractEndDate: fleets.contractEndDate,
      contractValueHalalas: fleets.contractValueHalalas,
      customerId: fleetAccountLinks.customerId,
    })
    .from(partnerWorkshopLinks)
    .leftJoin(organizations, eq(organizations.id, partnerWorkshopLinks.orgId))
    .leftJoin(
      fleetAccountLinks,
      and(
        eq(fleetAccountLinks.orgId, partnerWorkshopLinks.orgId),
        eq(fleetAccountLinks.partnerOrgId, partnerWorkshopLinks.partnerOrgId),
        isNull(fleetAccountLinks.deletedAt),
      ),
    )
    .leftJoin(fleets, and(eq(fleets.orgId, fleetAccountLinks.orgId), eq(fleets.id, fleetAccountLinks.fleetId)))
    .where(
      and(
        eq(partnerWorkshopLinks.partnerOrgId, ctx.partnerOrgId),
        eq(partnerWorkshopLinks.status, 'active'),
        isNull(partnerWorkshopLinks.deletedAt),
      ),
    )
    .orderBy(organizations.name)
  return rows.map((r) => ({ ...r, name: r.name ?? '' }))
}

function presentRequest(
  row: typeof fleetServiceRequests.$inferSelect,
  workshopName: string,
  partnerName: string,
): FleetServiceRequest {
  return {
    id: row.id,
    code: row.code,
    workshopOrgId: row.orgId,
    workshopName,
    partnerOrgId: row.fleetPartnerId,
    partnerName,
    serviceKind: row.serviceKind as FleetServiceRequest['serviceKind'],
    logistics: row.logistics as FleetServiceRequest['logistics'],
    vehicles: row.vehicles,
    preferredAt: row.preferredAt ? row.preferredAt.toISOString() : null,
    notes: row.notes,
    budgetHalalas: row.budgetHalalas,
    requesterName: row.requesterName,
    status: row.status as FleetServiceRequest['status'],
    responseNote: row.responseNote,
    respondedAt: row.respondedAt ? row.respondedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  }
}

async function loadApprovals(tx: Tx, ctx: PartnerContext): Promise<FleetApproval[]> {
  const rows = await tx
    .select({
      a: fleetEstimateApprovals,
      code: estimates.code,
      vehicleLabel: estimates.vehicleLabel,
      workshopName: organizations.name,
    })
    .from(fleetEstimateApprovals)
    .innerJoin(estimates, and(eq(estimates.orgId, fleetEstimateApprovals.orgId), eq(estimates.id, fleetEstimateApprovals.estimateId)))
    .leftJoin(organizations, eq(organizations.id, fleetEstimateApprovals.orgId))
    .where(and(isNull(fleetEstimateApprovals.deletedAt), eq(fleetEstimateApprovals.fleetPartnerId, ctx.partnerOrgId)))
    .orderBy(sql`(${fleetEstimateApprovals.status} = 'pending') desc`, desc(fleetEstimateApprovals.createdAt))
    .limit(100)
  const lines = rows.length
    ? await tx
        .select()
        .from(estimateLines)
        .where(and(isNull(estimateLines.deletedAt), inArray(estimateLines.estimateId, rows.map((r) => r.a.estimateId))))
        .orderBy(estimateLines.sort)
    : []
  return rows.map(({ a, code, vehicleLabel, workshopName }) => ({
    id: a.id,
    estimateId: a.estimateId,
    estimateCode: code,
    workshopOrgId: a.orgId,
    workshopName: workshopName ?? '',
    vehicleLabel,
    totalHalalas: a.totalHalalas,
    status: a.status as FleetApproval['status'],
    withinYourLimit: mayApproveHalalas(ctx, a.totalHalalas),
    note: a.note,
    submittedAt: a.createdAt.toISOString(),
    decidedAt: a.decidedAt ? a.decidedAt.toISOString() : null,
    decidedByName: a.decidedByName,
    decisionNote: a.decisionNote,
    lines: lines
      .filter((l) => l.estimateId === a.estimateId)
      .map((l) => ({
        description: l.description,
        descriptionAr: l.descriptionAr,
        kind: l.kind,
        qty: l.qty,
        unitPriceHalalas: l.unitPriceHalalas,
      })),
  }))
}

export function registerFleetWorkRoutes(app: FastifyInstance, deps: FleetWorkDeps): void {
  const { db } = deps

  /* ------------------------------------------------------------ workshops */

  app.get('/partner/fleet/workshops', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'v')
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'v')
      const rows = await linkedWorkshops(tx, ctx)
      const workshops: FleetWorkshop[] = rows.map((r) => ({
        workshopOrgId: r.workshopOrgId,
        name: r.name,
        contracted: r.accountId !== null,
        contractType: r.contractType,
        contractEndDate: r.contractEndDate,
      }))
      return { workshops }
    })
  })

  /* ------------------------------------------------------------- requests */

  app.get('/partner/fleet/requests', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'v')
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'v')
      const rows = await tx
        .select({ r: fleetServiceRequests, workshopName: organizations.name })
        .from(fleetServiceRequests)
        .leftJoin(organizations, eq(organizations.id, fleetServiceRequests.orgId))
        .where(
          and(
            isNull(fleetServiceRequests.deletedAt),
            eq(fleetServiceRequests.fleetPartnerId, ctx.partnerOrgId),
            /* A driver sees the requests they raised, not the fleet's. */
            isConfined(ctx) ? eq(fleetServiceRequests.createdBy, principal.userId) : undefined,
          ),
        )
        .orderBy(desc(fleetServiceRequests.createdAt))
        .limit(100)
      return { requests: rows.map(({ r, workshopName }) => presentRequest(r, workshopName ?? '', ctx.partnerName)) }
    })
  })

  app.post('/partner/fleet/requests', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'c')
    const input = parse(fleetServiceRequestCreate, request.body)
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'c')

      /* The workshop must be one this partner is ACTIVELY linked to. Anything
       * else is simply not there for this partner: 404. */
      const [link] = await tx
        .select({ name: organizations.name })
        .from(partnerWorkshopLinks)
        .leftJoin(organizations, eq(organizations.id, partnerWorkshopLinks.orgId))
        .where(
          and(
            eq(partnerWorkshopLinks.orgId, input.workshopOrgId),
            eq(partnerWorkshopLinks.partnerOrgId, ctx.partnerOrgId),
            eq(partnerWorkshopLinks.status, 'active'),
            isNull(partnerWorkshopLinks.deletedAt),
          ),
        )
        .limit(1)
      if (!link) throw notFound('Workshop')

      if (input.budgetHalalas && !mayRequestHalalas(ctx, input.budgetHalalas)) {
        throw ruleViolated('That budget is above your request limit.', 'budgetHalalas')
      }

      const cars = await tx
        .select()
        .from(fleetVehicles)
        .where(
          and(
            inArray(fleetVehicles.id, input.vehicleIds),
            isNull(fleetVehicles.deletedAt),
            eq(fleetVehicles.status, 'active'),
            vehicleScopeOf(ctx),
          ),
        )
      if (cars.length !== input.vehicleIds.length) throw notFound('Vehicle')

      const id = ulid()
      const code = `FR-${id.slice(-8)}`
      const [row] = await tx
        .insert(fleetServiceRequests)
        .values({
          id,
          orgId: input.workshopOrgId,
          fleetPartnerId: ctx.partnerOrgId,
          code,
          serviceKind: input.serviceKind,
          logistics: input.logistics,
          vehicles: input.vehicleIds.map((vid) => {
            const car = cars.find((c) => c.id === vid)!
            return { fleetVehicleId: car.id, plate: car.plate, vin: car.vin, makeModel: car.makeModel, odometerKm: car.odometerKm }
          }),
          preferredAt: input.preferredAt ? new Date(input.preferredAt) : null,
          notes: input.notes ?? null,
          budgetHalalas: input.budgetHalalas ?? null,
          requesterName: await memberName(tx, principal, ctx),
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'fleet_service_request',
        entityId: id,
        after: { code, workshopOrgId: input.workshopOrgId, vehicles: cars.length, serviceKind: input.serviceKind },
        ...metaOf(request),
      })
      reply.code(201)
      return { request: presentRequest(row!, link.name ?? '', ctx.partnerName) }
    })
  })

  app.post('/partner/fleet/requests/:id/cancel', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'c')
    const id = idOf(request.params, 'Request')
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'c')
      const [found] = await tx
        .select()
        .from(fleetServiceRequests)
        .where(
          and(
            eq(fleetServiceRequests.id, id),
            isNull(fleetServiceRequests.deletedAt),
            eq(fleetServiceRequests.fleetPartnerId, ctx.partnerOrgId),
            isConfined(ctx) ? eq(fleetServiceRequests.createdBy, principal.userId) : undefined,
          ),
        )
        .limit(1)
      if (!found) throw notFound('Request')
      if (found.status !== 'submitted') throw conflict('The workshop has already answered this request.')
      await tx
        .update(fleetServiceRequests)
        .set({ status: 'cancelled', updatedBy: principal.userId })
        .where(and(eq(fleetServiceRequests.id, id), eq(fleetServiceRequests.status, 'submitted')))
      await writeAudit(tx, {
        actor: principal,
        action: 'cancel',
        entity: 'fleet_service_request',
        entityId: id,
        before: { status: 'submitted' },
        after: { status: 'cancelled' },
        ...metaOf(request),
      })
      return { id, status: 'cancelled' as const }
    })
  })

  /* ------------------------------------------------------------ approvals */

  app.get('/partner/fleet/approvals', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'v')
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'v')
      /* The estimates and their prices are not a driver's business. */
      if (isConfined(ctx)) throw forbidden('Estimates are not shown to a member confined to named vehicles.')
      return { approvals: await loadApprovals(tx, ctx) }
    })
  })

  app.post('/partner/fleet/approvals/:id/decision', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'a')
    const id = idOf(request.params, 'Approval')
    const input = parse(fleetApprovalDecision, request.body)
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'a')
      if (isConfined(ctx)) throw forbidden('Estimates are not shown to a member confined to named vehicles.')
      const [found] = await tx
        .select()
        .from(fleetEstimateApprovals)
        .where(
          and(
            eq(fleetEstimateApprovals.id, id),
            isNull(fleetEstimateApprovals.deletedAt),
            eq(fleetEstimateApprovals.fleetPartnerId, ctx.partnerOrgId),
          ),
        )
        .limit(1)
      if (!found) throw notFound('Approval')
      if (found.status !== 'pending') throw conflict('This estimate has already been decided.')
      if (input.decision === 'approve' && !mayApproveHalalas(ctx, found.totalHalalas)) {
        throw ruleViolated('That is above your approval limit. Ask someone with a higher limit.', 'totalHalalas')
      }
      const status = input.decision === 'approve' ? 'approved' : 'declined'
      const decided = await tx
        .update(fleetEstimateApprovals)
        .set({
          status,
          decidedAt: new Date(),
          decidedByMemberId: ctx.memberId,
          decidedByName: await memberName(tx, principal, ctx),
          decisionNote: input.note ?? null,
          updatedBy: principal.userId,
        })
        .where(and(eq(fleetEstimateApprovals.id, id), eq(fleetEstimateApprovals.status, 'pending')))
        .returning({ id: fleetEstimateApprovals.id })
      /* Someone else decided between the read and the write. */
      if (decided.length === 0) throw conflict('This estimate has already been decided.')
      await writeAudit(tx, {
        actor: principal,
        action: input.decision,
        entity: 'fleet_estimate_approval',
        entityId: id,
        before: { status: 'pending' },
        after: { status, totalHalalas: found.totalHalalas },
        reason: input.note ?? null,
        ...metaOf(request),
      })
      const approval = (await loadApprovals(tx, ctx)).find((a) => a.id === id)
      return { approval }
    })
  })

  /* -------------------------------------------------------------- billing */

  const INVOICE_WINDOW = 1000

  async function loadInvoices(tx: Tx): Promise<(FleetInvoice & { customerId: string | null; at: Date })[]> {
    const rows = await tx
      .select({
        i: invoices,
        workshopName: organizations.name,
        plate: vehicles.plate,
      })
      .from(invoices)
      .leftJoin(organizations, eq(organizations.id, invoices.orgId))
      .leftJoin(vehicles, and(eq(vehicles.orgId, invoices.orgId), eq(vehicles.id, invoices.vehicleId)))
      .where(isNull(invoices.deletedAt))
      .orderBy(desc(invoices.createdAt))
      .limit(INVOICE_WINDOW)
    return rows.map(({ i, workshopName, plate }) => ({
      id: i.id,
      code: i.code,
      workshopOrgId: i.orgId,
      workshopName: workshopName ?? '',
      plate,
      status: i.status,
      totalHalalas: i.totalHalalas,
      paidHalalas: i.paidHalalas,
      balanceHalalas: Math.max(0, i.totalHalalas - i.paidHalalas - i.creditAppliedHalalas),
      dueDate: i.dueDate,
      issuedAt: i.issuedAt ? i.issuedAt.toISOString() : null,
      customerId: i.customerId,
      at: i.issuedAt ?? i.createdAt,
    }))
  }

  app.get('/partner/fleet/billing', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'a')
    return withPartner(db, principal, async (tx, ctx): Promise<FleetBilling> => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'a')
      if (isConfined(ctx)) throw forbidden('Invoices are not shown to a member confined to named vehicles.')

      const all = await loadInvoices(tx)
      const workshops = await linkedWorkshops(tx, ctx)

      /* Statements: one per workshop per calendar month (UTC), over the same
       * window as the invoice list. */
      const byKey = new Map<string, FleetStatement & { plates: Set<string> }>()
      for (const inv of all) {
        const month = inv.at.toISOString().slice(0, 7)
        const key = `${inv.workshopOrgId}|${month}`
        const s =
          byKey.get(key) ??
          { workshopOrgId: inv.workshopOrgId, workshopName: inv.workshopName, month, invoices: 0, vehicles: 0, totalHalalas: 0, paidHalalas: 0, balanceHalalas: 0, plates: new Set<string>() }
        s.invoices += 1
        s.totalHalalas += inv.totalHalalas
        s.paidHalalas += inv.paidHalalas
        s.balanceHalalas += inv.balanceHalalas
        if (inv.plate) s.plates.add(plateKey(inv.plate))
        s.vehicles = s.plates.size
        byKey.set(key, s)
      }
      const statements = [...byKey.values()]
        .map(({ plates: _plates, ...s }) => s)
        .sort((a, b) => b.month.localeCompare(a.month) || a.workshopName.localeCompare(b.workshopName))

      const contracts: FleetContract[] = workshops
        .filter((w) => w.accountId !== null && w.fleetName !== null)
        .map((w) => ({
          workshopOrgId: w.workshopOrgId,
          workshopName: w.name,
          fleetName: w.fleetName ?? '',
          contractType: w.contractType,
          contractStatus: w.contractStatus ?? 'active',
          contractStartDate: w.contractStartDate,
          contractEndDate: w.contractEndDate,
          contractValueHalalas: w.contractValueHalalas,
        }))

      /* Cost centres: this month's invoiced total for the cars each centre
       * holds, matched on plate (the workshop's vehicle and the fleet's own
       * record of it are different rows that share a plate). */
      const monthStart = monthStartUtc()
      const cars = await tx
        .select({ plate: fleetVehicles.plate, costCenter: fleetVehicles.costCenter })
        .from(fleetVehicles)
        .where(and(isNull(fleetVehicles.deletedAt), eq(fleetVehicles.status, 'active')))
      const centreOf = new Map(cars.map((c) => [plateKey(c.plate), c.costCenter]))
      const centres = new Map<string | null, FleetCostCenter>()
      for (const c of cars) {
        const row = centres.get(c.costCenter) ?? { costCenter: c.costCenter, vehicles: 0, invoicedHalalas: 0 }
        row.vehicles += 1
        centres.set(c.costCenter, row)
      }
      for (const inv of all) {
        if (inv.at < monthStart || !inv.plate) continue
        const key = plateKey(inv.plate)
        if (!centreOf.has(key)) continue
        centres.get(centreOf.get(key) ?? null)!.invoicedHalalas += inv.totalHalalas
      }

      return {
        invoices: all.slice(0, 200).map(({ customerId: _c, at: _a, ...inv }) => inv),
        statements,
        contracts,
        costCenters: [...centres.values()].sort((a, b) => (a.costCenter ?? '').localeCompare(b.costCenter ?? '')),
      }
    })
  })

  /* Online payment. No provider exists (register row G-16): the port refuses
   * explicitly, and nothing is ever marked paid from here. */
  app.post('/partner/fleet/billing/invoices/:id/pay-online', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'a')
    const id = idOf(request.params, 'Invoice')
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'a')
      const [inv] = (await loadInvoices(tx)).filter((i) => i.id === id)
      if (!inv) throw notFound('Invoice')
      if (inv.balanceHalalas === 0) throw conflict('This invoice has no balance to pay.')
      const [account] = await tx
        .select({ customerId: fleetAccountLinks.customerId })
        .from(fleetAccountLinks)
        .where(and(eq(fleetAccountLinks.orgId, inv.workshopOrgId), isNull(fleetAccountLinks.deletedAt)))
        .limit(1)
      if (!account) throw notFound('Invoice')
      try {
        const session = await onlinePaymentProvider().createCharge({
          invoiceId: inv.id,
          invoiceCode: inv.code,
          customerId: account.customerId,
          amountHalalas: inv.balanceHalalas,
        })
        return { redirectUrl: session.redirectUrl }
      } catch (cause) {
        if (cause instanceof GovAccessNotConfigured) {
          throw externalDependencyUnavailable(cause.messageEn, { en: cause.messageEn, ar: cause.messageAr })
        }
        throw cause
      }
    })
  })

  /* ------------------------------------------------------------- overview */

  app.get('/partner/fleet/overview', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'v')
    return withPartner(db, principal, async (tx, ctx): Promise<FleetOverview> => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'v')
      const confined = isConfined(ctx)
      const mayApprove = !confined && partnerCan(ctx.role, 'partnerfleet', 'a')

      const settings = await loadSettings(tx)
      const cars = await loadVehicles(tx, ctx, settings)
      const links = await linkedWorkshops(tx, ctx)

      const attention: FleetAttention[] = []
      let pendingApprovals: number | null = null
      let spent: number | null = null
      if (mayApprove) {
        const pending = (await loadApprovals(tx, ctx)).filter((a) => a.status === 'pending')
        pendingApprovals = pending.length
        for (const a of pending.slice(0, 4)) {
          attention.push({
            kind: 'approval',
            title: a.vehicleLabel,
            refId: a.id,
            amountHalalas: a.totalHalalas,
            workshopName: a.workshopName,
            km: null,
            days: null,
            document: null,
          })
        }
        const monthStart = monthStartUtc()
        const month = (await loadInvoices(tx)).filter((i) => i.at >= monthStart)
        spent = month.reduce((sum, i) => sum + i.totalHalalas, 0)
      }
      for (const c of cars) {
        if (c.atWorkshop) {
          attention.push({ kind: 'workshop', title: c.plate, refId: c.id, amountHalalas: null, workshopName: c.atWorkshop.workshopName, km: null, days: null, document: null })
        }
      }
      for (const c of cars) {
        for (const d of c.expiringDocuments) {
          attention.push({ kind: 'document', title: c.plate, refId: c.id, amountHalalas: null, workshopName: null, km: null, days: d.daysLeft, document: d.kind })
        }
      }
      for (const c of cars) {
        if (c.serviceDue) {
          attention.push({ kind: 'service', title: c.plate, refId: c.id, amountHalalas: null, workshopName: null, km: c.kmToService, days: null, document: null })
        }
      }

      return {
        vehicles: cars.length,
        inWorkshop: cars.filter((c) => c.atWorkshop).length,
        pendingApprovals,
        serviceDue: cars.filter((c) => c.serviceDue).length,
        documentsExpiring: cars.filter((c) => c.expiringDocuments.length > 0).length,
        linkedWorkshops: links.length,
        monthlyBudgetHalalas: settings.monthlyBudgetHalalas,
        spentThisMonthHalalas: spent,
        attention: attention.slice(0, 8),
      }
    })
  })
}
