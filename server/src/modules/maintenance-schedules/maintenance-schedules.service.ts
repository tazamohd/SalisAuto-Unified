/** Maintenance schedules (MM-03): the rules behind the service templates, a
 *  vehicle's schedules, recording a service, snoozing, and the reminder sweep.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns what the route sends. Queries live in
 *  `maintenance-schedules.repository.ts`. The `vehicles` grant and the
 *  staff-only check are made in the route before any of this runs; the "why"
 *  of the sweep is written at the top of `routes/maintenance-schedules.ts`.
 *
 *  The sweep only claims rungs here. Sending the notifications is the route's
 *  job, after the transaction has committed.
 */
import { ulid } from 'ulid'
import {
  MAINTENANCE_MAX_SNOOZE_DAYS,
  daysUntilExpiry,
  maintenanceNextDue,
  maintenanceScheduleCreate,
  maintenanceServicedBody,
  maintenanceShouldRemind,
  maintenanceSnoozeBody,
  maintenanceTemplateCreate,
  maintenanceTemplateUpdate,
  type MaintenanceScheduleRow,
  type MaintenanceStatus,
  type MaintenanceVehicleType,
} from '@salis/contract'
import type { z } from 'zod'
import { writeAudit } from '../../audit/audit'
import { orgTimeZone } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound, ruleViolated } from '../../http/errors'
import * as repo from './maintenance-schedules.repository'
import type { ScheduleChange, ScheduleRow, TemplateRow, VehicleRow } from './maintenance-schedules.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

type TemplateCreate = z.infer<typeof maintenanceTemplateCreate>
type TemplateUpdate = z.infer<typeof maintenanceTemplateUpdate>
type ScheduleCreate = z.infer<typeof maintenanceScheduleCreate>
type ServicedBody = z.infer<typeof maintenanceServicedBody>
type SnoozeBody = z.infer<typeof maintenanceSnoozeBody>

/** The organization's calendar day, `YYYY-MM-DD`. */
export function calendarDay(timeZone: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)
}

async function loadVehicle(tx: Tx, id: string, reader?: Principal): Promise<VehicleRow> {
  const row = await repo.findLiveVehicle(tx, id, reader)
  if (!row) throw notFound('Vehicle')
  return row
}

async function loadSchedule(tx: Tx, id: string): Promise<ScheduleRow> {
  const row = await repo.findScheduleForUpdate(tx, id)
  if (!row) throw notFound('Maintenance schedule')
  return row
}

/* ─────────────────────────────────────────────────────────── presenters */

export function templateRow(row: TemplateRow) {
  return {
    _id: row.id,
    _version: row.version,
    _createdAt: row.createdAt.toISOString(),
    _updatedAt: row.updatedAt.toISOString(),
    name: row.name,
    vehicleType: row.vehicleType as TemplateRow['vehicleType'],
    intervalKm: row.intervalKm,
    intervalDays: row.intervalDays,
    active: row.active,
  }
}

export function scheduleRow(
  schedule: ScheduleRow,
  template: TemplateRow,
  vehicle: VehicleRow,
  today: string,
): MaintenanceScheduleRow {
  const next = maintenanceNextDue({
    intervalKm: template.intervalKm,
    intervalDays: template.intervalDays,
    lastServiceKm: schedule.lastServiceKm,
    lastServiceAt: schedule.lastServiceAt,
    currentKm: vehicle.mileageKm,
    today,
    snoozedUntil: schedule.snoozedUntil,
  })
  return {
    _id: schedule.id,
    _version: schedule.version,
    _createdAt: schedule.createdAt.toISOString(),
    _updatedAt: schedule.updatedAt.toISOString(),
    vehicleId: schedule.vehicleId,
    templateId: schedule.templateId,
    templateName: template.name,
    intervalKm: template.intervalKm,
    intervalDays: template.intervalDays,
    lastServiceKm: schedule.lastServiceKm,
    lastServiceAt: schedule.lastServiceAt,
    snoozedUntil: schedule.snoozedUntil,
    currentKm: vehicle.mileageKm,
    ...next,
  }
}

function urgency(status: MaintenanceStatus): number {
  return ['unknown', 'ok', 'due_soon', 'due', 'overdue'].indexOf(status)
}

/* ─────────────────────────────────────────────────────────── templates */

export async function listTemplates(tx: Tx) {
  const rows = await repo.listTemplates(tx)
  return { rows: rows.map(templateRow) }
}

export async function createTemplate(tx: Tx, principal: Principal, body: TemplateCreate, meta: AuditMeta = {}) {
  const row = await repo.insertTemplate(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    name: body.name,
    vehicleType: body.vehicleType ?? null,
    intervalKm: body.intervalKm ?? null,
    intervalDays: body.intervalDays ?? null,
    active: body.active ?? true,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw new Error('the template was not written')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'maintenance_template',
    entityId: row.id,
    after: { name: row.name, intervalKm: row.intervalKm, intervalDays: row.intervalDays },
    ...meta,
  })
  return templateRow(row)
}

export async function updateTemplate(
  tx: Tx,
  principal: Principal,
  id: string,
  body: TemplateUpdate,
  meta: AuditMeta = {},
) {
  const current = await repo.findLiveTemplate(tx, id, { forUpdate: true })
  if (!current) throw notFound('Maintenance template')
  const merged = {
    intervalKm: body.intervalKm !== undefined ? body.intervalKm : current.intervalKm,
    intervalDays: body.intervalDays !== undefined ? body.intervalDays : current.intervalDays,
  }
  if (merged.intervalKm == null && merged.intervalDays == null) {
    throw ruleViolated('Set an interval in km, in days, or both.', 'intervalKm')
  }
  const row = await repo.updateTemplate(tx, id, { ...body, updatedBy: principal.userId, updatedAt: new Date() })
  if (!row) throw notFound('Maintenance template')
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'maintenance_template',
    entityId: id,
    after: body,
    ...meta,
  })
  return templateRow(row)
}

/* ──────────────────────────────────────────────────────── vehicle type */

export async function setVehicleType(
  tx: Tx,
  principal: Principal,
  id: string,
  vehicleType: MaintenanceVehicleType | null,
  meta: AuditMeta = {},
) {
  await loadVehicle(tx, id)
  await repo.updateVehicle(tx, id, { vehicleType, updatedBy: principal.userId, updatedAt: new Date() })
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'vehicle',
    entityId: id,
    after: { vehicleType },
    ...meta,
  })
  return { vehicleId: id, vehicleType }
}

/* ─────────────────────────────────────────────── one vehicle's schedule */

/** The vehicle's schedules with the next due computed now, most urgent
 *  first, and the templates that apply but are not yet attached. */
export async function vehicleMaintenance(tx: Tx, principal: Principal, id: string) {
  const vehicle = await loadVehicle(tx, id, principal)
  const today = calendarDay(await orgTimeZone(tx, principal.orgId))
  const joined = await repo.listVehicleSchedules(tx, id)
  const rows = joined
    .map((j) => scheduleRow(j.schedule, j.template, vehicle, today))
    .sort((a, b) => urgency(b.status) - urgency(a.status) || a.templateName.localeCompare(b.templateName))

  const attached = new Set(joined.map((j) => j.template.id))
  const applicable = await repo.listApplicableTemplates(tx, vehicle.vehicleType)
  return {
    vehicleId: id,
    vehicleType: vehicle.vehicleType,
    today,
    rows,
    available: applicable.filter((t) => !attached.has(t.id)).map(templateRow),
  }
}

/** Attach a template. The last-service reference defaults to the vehicle's
 *  own mileage and last service date. */
export async function attachTemplate(
  tx: Tx,
  principal: Principal,
  id: string,
  body: ScheduleCreate,
  meta: AuditMeta = {},
): Promise<MaintenanceScheduleRow> {
  const vehicle = await loadVehicle(tx, id)
  const template = await repo.findLiveTemplate(tx, body.templateId, { forUpdate: false })
  if (!template) throw notFound('Maintenance template')
  if (template.vehicleType && template.vehicleType !== vehicle.vehicleType) {
    throw ruleViolated('This template is written for a different vehicle type.', 'templateId')
  }
  const existing = await repo.findScheduleOnVehicle(tx, id, template.id)
  if (existing) throw ruleViolated('This template is already on the vehicle.', 'templateId')

  const lastServiceKm = body.lastServiceKm !== undefined ? body.lastServiceKm : vehicle.mileageKm
  const lastServiceAt =
    body.lastServiceAt !== undefined
      ? body.lastServiceAt
      : vehicle.lastServiceAt
        ? calendarDay(await orgTimeZone(tx, principal.orgId), vehicle.lastServiceAt)
        : null
  const row = await repo.insertSchedule(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: vehicle.branchId,
    vehicleId: id,
    templateId: template.id,
    lastServiceKm,
    lastServiceAt,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw new Error('the schedule was not written')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'vehicle_maintenance_schedule',
    entityId: row.id,
    after: { vehicleId: id, templateId: template.id, lastServiceKm, lastServiceAt },
    ...meta,
  })
  return scheduleRow(row, template, vehicle, calendarDay(await orgTimeZone(tx, principal.orgId)))
}

/* ───────────────────────────────────────────────── changing a schedule */

/** Loads a schedule with its template and vehicle, and runs `change` on it. */
async function mutate(
  tx: Tx,
  principal: Principal,
  id: string,
  change: (ctx: { tx: Tx; schedule: ScheduleRow; today: string }) => Promise<ScheduleChange>,
  audit: { action: string; after: (set: Record<string, unknown>) => Record<string, unknown> },
  meta: AuditMeta,
): Promise<MaintenanceScheduleRow> {
  const schedule = await loadSchedule(tx, id)
  const today = calendarDay(await orgTimeZone(tx, principal.orgId))
  const set = await change({ tx, schedule, today })
  const updated = await repo.updateSchedule(tx, id, { ...set, updatedBy: principal.userId, updatedAt: new Date() })
  if (!updated) throw notFound('Maintenance schedule')
  const vehicle = await loadVehicle(tx, updated.vehicleId)
  const template = await repo.findTemplateById(tx, updated.templateId)
  if (!template) throw notFound('Maintenance template')
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'vehicle_maintenance_schedule',
    entityId: id,
    after: audit.after(set),
    reason: audit.action,
    ...meta,
  })
  return scheduleRow(updated, template, vehicle, today)
}

/** Record a service: moves the reference forward, lifts any snooze and
 *  forgets the reminder rung, so the next cycle reminds afresh. */
export function recordService(tx: Tx, principal: Principal, id: string, body: ServicedBody, meta: AuditMeta = {}) {
  return mutate(
    tx,
    principal,
    id,
    async ({ today }) => {
      if (daysUntilExpiry(body.date, today) > 0) throw ruleViolated('A service cannot be dated in the future.', 'date')
      return {
        lastServiceKm: body.km,
        lastServiceAt: body.date,
        snoozedUntil: null,
        remindedStatus: null,
        remindedAt: null,
      }
    },
    { action: 'service recorded', after: (set) => ({ lastServiceKm: set.lastServiceKm, lastServiceAt: set.lastServiceAt }) },
    meta,
  )
}

export function snooze(tx: Tx, principal: Principal, id: string, body: SnoozeBody, meta: AuditMeta = {}) {
  return mutate(
    tx,
    principal,
    id,
    async ({ today }) => {
      const days = daysUntilExpiry(body.until, today)
      if (days < 1) throw ruleViolated('A snooze must end after today.', 'until')
      if (days > MAINTENANCE_MAX_SNOOZE_DAYS) {
        throw ruleViolated(`A snooze can hold a reminder for at most ${MAINTENANCE_MAX_SNOOZE_DAYS} days.`, 'until')
      }
      return { snoozedUntil: body.until }
    },
    { action: 'snoozed', after: (set) => ({ snoozedUntil: set.snoozedUntil }) },
    meta,
  )
}

export function unsnooze(tx: Tx, principal: Principal, id: string, meta: AuditMeta = {}) {
  return mutate(
    tx,
    principal,
    id,
    async () => ({ snoozedUntil: null }),
    { action: 'unsnoozed', after: () => ({ snoozedUntil: null }) },
    meta,
  )
}

/* ─────────────────────────────────────────────────────────────── sweep */

export interface ClaimedReminder {
  branchId: string | null
  plate: string
  name: string
  status: 'due' | 'overdue'
}

/** Claims one reminder rung (`due`, then `overdue`) per schedule that has
 *  reached it and is not snoozed. The rungs are recorded here, inside the
 *  transaction; the caller sends the notifications after the commit. */
export async function claimReminders(
  tx: Tx,
  principal: Principal,
): Promise<{ out: ClaimedReminder[]; snoozed: number; checked: number }> {
  const today = calendarDay(await orgTimeZone(tx, principal.orgId))
  const joined = await repo.listSweepCandidates(tx)
  const out: ClaimedReminder[] = []
  let snoozed = 0
  for (const { schedule, template, vehicle } of joined) {
    const next = maintenanceNextDue({
      intervalKm: template.intervalKm,
      intervalDays: template.intervalDays,
      lastServiceKm: schedule.lastServiceKm,
      lastServiceAt: schedule.lastServiceAt,
      currentKm: vehicle.mileageKm,
      today,
      snoozedUntil: schedule.snoozedUntil,
    })
    if (next.snoozed && (next.status === 'due' || next.status === 'overdue')) {
      snoozed += 1
      continue
    }
    const last = (schedule.remindedStatus as MaintenanceStatus | null) ?? null
    if (!maintenanceShouldRemind(next.status, last)) continue
    const status = next.status as 'due' | 'overdue'
    // Claim the rung: only the sweep that still sees the old value wins.
    const won = await repo.claimReminderRung(tx, schedule.id, last, {
      remindedStatus: status,
      remindedAt: new Date(),
      updatedBy: principal.userId,
      updatedAt: new Date(),
    })
    if (!won) continue
    out.push({ branchId: vehicle.branchId, plate: vehicle.plate, name: template.name, status })
  }
  return { out, snoozed, checked: joined.length }
}
