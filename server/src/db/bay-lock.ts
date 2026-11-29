/** Serialise bookings of one bay on one date.
 *
 *  The bay rule (`checkBayFree`) reads the bookings that already exist and
 *  refuses an overlap. Two requests for the same slot that run at the same
 *  time each read an empty bay, each pass the check and each insert, so the
 *  bay is double-booked even though both ran the rule. Nothing in the table
 *  stops it: an overlap of minute ranges is not a unique key.
 *
 *  This takes a transaction-scoped advisory lock per (organization, bay,
 *  date) before the read. The second request waits until the first commits
 *  or rolls back, then reads the bay with the first booking in it. The lock
 *  is released with the transaction; no row or table is locked, so bookings
 *  of other bays and other dates are not held up.
 *
 *  Several dates are locked in sorted order, so two series that share dates
 *  take them in the same order and cannot deadlock each other. The key uses
 *  `hashtextextended`, as the Odoo import locks do; a hash collision only
 *  makes two unrelated slots wait for each other, never lets two bookings of
 *  one slot through.
 */
import { sql } from 'drizzle-orm'
import type { Tx } from './tenant'

export async function lockBayDates(tx: Tx, orgId: string, bay: string, dates: readonly string[]): Promise<void> {
  const unique = [...new Set(dates)].sort()
  for (const date of unique) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`appointment-bay:${orgId}:${bay}:${date}`}, 0))`)
  }
}
