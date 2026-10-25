/** The fuel log collection (MM-04) — one row per fill-up, as the Fuel Log
 *  screen lists it.
 *
 *  Kept in its own module and spread onto the end of `COLLECTIONS`
 *  (`registry.ts`), so a pack adding collections at once meets in one line of
 *  the shared file rather than in a hundred.
 *
 *  Module: `vehicles` — the same module the workshop-ops assets live under
 *  (tyres, storage, loaners), because a fuel log is a fact about a car the
 *  workshop owns, and the roles that manage the fleet already hold it. No cell
 *  of the RBAC matrix moves: a customer role holds `vehicles:v` for its own
 *  portal, and the `self` scope is denied outright by RLS (`r_self` in
 *  `drizzle/0096_fuel_logs.sql`), so a customer reads no workshop's fuel
 *  spend.
 *
 *  **Read-only through the generic router.** `writable` is absent, so the
 *  generic router serves the list and refuses writes: a fill's total is
 *  derived from its litres and its price, and its vehicle is resolved from a
 *  plate under the caller's RLS. Both happen in
 *  `routes/fuel-logs.ts`, which owns the writes end-to-end.
 */
import type { PgTable } from 'drizzle-orm/pg-core'
import * as s from './db/schema'
import { count, meta, sarString } from './present'
import type { CollectionDef } from './registry'

const define = <T extends PgTable>(
  def: Omit<CollectionDef, 'table' | 'present'> & {
    table: T
    present: (row: T['$inferSelect']) => unknown
  },
): CollectionDef => def as unknown as CollectionDef

const iso = (value: Date | string | null | undefined): string | null =>
  value ? new Date(value).toISOString() : null

export const FUEL_COLLECTIONS: readonly CollectionDef[] = [
  /** A fill-up. `litres` is the exact quantity the pump read (three decimals),
   *  `priceHalalasPerLitre` is the price per litre and `totalHalalas` is what
   *  the fill cost — the one derived value, computed once at write time so two
   *  readers cannot disagree about it.
   *
   *  Money crosses as integer halalas under a `*Halalas` name, the convention
   *  every other collection follows, and `totalFormatted` carries the SAR
   *  string beside it. `litres` is NUMERIC(12,3), so it arrives as a string
   *  and is numbered here rather than presented raw.
   *
   *  No reconciliation verdict is presented here: the flags need the *previous*
   *  fill on the same vehicle, which is what `GET /fuel-logs/reconciliation`
   *  is for. A row that cannot be judged against anything is not clean, and
   *  this list does not pretend otherwise — it simply does not claim. */
  define({
    key: 'fuelLogs',
    path: 'fuel-logs',
    table: s.fuelLogs,
    module: 'vehicles',
    entity: 'fuel_log',
    search: ['station', 'driverName', 'vehicleLabel'],
    sortable: ['filledAt', 'litres', 'totalHalalas', 'odometerKm', 'createdAt'],
    filterable: ['vehicleId', 'driverId', 'station'],
    defaultSort: { column: 'filledAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      vehicleId: row.vehicleId,
      vehicleLabel: row.vehicleLabel,
      litres: Number(row.litres),
      priceHalalasPerLitre: count(row.priceHalalasPerLitre),
      totalHalalas: count(row.totalHalalas),
      totalFormatted: sarString(row.totalHalalas),
      odometerKm: row.odometerKm ?? null,
      driverId: row.driverId ?? null,
      driverName: row.driverName ?? null,
      station: row.station,
      filledAt: iso(row.filledAt),
      notes: row.notes ?? null,
    }),
  }),
]
