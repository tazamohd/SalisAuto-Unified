/** The platform-administration guard (BLK-013 pack Q).
 *
 *  `/platform/*` spans tenants: it lists every organization and suspends any
 *  of them. The usual module check is not enough to guard that, because the
 *  design matrix grants the `superadmin` module to `owner` and `test` as well
 *  (`superadmin: vcedax`), and `rbac-parity.test.ts` pins PERMS to that matrix
 *  — so `requirePermission(principal, 'superadmin', 'v')` would let a tenant
 *  owner and the all-access QA account into every other tenant's directory.
 *
 *  This requires both halves:
 *
 *   - `principal.scope === 'platform'` — derived from the role by
 *     `principalFromClaims`, never read off the token, so a forged `scope`
 *     claim changes nothing; and
 *   - `isPlatformOperator(role, act)` — the same scope test plus the module
 *     grant, from the contract, so the client and the server ask one question.
 *
 *  It runs before any database access and answers **403**, not 404. The usual
 *  "404 across tenants" rule protects the existence of a *record*; here the
 *  refusal is about the *endpoint* and is identical for every id, so an owner
 *  asking for another org's id learns nothing an owner asking for its own id
 *  does not. There is no id oracle.
 */
import { isPlatformOperator } from '@salis/contract'
import type { Principal } from '../db/tenant'
import { forbidden } from '../http/errors'

export const PLATFORM_REFUSAL = {
  en: 'Platform administration is limited to the platform operator.',
  ar: 'إدارة المنصة مقصورة على مشغّل المنصة.',
}

export function requirePlatformOperator(principal: Principal, act: 'v' | 'e'): void {
  if (principal.scope !== 'platform' || !isPlatformOperator(principal.role, act)) {
    throw forbidden(PLATFORM_REFUSAL)
  }
}
