/** Fleets: every query behind contract renewal, the contract's version
 *  history (versions, their price tiers, SLA targets and decisions) and the
 *  fleet's utilisation metrics.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The version tables are
 *  insert-only in the database; nothing here updates or deletes them.
 */
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import {
  customers,
  fleets,
  fleetContractVersionDecisions,
  fleetContractVersions,
  fleetContractVersionTiers,
  fleetSlaTargets,
  jobCards,
  vehicles,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type FleetRow = typeof fleets.$inferSelect
export type VersionRow = typeof fleetContractVersions.$inferSelect
export type TierRow = typeof fleetContractVersionTiers.$inferSelect
export type SlaTargetRow = typeof fleetSlaTargets.$inferSelect
export type DecisionRow = typeof fleetContractVersionDecisions.$inferSelect
export type JobCardRow = typeof jobCards.$inferSelect

/* ─────────────────────────────────────────────────────────────── fleets */

export async function findFleet(tx: Tx, id: string): Promise<FleetRow | undefined> {
  const [row] = await tx
    .select()
    .from(fleets)
    .where(and(eq(fleets.id, id), isNull(fleets.deletedAt)))
    .limit(1)
  return row
}

/** Writes `values` onto the fleet only if it is still at `version`; a fleet
 *  that changed since it was read matches nothing. */
export async function updateFleetAtVersion(
  tx: Tx,
  id: string,
  version: number,
  values: Partial<typeof fleets.$inferInsert>,
): Promise<FleetRow | undefined> {
  const [row] = await tx
    .update(fleets)
    .set(values)
    .where(and(eq(fleets.id, id), eq(fleets.version, version)))
    .returning()
  return row
}

/* ───────────────────────────────────────────────────────────── versions */

/** The highest version number the fleet has used, 0 when it has none. */
export async function maxVersionNo(tx: Tx, orgId: string, fleetId: string): Promise<{ max: number } | undefined> {
  const [row] = await tx
    .select({
      max: sql<number>`coalesce(max(${fleetContractVersions.versionNo}), 0)::int`,
    })
    .from(fleetContractVersions)
    .where(and(eq(fleetContractVersions.orgId, orgId), eq(fleetContractVersions.fleetId, fleetId)))
  return row
}

export async function insertVersion(tx: Tx, values: typeof fleetContractVersions.$inferInsert): Promise<void> {
  await tx.insert(fleetContractVersions).values(values)
}

export async function insertTiers(tx: Tx, values: (typeof fleetContractVersionTiers.$inferInsert)[]): Promise<void> {
  await tx.insert(fleetContractVersionTiers).values(values)
}

export async function insertSlaTargets(tx: Tx, values: (typeof fleetSlaTargets.$inferInsert)[]): Promise<void> {
  await tx.insert(fleetSlaTargets).values(values)
}

/** The fleet's versions, newest first. */
export function listVersions(tx: Tx, orgId: string, fleetId: string): Promise<VersionRow[]> {
  return tx
    .select()
    .from(fleetContractVersions)
    .where(and(eq(fleetContractVersions.orgId, orgId), eq(fleetContractVersions.fleetId, fleetId)))
    .orderBy(desc(fleetContractVersions.versionNo))
}

export async function findVersion(tx: Tx, versionId: string, fleetId: string): Promise<VersionRow | undefined> {
  const [row] = await tx
    .select()
    .from(fleetContractVersions)
    .where(and(eq(fleetContractVersions.id, versionId), eq(fleetContractVersions.fleetId, fleetId)))
    .limit(1)
  return row
}

export function listTiers(tx: Tx, versionId: string): Promise<TierRow[]> {
  return tx
    .select()
    .from(fleetContractVersionTiers)
    .where(eq(fleetContractVersionTiers.versionId, versionId))
    .orderBy(fleetContractVersionTiers.position)
}

export function listSlaTargets(tx: Tx, versionId: string): Promise<SlaTargetRow[]> {
  return tx.select().from(fleetSlaTargets).where(eq(fleetSlaTargets.versionId, versionId))
}

/* ──────────────────────────────────────────────────────────── decisions */

/** The decision a version carries, if any. */
export async function findDecisionOfVersion(tx: Tx, versionId: string): Promise<DecisionRow | undefined> {
  const [row] = await tx
    .select()
    .from(fleetContractVersionDecisions)
    .where(eq(fleetContractVersionDecisions.versionId, versionId))
    .limit(1)
  return row
}

/** The decision a version carries in this organization — the "already
 *  decided" check before a new decision is written. */
export async function findOrgDecisionOfVersion(
  tx: Tx,
  orgId: string,
  versionId: string,
): Promise<DecisionRow | undefined> {
  const [row] = await tx
    .select()
    .from(fleetContractVersionDecisions)
    .where(
      and(
        eq(fleetContractVersionDecisions.orgId, orgId),
        eq(fleetContractVersionDecisions.versionId, versionId),
      ),
    )
    .limit(1)
  return row
}

/** The newest approval of a fleet's versions, by decision time. */
export async function findLatestApproval(
  tx: Tx,
  orgId: string,
  fleetId: string,
): Promise<{ versionId: string } | undefined> {
  const [row] = await tx
    .select({ versionId: fleetContractVersionDecisions.versionId })
    .from(fleetContractVersionDecisions)
    .where(
      and(
        eq(fleetContractVersionDecisions.orgId, orgId),
        eq(fleetContractVersionDecisions.fleetId, fleetId),
        eq(fleetContractVersionDecisions.decision, 'approved'),
      ),
    )
    .orderBy(desc(fleetContractVersionDecisions.decidedAt))
    .limit(1)
  return row
}

export async function insertDecision(
  tx: Tx,
  values: typeof fleetContractVersionDecisions.$inferInsert,
): Promise<void> {
  await tx.insert(fleetContractVersionDecisions).values(values)
}

/* ─────────────────────────────────────────────── vehicles and live jobs */

/** The live customers attached to a fleet. */
export function listFleetCustomerIds(tx: Tx, orgId: string, fleetId: string): Promise<{ id: string }[]> {
  return tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.orgId, orgId), eq(customers.fleetId, fleetId), isNull(customers.deletedAt)))
}

/** The live vehicles of the given customers, with their make and model. */
export function listCustomerVehicles(
  tx: Tx,
  orgId: string,
  customerIds: string[],
): Promise<{ id: string; label: string | null }[]> {
  return tx
    .select({ id: vehicles.id, label: vehicles.makeModel })
    .from(vehicles)
    .where(
      and(eq(vehicles.orgId, orgId), inArray(vehicles.customerId, customerIds), isNull(vehicles.deletedAt)),
    )
}

/** The live job cards of the given vehicles whose status is one of `statuses`. */
export function listJobsOfVehicles(
  tx: Tx,
  orgId: string,
  vehicleIds: string[],
  statuses: string[],
): Promise<JobCardRow[]> {
  return tx
    .select()
    .from(jobCards)
    .where(
      and(
        eq(jobCards.orgId, orgId),
        inArray(jobCards.vehicleId, vehicleIds),
        inArray(jobCards.status, statuses),
        isNull(jobCards.deletedAt),
      ),
    )
}

/* ───────────────────────────────────────────── the fleet-contract gate */

/** The fleet a live customer belongs to, or `undefined` for a walk-in id
 *  that matched nothing. `fleetId` is null for an individual customer. */
export async function findCustomerFleetId(
  tx: Tx,
  customerId: string,
): Promise<{ fleetId: string | null } | undefined> {
  const [row] = await tx
    .select({ fleetId: customers.fleetId })
    .from(customers)
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  return row
}

/** The three fields the contract-usable rule reads, for a live fleet. */
export async function findContractTerms(
  tx: Tx,
  fleetId: string,
): Promise<{ status: FleetRow['contractStatus']; startDate: FleetRow['contractStartDate']; endDate: FleetRow['contractEndDate'] } | undefined> {
  const [row] = await tx
    .select({
      status: fleets.contractStatus,
      startDate: fleets.contractStartDate,
      endDate: fleets.contractEndDate,
    })
    .from(fleets)
    .where(and(eq(fleets.id, fleetId), isNull(fleets.deletedAt)))
    .limit(1)
  return row
}
