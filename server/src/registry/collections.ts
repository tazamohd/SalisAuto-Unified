/** One description per collection, and the routes are generated from it.
 *
 *  The alternative — thirty-five hand-written routers — guarantees that the
 *  twenty-ninth forgets the soft-delete filter or the permission check. A
 *  single description names the table, the permission module it is gated by,
 *  the columns `?q=` searches, the columns `?sort=` and `?filter[]=` accept,
 *  and how a row is presented to a screen. Everything else is uniform.
 *
 *  `present` is what keeps the mock → HTTP swap non-destructive: it returns the
 *  exact shape `app/src/data/generated/tables.ts` carries today, with the
 *  entity metadata added, so no screen has to change.
 *
 *  The collections themselves live under `domains/`, one file per business
 *  area; this file spreads them into the one list in their original order,
 *  which `project-control/API_REGISTRY.json` and the docs depend on.
 */
import type { CollectionDef } from './types'
import { CUSTOMER_COLLECTIONS } from './domains/customers'
import { WORKSHOP_COLLECTIONS } from './domains/workshop'
import { INVOICING_COLLECTIONS } from './domains/invoicing'
import { PARTS_COLLECTIONS } from './domains/parts'
import { TEAM_COLLECTIONS } from './domains/team'
import { CRM_COLLECTIONS } from './domains/crm'
import { ACCOUNTING_COLLECTIONS } from './domains/accounting'
import { FINANCIAL_PRODUCT_COLLECTIONS } from './domains/financial-products'
import { PARTS_NETWORK_COLLECTIONS } from './domains/parts-network'
import { HR_COLLECTIONS } from './domains/hr'
import { COMPLIANCE_COLLECTIONS } from './domains/compliance'
import { AI_COLLECTIONS } from './domains/ai'
import { DIAGNOSTICS_COLLECTIONS } from './domains/diagnostics'
import { PROCUREMENT_COLLECTIONS } from './domains/procurement'
import { VEHICLE_SERVICE_COLLECTIONS } from './domains/vehicle-services'
import { OPERATIONS_COLLECTIONS } from './domains/operations'
import { WORKSHOP_OPS_COLLECTIONS } from './domains/workshop-ops'
import { CALL_CENTER_COLLECTIONS } from './domains/call-center'
import { PAYABLE_COLLECTIONS } from './domains/payables'
import { TIME_ATTENDANCE_COLLECTIONS } from './domains/time-attendance'
import { STAFF_REVIEW_COLLECTIONS } from './domains/staff-reviews'
import { RBAC_COLLECTIONS } from './domains/rbac'
import { FUEL_COLLECTIONS } from './domains/fuel'
import { PAYMENT_COLLECTIONS } from './domains/payments'

export const COLLECTIONS: readonly CollectionDef[] = [
  ...CUSTOMER_COLLECTIONS,
  ...WORKSHOP_COLLECTIONS,
  ...INVOICING_COLLECTIONS,
  ...PARTS_COLLECTIONS,
  ...TEAM_COLLECTIONS,
  ...CRM_COLLECTIONS,
  ...ACCOUNTING_COLLECTIONS,
  ...FINANCIAL_PRODUCT_COLLECTIONS,
  ...PARTS_NETWORK_COLLECTIONS,
  ...HR_COLLECTIONS,
  ...COMPLIANCE_COLLECTIONS,
  ...AI_COLLECTIONS,
  ...DIAGNOSTICS_COLLECTIONS,
  ...PROCUREMENT_COLLECTIONS,
  ...VEHICLE_SERVICE_COLLECTIONS,
  ...OPERATIONS_COLLECTIONS,
  // ── BLK-013 wave 2 · pack AC ──
  /* Workshop operations A — bays, photos, checklists, walkarounds, tyres,
   * storage and loaners. Defined in `registry/domains/workshop-ops.ts`. */
  ...WORKSHOP_OPS_COLLECTIONS,

  ...CALL_CENTER_COLLECTIONS,
  ...PAYABLE_COLLECTIONS,
  ...TIME_ATTENDANCE_COLLECTIONS,
  ...STAFF_REVIEW_COLLECTIONS,
  ...RBAC_COLLECTIONS,
  /* Fuel log (MM-04) — the fills a vehicle records. Read-only through the
   * generic router (the list the Fuel Log screen reads); writes and the
   * reconciliation are owned end-to-end by `routes/fuel-logs.ts`. Defined in
   * `registry/domains/fuel.ts`. */
  ...FUEL_COLLECTIONS,
  ...PAYMENT_COLLECTIONS,
]

const BY_KEY = new Map(COLLECTIONS.map((c) => [c.key, c]))
const BY_PATH = new Map(COLLECTIONS.map((c) => [c.path, c]))

export function collectionByKey(key: string): CollectionDef | undefined {
  return BY_KEY.get(key)
}

export function collectionByPath(path: string): CollectionDef | undefined {
  return BY_PATH.get(path)
}
