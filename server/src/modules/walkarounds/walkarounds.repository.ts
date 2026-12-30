/** Walkarounds: every query behind recording a vehicle walkaround, attaching
 *  a photo to one, and the walkaround summary.
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to what the caller may see — and returns
 *  rows, or `undefined` when nothing matched.
 */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { vehicles, vehicleWalkarounds, workshopPhotos } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type WalkaroundRow = typeof vehicleWalkarounds.$inferSelect
export type WalkaroundPhotoRow = typeof workshopPhotos.$inferSelect

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** A live vehicle's plate and make/model. */
export async function findVehicleLabelParts(
  tx: Tx,
  id: string,
): Promise<{ plate: string; makeModel: string } | undefined> {
  const [vehicle] = await tx
    .select({ plate: vehicles.plate, makeModel: vehicles.makeModel })
    .from(vehicles)
    .where(and(eq(vehicles.id, id), isNull(vehicles.deletedAt)))
    .limit(1)
  return vehicle
}

export async function insertWalkaround(
  tx: Tx,
  values: typeof vehicleWalkarounds.$inferInsert,
): Promise<WalkaroundRow | undefined> {
  const [row] = await tx.insert(vehicleWalkarounds).values(values).returning()
  return row
}

export async function insertWalkaroundPhoto(
  tx: Tx,
  values: typeof workshopPhotos.$inferInsert,
): Promise<WalkaroundPhotoRow | undefined> {
  const [row] = await tx.insert(workshopPhotos).values(values).returning()
  return row
}

export interface WalkaroundTotals {
  total: number
  checkin: number
  checkout: number
  with_damage: number
  marks: number
}

/** Counts over every live walkaround. */
export async function walkaroundTotals(tx: Tx): Promise<WalkaroundTotals | undefined> {
  const [totals] = await rows<WalkaroundTotals>(
    tx,
    sql`
          select count(*)::int as total,
                 count(*) filter (where kind = 'checkin')::int as checkin,
                 count(*) filter (where kind = 'checkout')::int as checkout,
                 count(*) filter (where damage_count > 0)::int as with_damage,
                 coalesce(sum(damage_count), 0)::int as marks
            from ${vehicleWalkarounds}
           where deleted_at is null
        `,
  )
  return totals
}

/** How many live photos were taken for walkarounds. */
export async function walkaroundPhotoCount(tx: Tx): Promise<{ photos: number } | undefined> {
  const [photos] = await rows<{ photos: number }>(
    tx,
    sql`select count(*)::int as photos from ${workshopPhotos}
             where deleted_at is null and purpose = 'walkaround'`,
  )
  return photos
}
