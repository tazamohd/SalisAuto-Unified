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
 *  design, see `notifications/events.ts`). Two concurrent sweeps therefore cannot
 *  both claim a rung, at the cost that a notifier fault loses that rung's
 *  inbox row — the schedule still reads `due`/`overdue` on the vehicle.
 *
 *  RBAC: the `vehicles` module — `v` to read, `c` to attach, `e` to change,
 *  snooze, record a service or sweep. Staff-only: a portal login (`self`) is
 *  refused. Another tenant's vehicle or schedule is a 404.
 *
 *  The rules live in `modules/maintenance-schedules/maintenance-schedules.service.ts`
 *  and the queries in `maintenance-schedules.repository.ts`; this file is the
 *  HTTP layer. */
import type { FastifyInstance } from 'fastify'
import {
  maintenanceScheduleCreate,
  maintenanceServicedBody,
  maintenanceSnoozeBody,
  maintenanceTemplateCreate,
  maintenanceTemplateUpdate,
  maintenanceVehicleType,
} from '@salis/contract'
import { z } from 'zod'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { events, type Notifier } from '../notifications/events'
import { requirePermission } from '../security/permissions'
import { parseBody, requireStaff } from './crm-loyalty-common'
import * as maintenance from '../modules/maintenance-schedules/maintenance-schedules.service'

export interface MaintenanceScheduleDeps {
  db: Database
  notifier?: Notifier
}

export function registerMaintenanceScheduleRoutes(app: FastifyInstance, deps: MaintenanceScheduleDeps): void {
  /* ------------------------------------------------------------ templates */
  app.get('/maintenance-templates', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requireStaff(principal)
    return withTenant(deps.db, principal, (tx) => maintenance.listTemplates(tx))
  })

  app.post('/maintenance-templates', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'c')
    requireStaff(principal)
    const body = parseBody(maintenanceTemplateCreate, request.body, 'The template is not valid.')
    const created = await withTenant(deps.db, principal, (tx) =>
      maintenance.createTemplate(tx, principal, body, metaOf(request)),
    )
    reply.code(201)
    return created
  })

  app.patch('/maintenance-templates/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    const body = parseBody(maintenanceTemplateUpdate, request.body, 'The template is not valid.')
    return withTenant(deps.db, principal, (tx) => maintenance.updateTemplate(tx, principal, id, body, metaOf(request)))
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
    return withTenant(deps.db, principal, (tx) =>
      maintenance.setVehicleType(tx, principal, id, body.vehicleType, metaOf(request)),
    )
  })

  /* ------------------------------------------------- one vehicle's schedule */
  app.get('/vehicles/:id/maintenance', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => maintenance.vehicleMaintenance(tx, principal, id))
  })

  app.post('/vehicles/:id/maintenance', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'c')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    const body = parseBody(maintenanceScheduleCreate, request.body, 'The schedule is not valid.')
    const result = await withTenant(deps.db, principal, (tx) =>
      maintenance.attachTemplate(tx, principal, id, body, metaOf(request)),
    )
    reply.code(201)
    return result
  })

  /* --------------------------------------------- changing one schedule */
  /* Each of these parses its body before the permission check, as it always
   * has: a malformed body is a 400 whoever sends it. */
  app.post('/maintenance-schedules/:id/serviced', async (request) => {
    const body = parseBody(maintenanceServicedBody, request.body, 'The service record is not valid.')
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => maintenance.recordService(tx, principal, id, body, metaOf(request)))
  })

  app.post('/maintenance-schedules/:id/snooze', async (request) => {
    const body = parseBody(maintenanceSnoozeBody, request.body, 'The snooze date is not valid.')
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => maintenance.snooze(tx, principal, id, body, metaOf(request)))
  })

  app.post('/maintenance-schedules/:id/unsnooze', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => maintenance.unsnooze(tx, principal, id, metaOf(request)))
  })

  /* ---------------------------------------------------------------- sweep */
  app.post('/maintenance-schedules/remind', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    requireStaff(principal)

    const claimed = await withTenant(deps.db, principal, (tx) => maintenance.claimReminders(tx, principal))

    /* After the commit: the rungs are already recorded, so a notifier fault
     * loses an inbox row but never lets a second sweep claim the same rung. */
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
