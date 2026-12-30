/** The fleet portal's rules: the manager's overview and budget, their decision
 *  on an estimate, and the staff's portal settings for a fleet.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns what the route sends. Queries live in
 *  `fleet-portal.repository.ts`. Who may call what — the customer persona for
 *  the manager, `customers:v` / `customers:e` for staff — is checked in the
 *  route; the "why" of the whole feature is at the top of `routes/fleet-portal.ts`.
 */
import { ulid } from 'ulid'
import {
  fleetBudgetOf,
  type FleetPortalAwaitingEstimate,
  type FleetPortalBudget,
  type FleetPortalDecisionBody,
  type FleetPortalDecisionKind,
  type FleetPortalDecisionResult,
  type FleetPortalOverview,
  type FleetPortalSettingsRow,
  type FleetPortalSettingsUpdate,
  type FleetPortalWorkshopVehicle,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import * as repo from './fleet-portal.repository'
import type { DecisionRow, FleetRow } from './fleet-portal.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const FINAL: readonly FleetPortalDecisionKind[] = ['approved', 'declined']

/** The manager's fleet, by RLS: `app_fleet()` is the one fleet they hold, and
 *  `fleets.r_self` lets them read exactly that row. Anyone else — a plain
 *  customer, a driver, a manager whose fleet row is gone — is refused. */
async function ownFleet(tx: Tx): Promise<FleetRow> {
  const row = await repo.findOwnFleet(tx)
  if (!row) throw forbidden({
    en: 'This account is not a fleet portal manager.',
    ar: 'هذا الحساب ليس حساب مدير أسطول.',
  })
  return row
}

function asNumber(value: unknown): number {
  return value == null ? 0 : Number(value)
}

/** Halalas end to end: `spent` is what the shop approved this month for the
 *  fleet's customers, `pending` is what the fleet approved that the shop has
 *  not, and `remaining = budget - spent - pending` is signed. */
async function budgetFor(tx: Tx, fleet: FleetRow): Promise<FleetPortalBudget> {
  const spent = await repo.sumSpentThisMonth(tx, fleet.id)
  const pending = await repo.sumPendingThisMonth(tx, fleet.id)
  return fleetBudgetOf(fleet.monthlyBudgetHalalas, asNumber(spent), asNumber(pending))
}

/** Is this total above the fleet's auto-approval limit? No limit configured
 *  means nothing is auto-approved, so everything is. */
export function overAutoApprovalLimit(totalHalalas: number, limit: number | null): boolean {
  return limit === null || totalHalalas > limit
}

/* ───────────────────────────────────────────────────────────── manager */

export async function overview(tx: Tx): Promise<FleetPortalOverview> {
  const fleet = await ownFleet(tx)

  const sent = await repo.listSentEstimates(tx, fleet.id)
  const candidates = sent.filter((e) => overAutoApprovalLimit(e.totalHalalas, fleet.autoApprovalLimitHalalas))
  const ids = candidates.map((e) => e.id)

  const decisions = ids.length ? await repo.listDecisionKinds(tx, fleet.id, ids) : []
  const decided = new Set(decisions.filter((d) => FINAL.includes(d.decision as FleetPortalDecisionKind)).map((d) => d.estimateId))
  const questions = new Map<string, number>()
  for (const d of decisions) {
    if (d.decision === 'question') questions.set(d.estimateId, (questions.get(d.estimateId) ?? 0) + 1)
  }

  const open = candidates.filter((e) => !decided.has(e.id))
  const lines = open.length ? await repo.listEstimateLines(tx, open.map((e) => e.id)) : []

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

  const jobs = await repo.listLiveJobs(tx, fleet.id)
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

/** The final decision already on this estimate, if any. */
function finalDecisionOf(tx: Tx, estimateId: string): Promise<DecisionRow | undefined> {
  return repo.findDecisionOfKinds(tx, estimateId, FINAL)
}

/** The fleet's side of an estimate. It is recorded in
 *  `fleet_estimate_decisions` and never moves `estimates.status`. Repeating
 *  the same final decision is a replay (`replayed: true`, nothing written);
 *  the opposite one is a 409. */
export async function decide(
  tx: Tx,
  principal: Principal,
  estimateId: string,
  body: FleetPortalDecisionBody,
  meta: AuditMeta = {},
): Promise<FleetPortalDecisionResult> {
  const fleet = await ownFleet(tx)
  const estimate = await repo.findFleetEstimate(tx, fleet.id, estimateId)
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

  const row = await repo.insertDecisionIfAbsent(tx, {
    id: ulid(),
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

/* ─────────────────────────────────────────────────────────────── staff */

export async function settingsOf(tx: Tx, fleetId: string): Promise<FleetPortalSettingsRow> {
  const fleet = await repo.findFleetSettings(tx, fleetId)
  if (!fleet) throw notFound('Fleet')
  const managers = await repo.listManagerIds(tx, fleet.id)
  return {
    fleetId: fleet.id,
    monthlyBudgetHalalas: fleet.monthlyBudgetHalalas,
    autoApprovalLimitHalalas: fleet.autoApprovalLimitHalalas,
    managerCustomerIds: managers.map((r) => r.id),
  }
}

export async function updateSettings(
  tx: Tx,
  principal: Principal,
  fleetId: string,
  body: FleetPortalSettingsUpdate,
  meta: AuditMeta = {},
): Promise<FleetPortalSettingsRow> {
  const before = await settingsOf(tx, fleetId)

  if (body.managerCustomerIds.length) {
    const members = await repo.listFleetMembersAmong(tx, fleetId, body.managerCustomerIds)
    if (members.length !== new Set(body.managerCustomerIds).size) {
      throw ruleViolated('A portal manager must be a customer of this fleet.', 'managerCustomerIds')
    }
  }

  /* The auto-approval limit is the fleet's own term (C5): only the fleet
   * manager sets it, on `PUT /portal/fleet/settings`. A value sent here is
   * ignored and the stored one kept. */
  await repo.updateFleetLimits(tx, fleetId, {
    monthlyBudgetHalalas: body.monthlyBudgetHalalas,
    updatedBy: principal.userId,
  })
  /* The managers are exactly the ids given: everyone else on the fleet is
   * demoted in the same transaction. */
  await repo.demoteAllManagers(tx, fleetId, principal.userId)
  if (body.managerCustomerIds.length) {
    await repo.promoteManagers(tx, fleetId, body.managerCustomerIds, principal.userId)
  }

  const after = await settingsOf(tx, fleetId)
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'fleet_portal_settings',
    entityId: fleetId,
    before,
    after,
    ...meta,
  })
  return after
}

/** What the fleet has decided. The settings read first is the 404 for a
 *  missing fleet. */
export async function decisions(tx: Tx, fleetId: string): Promise<{ rows: DecisionRow[] }> {
  await settingsOf(tx, fleetId)
  const rows = await repo.listFleetDecisions(tx, fleetId)
  return { rows }
}
