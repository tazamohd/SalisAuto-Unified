/** Every query behind the staff page of one fleet (BOARD-057).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`), so a row
 *  is one the caller's row-level security admits: a branch's staff get their
 *  own branch's customers and vehicles. The service runs the ones that must
 *  cover the whole fleet as the system. */
import { and, asc, count, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FleetTerms } from '@salis/contract'
import { auditLog, branches, customers, fleets, portalContactPrefs, users, vehicles } from '../../db/schema'
import type { Tx } from '../../db/tenant'

const FLEET = {
  id: fleets.id,
  orgId: fleets.orgId,
  name: fleets.name,
  monthlyBudgetHalalas: fleets.monthlyBudgetHalalas,
  autoApprovalLimitHalalas: fleets.autoApprovalLimitHalalas,
  labourRateHalalas: fleets.labourRateHalalas,
  partsDiscountBps: fleets.partsDiscountBps,
  paymentDays: fleets.paymentDays,
  creditLimitHalalas: fleets.creditLimitHalalas,
}

const live = (fleetId: string) => and(eq(fleets.id, fleetId), isNull(fleets.deletedAt))

export async function findFleet(tx: Tx, fleetId: string) {
  const [row] = await tx.select(FLEET).from(fleets).where(live(fleetId)).limit(1)
  return row
}

/** The same row, held until the transaction ends, so that two people working
 *  on one fleet take turns. */
export async function lockFleet(tx: Tx, fleetId: string) {
  const [row] = await tx.select(FLEET).from(fleets).where(live(fleetId)).limit(1).for('update')
  return row
}

export async function updateTerms(tx: Tx, fleetId: string, terms: FleetTerms, updatedBy: string): Promise<void> {
  await tx
    .update(fleets)
    .set({ ...terms, updatedBy, updatedAt: sql`now()`, version: sql`${fleets.version} + 1` })
    .where(live(fleetId))
}

/* ─────────────────────────────────────────────────────────────── members */

const memberOf = (fleetId: string) => and(eq(customers.fleetId, fleetId), isNull(customers.deletedAt))

export function listMembers(tx: Tx, fleetId: string) {
  return tx
    .select({ customerId: customers.id, name: customers.name, phone: customers.phone, manager: customers.fleetPortalManager })
    .from(customers)
    .where(memberOf(fleetId))
    .orderBy(desc(customers.fleetPortalManager), asc(customers.name), asc(customers.id))
}

/** Every manager of the fleet, whatever branch holds them. */
export function listManagers(tx: Tx, orgId: string, fleetId: string) {
  return tx
    .select({ customerId: customers.id })
    .from(customers)
    .where(and(eq(customers.orgId, orgId), memberOf(fleetId), eq(customers.fleetPortalManager, true)))
}

/** Which of these customers can sign in, and the language each chose. */
export function listLogins(tx: Tx, orgId: string, customerIds: string[]) {
  return tx
    .select({ customerId: users.customerId, language: portalContactPrefs.preferredLanguage })
    .from(users)
    .leftJoin(portalContactPrefs, and(eq(portalContactPrefs.userId, users.id), isNull(portalContactPrefs.deletedAt)))
    .where(
      and(
        eq(users.orgId, orgId),
        inArray(users.customerId, customerIds),
        eq(users.role, 'customer'),
        eq(users.status, 'active'),
        isNull(users.deletedAt),
      ),
    )
}

export async function findCustomer(tx: Tx, customerId: string) {
  const [row] = await tx
    .select({ id: customers.id, name: customers.name, fleetId: customers.fleetId, manager: customers.fleetPortalManager })
    .from(customers)
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

/** Puts a customer on a fleet, or on none. Either way they manage nothing
 *  until somebody says so. */
export async function setFleet(tx: Tx, customerId: string, fleetId: string | null, updatedBy: string): Promise<void> {
  await tx
    .update(customers)
    .set({ fleetId, fleetPortalManager: false, updatedBy, updatedAt: sql`now()`, version: sql`${customers.version} + 1` })
    .where(eq(customers.id, customerId))
}

/* ────────────────────────────────────────────────────────────── vehicles */

const fleetVehicles = (tx: Tx, fleetId: string) =>
  and(
    isNull(vehicles.deletedAt),
    inArray(vehicles.customerId, tx.select({ id: customers.id }).from(customers).where(memberOf(fleetId))),
  )

export function listVehicles(tx: Tx, fleetId: string) {
  return tx
    .select({
      vehicleId: vehicles.id,
      plate: vehicles.plate,
      makeModel: vehicles.makeModel,
      year: vehicles.vehicleYear,
      ownerName: vehicles.ownerName,
      mileageKm: vehicles.mileageKm,
      city: branches.city,
    })
    .from(vehicles)
    .leftJoin(branches, eq(branches.id, vehicles.branchId))
    .where(fleetVehicles(tx, fleetId))
    .orderBy(asc(vehicles.plate), asc(vehicles.id))
}

export function countByCity(tx: Tx, fleetId: string) {
  return tx
    .select({ city: branches.city, vehicles: count() })
    .from(vehicles)
    .leftJoin(branches, eq(branches.id, vehicles.branchId))
    .where(fleetVehicles(tx, fleetId))
    .groupBy(branches.city)
    .orderBy(desc(count()), asc(branches.city))
}

/* ───────────────────────────────────────────────────────────── statement */

export const STATEMENT_ENTITY = 'fleet_statement'

/** When a statement was last sent: the audit row its sending wrote. */
export async function lastStatementAt(tx: Tx, orgId: string, fleetId: string): Promise<Date | null> {
  const [row] = await tx
    .select({ at: auditLog.ts })
    .from(auditLog)
    .where(and(eq(auditLog.orgId, orgId), eq(auditLog.entity, STATEMENT_ENTITY), eq(auditLog.entityId, fleetId)))
    .orderBy(desc(auditLog.ts))
    .limit(1)
  return row?.at ?? null
}
