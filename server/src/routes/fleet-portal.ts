/** The fleet manager's portal (workshop-flow board `FleetPortal`).
 *
 *    GET  /portal/fleet/overview                   the manager: awaiting, in the workshop, budget
 *    POST /portal/fleet/estimates/:id/decision     the manager: approve | ask | decline
 *    GET  /fleets/:id/portal-settings              staff: budget, limit, managers
 *    PUT  /fleets/:id/portal-settings              staff: set them
 *    GET  /fleets/:id/portal-decisions             staff: what the fleet has decided
 *
 *  **Who a row belongs to is decided by the database.** A fleet manager is a
 *  self-scoped portal customer whose `customers` row is flagged
 *  `fleet_portal_manager`; `applyTenantContext` publishes their fleet as
 *  `app.fleet_id` and `drizzle/0164` widens `r_self` on `fleets`, `customers`,
 *  `estimates`, `job_cards` and `vehicles` to that fleet, nothing more. The
 *  reads below add a fleet predicate too, but only as the planner's hint and a
 *  redundant second lock — never as the boundary.
 *
 *  **A decision is the customer's side of an estimate.** It is recorded in
 *  `fleet_estimate_decisions` and never moves `estimates.status`: the shop
 *  authorises the spend through `POST /estimates/:id/approve`, with its
 *  ceiling and segregation of duties. A fleet saying yes is a fact beside that.
 *
 *  **Replay safety** is the partial unique index of `drizzle/0163`: one final
 *  decision per estimate. Repeating the same final decision answers 200 with
 *  `replayed: true` and writes nothing; the opposite one answers 409.
 *
 *  **Budget** is halalas end to end: `spent` is what the shop approved this
 *  month for the fleet's customers, `pending` is what the fleet approved that
 *  the shop has not, and `remaining = budget - spent - pending` is signed.
 *  "This month" is the Riyadh calendar month (`DEFAULT_ORG_TIMEZONE`); the org
 *  settings row is not readable by a portal login.
 */
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  fleetBudgetOf,
  fleetPortalDecisionBody,
  fleetPortalSettingsUpdate,
  type FleetPortalAwaitingEstimate,
  type FleetPortalBudget,
  type FleetPortalDecisionKind,
  type FleetPortalDecisionResult,
  type FleetPortalOverview,
  type FleetPortalSettingsRow,
  type FleetPortalWorkshopVehicle,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { DEFAULT_ORG_TIMEZONE } from '../db/org-timezone'
import {
  customers,
  estimateLines,
  estimates,
  fleetEstimateDecisions,
  fleets,
  jobCards,
} from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { CUSTOMER, requirePersona } from './portal'

/** A job card whose vehicle is still in the workshop. */
const LIVE_JOB_STATUSES = ['pending', 'in_progress'] as const

const FINAL: readonly FleetPortalDecisionKind[] = ['approved', 'declined']

interface FleetRow {
  id: string
  name: string
  monthlyBudgetHalalas: number | null
  autoApprovalLimitHalalas: number | null
}

/** The manager's fleet, by RLS: `app_fleet()` is the one fleet they hold, and
 *  `fleets.r_self` lets them read exactly that row. Anyone else — a plain
 *  customer, a driver, a manager whose fleet row is gone — is refused. */
async function ownFleet(tx: Tx): Promise<FleetRow> {
  const [row] = await tx
    .select({
      id: fleets.id,
      name: fleets.name,
      monthlyBudgetHalalas: fleets.monthlyBudgetHalalas,
      autoApprovalLimitHalalas: fleets.autoApprovalLimitHalalas,
    })
    .from(fleets)
    .where(and(eq(fleets.id, sql`(select app_fleet())`), isNull(fleets.deletedAt)))
    .limit(1)
  if (!row) throw forbidden('This account is not a fleet portal manager.')
  return row
}

const fleetCustomerIds = (tx: Tx, fleetId: string) =>
  tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.fleetId, fleetId), isNull(customers.deletedAt)))

/** This month's start in the org's calendar, as a timestamptz. */
const monthStart = sql`(date_trunc('month', now() at time zone ${DEFAULT_ORG_TIMEZONE}) at time zone ${DEFAULT_ORG_TIMEZONE})`

function asNumber(value: unknown): number {
  return value == null ? 0 : Number(value)
}

async function budgetFor(tx: Tx, fleet: FleetRow): Promise<FleetPortalBudget> {
  const members = fleetCustomerIds(tx, fleet.id)
  const [spent] = await tx
    .select({ total: sql<string>`coalesce(sum(${estimates.totalHalalas}), 0)` })
    .from(estimates)
    .where(
      and(
        isNull(estimates.deletedAt),
        eq(estimates.status, 'approved'),
        sql`${estimates.approvedAt} >= ${monthStart}`,
        inArray(estimates.customerId, members),
      ),
    )
  const [pending] = await tx
    .select({ total: sql<string>`coalesce(sum(${fleetEstimateDecisions.totalHalalas}), 0)` })
    .from(fleetEstimateDecisions)
    .innerJoin(estimates, eq(estimates.id, fleetEstimateDecisions.estimateId))
    .where(
      and(
        eq(fleetEstimateDecisions.fleetId, fleet.id),
        eq(fleetEstimateDecisions.decision, 'approved'),
        isNull(fleetEstimateDecisions.deletedAt),
        sql`${fleetEstimateDecisions.decidedAt} >= ${monthStart}`,
        sql`${estimates.status} not in ('approved', 'rejected')`,
      ),
    )
  return fleetBudgetOf(fleet.monthlyBudgetHalalas, asNumber(spent?.total), asNumber(pending?.total))
}

/** Is this total above the fleet's auto-approval limit? No limit configured
 *  means nothing is auto-approved, so everything is. */
export function overAutoApprovalLimit(totalHalalas: number, limit: number | null): boolean {
  return limit === null || totalHalalas > limit
}

async function overview(tx: Tx): Promise<FleetPortalOverview> {
  const fleet = await ownFleet(tx)
  const members = fleetCustomerIds(tx, fleet.id)

  const sent = await tx
    .select()
    .from(estimates)
    .where(and(isNull(estimates.deletedAt), eq(estimates.status, 'sent'), inArray(estimates.customerId, members)))
    .orderBy(desc(estimates.createdAt))
  const candidates = sent.filter((e) => overAutoApprovalLimit(e.totalHalalas, fleet.autoApprovalLimitHalalas))
  const ids = candidates.map((e) => e.id)

  const decisions = ids.length
    ? await tx
        .select({ estimateId: fleetEstimateDecisions.estimateId, decision: fleetEstimateDecisions.decision })
        .from(fleetEstimateDecisions)
        .where(and(eq(fleetEstimateDecisions.fleetId, fleet.id), inArray(fleetEstimateDecisions.estimateId, ids)))
    : []
  const decided = new Set(decisions.filter((d) => FINAL.includes(d.decision as FleetPortalDecisionKind)).map((d) => d.estimateId))
  const questions = new Map<string, number>()
  for (const d of decisions) {
    if (d.decision === 'question') questions.set(d.estimateId, (questions.get(d.estimateId) ?? 0) + 1)
  }

  const open = candidates.filter((e) => !decided.has(e.id))
  const lines = open.length
    ? await tx
        .select()
        .from(estimateLines)
        .where(and(inArray(estimateLines.estimateId, open.map((e) => e.id)), isNull(estimateLines.deletedAt)))
        .orderBy(estimateLines.sort)
    : []

  const awaiting: FleetPortalAwaitingEstimate[] = open.map((e) => ({
    estimateId: e.id,
    code: e.code,
    vehicleLabel: e.vehicleLabel,
    customerName: e.customerName,
    totalHalalas: e.totalHalalas,
    overLimitHalalas: e.totalHalalas - (fleet.autoApprovalLimitHalalas ?? 0),
    notes: e.notes ?? null,
    lines: lines
      .filter((l) => l.estimateId === e.id)
      .map((l) => ({
        description: l.description,
        descriptionAr: l.descriptionAr ?? null,
        qty: l.qty,
        unitPriceHalalas: l.unitPriceHalalas,
      })),
    openQuestions: questions.get(e.id) ?? 0,
  }))

  const jobs = await tx
    .select({
      id: jobCards.id,
      vehicleLabel: jobCards.vehicleLabel,
      customerName: jobCards.customerName,
      status: jobCards.status,
    })
    .from(jobCards)
    .where(
      and(
        isNull(jobCards.deletedAt),
        inArray(jobCards.status, [...LIVE_JOB_STATUSES]),
        inArray(jobCards.customerId, members),
      ),
    )
    .orderBy(desc(jobCards.createdAt))
  const inWorkshop: FleetPortalWorkshopVehicle[] = jobs.map((j) => ({
    jobCardId: j.id,
    vehicleLabel: j.vehicleLabel,
    customerName: j.customerName,
    status: j.status,
  }))

  return {
    fleet: { id: fleet.id, name: fleet.name, autoApprovalLimitHalalas: fleet.autoApprovalLimitHalalas },
    budget: await budgetFor(tx, fleet),
    awaiting,
    inWorkshop,
  }
}

async function managerIds(tx: Tx, fleetId: string): Promise<string[]> {
  const rows = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.fleetId, fleetId), eq(customers.fleetPortalManager, true), isNull(customers.deletedAt)))
  return rows.map((r) => r.id)
}

async function settingsOf(tx: Tx, fleetId: string): Promise<FleetPortalSettingsRow> {
  const [fleet] = await tx
    .select({
      id: fleets.id,
      monthlyBudgetHalalas: fleets.monthlyBudgetHalalas,
      autoApprovalLimitHalalas: fleets.autoApprovalLimitHalalas,
    })
    .from(fleets)
    .where(and(eq(fleets.id, fleetId), isNull(fleets.deletedAt)))
    .limit(1)
  if (!fleet) throw notFound('Fleet')
  return {
    fleetId: fleet.id,
    monthlyBudgetHalalas: fleet.monthlyBudgetHalalas,
    autoApprovalLimitHalalas: fleet.autoApprovalLimitHalalas,
    managerCustomerIds: await managerIds(tx, fleet.id),
  }
}

/** The final decision already on this estimate, if any. */
async function finalDecisionOf(tx: Tx, estimateId: string) {
  const [row] = await tx
    .select()
    .from(fleetEstimateDecisions)
    .where(
      and(
        eq(fleetEstimateDecisions.estimateId, estimateId),
        inArray(fleetEstimateDecisions.decision, [...FINAL]),
        isNull(fleetEstimateDecisions.deletedAt),
      ),
    )
    .limit(1)
  return row
}

async function decide(
  tx: Tx,
  principal: Principal,
  estimateId: string,
  body: { decision: 'approve' | 'ask' | 'decline'; note?: string | undefined },
  meta: ReturnType<typeof metaOf>,
): Promise<FleetPortalDecisionResult> {
  const fleet = await ownFleet(tx)
  const [estimate] = await tx
    .select()
    .from(estimates)
    .where(and(eq(estimates.id, estimateId), isNull(estimates.deletedAt), inArray(estimates.customerId, fleetCustomerIds(tx, fleet.id))))
    .limit(1)
  /* Another fleet's, another tenant's, or no such estimate: all the same 404. */
  if (!estimate) throw notFound('Estimate')

  const kind: FleetPortalDecisionKind =
    body.decision === 'approve' ? 'approved' : body.decision === 'decline' ? 'declined' : 'question'

  if (kind !== 'question') {
    const existing = await finalDecisionOf(tx, estimate.id)
    if (existing) {
      if (existing.decision !== kind) throw conflict(`This estimate was already ${existing.decision} by the fleet.`)
      return {
        estimateId: estimate.id,
        decision: kind,
        decidedAt: existing.decidedAt.toISOString(),
        replayed: true,
        overBudget: (await budgetFor(tx, fleet)).overBudget,
      }
    }
  }
  if (estimate.status !== 'sent') {
    throw ruleViolated('Only an estimate the workshop has sent can be decided here.')
  }
  if (!overAutoApprovalLimit(estimate.totalHalalas, fleet.autoApprovalLimitHalalas)) {
    throw ruleViolated("This estimate is within the fleet's auto-approval limit and needs no decision.")
  }

  const id = ulid()
  const inserted = await tx
    .insert(fleetEstimateDecisions)
    .values({
      id,
      orgId: principal.orgId,
      branchId: principal.branchId,
      fleetId: fleet.id,
      estimateId: estimate.id,
      decision: kind,
      note: body.note ?? null,
      totalHalalas: estimate.totalHalalas,
      decidedBy: principal.userId,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .onConflictDoNothing()
    .returning()

  const row = inserted[0]
  if (!row) {
    /* Lost a race to the unique index: whoever won decides what this is. */
    const winner = await finalDecisionOf(tx, estimate.id)
    if (!winner) throw conflict('This estimate changed since you loaded it.')
    if (winner.decision !== kind) throw conflict(`This estimate was already ${winner.decision} by the fleet.`)
    return {
      estimateId: estimate.id,
      decision: kind,
      decidedAt: winner.decidedAt.toISOString(),
      replayed: true,
      overBudget: (await budgetFor(tx, fleet)).overBudget,
    }
  }

  await writeAudit(tx, {
    actor: principal,
    action: kind === 'declined' ? 'reject' : kind === 'approved' ? 'approve' : 'update',
    entity: 'fleet_estimate_decision',
    entityId: row.id,
    after: { estimateId: estimate.id, decision: kind, totalHalalas: estimate.totalHalalas },
    reason: body.note ?? null,
    ...meta,
  })

  return {
    estimateId: estimate.id,
    decision: kind,
    decidedAt: row.decidedAt.toISOString(),
    replayed: false,
    overBudget: kind === 'approved' ? (await budgetFor(tx, fleet)).overBudget : false,
  }
}

export function registerFleetPortalRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/portal/fleet/overview', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    return withTenant(deps.db, principal, (tx) => overview(tx))
  })

  app.post('/portal/fleet/estimates/:id/decision', async (request, reply) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'e')
    const parsed = fleetPortalDecisionBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid decision.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    const result = await withTenant(deps.db, principal, (tx) => decide(tx, principal, id, parsed.data, metaOf(request)))
    reply.code(result.replayed ? 200 : 201)
    return result
  })

  app.get('/fleets/:id/portal-settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => settingsOf(tx, id))
  })

  app.put('/fleets/:id/portal-settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'e')
    const parsed = fleetPortalSettingsUpdate.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid fleet portal settings.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    const body = parsed.data

    return withTenant(deps.db, principal, async (tx) => {
      const before = await settingsOf(tx, id)

      if (body.managerCustomerIds.length) {
        const members = await tx
          .select({ id: customers.id })
          .from(customers)
          .where(
            and(
              eq(customers.fleetId, id),
              isNull(customers.deletedAt),
              inArray(customers.id, body.managerCustomerIds),
            ),
          )
        if (members.length !== new Set(body.managerCustomerIds).size) {
          throw ruleViolated('A portal manager must be a customer of this fleet.', 'managerCustomerIds')
        }
      }

      await tx
        .update(fleets)
        .set({
          /* The auto-approval limit is the fleet's own term (C5): only the
           * fleet manager sets it, on `PUT /portal/fleet/settings`. A value
           * sent here is ignored and the stored one kept. */
          monthlyBudgetHalalas: body.monthlyBudgetHalalas,
          updatedBy: principal.userId,
        })
        .where(eq(fleets.id, id))
      /* The managers are exactly the ids given: everyone else on the fleet is
       * demoted in the same transaction. */
      await tx
        .update(customers)
        .set({ fleetPortalManager: false, updatedBy: principal.userId })
        .where(and(eq(customers.fleetId, id), eq(customers.fleetPortalManager, true)))
      if (body.managerCustomerIds.length) {
        await tx
          .update(customers)
          .set({ fleetPortalManager: true, updatedBy: principal.userId })
          .where(and(eq(customers.fleetId, id), inArray(customers.id, body.managerCustomerIds)))
      }

      const after = await settingsOf(tx, id)
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'fleet_portal_settings',
        entityId: id,
        before,
        after,
        ...metaOf(request),
      })
      return after
    })
  })

  app.get('/fleets/:id/portal-decisions', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      await settingsOf(tx, id)
      const rows = await tx
        .select()
        .from(fleetEstimateDecisions)
        .where(and(eq(fleetEstimateDecisions.fleetId, id), isNull(fleetEstimateDecisions.deletedAt)))
        .orderBy(desc(fleetEstimateDecisions.decidedAt))
      return { rows }
    })
  })
}
