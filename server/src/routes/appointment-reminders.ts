/** Appointment reminders: a reminder for a real appointment, a set offset
 *  before it starts, sent through A1 messaging, with its status logged
 *  (BLK-013 wave 2, pack AG).
 *
 *  `Appointment-Reminders` was a declarative feature page with literal-zero
 *  tiles — including "Sent Today · Delivered" and a "No-Show Rate", neither of
 *  which anything here could ever measure. `appointment_reminders`
 *  (`drizzle/0044_crm_loyalty.sql`) now records each reminder against a row in
 *  `appointments`, the table the booking and schedule screens already use.
 *
 *  **A reminder is sent when staff send it.** There is no scheduler in this
 *  deployment: `sendAt` (appointment start minus the offset, on the workshop's
 *  UTC+3 clock) says when a reminder falls due, and the list marks the ones
 *  that are due, but nothing sends one on its own and the screen says so.
 *
 *  **Status is what the transport answered, never a delivery.** `queued` until
 *  a send is attempted; then `sent_mock` (the mock transport simulated it),
 *  `refused_unconfigured` (the default transport refused — the request answers
 *  503 naming the missing settings, and the status is still recorded),
 *  `failed`, or `accepted` (a live provider took the request — no live adapter
 *  exists, so nothing produces it today). A refused or failed reminder can be
 *  sent again; a sent one cannot.
 *
 *  RLS: the reminder table carries the usual tenant, branch and `r_self`-deny
 *  policies, plus `r_appointment` — a reminder is visible only where its
 *  appointment is — so the `own`-scope narrowing `appointments` applies to a
 *  technician holds on the reminder log too.
 *
 *  RBAC: `appointments` — the module the booking flow is gated on — view `v`,
 *  schedule `c`, send `e`. The `customer` role holds `appointments: vc` so the
 *  portal's own booking works; that grant is not a door into the workshop's
 *  reminder log, so every route here refuses a `self`-scoped principal.
 *
 *  The rules live in `modules/appointment-reminders/appointment-reminders.service.ts`
 *  and the queries in its repository; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { appointmentStartsAt, reminderCreate } from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { IntegrationConfig } from '../integrations/config'
import type { MessagingTransport } from '../integrations/messaging'
import { iso, messagingState, messagingUnavailable, num, parseBody, requireStaff } from './crm-loyalty-common'
import * as reminders from '../modules/appointment-reminders/appointment-reminders.service'
import { LIST_LIMIT, type ReminderRow } from '../modules/appointment-reminders/appointment-reminders.service'

export interface AppointmentReminderDeps {
  db: Database
  messaging: MessagingTransport
  config: IntegrationConfig
}

function presentReminder(row: ReminderRow) {
  return {
    id: row.id,
    appointmentId: row.appointmentId,
    customerId: row.customerId,
    channel: row.channel,
    offsetMinutes: row.offsetMinutes,
    sendAt: iso(row.sendAt) ?? '',
    status: row.status,
    attempts: row.attempts,
    lastAttemptAt: iso(row.lastAttemptAt),
    mock: row.mock ?? null,
    detail: row.detail ?? null,
    createdAt: iso(row.createdAt) ?? '',
  }
}

export function registerAppointmentReminderRoutes(app: FastifyInstance, deps: AppointmentReminderDeps): void {
  app.get('/appointment-reminders', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'v')
    requireStaff(principal)
    const status = String((request.query as { status?: unknown }).status ?? '').trim()

    const { summary, rows: list } = await withTenant(deps.db, principal, (tx) => reminders.listReminders(tx, status))
    const now = Date.now()
    return {
      messaging: messagingState(deps.config, deps.messaging),
      /* No scheduler exists: a due reminder waits for staff to send it. */
      scheduler: false,
      summary: {
        total: num(summary?.total),
        queued: num(summary?.queued),
        due: num(summary?.due),
        sentMock: num(summary?.sent_mock),
        accepted: num(summary?.accepted),
        refusedUnconfigured: num(summary?.refused_unconfigured),
        failed: num(summary?.failed),
        /* Neither is observable here, so both are named as absent. */
        deliveryTracked: false,
        noShowTracked: false,
      },
      limit: LIST_LIMIT,
      rows: list.map((row) => ({
        id: row.id,
        appointmentId: row.appointment_id,
        customerId: row.customer_id,
        customerName: row.customer_name,
        channel: row.channel,
        offsetMinutes: num(row.offset_minutes),
        sendAt: iso(row.send_at) ?? '',
        due: row.status === 'queued' && new Date(row.send_at).getTime() <= now,
        status: row.status,
        attempts: num(row.attempts),
        lastAttemptAt: iso(row.last_attempt_at),
        mock: row.mock,
        detail: row.detail,
        createdAt: iso(row.created_at) ?? '',
        appointment: {
          date: row.scheduled_date,
          time: row.time_label,
          service: row.service_label,
          plate: row.plate,
          startsAt: appointmentStartsAt(row.scheduled_date, num(row.start_minute)).toISOString(),
        },
      })),
    }
  })

  app.post('/appointments/:id/reminders', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'c')
    requireStaff(principal)
    const input = parseBody(reminderCreate, request.body, 'Invalid reminder.')
    const { id } = request.params as { id: string }

    const created = await withTenant(deps.db, principal, (tx) =>
      reminders.scheduleReminder(tx, principal, id, input, metaOf(request)),
    )

    reply.code(201)
    return presentReminder(created)
  })

  app.post('/appointment-reminders/:id/send', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'e')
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
          message: 'The messaging transport failed; the reminder is marked failed and can be sent again.',
          requestId: request.id,
        },
      })
    }
    return presentReminder(outcome.reminder)
  })
}
