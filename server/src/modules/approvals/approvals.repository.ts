/** Approvals: the queries behind the unified approval queue — one read per
 *  source of pending decisions (estimates, requisitions, purchase orders,
 *  insurance claims, expenses, part requests, leave requests, fleet contract
 *  revisions).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and returns
 *  the source's pending rows, newest first. None names the organization: the
 *  queue has always relied on RLS for that, and still does.
 */
import { and, desc, eq, inArray, isNull } from 'drizzle-orm'
import {
  employees,
  estimates,
  expenses,
  fleetContractVersionDecisions,
  fleetContractVersions,
  fleets,
  insuranceClaims,
  jobPartRequests,
  leaveRequests,
  purchaseOrders,
  requisitions,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** Pending estimates: `draft` and `sent`, the states staff may decide
 *  (SAL-D2, `estimateMayApprove` in `@salis/contract`). */
export function pendingEstimates(tx: Tx) {
  return tx
    .select()
    .from(estimates)
    .where(and(isNull(estimates.deletedAt), inArray(estimates.status, ['draft', 'sent'])))
    .orderBy(desc(estimates.createdAt))
}

/** Pending requisitions: the `submitted` state. */
export function pendingRequisitions(tx: Tx) {
  return tx
    .select()
    .from(requisitions)
    .where(and(isNull(requisitions.deletedAt), eq(requisitions.status, 'submitted')))
    .orderBy(desc(requisitions.createdAt))
}

/** Pending purchase orders: the `draft` state. */
export function pendingPurchaseOrders(tx: Tx) {
  return tx
    .select()
    .from(purchaseOrders)
    .where(and(isNull(purchaseOrders.deletedAt), eq(purchaseOrders.status, 'draft')))
    .orderBy(desc(purchaseOrders.createdAt))
}

/** Pending insurance claims: `submitted` and `under_review`. */
export function pendingInsuranceClaims(tx: Tx) {
  return tx
    .select()
    .from(insuranceClaims)
    .where(
      and(
        isNull(insuranceClaims.deletedAt),
        inArray(insuranceClaims.status, ['submitted', 'under_review']),
      ),
    )
    .orderBy(desc(insuranceClaims.createdAt))
}

/** Pending expenses: the `pending` state, the only one the approve route moves. */
export function pendingExpenses(tx: Tx) {
  return tx
    .select()
    .from(expenses)
    .where(and(isNull(expenses.deletedAt), eq(expenses.status, 'pending')))
    .orderBy(desc(expenses.createdAt))
}

/** Undecided part requests: the `requested` state. */
export function pendingPartRequests(tx: Tx) {
  return tx
    .select()
    .from(jobPartRequests)
    .where(and(isNull(jobPartRequests.deletedAt), eq(jobPartRequests.status, 'requested')))
    .orderBy(desc(jobPartRequests.createdAt))
}

/** Pending leave requests: the `submitted` state. */
export function pendingLeaveRequests(tx: Tx) {
  return tx
    .select({ leave: leaveRequests, employeeUserId: employees.userId })
    .from(leaveRequests)
    .leftJoin(employees, and(eq(employees.orgId, leaveRequests.orgId), eq(employees.id, leaveRequests.employeeId)))
    .where(and(isNull(leaveRequests.deletedAt), eq(leaveRequests.status, 'submitted')))
    .orderBy(desc(leaveRequests.createdAt))
}

/** Pending fleet contract revisions: a version with no decision row. Both the
 *  version and its decision are append-only, so "undecided" is exactly the
 *  absence of the decision, the same test `decideVersion` makes. The fleet's
 *  value in force is read beside it, so a row can say what would change. */
export function pendingContractVersions(tx: Tx) {
  return tx
    .select({
      version: fleetContractVersions,
      fleetName: fleets.name,
      currentValueHalalas: fleets.contractValueHalalas,
    })
    .from(fleetContractVersions)
    .innerJoin(
      fleets,
      and(eq(fleets.orgId, fleetContractVersions.orgId), eq(fleets.id, fleetContractVersions.fleetId)),
    )
    .leftJoin(
      fleetContractVersionDecisions,
      and(
        eq(fleetContractVersionDecisions.orgId, fleetContractVersions.orgId),
        eq(fleetContractVersionDecisions.versionId, fleetContractVersions.id),
      ),
    )
    .where(and(isNull(fleets.deletedAt), isNull(fleetContractVersionDecisions.id)))
    .orderBy(desc(fleetContractVersions.createdAt))
}
