/** OBD: every query behind the device commands — the DTC knowledge base a
 *  re-scan offers the mock, the device's readings, and the device row a
 *  command updates.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The device itself is
 *  read through the generic collection lookup (`query.findOne`), by the
 *  service.
 */
import { and, asc, eq, isNull } from 'drizzle-orm'
import { dtcCodes, obdDevices, obdDtcReadings } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type ReadingRow = typeof obdDtcReadings.$inferSelect

/** The device's uncleared readings — what a clear closes out. */
export function listUnclearedReadings(tx: Tx, deviceId: string) {
  return tx
    .select({ dtcCode: obdDtcReadings.dtcCode, description: obdDtcReadings.description, severity: obdDtcReadings.severity })
    .from(obdDtcReadings)
    .where(and(eq(obdDtcReadings.deviceId, deviceId), eq(obdDtcReadings.cleared, false), isNull(obdDtcReadings.deletedAt)))
}

/** The first `limit` codes of the DTC knowledge base, ordered by code. */
export function listKnownCodes(tx: Tx, limit: number) {
  return tx
    .select({ code: dtcCodes.code, description: dtcCodes.description, severity: dtcCodes.severity })
    .from(dtcCodes)
    .where(isNull(dtcCodes.deletedAt))
    .orderBy(asc(dtcCodes.code))
    .limit(limit)
}

export async function insertReadings(tx: Tx, values: (typeof obdDtcReadings.$inferInsert)[]): Promise<void> {
  await tx.insert(obdDtcReadings).values(values)
}

/** Marks the device's uncleared readings cleared, keeping them as history. */
export async function markReadingsCleared(tx: Tx, deviceId: string, updatedBy: string): Promise<void> {
  await tx
    .update(obdDtcReadings)
    .set({ cleared: true, updatedBy })
    .where(and(eq(obdDtcReadings.deviceId, deviceId), eq(obdDtcReadings.cleared, false), isNull(obdDtcReadings.deletedAt)))
}

export async function updateDevice(
  tx: Tx,
  deviceId: string,
  values: { dtcCount: number; status: string; updatedBy: string },
): Promise<void> {
  await tx.update(obdDevices).set(values).where(eq(obdDevices.id, deviceId))
}

/** The device's reading history, oldest read first. */
export function listDeviceReadings(tx: Tx, deviceId: string): Promise<ReadingRow[]> {
  return tx
    .select()
    .from(obdDtcReadings)
    .where(and(eq(obdDtcReadings.deviceId, deviceId), isNull(obdDtcReadings.deletedAt)))
    .orderBy(asc(obdDtcReadings.readAt))
}
