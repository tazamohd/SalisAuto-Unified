/** Vehicle storage: every query behind checking a vehicle or tyre set into a
 *  slot, releasing it, and the storage summary.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The locking reads take
 *  `FOR UPDATE`; the release update carries the version it expects, so a
 *  concurrent change shows up here as `undefined` and the service decides
 *  what that means.
 */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { storageSlots, storedItems, tyreSets, vehicles } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type SlotRow = typeof storageSlots.$inferSelect
export type StoredItemRow = typeof storedItems.$inferSelect
export type VehicleRow = typeof vehicles.$inferSelect
export type TyreSetRow = typeof tyreSets.$inferSelect

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ────────────────────────────────────────────────────────────── check in */

/** A live slot, locked: two counters checking into it serialise here. */
export async function lockLiveSlot(tx: Tx, id: string): Promise<SlotRow | undefined> {
  const [row] = await tx
    .select()
    .from(storageSlots)
    .where(and(eq(storageSlots.id, id), isNull(storageSlots.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

/** What the slot holds now, if anything. */
export async function findOccupant(tx: Tx, slotId: string): Promise<{ label: string } | undefined> {
  const [row] = await tx
    .select({ label: storedItems.label })
    .from(storedItems)
    .where(and(eq(storedItems.slotId, slotId), eq(storedItems.status, 'stored'), isNull(storedItems.deletedAt)))
    .limit(1)
  return row
}

export async function findLiveVehicle(tx: Tx, id: string): Promise<VehicleRow | undefined> {
  const [row] = await tx
    .select()
    .from(vehicles)
    .where(and(eq(vehicles.id, id), isNull(vehicles.deletedAt)))
    .limit(1)
  return row
}

export async function findLiveTyreSet(tx: Tx, id: string): Promise<TyreSetRow | undefined> {
  const [row] = await tx
    .select()
    .from(tyreSets)
    .where(and(eq(tyreSets.id, id), isNull(tyreSets.deletedAt)))
    .limit(1)
  return row
}

/** The owner of a vehicle, by id alone. */
export async function findVehicleOwner(
  tx: Tx,
  vehicleId: string,
): Promise<{ customerId: string | null } | undefined> {
  const [row] = await tx
    .select({ customerId: vehicles.customerId })
    .from(vehicles)
    .where(eq(vehicles.id, vehicleId))
    .limit(1)
  return row
}

/** A stay already open for this vehicle — or, with no vehicle, this tyre set. */
export async function findStoredItemFor(
  tx: Tx,
  vehicleId: string | null,
  tyreSetId: string | null,
): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: storedItems.id })
    .from(storedItems)
    .where(
      and(
        eq(storedItems.status, 'stored'),
        isNull(storedItems.deletedAt),
        vehicleId ? eq(storedItems.vehicleId, vehicleId) : eq(storedItems.tyreSetId, tyreSetId as string),
      ),
    )
    .limit(1)
  return row
}

export async function insertStoredItem(
  tx: Tx,
  values: typeof storedItems.$inferInsert,
): Promise<StoredItemRow | undefined> {
  const [row] = await tx.insert(storedItems).values(values).returning()
  return row
}

/* ─────────────────────────────────────────────────────────────── release */

export async function lockLiveStoredItem(tx: Tx, id: string): Promise<StoredItemRow | undefined> {
  const [row] = await tx
    .select()
    .from(storedItems)
    .where(and(eq(storedItems.id, id), isNull(storedItems.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

/** Updates the stay only if it is still at `version`. */
export async function updateStoredItemAtVersion(
  tx: Tx,
  id: string,
  version: number,
  values: Partial<typeof storedItems.$inferInsert>,
): Promise<StoredItemRow | undefined> {
  const [row] = await tx
    .update(storedItems)
    .set(values)
    .where(and(eq(storedItems.id, id), eq(storedItems.version, version)))
    .returning()
  return row
}

/* ────────────────────────────────────────────────────────────── summary */

export interface SlotTotals {
  total: number
  active: number
  occupied: number
  free: number
}

export async function slotTotals(tx: Tx): Promise<SlotTotals | undefined> {
  const [row] = await rows<SlotTotals>(
    tx,
    sql`
      select count(*)::int as total,
             count(*) filter (where s.status = 'active')::int as active,
             count(*) filter (where exists (
               select 1 from ${storedItems} i
                where i.slot_id = s.id and i.status = 'stored' and i.deleted_at is null))::int as occupied,
             count(*) filter (where s.status = 'active' and not exists (
               select 1 from ${storedItems} i
                where i.slot_id = s.id and i.status = 'stored' and i.deleted_at is null))::int as free
        from ${storageSlots} s
       where s.deleted_at is null
    `,
  )
  return row
}

export interface ItemTotals {
  stored: number
  released: number
  vehicles: number
  tyre_sets: number
  accrued: string | number
  recorded: string | number
}

/** Accrued is what the stays in storage would cost if released now — the
 *  same every-started-day rule `storageFeeHalalas` applies, in SQL, in
 *  integer halalas. */
export async function itemTotals(tx: Tx): Promise<ItemTotals | undefined> {
  const [row] = await rows<ItemTotals>(
    tx,
    sql`
      select count(*) filter (where status = 'stored')::int as stored,
             count(*) filter (where status = 'released')::int as released,
             count(*) filter (where status = 'stored' and kind = 'vehicle')::int as vehicles,
             count(*) filter (where status = 'stored' and kind = 'tyre_set')::int as tyre_sets,
             coalesce(sum(greatest(1, ceil(extract(epoch from (now() - checked_in_at)) / 86400))::bigint
                          * daily_rate_halalas) filter (where status = 'stored'), 0)::bigint as accrued,
             coalesce(sum(fee_halalas) filter (where status = 'released'), 0)::bigint as recorded
        from ${storedItems}
       where deleted_at is null
    `,
  )
  return row
}
