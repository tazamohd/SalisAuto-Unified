/** Odometer history and rollback check (CC-04).
 *
 *  One row per odometer reading captured at the three existing points — job
 *  card check-in, a digital walkaround, and delivery sign-off — plus the
 *  vehicle record's `mileageKm`, which stays the car's latest known reading.
 *
 *  A reading lower than the vehicle's highest earlier reading is a rollback
 *  and is refused unless the capture carries a supervisor override with a
 *  reason; `odometerRollbackToleranceKm` (an org setting) widens the band a
 *  reading may fall below the peak before it is treated as a rollback.
 */
import { z } from 'zod'
import { isoDateTime, ulid } from '../primitives'
import { appRow } from './common'

export const odometerSource = z.enum(['checkin', 'walkaround', 'delivery'])
export type OdometerSource = z.infer<typeof odometerSource>

/** The supervisor override a rollback reading must carry. The reason is what
 *  the supervisor records; `supervisorId` is optional and, when given, must be
 *  the signed-in supervisor (the server stamps the principal, never a named
 *  user). */
export const odometerOverride = z.object({
  reason: z.string().trim().min(1).max(500),
  supervisorId: ulid.optional(),
})
export type OdometerOverride = z.infer<typeof odometerOverride>

export const odometerReadingRow = appRow({
  vehicleId: ulid,
  jobCardId: ulid.nullable(),
  source: odometerSource,
  km: z.number().int().min(0).max(9_999_999),
  recordedBy: ulid,
  recordedAt: isoDateTime,
  flagged: z.boolean(),
  overrideBy: ulid.nullable(),
  overrideReason: z.string().nullable(),
  overrideAt: isoDateTime.nullable(),
})
export type OdometerReadingRow = z.infer<typeof odometerReadingRow>
