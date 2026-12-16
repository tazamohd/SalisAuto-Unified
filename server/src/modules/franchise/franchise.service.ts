/** Franchise (BLK-013): what each franchise unit owes in royalty, computed
 *  from the invoices its branch actually issued, clipped to the requested
 *  range and the agreement's own dates.
 *
 *  The arithmetic is `royaltyDueHalalas` from `@salis/contract`. Queries live
 *  in `franchise.repository.ts`; the grants (`admin:v` and `invoices:v`) and
 *  the `from` / `to` checks are the route's.
 */
import { royaltyDueHalalas } from '@salis/contract'
import { orgTimeZone } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import * as repo from './franchise.repository'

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

/** The royalty summary over `from`..`to` (either may be null: open). */
export async function summariseRoyalties(tx: Tx, principal: Principal, from: string | null, to: string | null) {
  const timezone = await orgTimeZone(tx, principal.orgId)

  const units = await repo.listFranchiseUnits(tx)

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
    /* A prospect, or an agreement that does not overlap the range, has no
     * royalty window: null figures, not a zero that reads like "owes
     * nothing". */
    if (unit.status === 'prospect' || (windowTo !== null && windowTo < windowFrom)) {
      result.push({ ...base, window: null, invoiceCount: null, revenueHalalas: null, royaltyDueHalalas: null })
      continue
    }

    const sum = await repo.sumIssuedInvoices(tx, {
      branchId: unit.branchId,
      from: windowFrom,
      to: windowTo,
      timezone,
    })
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
}
