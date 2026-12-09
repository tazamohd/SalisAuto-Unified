/** Odometer history and rollback check (CC-04).
 *
 *  The one writer of `odometer_readings` and the one mover of
 *  `vehicles.mileage_km`. Each capture point (job card check-in, walkaround,
 *  delivery sign-off) calls `recordOdometerReading` inside its own transaction,
 *  so the history row and the vehicle's latest reading are written atomically
 *  with the capture.
 *
 *  A reading lower than the vehicle's highest earlier reading — the peak of its
 *  existing history and its current `mileage_km` — is a rollback. It is refused
 *  unless the capture carries a supervisor override with a reason, and is then
 *  recorded `flagged` with the override stamped. The override needs the
 *  `approvals` approve grant (a supervisor) and is stamped with the signed-in
 *  principal, never a user named in the payload. `odometerRollbackToleranceKm`
 *  (an org setting, NULL = zero) widens the band below the peak a reading may
 *  sit before it is treated as a rollback.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { OdometerSource } from '@salis/contract'
import { odometerReadings, orgSettings, vehicles } from './db/schema'
import type { Principal, Tx } from './db/tenant'
import { forbidden, notFound, ruleViolated } from './http/errors'
import { crossDueServiceReminders } from './service-reminders'
import { mayApprove } from './security/permissions'

export interface OdometerOverrideInput {
  reason: string
  supervisorId?: string
}

export interface RecordOdometerReadingInput {
  vehicleId: string
  jobCardId: string | null
  source: OdometerSource
  km: number
  override?: OdometerOverrideInput | null
}

/** The rollback tolerance from the org row, in whole km. NULL (not configured)
 *  reads as zero: with no tolerance any decrease is a rollback. */
async function rollbackTolerance(tx: Tx, orgId: string): Promise<number> {
  const [row] = await tx
    .select({ value: orgSettings.odometerRollbackToleranceKm })
    .from(orgSettings)
    .where(
      and(eq(orgSettings.orgId, orgId), isNull(orgSettings.branchId), isNull(orgSettings.deletedAt)),
    )
    .limit(1)
  const value = row?.value
  return value == null ? 0 : Number(value)
}

export async function recordOdometerReading(
  tx: Tx,
  principal: Principal,
  input: RecordOdometerReadingInput,
): Promise<void> {
  const [vehicle] = await tx
    .select({ id: vehicles.id, branchId: vehicles.branchId, mileageKm: vehicles.mileageKm })
    .from(vehicles)
    .where(
      and(eq(vehicles.id, input.vehicleId), eq(vehicles.orgId, principal.orgId), isNull(vehicles.deletedAt)),
    )
    .limit(1)
    .for('update')
  if (!vehicle) throw notFound('Vehicle')

  const tolerance = await rollbackTolerance(tx, principal.orgId)
  const [peak] = await tx
    .select({ max: sql<number>`coalesce(max(${odometerReadings.km}), 0)` })
    .from(odometerReadings)
    .where(
      and(
        eq(odometerReadings.vehicleId, input.vehicleId),
        eq(odometerReadings.orgId, principal.orgId),
        isNull(odometerReadings.deletedAt),
      ),
    )
  const highestEarlier = Math.max(Number(vehicle.mileageKm ?? 0), Number(peak?.max ?? 0))
  const rollback = input.km < highestEarlier - tolerance

  let flagged = false
  let overrideBy: string | null = null
  let overrideReason: string | null = null
  let overrideAt: Date | null = null

  if (rollback) {
    const reason = input.override?.reason?.trim()
    if (!reason) {
      /* Both languages travel with the refusal: the person at the counter acts
       * on this sentence at the form, and the client shows the server's own
       * wording rather than re-deriving it (audit H3/B5). */
      const refusal = `This odometer reading (${input.km} km) is lower than the vehicle's highest recorded reading (${highestEarlier} km) and needs a supervisor override.`
      throw ruleViolated(refusal, 'odometerKm', {
        en: refusal,
        ar: `قراءة العداد هذه (${input.km} كم) أقل من أعلى قراءة مسجلة للمركبة (${highestEarlier} كم) وتحتاج إلى تجاوز من المشرف.`,
      })
    }
    /* The override is the acting principal's own and needs the approve grant.
     * A named `supervisorId` that is someone else cannot be honoured: that
     * person has not authenticated on this request, so stamping their id would
     * forge the audit trail. A supervisor records the rollback themselves. */
    if (input.override?.supervisorId && input.override.supervisorId !== principal.userId) {
      throw forbidden('A rollback override is recorded by the supervisor who is signed in; it cannot be given on their behalf.')
    }
    if (!mayApprove(principal)) {
      throw forbidden('Only a supervisor with approval authority may override a lower odometer reading.')
    }
    flagged = true
    overrideBy = principal.userId
    overrideReason = reason
    overrideAt = new Date()
  }

  await tx.insert(odometerReadings).values({
    id: ulid(),
    orgId: principal.orgId,
    branchId: vehicle.branchId ?? principal.branchId,
    vehicleId: input.vehicleId,
    jobCardId: input.jobCardId,
    source: input.source,
    km: input.km,
    recordedBy: principal.userId,
    flagged,
    overrideBy,
    overrideReason,
    overrideAt,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  await tx
    .update(vehicles)
    .set({ mileageKm: input.km, updatedBy: principal.userId })
    .where(eq(vehicles.id, input.vehicleId))

  /* The km half of the service-reminder rule: a reading that reaches a
   * reminder's threshold makes it due in the same transaction as the capture
   * itself — the reading is the fact, the reminder's due-ness is its
   * consequence. No notification is filed here; the reminder list's sweep
   * files it after its own commit (`service-reminders.ts`). */
  await crossDueServiceReminders(tx, principal.orgId, input.vehicleId, input.km)
}
