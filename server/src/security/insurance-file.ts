/** The insurance office's own records — claims, incidents, authorizations,
 *  policies, loans and repair cases — as against a job card's claim.
 *
 *  The advisor holds `insurance:vce` to raise and submit the claim of a job
 *  card it works (`routes/insurance-flow.ts`), and nothing else on the module.
 *  So every other insurance route asks for the same letter on `accounting`
 *  too: the advisor holds none there, and everyone else's grants on the two
 *  modules are the same. The registry's collections say it with
 *  `alsoRequires`. */
import type { Principal } from '../db/tenant'
import type { ModuleId } from '@salis/contract'
import { requirePermission, type GrantAction } from './permissions'

export const INSURANCE_FILE_MODULE: ModuleId = 'accounting'

/** The second half of the gate. Called beside the route's own
 *  `requirePermission(principal, 'insurance', …)`, never instead of it. */
export function requireInsuranceFile(principal: Principal, action: GrantAction): void {
  requirePermission(principal, INSURANCE_FILE_MODULE, action)
}
