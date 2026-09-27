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
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { appointmentStartsAt, reminderCreate, reminderSendAt } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { appointmentReminders, appointments, customers } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { IntegrationConfig } from '../integrations/config'
import { MessagingUnavailable, type MessagingChannel, type MessagingTransport } from '../integrations/messaging'
import { iso, messagingState, messagingUnavailable, num, parseBody, requireStaff, rows } from './crm-loyalty-common'

export interface AppointmentReminderDeps {
  db: Database
  messaging: MessagingTransport
  config: IntegrationConfig
}

const LIST_LIMIT = 200
const SENDABLE_AGAIN = new Set(['queued', 'refused_unconfigured', 'failed'])

type ReminderRow = typeof appointmentReminders.$inferSelect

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

async function loadAppointment(tx: Tx, id: string) {
  const [row] = await tx
    .select()
    .from(appointments)
    .where(and(eq(appointments.id, id), isNull(appointments.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Appointment')
  return row
}

async function loadReminder(tx: Tx, id: string): Promise<ReminderRow> {
  const [row] = await tx
    .select()
    .from(appointmentReminders)
    .where(and(eq(appointmentReminders.id, id), isNull(appointmentReminders.deletedAt)))
    .limit(1)
    .for('update')
  if (!row) throw notFound('Reminder')
  return row
}

/** The text a reminder carries. Built from the appointment's own fields. */
function reminderBody(appointment: typeof appointments.$inferSelect): string {
  return `Reminder from your workshop: ${appointment.serviceLabel} for ${appointment.plate} on ${appointment.scheduledDate} at ${appointment.timeLabel}.`
}

type SendOutcome =
  | { kind: 'ok'; reminder: ReminderRow }
  | { kind: 'unavailable'; reminder: ReminderRow; error: MessagingUnavailable }
  | { kind: 'failed'; reminder: ReminderRow }

export function registerAppointmentReminderRoutes(app: FastifyInstance, deps: AppointmentReminderDeps): void {
  app.get('/appointment-reminders', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'v')
    requireStaff(principal)
    const status = String((request.query as { status?: unknown }).status ?? '').trim()

    return withTenant(deps.db, principal, async (tx) => {
      const [summary] = await rows<Record<string, number | null>>(
        tx,
        sql`
          select
            count(*)::int                                                              as total,
            count(*) filter (where status = 'queued')::int                             as queued,
            count(*) filter (where status = 'queued' and send_at <= now())::int        as due,
            count(*) filter (where status = 'sent_mock')::int                          as sent_mock,
            count(*) filter (where status = 'accepted')::int                           as accepted,
            count(*) filter (where status = 'refused_unconfigured')::int               as refused_unconfigured,
            count(*) filter (where status = 'failed')::int                             as failed
          from ${appointmentReminders}
          where deleted_at is null
        `,
      )
      const statusFilter = status ? sql`and r.status = ${status}` : sql``
      const list = await rows<{
        id: string
        appointment_id: string
        customer_id: string
        customer_name: string | null
        channel: string
        offset_minutes: number
        send_at: string | Date
        status: string
        attempts: number
        last_attempt_at: string | Date | null
        mock: boolean | null
        detail: string | null
        created_at: string | Date
        scheduled_date: string
        time_label: string
        service_label: string
        plate: string
        start_minute: number
      }>(
        tx,
        sql`
          select r.id, r.appointment_id, r.customer_id, c.name as customer_name, r.channel, r.offset_minutes,
                 r.send_at, r.status, r.attempts, r.last_attempt_at, r.mock, r.detail, r.created_at,
                 a.scheduled_date::text as scheduled_date, a.time_label, a.service_label, a.plate, a.start_minute
            from ${appointmentReminders} r
            join ${appointments} a on a.id = r.appointment_id
            left join ${customers} c on c.id = r.customer_id
           where r.deleted_at is null ${statusFilter}
           order by r.send_at asc, r.id asc
           limit ${LIST_LIMIT}
        `,
      )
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
  })

  app.post('/appointments/:id/reminders', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'c')
    requireStaff(principal)
    const input = parseBody(reminderCreate, request.body, 'Invalid reminder.')
    const { id } = request.params as { id: string }

    const created = await withTenant(deps.db, principal, async (tx) => {
      const appointment = await loadAppointment(tx, id)
      if (!appointment.customerId) {
        throw ruleViolated('This appointment is not linked to a customer record, so there is no one to remind.')
      }
      if (appointment.status === 'cancelled' || appointment.status === 'completed' || appointment.status === 'no-show') {
        throw ruleViolated(`A ${appointment.status} appointment takes no reminder.`)
      }
      const startsAt = appointmentStartsAt(appointment.scheduledDate, appointment.startMinute)
      if (startsAt.getTime() <= Date.now()) {
        throw ruleViolated('This appointment has already started.')
      }
      const sendAt = reminderSendAt(appointment.scheduledDate, appointment.startMinute, input.offsetMinutes)
      const [duplicate] = await tx
        .select({ id: appointmentReminders.id })
        .from(appointmentReminders)
        .where(
          and(
            eq(appointmentReminders.appointmentId, appointment.id),
            eq(appointmentReminders.channel, input.channel),
            eq(appointmentReminders.offsetMinutes, input.offsetMinutes),
            isNull(appointmentReminders.deletedAt),
          ),
        )
        .limit(1)
      if (duplicate) throw conflict('That reminder is already scheduled for this appointment.')

      const [row] = await tx
        .insert(appointmentReminders)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: appointment.branchId,
          appointmentId: appointment.id,
          customerId: appointment.customerId,
          channel: input.channel,
          offsetMinutes: input.offsetMinutes,
          sendAt,
          status: 'queued',
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Reminder')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'appointment_reminder',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return presentReminder(row)
    })

    reply.code(201)
    return created
  })

  app.post('/appointment-reminders/:id/send', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'e')
    requireStaff(principal)
    const { id } = request.params as { id: string }

    const outcome = await withTenant(deps.db, principal, async (tx): Promise<SendOutcome> => {
      const reminder = await loadReminder(tx, id)
      if (!SENDABLE_AGAIN.has(reminder.status)) {
        throw conflict(`This reminder has already been sent (${reminder.status}).`)
      }
      const appointment = await loadAppointment(tx, reminder.appointmentId)
      if (appointmentStartsAt(appointment.scheduledDate, appointment.startMinute).getTime() <= Date.now()) {
        throw ruleViolated('This appointment has already started; the reminder is no longer useful.')
      }
      const [customer] = await tx
        .select({ phone: customers.phone })
        .from(customers)
        .where(and(eq(customers.id, reminder.customerId), isNull(customers.deletedAt)))
        .limit(1)
      if (!customer) throw ruleViolated('The customer on this reminder is no longer on record.')

      const save = async (values: { status: string; mock: boolean | null; detail: string }) => {
        const [updated] = await tx
          .update(appointmentReminders)
          .set({
            ...values,
            attempts: reminder.attempts + 1,
            lastAttemptAt: new Date(),
            updatedBy: principal.userId,
          })
          .where(eq(appointmentReminders.id, reminder.id))
          .returning()
        if (!updated) throw notFound('Reminder')
        await writeAudit(tx, {
          actor: principal,
          action: 'command',
          entity: 'appointment_reminder',
          entityId: reminder.id,
          before: { status: reminder.status },
          after: { command: 'send', status: values.status, mock: values.mock },
          ...metaOf(request),
        })
        return updated
      }

      try {
        const result = await deps.messaging.dispatch({
          kind: 'message',
          channel: reminder.channel as MessagingChannel,
          to: customer.phone,
          body: reminderBody(appointment),
          reference: { entity: 'appointment_reminder', id: reminder.id },
        })
        return {
          kind: 'ok',
          reminder: await save({
            status: result.mock ? 'sent_mock' : 'accepted',
            mock: result.mock,
            detail: result.mock
              ? 'Mock transport: simulated, nothing was sent.'
              : 'The provider accepted the message; delivery is not observed.',
          }),
        }
      } catch (error) {
        if (error instanceof MessagingUnavailable) {
          return {
            kind: 'unavailable',
            error,
            reminder: await save({
              status: 'refused_unconfigured',
              mock: null,
              detail: `The messaging provider is not configured: ${error.requires.join(', ')}.`,
            }),
          }
        }
        request.log.error({ err: error, reminderId: reminder.id }, 'reminder dispatch failed')
        return {
          kind: 'failed',
          reminder: await save({ status: 'failed', mock: null, detail: 'The messaging transport failed.' }),
        }
      }
    })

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
