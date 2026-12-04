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
 *  Several slots are locked in one global order, by bay and then by date, so
 *  two transactions that each hold several slots take the ones they share in
 *  the same order and cannot deadlock each other: two series, or a series and
 *  a bulk edit (`lockBaySlots`, called before the first row is written). A
 *  slot already held by the transaction is taken again at no cost, so the
 *  per-row lock in the appointments writer is harmless after it. The key uses
 *  `hashtextextended`, as the Odoo import locks do; a hash collision only
 *  makes two unrelated slots wait for each other, never lets two bookings of
 *  one slot through.
 */
import { sql } from 'drizzle-orm'
import type { Tx } from './tenant'

export interface BaySlot {
  bay: string
  date: string
}

export async function lockBaySlots(tx: Tx, orgId: string, slots: readonly BaySlot[]): Promise<void> {
  const unique = new Map<string, BaySlot>()
  for (const slot of slots) unique.set(JSON.stringify([slot.bay, slot.date]), slot)
  const ordered = [...unique.values()].sort((a, b) =>
    a.bay === b.bay ? (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) : a.bay < b.bay ? -1 : 1,
  )
  for (const { bay, date } of ordered) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`appointment-bay:${orgId}:${bay}:${date}`}, 0))`)
  }
}

export async function lockBayDates(tx: Tx, orgId: string, bay: string, dates: readonly string[]): Promise<void> {
  await lockBaySlots(tx, orgId, dates.map((date) => ({ bay, date })))
}
