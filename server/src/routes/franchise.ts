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
 *  organization's own time zone** (`organizations.timezone`, Globalization
 *  Layer) — an invoice issued at 01:00 Riyadh time on the 1st belongs to the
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
 */
import { asc, eq, isNull, sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { royaltyDueHalalas } from '@salis/contract'
import { branches, franchiseUnits, invoices, organizations } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest } from '../http/errors'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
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

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

const later = (a: string, b: string | null) => (b && b > a ? b : a)
const earlier = (a: string | null, b: string | null) => (a && b ? (a < b ? a : b) : (a ?? b))

export interface RoyaltyUnit {
  code: string
  branchId: string
  branchName: string | null
  franchiseeName: string
  status: string
  royaltyRateBps: number
  feeHalalas: number
  /** The days actually counted: the range clipped to the agreement. Null when
   *  the agreement is not in force over any of it. */
  window: { from: string; to: string | null } | null
  invoiceCount: number | null
  revenueHalalas: number | null
  royaltyDueHalalas: number | null
}

export function registerFranchiseRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/franchise/royalty-summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'v')
    requirePermission(principal, 'invoices', 'v')
    const from = readDate(request, 'from')
    const to = readDate(request, 'to')
    if (from && to && to < from) throw badRequest('"to" cannot be before "from".', 'to')

    return withTenant(deps.db, principal, async (tx) => {
      const [org] = await tx
        .select({ timezone: organizations.timezone })
        .from(organizations)
        .where(eq(organizations.id, principal.orgId))
        .limit(1)
      const timezone = org?.timezone ?? 'Asia/Riyadh'

      const units = await tx
        .select({
          code: franchiseUnits.code,
          branchId: franchiseUnits.branchId,
          branchName: branches.name,
          franchiseeName: franchiseUnits.franchiseeName,
          status: franchiseUnits.status,
          royaltyRateBps: franchiseUnits.royaltyRateBps,
          feeHalalas: franchiseUnits.feeHalalas,
          agreementStart: franchiseUnits.agreementStart,
          agreementEnd: franchiseUnits.agreementEnd,
        })
        .from(franchiseUnits)
        .leftJoin(branches, eq(branches.id, franchiseUnits.branchId))
        .where(isNull(franchiseUnits.deletedAt))
        .orderBy(asc(franchiseUnits.code))

      const invoiceDay = sql`(coalesce(${invoices.issuedAt}, ${invoices.createdAt}) at time zone ${timezone})::date`
      const result: RoyaltyUnit[] = []

      for (const unit of units) {
        const base = {
          code: unit.code,
          branchId: String(unit.branchId),
          branchName: unit.branchName ?? null,
          franchiseeName: unit.franchiseeName,
          status: unit.status,
          royaltyRateBps: unit.royaltyRateBps,
          feeHalalas: Number(unit.feeHalalas),
        }
        const windowFrom = later(unit.agreementStart, from)
        const windowTo = earlier(unit.agreementEnd, to)
        if (unit.status === 'prospect' || (windowTo !== null && windowTo < windowFrom)) {
          result.push({ ...base, window: null, invoiceCount: null, revenueHalalas: null, royaltyDueHalalas: null })
          continue
        }

        const parts: SQL[] = [
          sql`${invoices.deletedAt} is null`,
          sql`${invoices.status} not in ('draft', 'cancelled')`,
          sql`${invoices.branchId} = ${unit.branchId}`,
          sql`${invoiceDay} >= ${windowFrom}::date`,
        ]
        if (windowTo) parts.push(sql`${invoiceDay} <= ${windowTo}::date`)

        const [sum] = await rows<{ count: number; revenue: string | number }>(
          tx,
          sql`
            select count(*)::int as count,
                   coalesce(sum(${invoices.subtotalHalalas} - ${invoices.discountHalalas}), 0)::bigint as revenue
            from ${invoices}
            where ${sql.join(parts, sql` and `)}
          `,
        )
        const revenue = Number(sum?.revenue ?? 0)
        result.push({
          ...base,
          window: { from: windowFrom, to: windowTo },
          invoiceCount: Number(sum?.count ?? 0),
          revenueHalalas: revenue,
          royaltyDueHalalas: royaltyDueHalalas(revenue, unit.royaltyRateBps),
        })
      }

      const counted = result.filter((unit) => unit.window !== null)
      return {
        range: { from, to },
        timezone,
        units: result,
        totals: {
          units: result.length,
          unitsWithWindow: counted.length,
          revenueHalalas: counted.reduce((sum, unit) => sum + (unit.revenueHalalas ?? 0), 0),
          royaltyDueHalalas: counted.reduce((sum, unit) => sum + (unit.royaltyDueHalalas ?? 0), 0),
        },
        royaltyBase: 'issued_invoices_net_of_discount_ex_vat' as const,
        royaltyPaidTracked: false,
        feeCollectedTracked: false,
      }
    })
  })
}
