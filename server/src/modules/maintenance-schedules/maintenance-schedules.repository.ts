/** Maintenance schedules (MM-03): every query behind the service templates,
 *  a vehicle's type, the schedules attached to a vehicle, and the reminder
 *  sweep.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so row
 *  level security already narrows the caller to their tenant) and returns
 *  rows, or `undefined` when nothing matched.
 */
import { and, eq, isNull, or } from 'drizzle-orm'
import { maintenanceTemplates, vehicleMaintenanceSchedules, vehicles } from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import { assignedVehicles } from '../collections/own-scope.repository'

export type VehicleRow = typeof vehicles.$inferSelect
export type TemplateRow = typeof maintenanceTemplates.$inferSelect
export type ScheduleRow = typeof vehicleMaintenanceSchedules.$inferSelect
export type ScheduleChange = Partial<typeof vehicleMaintenanceSchedules.$inferInsert>

/* ─────────────────────────────────────────────────────────── templates */

export function listTemplates(tx: Tx) {
  return tx
    .select()
    .from(maintenanceTemplates)
    .where(isNull(maintenanceTemplates.deletedAt))
    .orderBy(maintenanceTemplates.name, maintenanceTemplates.id)
}

export async function insertTemplate(
  tx: Tx,
  values: typeof maintenanceTemplates.$inferInsert,
): Promise<TemplateRow | undefined> {
  const [row] = await tx.insert(maintenanceTemplates).values(values).returning()
  return row
}

/** A live template by id; with `forUpdate` it is locked for the change. */
export async function findLiveTemplate(
  tx: Tx,
  id: string,
  { forUpdate }: { forUpdate: boolean },
): Promise<TemplateRow | undefined> {
  const query = tx
    .select()
    .from(maintenanceTemplates)
    .where(and(eq(maintenanceTemplates.id, id), isNull(maintenanceTemplates.deletedAt)))
    .limit(1)
  const [row] = forUpdate ? await query.for('update') : await query
  return row
}

/** A template by id, deleted or not: a schedule keeps reading its template. */
export async function findTemplateById(tx: Tx, id: string): Promise<TemplateRow | undefined> {
  const [row] = await tx.select().from(maintenanceTemplates).where(eq(maintenanceTemplates.id, id)).limit(1)
  return row
}

export async function updateTemplate(
  tx: Tx,
  id: string,
  values: Partial<typeof maintenanceTemplates.$inferInsert>,
): Promise<TemplateRow | undefined> {
  const [row] = await tx.update(maintenanceTemplates).set(values).where(eq(maintenanceTemplates.id, id)).returning()
  return row
}

/** The active templates that apply to a vehicle of this type: the general
 *  ones, plus those written for the type when the vehicle has one. */
export function listApplicableTemplates(tx: Tx, vehicleType: string | null) {
  return tx
    .select()
    .from(maintenanceTemplates)
    .where(
      and(
        isNull(maintenanceTemplates.deletedAt),
        eq(maintenanceTemplates.active, true),
        vehicleType
          ? or(isNull(maintenanceTemplates.vehicleType), eq(maintenanceTemplates.vehicleType, vehicleType))
          : isNull(maintenanceTemplates.vehicleType),
      ),
    )
    .orderBy(maintenanceTemplates.name)
}

/* ──────────────────────────────────────────────────────────── vehicles */

/** `reader` keeps a technician to the vehicles of their own jobs. */
export async function findLiveVehicle(tx: Tx, id: string, reader?: Principal): Promise<VehicleRow | undefined> {
  const [row] = await tx
    .select()
    .from(vehicles)
    .where(and(eq(vehicles.id, id), isNull(vehicles.deletedAt), reader ? assignedVehicles(tx, reader) : undefined))
    .limit(1)
  return row
}

export async function updateVehicle(tx: Tx, id: string, values: Partial<typeof vehicles.$inferInsert>): Promise<void> {
  await tx.update(vehicles).set(values).where(eq(vehicles.id, id))
}

/* ─────────────────────────────────────────────────────────── schedules */

/** A vehicle's live schedules, each with its template. */
export function listVehicleSchedules(tx: Tx, vehicleId: string) {
  return tx
    .select({ schedule: vehicleMaintenanceSchedules, template: maintenanceTemplates })
    .from(vehicleMaintenanceSchedules)
    .innerJoin(maintenanceTemplates, eq(maintenanceTemplates.id, vehicleMaintenanceSchedules.templateId))
    .where(and(eq(vehicleMaintenanceSchedules.vehicleId, vehicleId), isNull(vehicleMaintenanceSchedules.deletedAt)))
}

/** The live schedule of this template on this vehicle, if one is attached. */
export async function findScheduleOnVehicle(
  tx: Tx,
  vehicleId: string,
  templateId: string,
): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: vehicleMaintenanceSchedules.id })
    .from(vehicleMaintenanceSchedules)
    .where(
      and(
        eq(vehicleMaintenanceSchedules.vehicleId, vehicleId),
        eq(vehicleMaintenanceSchedules.templateId, templateId),
        isNull(vehicleMaintenanceSchedules.deletedAt),
      ),
    )
    .limit(1)
  return row
}

export async function insertSchedule(
  tx: Tx,
  values: typeof vehicleMaintenanceSchedules.$inferInsert,
): Promise<ScheduleRow | undefined> {
  const [row] = await tx.insert(vehicleMaintenanceSchedules).values(values).returning()
  return row
}

/** A live schedule, locked for the change about to be made to it. */
export async function findScheduleForUpdate(tx: Tx, id: string): Promise<ScheduleRow | undefined> {
  const [row] = await tx
    .select()
    .from(vehicleMaintenanceSchedules)
    .where(and(eq(vehicleMaintenanceSchedules.id, id), isNull(vehicleMaintenanceSchedules.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

export async function updateSchedule(tx: Tx, id: string, values: ScheduleChange): Promise<ScheduleRow | undefined> {
  const [row] = await tx
    .update(vehicleMaintenanceSchedules)
    .set(values)
    .where(eq(vehicleMaintenanceSchedules.id, id))
    .returning()
  return row
}

/* ─────────────────────────────────────────────────────────────── sweep */

/** Every live schedule on a live vehicle whose template is active, with the
 *  template and the vehicle the due date is computed from. */
export function listSweepCandidates(tx: Tx) {
  return tx
    .select({ schedule: vehicleMaintenanceSchedules, template: maintenanceTemplates, vehicle: vehicles })
    .from(vehicleMaintenanceSchedules)
    .innerJoin(maintenanceTemplates, eq(maintenanceTemplates.id, vehicleMaintenanceSchedules.templateId))
    .innerJoin(vehicles, eq(vehicles.id, vehicleMaintenanceSchedules.vehicleId))
    .where(
      and(
        isNull(vehicleMaintenanceSchedules.deletedAt),
        isNull(vehicles.deletedAt),
        eq(maintenanceTemplates.active, true),
      ),
    )
}

/** Claim a reminder rung: the conditional UPDATE only matches while the
 *  schedule still holds `last`, so only the sweep that still sees the old
 *  value wins. Returns the claimed row's id, or `undefined` when it lost. */
export async function claimReminderRung(
  tx: Tx,
  id: string,
  last: string | null,
  values: ScheduleChange,
): Promise<{ id: string } | undefined> {
  const won = await tx
    .update(vehicleMaintenanceSchedules)
    .set(values)
    .where(
      and(
        eq(vehicleMaintenanceSchedules.id, id),
        last === null
          ? isNull(vehicleMaintenanceSchedules.remindedStatus)
          : eq(vehicleMaintenanceSchedules.remindedStatus, last),
      ),
    )
    .returning({ id: vehicleMaintenanceSchedules.id })
  return won[0]
}
