/** Lifecycle rules from the declared transition tables (`PR-14`), as pure
 *  functions.
 *
 *  Every lifecycle that moves money or stock declares its legal transitions in
 *  `entities/*.ts` as a `TransitionTable`. This module binds those tables to
 *  the collections that write them, so the server enforces one declared rule
 *  everywhere a status moves — the generic collection router by collection
 *  key, and the bespoke transition routes by the same table — instead of each
 *  handler re-deciding what "legal" means. A move no table declares is
 *  refused with a `rule_violated` failure; the caller renders it as a 422.
 */
import type { TransitionTable } from '../entities/common'
import {
  APPOINTMENT_STATUS_TRANSITIONS,
  CRM_TASK_STATUS_TRANSITIONS,
  DECLINED_JOB_STATUS_TRANSITIONS,
  DECISION_TRANSITIONS,
  EMPLOYMENT_STATUS_TRANSITIONS,
  FLEET_CONTRACT_STATUS_TRANSITIONS,
  JOB_STATUS_TRANSITIONS,
  PARTS_NETWORK_MEMBER_STATUS_TRANSITIONS,
  PARTS_NETWORK_ORDER_STATUS_TRANSITIONS,
  PARTS_NETWORK_QUOTATION_STATUS_TRANSITIONS,
  PARTS_NETWORK_REQUEST_STATUS_TRANSITIONS,
  SUPPLIER_STATUS_TRANSITIONS,
  TRAINING_COURSE_STATUS_TRANSITIONS,
  TRAINING_ENROLMENT_STATUS_TRANSITIONS,
  VEHICLE_STATUS_TRANSITIONS,
  WAREHOUSE_ZONE_STATUS_TRANSITIONS,
  WARRANTY_STATUS_TRANSITIONS,
} from '../entities/index'
import type { RuleFailure } from './money'

/** Which lifecycle field each collection moves, and under which declared
 *  table. Keyed by the collection key `server/src/registry.ts` and `WRITERS`
 *  use, so the generic router can look the rule up in one step for every
 *  writable collection, and the bespoke routes can do the same for theirs.
 *
 *  `jobs` is here for the workshop transition route, which checks the
 *  stage-derived board status against `JOB_STATUS_TRANSITIONS`. The
 *  estimate/invoice/claim/loan/subscription routes import their own tables
 *  directly — their collections are either bespoke-only or read-only through
 *  the generic router. */
export const LIFECYCLE_TRANSITIONS: Readonly<Record<string, { field: string; table: TransitionTable<string> }>> = {
  appointments: { field: 'status', table: APPOINTMENT_STATUS_TRANSITIONS },
  crmTasks: { field: 'status', table: CRM_TASK_STATUS_TRANSITIONS },
  declinedJobs: { field: 'status', table: DECLINED_JOB_STATUS_TRANSITIONS },
  employees: { field: 'status', table: EMPLOYMENT_STATUS_TRANSITIONS },
  equipmentWarranties: { field: 'status', table: WARRANTY_STATUS_TRANSITIONS },
  fleets: { field: 'contractStatus', table: FLEET_CONTRACT_STATUS_TRANSITIONS },
  jobs: { field: 'status', table: JOB_STATUS_TRANSITIONS },
  leaveRequests: { field: 'status', table: DECISION_TRANSITIONS },
  partsNetworkMembers: { field: 'status', table: PARTS_NETWORK_MEMBER_STATUS_TRANSITIONS },
  partsNetworkOrders: { field: 'status', table: PARTS_NETWORK_ORDER_STATUS_TRANSITIONS },
  partsNetworkQuotations: { field: 'status', table: PARTS_NETWORK_QUOTATION_STATUS_TRANSITIONS },
  partsNetworkRequests: { field: 'status', table: PARTS_NETWORK_REQUEST_STATUS_TRANSITIONS },
  suppliers: { field: 'status', table: SUPPLIER_STATUS_TRANSITIONS },
  timesheets: { field: 'status', table: DECISION_TRANSITIONS },
  trainingCourses: { field: 'status', table: TRAINING_COURSE_STATUS_TRANSITIONS },
  trainingEnrolments: { field: 'status', table: TRAINING_ENROLMENT_STATUS_TRANSITIONS },
  vehicles: { field: 'status', table: VEHICLE_STATUS_TRANSITIONS },
  warehouseZones: { field: 'status', table: WAREHOUSE_ZONE_STATUS_TRANSITIONS },
}

/** The declared table governs. A move it does not list — including a move out
 *  of a terminal state — is refused; a write that leaves the status unchanged
 *  is a no-op, not a transition, and is allowed. */
export function checkLifecycleTransition(
  collection: string,
  from: string,
  to: string,
): RuleFailure | null {
  const lifecycle = LIFECYCLE_TRANSITIONS[collection]
  if (!lifecycle) return null
  const targets = lifecycle.table[from]
  if (from === to) return null
  if (!targets || !targets.includes(to)) {
    return {
      code: 'rule_violated',
      message: `${lifecycle.field}: a move from ${from} to ${to} is not declared.`,
      field: lifecycle.field,
    }
  }
  return null
}
