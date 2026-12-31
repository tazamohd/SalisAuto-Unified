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
 *
 *  The rules live in `modules/service-reminders/service-reminders.service.ts`
 *  and the queries in its repository; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { serviceReminderCreate, serviceReminderStatusPatch } from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { IntegrationConfig } from '../integrations/config'
import type { MessagingTransport } from '../integrations/messaging'
import { iso, messagingState, messagingUnavailable, num, parseBody, requireStaff } from './crm-loyalty-common'
import * as reminders from '../modules/service-reminders/service-reminders.service'
import { LIST_LIMIT, type ReminderRow } from '../modules/service-reminders/service-reminders.service'

export interface ServiceReminderDeps {
  db: Database
  messaging: MessagingTransport
  config: IntegrationConfig
  notifier?: import('../notifications/events').Notifier
}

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

export function registerServiceReminderRoutes(app: FastifyInstance, deps: ServiceReminderDeps): void {
  app.get('/service-reminders', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requireStaff(principal)
    const vehicleId = String((request.query as { vehicleId?: unknown }).vehicleId ?? '').trim()

    /* The date half of the rule, plus the km safety net, evaluated before
     * the read: what the list shows is due *is* due. What the sweep flips
     * is notified after this transaction commits. */
    const crossed = await withTenant(deps.db, principal, (tx) => reminders.sweepDue(tx, principal))
    await reminders.fileDueNotifications(deps.notifier, crossed)

    const { summary, rows: list } = await withTenant(deps.db, principal, (tx) =>
      reminders.listReminders(tx, principal, vehicleId),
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

  app.post('/service-reminders', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'c')
    requireStaff(principal)
    const input = parseBody(serviceReminderCreate, request.body, 'Invalid service reminder.')

    const created = await withTenant(deps.db, principal, (tx) => reminders.createReminder(tx, principal, input))

    reply.code(201)
    return presentReminder(created)
  })

  app.post('/service-reminders/:id/send', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    requireStaff(principal)
    const { id } = request.params as { id: string }

    const outcome = await withTenant(deps.db, principal, (tx) =>
      reminders.sendReminder(tx, principal, id, deps.messaging, request.log, metaOf(request)),
    )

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

    const updated = await withTenant(deps.db, principal, (tx) =>
      reminders.changeStatus(tx, principal, id, input, metaOf(request)),
    )

    reply.code(200)
    return presentReminder(updated)
  })
}
