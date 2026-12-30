/** Tyre management: the queries behind a tread measurement — the locked
 *  tyre, the append-only ledger row, the tyre's current reading — and the
 *  counts the tyre summary is made of.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. RLS confines every one
 *  to the caller's organization.
 */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { LEGAL_MIN_TREAD_TENTHS } from '@salis/contract'
import { tyreMeasurements, tyres, tyreSets } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type TyreRow = typeof tyres.$inferSelect
export type TyreMeasurementRow = typeof tyreMeasurements.$inferSelect

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** The live tyre, locked `FOR UPDATE` while a reading is recorded on it. */
export async function findLiveTyreForUpdate(tx: Tx, id: string): Promise<TyreRow | undefined> {
  const [tyre] = await tx
    .select()
    .from(tyres)
    .where(and(eq(tyres.id, id), isNull(tyres.deletedAt)))
    .limit(1)
    .for('update')
  return tyre
}

export async function insertMeasurement(
  tx: Tx,
  values: typeof tyreMeasurements.$inferInsert,
): Promise<TyreMeasurementRow | undefined> {
  const [row] = await tx.insert(tyreMeasurements).values(values).returning()
  return row
}

/** Makes a reading the tyre's current one when the tyre is still at
 *  `version`; `undefined` when it moved on. */
export async function setLatestTread(
  tx: Tx,
  tyre: { id: string; version: number },
  treadTenthsMm: number,
  measuredAt: Date,
  userId: string,
): Promise<{ id: string } | undefined> {
  const [updated] = await tx
    .update(tyres)
    .set({ latestTreadTenthsMm: treadTenthsMm, lastMeasuredAt: measuredAt, updatedBy: userId })
    .where(and(eq(tyres.id, tyre.id), eq(tyres.version, tyre.version)))
    .returning({ id: tyres.id })
  return updated
}

/* ───────────────────────────────────────────────────────────── summary */

export function countSetsByStatus(tx: Tx) {
  return rows<{ status: string; sets: number }>(
    tx,
    sql`select status, count(*)::int as sets from ${tyreSets}
         where deleted_at is null group by status order by status`,
  )
}

export async function tyreTreadTotals(tx: Tx) {
  const [tyreTotals] = await rows<{ tyres: number; measured: number; below: number }>(
    tx,
    sql`select count(*)::int as tyres,
               count(*) filter (where latest_tread_tenths_mm is not null)::int as measured,
               count(*) filter (where latest_tread_tenths_mm < ${LEGAL_MIN_TREAD_TENTHS})::int as below
          from ${tyres} where deleted_at is null`,
  )
  return tyreTotals
}

export async function countMeasurements(tx: Tx) {
  const [ledger] = await rows<{ measurements: number }>(
    tx,
    sql`select count(*)::int as measurements from ${tyreMeasurements}`,
  )
  return ledger
}
