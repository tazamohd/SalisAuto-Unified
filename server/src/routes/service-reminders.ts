/** Service reminders: what a vehicle will need next, due at a mileage or on a
 *  date, whichever arrives first.
 *
 *  The evaluation rule lives in `service-reminders.ts` and runs at two
 *  moments: the odometer capture flips the km half inside its own
 *  transaction (CC-04), and this file's list route runs the date half —
 *  plus a km safety net — in its tenant transaction before reading, filing
 *  each notification after that transaction commits. There is no scheduler
 *  in this deployment (the appointment reminders made the same honest choice
 *  in 0044): a passed date is observed the next time anybody looks at the
 *  list, and the screen says so.
 *
 *  **`sent` is what the transport answered, never a mark.** A reminder is
 *  marked `sent` only by its send route, only after the messaging transport
 *  accepted the message. An unconfigured transport answers 503 naming the
 *  missing settings and the reminder stays `due` — nothing pretends to have
 *  gone out, and the PATCH route refuses `sent` outright for the same reason.
 *
 *  RBAC: `vehicles` — the module the vehicle record itself is gated on —
 *  view `v`, create `c`, act `e`. Reminders are a workshop record, so every
 *  route refuses a `self`-scoped principal (`requireStaff`), and the table's
 *  `r_self` policy denies them at the database too.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  SERVICE_REMINDER_STATUS_TRANSITIONS,
  serviceReminderCreate,
  serviceReminderDue,
  serviceReminderStatusPatch,
  type ServiceReminderStatus,
} from '@salis/contract'
import { customers, invoices, jobCards, serviceReminders, vehicles } from '../db/schema'
import type { Database } from '../db/client'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { writeAudit } from '../audit/audit'
import type { IntegrationConfig } from '../integrations/config'
import { MessagingUnavailable, type MessagingTransport } from '../integrations/messaging'
import { iso, messagingState, messagingUnavailable, num, parseBody, requireStaff, rows } from './crm-loyalty-common'
import {
  fileReminderDueNotification,
  platesForReminders,
  sweepDueServiceReminders,
  type ReminderRow,
} from '../service-reminders'

export interface ServiceReminderDeps {
  db: Database
  messaging: MessagingTransport
  config: IntegrationConfig
  notifier?: import('../notify/events').Notifier
}

const LIST_LIMIT = 200

function presentReminder(row: ReminderRow) {
  return {
    id: row.id,
    vehicleId: row.vehicleId,
    serviceType: row.serviceType,
    dueKm: row.dueKm,
    dueDate: row.dueDate,
    createdFrom: row.createdFrom,
    sourceId: row.sourceId,
    status: row.status,
    notes: row.notes,
    sentAt: iso(row.sentAt),
    version: num(row.version),
    createdAt: iso(row.createdAt) ?? '',
  }
}

async function loadReminder(tx: Tx, id: string): Promise<ReminderRow> {
  const [row] = await tx
    .select()
    .from(serviceReminders)
    .where(and(eq(serviceReminders.id, id), isNull(serviceReminders.deletedAt)))
    .limit(1)
    .for('update')
  if (!row) throw notFound('Reminder')
  return row
}

/** The vehicle a reminder is created against, resolved under the caller's
 *  RLS — a foreign tenant's vehicle and a missing one get the same 404. */
async function loadVehicle(tx: Tx, principal: Principal, vehicleId: string) {
  const [vehicle] = await tx
    .select({ id: vehicles.id, branchId: vehicles.branchId, mileageKm: vehicles.mileageKm })
    .from(vehicles)
    .where(
      and(
        eq(vehicles.id, vehicleId),
        eq(vehicles.orgId, principal.orgId),
        isNull(vehicles.deletedAt),
      ),
    )
    .limit(1)
  if (!vehicle) throw notFound('Vehicle')
  return vehicle
}

/** The job or invoice a reminder grew out of, resolved under the caller's
 *  RLS — the create schema requires a `sourceId` for both. */
async function loadSource(tx: Tx, principal: Principal, createdFrom: string, sourceId: string) {
  if (createdFrom === 'job') {
    const [job] = await tx
      .select({ id: jobCards.id })
      .from(jobCards)
      .where(and(eq(jobCards.id, sourceId), eq(jobCards.orgId, principal.orgId), isNull(jobCards.deletedAt)))
      .limit(1)
    if (!job) throw notFound('Job card')
    return
  }
  const [invoice] = await tx
    .select({ id: invoices.id })
    .from(invoices)
    .where(
      and(eq(invoices.id, sourceId), eq(invoices.orgId, principal.orgId), isNull(invoices.deletedAt)),
    )
    .limit(1)
  if (!invoice) throw notFound('Invoice')
}

export function registerServiceReminderRoutes(app: FastifyInstance, deps: ServiceReminderDeps): void {
  app.get('/service-reminders', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requireStaff(principal)
    const vehicleId = String((request.query as { vehicleId?: unknown }).vehicleId ?? '').trim()

    const crossed = await withTenant(deps.db, principal, async (tx) => {
      /* The date half of the rule, plus the km safety net, evaluated before
       * the read: what the list shows is due *is* due. What the sweep flips
       * is notified after this transaction commits. */
      const flipped = await sweepDueServiceReminders(tx, principal.orgId, new Date())
      const plates = await platesForReminders(tx, principal.orgId, flipped)
      return { flipped, plates }
    })
    for (const row of crossed.flipped) {
      const plate = crossed.plates.get(row.vehicleId)
      if (plate) await fileReminderDueNotification(deps.notifier, row, plate)
    }

    return withTenant(deps.db, principal, async (tx) => {
      const vehicleFilter = vehicleId
        ? sql`and r.vehicle_id = ${vehicleId}`
        : sql``
      const [summary] = await rows<Record<string, number | null>>(
        tx,
        sql`
          select
            count(*)::int                                                        as total,
            count(*) filter (where status = 'pending')::int                      as pending,
            count(*) filter (where status = 'due')::int                          as due,
            count(*) filter (where status = 'sent')::int                         as sent,
            count(*) filter (where status = 'done')::int                         as done,
            count(*) filter (where status = 'dismissed')::int                    as dismissed
          from ${serviceReminders} r
          where r.deleted_at is null
        `,
      )
      const list = await rows<{
        id: string
        vehicle_id: string
        plate: string
        service_type: string
        due_km: number | null
        due_date: string | null
        created_from: string
        source_id: string | null
        status: string
        notes: string | null
        sent_at: string | Date | null
        version: number
        created_at: string | Date
      }>(
        tx,
        sql`
          select r.id, r.vehicle_id, v.plate, r.service_type, r.due_km, r.due_date::text as due_date,
                 r.created_from, r.source_id, r.status, r.notes, r.sent_at, r.version, r.created_at
            from ${serviceReminders} r
            join ${vehicles} v on v.id = r.vehicle_id
           where r.deleted_at is null ${vehicleFilter}
           order by (r.status = 'due') desc, r.created_at desc
           limit ${LIST_LIMIT}
        `,
      )
      return {
        /* No scheduler exists: the date half is evaluated by this read, and
         * the screen can say so honestly. */
        scheduler: false,
        messaging: messagingState(deps.config, deps.messaging),
        summary: {
          total: num(summary?.total),
          pending: num(summary?.pending),
          due: num(summary?.due),
          sent: num(summary?.sent),
          done: num(summary?.done),
          dismissed: num(summary?.dismissed),
        },
        limit: LIST_LIMIT,
        rows: list.map((row) => ({
          id: row.id,
          vehicleId: row.vehicle_id,
          plate: row.plate,
          serviceType: row.service_type,
          dueKm: row.due_km,
          dueDate: row.due_date,
          createdFrom: row.created_from,
          sourceId: row.source_id,
          status: row.status,
          notes: row.notes,
          sentAt: iso(row.sent_at),
          version: num(row.version),
          createdAt: iso(row.created_at) ?? '',
        })),
      }
    })
  })

  app.post('/service-reminders', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'c')
    requireStaff(principal)
    const input = parseBody(serviceReminderCreate, request.body, 'Invalid service reminder.')

    const created = await withTenant(deps.db, principal, async (tx) => {
      const vehicle = await loadVehicle(tx, principal, input.vehicleId)
      if (input.createdFrom !== 'manual' && input.sourceId) {
        await loadSource(tx, principal, input.createdFrom, input.sourceId)
      }

      const [row] = await tx
        .insert(serviceReminders)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: vehicle.branchId ?? principal.branchId,
          vehicleId: vehicle.id,
          serviceType: input.serviceType,
          dueKm: input.dueKm ?? null,
          dueDate: input.dueDate ?? null,
          createdFrom: input.createdFrom,
          sourceId: input.sourceId ?? null,
          status: 'pending',
          notes: input.notes ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Service reminder')

      /* A reminder can be born already due: its km bound may sit below the
       * mileage the vehicle already has, or its date may have passed. The
       * contract's shared rule decides, and the flip happens in this same
       * transaction so the row is never stored as pending when it is not. */
      if (
        row.status === 'pending' &&
        serviceReminderDue(
          { dueKm: row.dueKm, dueDate: row.dueDate },
          { latestKm: vehicle.mileageKm == null ? null : Number(vehicle.mileageKm), now: new Date() },
        )
      ) {
        const [flipped] = await tx
          .update(serviceReminders)
          .set({ status: 'due', updatedBy: principal.userId })
          .where(eq(serviceReminders.id, row.id))
          .returning()
        if (flipped) return flipped
      }
      return row
    })

    reply.code(201)
    return presentReminder(created)
  })

  app.post('/service-reminders/:id/send', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    requireStaff(principal)
    const { id } = request.params as { id: string }

    const outcome = await withTenant(deps.db, principal, async (tx) => {
      const reminder = await loadReminder(tx, id)
      if (reminder.status !== 'due') {
        throw ruleViolated(
          reminder.status === 'pending'
            ? 'This reminder is not due yet — nothing has been sent.'
            : `This reminder has already been ${reminder.status}.`,
        )
      }
      const [vehicle] = await tx
        .select({ plate: vehicles.plate, customerId: vehicles.customerId })
        .from(vehicles)
        .where(and(eq(vehicles.id, reminder.vehicleId), isNull(vehicles.deletedAt)))
        .limit(1)
      if (!vehicle) throw ruleViolated('The vehicle on this reminder is no longer on record.')
      if (!vehicle.customerId) {
        throw ruleViolated(
          'This vehicle is not linked to a customer record, so there is no one to remind.',
        )
      }
      const [customer] = await tx
        .select({ phone: customers.phone })
        .from(customers)
        .where(and(eq(customers.id, vehicle.customerId), isNull(customers.deletedAt)))
        .limit(1)
      if (!customer) throw ruleViolated('The customer on this reminder is no longer on record.')

      const body = `Service reminder: ${vehicle.plate} is due for ${reminder.serviceType}${
        reminder.dueKm != null ? ` at ${reminder.dueKm} km` : ''
      }.`

      try {
        const result = await deps.messaging.dispatch({
          kind: 'message',
          channel: 'sms',
          to: customer.phone,
          body,
          reference: { entity: 'service_reminder', id: reminder.id },
        })
        const [updated] = await tx
          .update(serviceReminders)
          .set({
            status: 'sent',
            sentAt: new Date(),
            updatedBy: principal.userId,
          })
          .where(eq(serviceReminders.id, reminder.id))
          .returning()
        if (!updated) throw notFound('Reminder')
        await writeAudit(tx, {
          actor: principal,
          action: 'command',
          entity: 'service_reminder',
          entityId: reminder.id,
          before: { status: reminder.status },
          after: { command: 'send', status: 'sent', mock: result.mock },
          ...metaOf(request),
        })
        return { kind: 'ok' as const, reminder: updated }
      } catch (error) {
        if (error instanceof MessagingUnavailable) {
          /* Nothing was sent and nothing is marked as sent: the reminder
           * stays `due` and the 503 names the missing settings. */
          return { kind: 'unavailable' as const, error }
        }
        request.log.error({ err: error, reminderId: reminder.id }, 'reminder dispatch failed')
        return { kind: 'failed' as const }
      }
    })

    if (outcome.kind === 'unavailable') return messagingUnavailable(reply, request, outcome.error)
    if (outcome.kind === 'failed') {
      return reply.code(503).send({
        error: {
          code: 'external_dependency_unavailable',
          message: 'The messaging transport failed; the reminder is still due and can be sent again.',
          requestId: request.id,
        },
      })
    }
    return presentReminder(outcome.reminder)
  })

  app.patch('/service-reminders/:id/status', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    requireStaff(principal)
    const input = parseBody(serviceReminderStatusPatch, request.body, 'Invalid status change.')
    const { id } = request.params as { id: string }

    const updated = await withTenant(deps.db, principal, async (tx) => {
      const reminder = await loadReminder(tx, id)
      if (input.status === 'sent') {
        throw ruleViolated(
          'A reminder is marked sent by its send endpoint, which records what the transport actually answered.',
        )
      }
      const allowed = SERVICE_REMINDER_STATUS_TRANSITIONS[reminder.status as ServiceReminderStatus] ?? []
      if (!allowed.includes(input.status)) {
        throw ruleViolated(`A ${reminder.status} reminder cannot become ${input.status}.`)
      }
      if (num(reminder.version) !== input.version) {
        throw conflict('This reminder was changed by somebody else; reload and try again.')
      }
      const [row] = await tx
        .update(serviceReminders)
        .set({ status: input.status, updatedBy: principal.userId })
        .where(eq(serviceReminders.id, reminder.id))
        .returning()
      if (!row) throw notFound('Reminder')
      await writeAudit(tx, {
        actor: principal,
        action: 'command',
        entity: 'service_reminder',
        entityId: reminder.id,
        before: { status: reminder.status },
        after: { status: input.status },
        ...metaOf(request),
      })
      return row
    })

    reply.code(200)
    return presentReminder(updated)
  })
}
