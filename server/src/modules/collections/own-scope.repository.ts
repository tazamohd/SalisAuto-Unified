/** What an own-scoped caller, a technician, has been assigned: the customers
 *  and vehicles their own job cards point at.
 *
 *  The generic collections narrow by this (`ownScopeNarrow`), and so must a
 *  staff list with its own query: the customer and vehicle lists, a customer's
 *  notes, vehicle health and reminders all reach the same people.
 *
 *  Each subquery reads `job_cards` under the caller's row-level security,
 *  where `r_own` has already left only the jobs assigned to them. Why this is
 *  not a policy on `customers` itself is written on `ownScopeNarrow`. */
import { inArray, type Column, type SQL } from 'drizzle-orm'
import { customers, jobCards, vehicles } from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'

const narrowed = (principal: Principal) => principal.scope === 'own' || principal.scope === 'assigned'

/** Keeps the caller's assigned customers; undefined when their scope is wider. */
export function assignedCustomers(tx: Tx, principal: Principal): SQL | undefined {
  if (!narrowed(principal)) return undefined
  return inArray(customers.id, tx.select({ id: jobCards.customerId }).from(jobCards))
}

/** Keeps rows whose `vehicleId` column names an assigned vehicle, for a record
 *  kept about a car; undefined when the caller's scope is wider. */
export function onAssignedVehicles(tx: Tx, principal: Principal, vehicleId: Column | SQL): SQL | undefined {
  if (!narrowed(principal)) return undefined
  return inArray(vehicleId as Column, tx.select({ id: jobCards.vehicleId }).from(jobCards))
}

/** Keeps the caller's assigned vehicles; undefined when their scope is wider. */
export function assignedVehicles(tx: Tx, principal: Principal): SQL | undefined {
  return onAssignedVehicles(tx, principal, vehicles.id)
}
