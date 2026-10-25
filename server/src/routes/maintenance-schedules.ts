/** Maintenance schedules and service-due reminders (MM-03).
 *
 *  - `GET/POST /maintenance-templates`, `PATCH /maintenance-templates/:id` —
 *    the workshop's own list of "every N km / N days" services, optionally for
 *    one vehicle type.
 *  - `PUT /vehicles/:id/vehicle-type` — classify a vehicle so type-specific
 *    templates apply to it.
 *  - `GET /vehicles/:id/maintenance` — the vehicle's schedules with the next
 *    due computed now (`maintenanceNextDue`); this is what the vehicle screen
 *    shows. Also lists the templates that apply but are not yet attached.
 *  - `POST /vehicles/:id/maintenance` — attach a template. The last-service
 *    reference defaults to the vehicle's own mileage and last service date.
 *  - `POST /maintenance-schedules/:id/serviced` — record a service: moves the
 *    reference forward, lifts any snooze and forgets the reminder rung, so the
 *    next cycle reminds afresh.
 *  - `POST /maintenance-schedules/:id/snooze`, `/unsnooze`.
 *  - `POST /maintenance-schedules/remind` — the sweep: files one notification
 *    per schedule per rung (`due`, then `overdue`) through the existing
 *    notifier, and reports what it filed.
 *
 *  **No scheduler runs the sweep yet.** Finding every tenant's schedules from
 *  a timer needs a cross-tenant discovery principal with its own narrow RLS
 *  grant (as `approval-link-reminders` has under drizzle 0075); that is a
 *  security decision this task does not take. Until then the sweep is an
 *  explicit call by someone holding `vehicles:e`, under their own tenant.
 *
 *  **Reminder is recorded before it is sent.** The rung is claimed with a
 *  conditional UPDATE inside the transaction; the notification is emitted
 *  after the commit (the notifier swallows and logs its own failures, by
 *  design, see `notify/events.ts`). Two concurrent sweeps therefore cannot
 *  both claim a rung, at the cost that a notifier fault loses that rung's
 *  inbox row — the schedule still reads `due`/`overdue` on the vehicle.
 *
 *  RBAC: the `vehicles` module — `v` to read, `c` to attach, `e` to change,
 *  snooze, record a service or sweep. Staff-only: a portal login (`self`) is
 *  refused. Another tenant's vehicle or schedule is a 404. */
import { and, eq, isNull, or } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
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
  maintenanceVehicleType,
  type MaintenanceScheduleRow,
  type MaintenanceStatus,
} from '@salis/contract'
import { z } from 'zod'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { orgTimeZone } from '../db/org-timezone'
import { maintenanceTemplates, vehicleMaintenanceSchedules, vehicles } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { events, type Notifier } from '../notify/events'
import { requirePermission } from '../security/permissions'
import { parseBody, requireStaff } from './crm-loyalty-common'

export interface MaintenanceScheduleDeps {
  db: Database
  notifier?: Notifier
}

type VehicleRow = typeof vehicles.$inferSelect
type TemplateRow = typeof maintenanceTemplates.$inferSelect
type ScheduleRow = typeof vehicleMaintenanceSchedules.$inferSelect

/** The organization's calendar day, `YYYY-MM-DD`. */
export function calendarDay(timeZone: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)
}

async function loadVehicle(tx: Tx, id: string): Promise<VehicleRow> {
  const [row] = await tx
    .select()
    .from(vehicles)
    .where(and(eq(vehicles.id, id), isNull(vehicles.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Vehicle')
  return row
}

async function loadSchedule(tx: Tx, id: string): Promise<ScheduleRow> {
  const [row] = await tx
    .select()
    .from(vehicleMaintenanceSchedules)
    .where(and(eq(vehicleMaintenanceSchedules.id, id), isNull(vehicleMaintenanceSchedules.deletedAt)))
    .limit(1)
    .for('update')
  if (!row) throw notFound('Maintenance schedule')
  return row
}

function templateRow(row: TemplateRow) {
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

function scheduleRow(schedule: ScheduleRow, template: TemplateRow, vehicle: VehicleRow, today: string): MaintenanceScheduleRow {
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

export function registerMaintenanceScheduleRoutes(app: FastifyInstance, deps: MaintenanceScheduleDeps): void {
  /* ------------------------------------------------------------ templates */
  app.get('/maintenance-templates', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requireStaff(principal)
    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx
        .select()
        .from(maintenanceTemplates)
        .where(isNull(maintenanceTemplates.deletedAt))
        .orderBy(maintenanceTemplates.name, maintenanceTemplates.id)
      return { rows: rows.map(templateRow) }
    })
  })

  app.post('/maintenance-templates', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'c')
    requireStaff(principal)
    const body = parseBody(maintenanceTemplateCreate, request.body, 'The template is not valid.')
    const created = await withTenant(deps.db, principal, async (tx) => {
      const [row] = await tx
        .insert(maintenanceTemplates)
        .values({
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
        .returning()
      if (!row) throw new Error('the template was not written')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'maintenance_template',
        entityId: row.id,
        after: { name: row.name, intervalKm: row.intervalKm, intervalDays: row.intervalDays },
        ...metaOf(request),
      })
      return row
    })
    reply.code(201)
    return templateRow(created)
  })

  app.patch('/maintenance-templates/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    const body = parseBody(maintenanceTemplateUpdate, request.body, 'The template is not valid.')
    return withTenant(deps.db, principal, async (tx) => {
      const [current] = await tx
        .select()
        .from(maintenanceTemplates)
        .where(and(eq(maintenanceTemplates.id, id), isNull(maintenanceTemplates.deletedAt)))
        .limit(1)
        .for('update')
      if (!current) throw notFound('Maintenance template')
      const merged = {
        intervalKm: body.intervalKm !== undefined ? body.intervalKm : current.intervalKm,
        intervalDays: body.intervalDays !== undefined ? body.intervalDays : current.intervalDays,
      }
      if (merged.intervalKm == null && merged.intervalDays == null) {
        throw ruleViolated('Set an interval in km, in days, or both.', 'intervalKm')
      }
      const [row] = await tx
        .update(maintenanceTemplates)
        .set({ ...body, updatedBy: principal.userId, updatedAt: new Date() })
        .where(eq(maintenanceTemplates.id, id))
        .returning()
      if (!row) throw notFound('Maintenance template')
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'maintenance_template',
        entityId: id,
        after: body,
        ...metaOf(request),
      })
      return templateRow(row)
    })
  })

  /* --------------------------------------------------------- vehicle type */
  app.put('/vehicles/:id/vehicle-type', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    const body = parseBody(
      z.object({ vehicleType: maintenanceVehicleType.nullable() }),
      request.body,
      'The vehicle type is not valid.',
    )
    return withTenant(deps.db, principal, async (tx) => {
      await loadVehicle(tx, id)
      await tx
        .update(vehicles)
        .set({ vehicleType: body.vehicleType, updatedBy: principal.userId, updatedAt: new Date() })
        .where(eq(vehicles.id, id))
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'vehicle',
        entityId: id,
        after: { vehicleType: body.vehicleType },
        ...metaOf(request),
      })
      return { vehicleId: id, vehicleType: body.vehicleType }
    })
  })

  /* ------------------------------------------------- one vehicle's schedule */
  app.get('/vehicles/:id/maintenance', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const vehicle = await loadVehicle(tx, id)
      const today = calendarDay(await orgTimeZone(tx, principal.orgId))
      const joined = await tx
        .select({ schedule: vehicleMaintenanceSchedules, template: maintenanceTemplates })
        .from(vehicleMaintenanceSchedules)
        .innerJoin(maintenanceTemplates, eq(maintenanceTemplates.id, vehicleMaintenanceSchedules.templateId))
        .where(and(eq(vehicleMaintenanceSchedules.vehicleId, id), isNull(vehicleMaintenanceSchedules.deletedAt)))
      const rows = joined
        .map((j) => scheduleRow(j.schedule, j.template, vehicle, today))
        .sort((a, b) => urgency(b.status) - urgency(a.status) || a.templateName.localeCompare(b.templateName))

      const attached = new Set(joined.map((j) => j.template.id))
      const applicable = await tx
        .select()
        .from(maintenanceTemplates)
        .where(
          and(
            isNull(maintenanceTemplates.deletedAt),
            eq(maintenanceTemplates.active, true),
            vehicle.vehicleType
              ? or(isNull(maintenanceTemplates.vehicleType), eq(maintenanceTemplates.vehicleType, vehicle.vehicleType))
              : isNull(maintenanceTemplates.vehicleType),
          ),
        )
        .orderBy(maintenanceTemplates.name)
      return {
        vehicleId: id,
        vehicleType: vehicle.vehicleType,
        today,
        rows,
        available: applicable.filter((t) => !attached.has(t.id)).map(templateRow),
      }
    })
  })

  app.post('/vehicles/:id/maintenance', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'c')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    const body = parseBody(maintenanceScheduleCreate, request.body, 'The schedule is not valid.')
    const result = await withTenant(deps.db, principal, async (tx) => {
      const vehicle = await loadVehicle(tx, id)
      const [template] = await tx
        .select()
        .from(maintenanceTemplates)
        .where(and(eq(maintenanceTemplates.id, body.templateId), isNull(maintenanceTemplates.deletedAt)))
        .limit(1)
      if (!template) throw notFound('Maintenance template')
      if (template.vehicleType && template.vehicleType !== vehicle.vehicleType) {
        throw ruleViolated('This template is written for a different vehicle type.', 'templateId')
      }
      const [existing] = await tx
        .select({ id: vehicleMaintenanceSchedules.id })
        .from(vehicleMaintenanceSchedules)
        .where(
          and(
            eq(vehicleMaintenanceSchedules.vehicleId, id),
            eq(vehicleMaintenanceSchedules.templateId, template.id),
            isNull(vehicleMaintenanceSchedules.deletedAt),
          ),
        )
        .limit(1)
      if (existing) throw ruleViolated('This template is already on the vehicle.', 'templateId')

      const lastServiceKm = body.lastServiceKm !== undefined ? body.lastServiceKm : vehicle.mileageKm
      const lastServiceAt =
        body.lastServiceAt !== undefined
          ? body.lastServiceAt
          : vehicle.lastServiceAt
            ? calendarDay(await orgTimeZone(tx, principal.orgId), vehicle.lastServiceAt)
            : null
      const [row] = await tx
        .insert(vehicleMaintenanceSchedules)
        .values({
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
        .returning()
      if (!row) throw new Error('the schedule was not written')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'vehicle_maintenance_schedule',
        entityId: row.id,
        after: { vehicleId: id, templateId: template.id, lastServiceKm, lastServiceAt },
        ...metaOf(request),
      })
      return scheduleRow(row, template, vehicle, calendarDay(await orgTimeZone(tx, principal.orgId)))
    })
    reply.code(201)
    return result
  })

  /** Loads a schedule with its template and vehicle, and runs `change` on it. */
  async function mutate(
    request: FastifyRequest,
    change: (ctx: { tx: Tx; schedule: ScheduleRow; today: string }) => Promise<Partial<typeof vehicleMaintenanceSchedules.$inferInsert>>,
    audit: { action: string; after: (set: Record<string, unknown>) => Record<string, unknown> },
  ) {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const schedule = await loadSchedule(tx, id)
      const today = calendarDay(await orgTimeZone(tx, principal.orgId))
      const set = await change({ tx, schedule, today })
      const [updated] = await tx
        .update(vehicleMaintenanceSchedules)
        .set({ ...set, updatedBy: principal.userId, updatedAt: new Date() })
        .where(eq(vehicleMaintenanceSchedules.id, id))
        .returning()
      if (!updated) throw notFound('Maintenance schedule')
      const vehicle = await loadVehicle(tx, updated.vehicleId)
      const [template] = await tx
        .select()
        .from(maintenanceTemplates)
        .where(eq(maintenanceTemplates.id, updated.templateId))
        .limit(1)
      if (!template) throw notFound('Maintenance template')
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'vehicle_maintenance_schedule',
        entityId: id,
        after: audit.after(set),
        reason: audit.action,
        ...metaOf(request),
      })
      return scheduleRow(updated, template, vehicle, today)
    })
  }

  app.post('/maintenance-schedules/:id/serviced', async (request) => {
    const body = parseBody(maintenanceServicedBody, request.body, 'The service record is not valid.')
    return mutate(
      request,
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
    )
  })

  app.post('/maintenance-schedules/:id/snooze', async (request) => {
    const body = parseBody(maintenanceSnoozeBody, request.body, 'The snooze date is not valid.')
    return mutate(
      request,
      async ({ today }) => {
        const days = daysUntilExpiry(body.until, today)
        if (days < 1) throw ruleViolated('A snooze must end after today.', 'until')
        if (days > MAINTENANCE_MAX_SNOOZE_DAYS) {
          throw ruleViolated(`A snooze can hold a reminder for at most ${MAINTENANCE_MAX_SNOOZE_DAYS} days.`, 'until')
        }
        return { snoozedUntil: body.until }
      },
      { action: 'snoozed', after: (set) => ({ snoozedUntil: set.snoozedUntil }) },
    )
  })

  app.post('/maintenance-schedules/:id/unsnooze', async (request) =>
    mutate(request, async () => ({ snoozedUntil: null }), { action: 'unsnoozed', after: () => ({ snoozedUntil: null }) }),
  )

  /* ---------------------------------------------------------------- sweep */
  app.post('/maintenance-schedules/remind', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    requireStaff(principal)

    const claimed = await withTenant(deps.db, principal, async (tx) => {
      const today = calendarDay(await orgTimeZone(tx, principal.orgId))
      const joined = await tx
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
      const out: { branchId: string | null; plate: string; name: string; status: 'due' | 'overdue' }[] = []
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
        const won = await tx
          .update(vehicleMaintenanceSchedules)
          .set({ remindedStatus: status, remindedAt: new Date(), updatedBy: principal.userId, updatedAt: new Date() })
          .where(
            and(
              eq(vehicleMaintenanceSchedules.id, schedule.id),
              last === null
                ? isNull(vehicleMaintenanceSchedules.remindedStatus)
                : eq(vehicleMaintenanceSchedules.remindedStatus, last),
            ),
          )
          .returning({ id: vehicleMaintenanceSchedules.id })
        if (won.length === 0) continue
        out.push({ branchId: vehicle.branchId, plate: vehicle.plate, name: template.name, status })
      }
      return { out, snoozed, checked: joined.length }
    })

    for (const item of claimed.out) {
      await deps.notifier?.emit(
        { orgId: principal.orgId, branchId: item.branchId, actorUserId: principal.userId },
        events.serviceDue(item.plate, item.name, item.status),
        metaOf(request),
      )
    }
    return {
      checked: claimed.checked,
      reminded: claimed.out.length,
      snoozed: claimed.snoozed,
      reminders: claimed.out.map((o) => ({ plate: o.plate, service: o.name, status: o.status })),
    }
  })
}

function urgency(status: MaintenanceStatus): number {
  return ['unknown', 'ok', 'due_soon', 'due', 'overdue'].indexOf(status)
}
