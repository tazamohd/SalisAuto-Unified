/** The derived facts of the vehicle & mobility registers (BLK-013 wave 2,
 *  pack AD), in one place so the presenters, the report routes and the tests
 *  compute them the same way. Nothing here is stored.
 *
 *  "Today" is the UTC calendar date, as in `compliance-derive.ts`.
 */
import type { TreadState } from '@salis/contract'
import { todayIso } from './compliance-derive'

const DAY_MS = 24 * 60 * 60 * 1000

/** Whole calendar days from `from` to `to` (both `YYYY-MM-DD`). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS)
}

/** Days a vehicle has been (or was) held: from the day it went in to the day
 *  it was released, or to today while it is still stored. In and out on the
 *  same day is 0. */
export function daysStored(storedOn: string, releasedOn: string | null, today = todayIso()): number {
  return Math.max(0, daysBetween(storedOn, releasedOn ?? today))
}

/** Days beyond the free period (D-121); null while it is not configured. */
export function chargeableDays(days: number, freeDays: number | null): number | null {
  if (freeDays === null) return null
  return Math.max(0, days - freeDays)
}

/** Accrued storage fee in halalas: chargeable days × the daily rate (D-120).
 *  Integer × integer, so no rounding is involved. Null unless both settings
 *  are configured. */
export function accruedFee(chargeable: number | null, dailyFeeHalalas: number | null): number | null {
  if (chargeable === null || dailyFeeHalalas === null) return null
  return chargeable * dailyFeeHalalas
}

/** A loan is overdue when it is out and its due-back date is before today. */
export function loanOverdue(status: string, dueBackOn: string | null, today = todayIso()): boolean {
  return status === 'out' && dueBackOn !== null && dueBackOn < today
}

/** Whole months from `from` to `to` (both `YYYY-MM-DD`), counting a month only
 *  once its day-of-month is reached. */
export function monthsBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number) as [number, number, number]
  const [ty, tm, td] = to.split('-').map(Number) as [number, number, number]
  let months = (ty - fy) * 12 + (tm - fm)
  if (td < fd) months -= 1
  return Math.max(0, months)
}

/** A tire's tread state from its latest reading and the organization's
 *  thresholds. Below the legal minimum (D-122) is strictly less than it; at or
 *  below the replace-soon depth (D-123) is "replace soon". Without a reading
 *  there is nothing to judge; without the legal minimum configured the state
 *  is `not_configured` rather than a guess. */
export function treadStateOf(
  depthTenthsMm: number | null,
  legalMin: number | null,
  replaceSoon: number | null,
): TreadState {
  if (depthTenthsMm === null) return 'no_reading'
  if (legalMin === null) {
    if (replaceSoon !== null && depthTenthsMm <= replaceSoon) return 'replace_soon'
    return 'not_configured'
  }
  if (depthTenthsMm < legalMin) return 'below_legal'
  if (replaceSoon !== null && depthTenthsMm <= replaceSoon) return 'replace_soon'
  return 'ok'
}

/** A plate or VIN as compared across tables: upper-case, letters and digits
 *  only. The seeded design data writes plates as `RUH 4821` and VINs with
 *  display spacing; a person may type either with or without it. */
export function normalizeIdent(value: string | null | undefined): string {
  return (value ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase()
}
