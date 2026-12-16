/** `GET /franchise/royalty-summary` — what each franchise unit owes in
 *  royalty, computed from the invoices its branch actually issued (BLK-013,
 *  Franchise Management).
 *
 *  The units themselves are the generic `franchiseUnits` collection. This is
 *  the one figure that must not be typed in: a royalty is a rate applied to
 *  revenue, and the only revenue this system can vouch for is the invoices it
 *  issued. So per unit:
 *
 *    base    = Σ (subtotal − discount) over the unit's branch's invoices that
 *              were issued (status not `draft` / `cancelled`), dated inside
 *              both the requested range and the agreement's own dates —
 *              ex-VAT, because VAT is the state's, not the franchisee's revenue
 *    royalty = floor(base × royalty_rate_bps / 10000), integer halalas
 *
 *  An invoice is dated by `issued_at` (falling back to `created_at` for a row
 *  issued before that column existed), converted to a calendar day in **the
 *  organization's own time zone** (the `org_settings` org row, `db/org-timezone.ts`;
 *  Asia/Riyadh when unset) — an invoice issued at 01:00 Riyadh time on the 1st belongs to the
 *  1st, not to the previous UTC day.
 *
 *  **What is absent, and named as absent.** A unit whose agreement is still a
 *  `prospect`, or whose agreement dates do not overlap the range, has no
 *  royalty *window* — it is reported as `window: null` with null figures, not
 *  as a zero that reads like "owes nothing". Whether a royalty or the fixed
 *  fee has been *paid* is recorded nowhere (no franchise payment ledger
 *  exists), so `royaltyPaidTracked` / `feeCollectedTracked` are false and the
 *  screen says so rather than showing an outstanding balance.
 *
 *  Gated on `admin:v` (the collection's module) **and** `invoices:v`, because
 *  the response is revenue. Every role holding `admin:v` today also holds
 *  `invoices:v`, so this narrows nothing in practice; it states the
 *  dependency. Tenant and branch scope come from RLS on both tables: a branch
 *  manager sees their own unit and their own branch's invoices, nothing else.
 *
 *  The rules live in `modules/franchise/franchise.service.ts` and the queries
 *  in its repository.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as franchise from '../modules/franchise/franchise.service'
import type { RouteDeps } from './collections'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function readDate(request: FastifyRequest, key: 'from' | 'to'): string | null {
  const value = ((request.query ?? {}) as Record<string, unknown>)[key]
  if (value === undefined || value === '') return null
  if (typeof value !== 'string' || !ISO_DATE.test(value) || Number.isNaN(Date.parse(value))) {
    throw badRequest(`"${key}" must be a YYYY-MM-DD date.`, key)
  }
  return value
}

export function registerFranchiseRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/franchise/royalty-summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'v')
    requirePermission(principal, 'invoices', 'v')
    const from = readDate(request, 'from')
    const to = readDate(request, 'to')
    if (from && to && to < from) throw badRequest('"to" cannot be before "from".', 'to')

    return withTenant(deps.db, principal, (tx) => franchise.summariseRoyalties(tx, principal, from, to))
  })
}
