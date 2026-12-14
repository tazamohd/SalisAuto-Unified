/** Fleet portal: every query behind the fleet manager's overview, their
 *  estimate decisions, and the staff's portal settings for a fleet.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. RLS is the boundary on
 *  what a manager can read (`drizzle/0164`); the fleet predicates here are the
 *  planner's hint and a redundant second lock, never the boundary.
 */
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FleetPortalDecisionKind } from '@salis/contract'
import { DEFAULT_ORG_TIMEZONE } from '../../db/org-timezone'
import {
  customers,
  estimateLines,
  estimates,
  fleetEstimateDecisions,
  fleets,
  jobCards,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type EstimateRow = typeof estimates.$inferSelect
export type DecisionRow = typeof fleetEstimateDecisions.$inferSelect

/** A job card whose vehicle is still in the workshop. */
const LIVE_JOB_STATUSES = ['pending', 'in_progress'] as const

export interface FleetRow {
  id: string
  name: string
  monthlyBudgetHalalas: number | null
  autoApprovalLimitHalalas: number | null
}

/** The manager's fleet, by RLS: `app_fleet()` is the one fleet they hold, and
 *  `fleets.r_self` lets them read exactly that row. */
export async function findOwnFleet(tx: Tx): Promise<FleetRow | undefined> {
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
  return row
}

/** The fleet's customers, as a subquery for `inArray`. */
const fleetCustomerIds = (tx: Tx, fleetId: string) =>
  tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.fleetId, fleetId), isNull(customers.deletedAt)))

/** This month's start in the org's calendar, as a timestamptz. */
const monthStart = sql`(date_trunc('month', now() at time zone ${DEFAULT_ORG_TIMEZONE}) at time zone ${DEFAULT_ORG_TIMEZONE})`

/* ──────────────────────────────────────────────────────────────── budget */

/** What the shop approved this month for the fleet's customers (a numeric
 *  sum, as the driver returns it). */
export async function sumSpentThisMonth(tx: Tx, fleetId: string): Promise<string | undefined> {
  const [spent] = await tx
    .select({ total: sql<string>`coalesce(sum(${estimates.totalHalalas}), 0)` })
    .from(estimates)
    .where(
      and(
        isNull(estimates.deletedAt),
        eq(estimates.status, 'approved'),
        sql`${estimates.approvedAt} >= ${monthStart}`,
        inArray(estimates.customerId, fleetCustomerIds(tx, fleetId)),
      ),
    )
  return spent?.total
}

/** What the fleet approved this month that the shop has not yet. */
export async function sumPendingThisMonth(tx: Tx, fleetId: string): Promise<string | undefined> {
  const [pending] = await tx
    .select({ total: sql<string>`coalesce(sum(${fleetEstimateDecisions.totalHalalas}), 0)` })
    .from(fleetEstimateDecisions)
    .innerJoin(estimates, eq(estimates.id, fleetEstimateDecisions.estimateId))
    .where(
      and(
        eq(fleetEstimateDecisions.fleetId, fleetId),
        eq(fleetEstimateDecisions.decision, 'approved'),
        isNull(fleetEstimateDecisions.deletedAt),
        sql`${fleetEstimateDecisions.decidedAt} >= ${monthStart}`,
        sql`${estimates.status} not in ('approved', 'rejected')`,
      ),
    )
  return pending?.total
}

/* ────────────────────────────────────────────────────────────── overview */

/** Estimates the workshop has sent to the fleet's customers, newest first. */
export function listSentEstimates(tx: Tx, fleetId: string): Promise<EstimateRow[]> {
  return tx
    .select()
    .from(estimates)
    .where(
      and(
        isNull(estimates.deletedAt),
        eq(estimates.status, 'sent'),
        inArray(estimates.customerId, fleetCustomerIds(tx, fleetId)),
      ),
    )
    .orderBy(desc(estimates.createdAt))
}

/** Every decision the fleet has recorded on these estimates. */
export function listDecisionKinds(tx: Tx, fleetId: string, estimateIds: string[]) {
  return tx
    .select({ estimateId: fleetEstimateDecisions.estimateId, decision: fleetEstimateDecisions.decision })
    .from(fleetEstimateDecisions)
    .where(and(eq(fleetEstimateDecisions.fleetId, fleetId), inArray(fleetEstimateDecisions.estimateId, estimateIds)))
}

export function listEstimateLines(tx: Tx, estimateIds: string[]) {
  return tx
    .select()
    .from(estimateLines)
    .where(and(inArray(estimateLines.estimateId, estimateIds), isNull(estimateLines.deletedAt)))
    .orderBy(estimateLines.sort)
}

/** The fleet's vehicles still in the workshop, newest job first. */
export function listLiveJobs(tx: Tx, fleetId: string) {
  return tx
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
        inArray(jobCards.customerId, fleetCustomerIds(tx, fleetId)),
      ),
    )
    .orderBy(desc(jobCards.createdAt))
}

/* ─────────────────────────────────────────────────────────────── decide */

/** One of the fleet's customers' estimates by id. */
export async function findFleetEstimate(tx: Tx, fleetId: string, estimateId: string): Promise<EstimateRow | undefined> {
  const [estimate] = await tx
    .select()
    .from(estimates)
    .where(
      and(
        eq(estimates.id, estimateId),
        isNull(estimates.deletedAt),
        inArray(estimates.customerId, fleetCustomerIds(tx, fleetId)),
      ),
    )
    .limit(1)
  return estimate
}

/** The decision of one of these kinds already on this estimate, if any. */
export async function findDecisionOfKinds(
  tx: Tx,
  estimateId: string,
  kinds: readonly FleetPortalDecisionKind[],
): Promise<DecisionRow | undefined> {
  const [row] = await tx
    .select()
    .from(fleetEstimateDecisions)
    .where(
      and(
        eq(fleetEstimateDecisions.estimateId, estimateId),
        inArray(fleetEstimateDecisions.decision, [...kinds]),
        isNull(fleetEstimateDecisions.deletedAt),
      ),
    )
    .limit(1)
  return row
}

/** Inserts a decision; `undefined` when the unique index of `drizzle/0163`
 *  already holds a final decision for the estimate. */
export async function insertDecisionIfAbsent(
  tx: Tx,
  values: typeof fleetEstimateDecisions.$inferInsert,
): Promise<DecisionRow | undefined> {
  const inserted = await tx.insert(fleetEstimateDecisions).values(values).onConflictDoNothing().returning()
  return inserted[0]
}

/* ───────────────────────────────────────────────────────────── settings */

export async function findFleetSettings(tx: Tx, fleetId: string) {
  const [fleet] = await tx
    .select({
      id: fleets.id,
      monthlyBudgetHalalas: fleets.monthlyBudgetHalalas,
      autoApprovalLimitHalalas: fleets.autoApprovalLimitHalalas,
    })
    .from(fleets)
    .where(and(eq(fleets.id, fleetId), isNull(fleets.deletedAt)))
    .limit(1)
  return fleet
}

export function listManagerIds(tx: Tx, fleetId: string) {
  return tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.fleetId, fleetId), eq(customers.fleetPortalManager, true), isNull(customers.deletedAt)))
}

/** Which of these customer ids are live customers of the fleet. */
export function listFleetMembersAmong(tx: Tx, fleetId: string, customerIds: string[]) {
  return tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.fleetId, fleetId), isNull(customers.deletedAt), inArray(customers.id, customerIds)))
}

export async function updateFleetLimits(
  tx: Tx,
  fleetId: string,
  values: { monthlyBudgetHalalas: number | null; autoApprovalLimitHalalas: number | null; updatedBy: string },
): Promise<void> {
  await tx.update(fleets).set(values).where(eq(fleets.id, fleetId))
}

/** Clears the manager flag from everyone on the fleet who holds it. */
export async function demoteAllManagers(tx: Tx, fleetId: string, updatedBy: string): Promise<void> {
  await tx
    .update(customers)
    .set({ fleetPortalManager: false, updatedBy })
    .where(and(eq(customers.fleetId, fleetId), eq(customers.fleetPortalManager, true)))
}

export async function promoteManagers(tx: Tx, fleetId: string, customerIds: string[], updatedBy: string): Promise<void> {
  await tx
    .update(customers)
    .set({ fleetPortalManager: true, updatedBy })
    .where(and(eq(customers.fleetId, fleetId), inArray(customers.id, customerIds)))
}

/** Everything the fleet has decided, newest first. */
export function listFleetDecisions(tx: Tx, fleetId: string): Promise<DecisionRow[]> {
  return tx
    .select()
    .from(fleetEstimateDecisions)
    .where(and(eq(fleetEstimateDecisions.fleetId, fleetId), isNull(fleetEstimateDecisions.deletedAt)))
    .orderBy(desc(fleetEstimateDecisions.decidedAt))
}
