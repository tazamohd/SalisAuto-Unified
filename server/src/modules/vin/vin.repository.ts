/** VIN Decoder: every query behind the decode log and writing a decoded VIN
 *  onto a vehicle.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The decode and the
 *  vehicle themselves are read by the service through the generic collection
 *  lookup (`query.findOne`), under the caller's RLS.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { vehicles, vinDecodes } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type VinDecodeRecord = typeof vinDecodes.$inferSelect
export type VehicleRecord = typeof vehicles.$inferSelect

async function rows<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ───────────────────────────────────────────────────────────── decode log */

export async function insertDecode(tx: Tx, values: typeof vinDecodes.$inferInsert): Promise<VinDecodeRecord | undefined> {
  const [row] = await tx.insert(vinDecodes).values(values).returning()
  return row
}

export interface DecodeTotals {
  total: number
  today: number
  matched: number
  unmatched: number
  invalid: number
  saved: number
}

/** Counts over every live logged decode. */
export async function decodeTotals(tx: Tx): Promise<DecodeTotals | undefined> {
  /* "Today" is the Riyadh calendar day — the one the workshop works in. */
  const [totals] = await rows<DecodeTotals>(
    tx,
    sql`
      select
        count(*)::int                                                  as total,
        count(*) filter (where (${vinDecodes.createdAt} at time zone 'Asia/Riyadh')::date
                             = (now() at time zone 'Asia/Riyadh')::date)::int as today,
        count(*) filter (where ${vinDecodes.matched})::int             as matched,
        count(*) filter (where not ${vinDecodes.matched})::int         as unmatched,
        count(*) filter (where not ${vinDecodes.valid})::int           as invalid,
        count(*) filter (where ${vinDecodes.vehicleId} is not null)::int as saved
      from ${vinDecodes}
      where ${vinDecodes.deletedAt} is null
    `,
  )
  return totals
}

export async function markDecodeSaved(
  tx: Tx,
  id: string,
  values: Partial<typeof vinDecodes.$inferInsert>,
): Promise<VinDecodeRecord | undefined> {
  const [row] = await tx.update(vinDecodes).set(values).where(eq(vinDecodes.id, id)).returning()
  return row
}

/* ──────────────────────────────────────────────────────────────── vehicles */

/** A live vehicle other than `exceptVehicleId` that already carries `vin`. */
export async function findOtherVehicleWithVin(tx: Tx, vin: string, exceptVehicleId: string) {
  const [taken] = await tx
    .select({ id: vehicles.id })
    .from(vehicles)
    .where(and(eq(vehicles.vin, vin), isNull(vehicles.deletedAt), sql`${vehicles.id} <> ${exceptVehicleId}`))
    .limit(1)
  return taken
}

export async function updateVehicle(
  tx: Tx,
  id: string,
  values: Partial<typeof vehicles.$inferInsert>,
): Promise<VehicleRecord | undefined> {
  const [row] = await tx.update(vehicles).set(values).where(eq(vehicles.id, id)).returning()
  return row
}
