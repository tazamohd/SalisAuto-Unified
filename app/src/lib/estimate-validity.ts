/** How long an estimate's price stands (FIX-010).
 *
 *  **The source.** `estimates.valid_until`, a `timestamptz` set on create
 *  (`estimateCreate.validUntil`) and served on every estimate row
 *  (`estimateRow.validUntil`). Nothing else decides it: no default period is
 *  assumed when the column is empty, because a validity date is a term of a
 *  priced document and a screen inventing one would be quoting on the shop's
 *  behalf.
 *
 *  **How the instant reads.** The stored value is the last instant the price
 *  holds. It is shown as a calendar day in the workshop's time, Riyadh
 *  (`formatDualDate`), so a quote valid until 23:59 on 31 October does not
 *  read as 1 November in a browser set to another zone. A form that asks for
 *  a day stores the end of that day in Riyadh — `T23:59:59+03:00` (Saudi
 *  Arabia keeps no daylight saving) — not the end of the day wherever the
 *  browser happens to be.
 *
 *  **When it has lapsed.** Strictly after that instant, the contract's
 *  `checkEstimateFresh` rule — the one the server runs before it approves —
 *  or when the estimate has been marked `expired`, whatever its date says.
 *  `tests/unit/estimate-validity.test.ts` holds this copy to the contract's
 *  rule, so the screen cannot call a quote live that the server will refuse.
 *
 *  `unknown` is a row that does not carry the field at all (the fixture
 *  build); `none` is a row the server served with no date. They are kept
 *  apart so the screen never states "no validity date" about a row it simply
 *  could not read. */
export type EstimateValidity =
  | { kind: 'unknown' }
  | { kind: 'none' }
  | { kind: 'valid'; until: string }
  | { kind: 'lapsed'; until: string | null }

export function estimateValidity(
  estimate: { status?: string; validUntil?: string | null },
  now: number = Date.now(),
): EstimateValidity {
  const until = estimate.validUntil
  const parsed = typeof until === 'string' ? Date.parse(until) : Number.NaN
  const dated = typeof until === 'string' && !Number.isNaN(parsed)
  if (estimate.status === 'expired') return { kind: 'lapsed', until: dated ? until : null }
  if (dated) return parsed < now ? { kind: 'lapsed', until } : { kind: 'valid', until }
  if (until === undefined) return { kind: 'unknown' }
  return { kind: 'none' }
}

/** The instant a quote form's chosen day ends, in the workshop's time. `''`
 *  (no day chosen) is no date at all. */
export function endOfWorkshopDay(day: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null
  const at = new Date(`${day}T23:59:59+03:00`)
  if (Number.isNaN(at.getTime())) return null
  /* 30 February parses, as 2 March: a day that does not come back as itself
   * was not a day. Riyadh is UTC+3 all year, so adding 3 hours to the instant
   * reads its Riyadh calendar day straight off the UTC fields. */
  const riyadh = new Date(at.getTime() + 3 * 3_600_000).toISOString().slice(0, 10)
  return riyadh === day ? at.toISOString() : null
}
