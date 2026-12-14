/** Appointment reminders: the reminder log, scheduling a reminder a set
 *  offset before a real appointment, and sending one through A1 messaging
 *  with what the transport answered recorded as its status.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them and turns a send's
 *  outcome into the HTTP answer. Queries live in
 *  `appointment-reminders.repository.ts`. The route has already checked the
 *  `appointments` grant and refused a `self`-scoped caller; the "why" of the
 *  statuses is written at the top of `routes/appointment-reminders.ts`.
 */
import { ulid } from 'ulid'
import type { FastifyBaseLogger } from 'fastify'
import { appointmentStartsAt, reminderSendAt, type ReminderCreate } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { MessagingUnavailable, type MessagingChannel, type MessagingTransport } from '../../integrations/messaging'
import * as repo from './appointment-reminders.repository'
import type { AppointmentRow, ReminderListRow, ReminderRow } from './appointment-reminders.repository'

export type { ReminderListRow, ReminderRow } from './appointment-reminders.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

export const LIST_LIMIT = 200
const SENDABLE_AGAIN = new Set(['queued', 'refused_unconfigured', 'failed'])

async function loadAppointment(tx: Tx, id: string): Promise<AppointmentRow> {
  const row = await repo.findAppointment(tx, id)
  if (!row) throw notFound('Appointment')
  return row
}

async function loadReminder(tx: Tx, id: string): Promise<ReminderRow> {
  const row = await repo.findReminderForUpdate(tx, id)
  if (!row) throw notFound('Reminder')
  return row
}

/** The text a reminder carries. Built from the appointment's own fields. */
function reminderBody(appointment: AppointmentRow): string {
  return `Reminder from your workshop: ${appointment.serviceLabel} for ${appointment.plate} on ${appointment.scheduledDate} at ${appointment.timeLabel}.`
}

/* ──────────────────────────────────────────────────────────────── list */

export async function listReminders(
  tx: Tx,
  status: string,
): Promise<{ summary: Record<string, number | null> | undefined; rows: ReminderListRow[] }> {
  const summary = await repo.statusSummary(tx)
  const rows = await repo.listReminders(tx, status, LIST_LIMIT)
  return { summary, rows }
}

/* ──────────────────────────────────────────────────────────── schedule */

export async function scheduleReminder(
  tx: Tx,
  principal: Principal,
  appointmentId: string,
  input: ReminderCreate,
  meta: AuditMeta = {},
): Promise<ReminderRow> {
  const appointment = await loadAppointment(tx, appointmentId)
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
  const duplicate = await repo.findDuplicate(tx, appointment.id, input.channel, input.offsetMinutes)
  if (duplicate) throw conflict('That reminder is already scheduled for this appointment.')

  const row = await repo.insertReminder(tx, {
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
  if (!row) throw notFound('Reminder')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'appointment_reminder',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return row
}

/* ──────────────────────────────────────────────────────────────── send */

export type SendOutcome =
  | { kind: 'ok'; reminder: ReminderRow }
  | { kind: 'unavailable'; reminder: ReminderRow; error: MessagingUnavailable }
  | { kind: 'failed'; reminder: ReminderRow }

/** Attempts a send and records the attempt whatever the transport answered,
 *  so the route answers an error only after the record committed. */
export async function sendReminder(
  tx: Tx,
  principal: Principal,
  id: string,
  messaging: MessagingTransport,
  log: FastifyBaseLogger,
  meta: AuditMeta = {},
): Promise<SendOutcome> {
  const reminder = await loadReminder(tx, id)
  if (!SENDABLE_AGAIN.has(reminder.status)) {
    throw conflict(`This reminder has already been sent (${reminder.status}).`)
  }
  const appointment = await loadAppointment(tx, reminder.appointmentId)
  if (appointmentStartsAt(appointment.scheduledDate, appointment.startMinute).getTime() <= Date.now()) {
    throw ruleViolated('This appointment has already started; the reminder is no longer useful.')
  }
  const customer = await repo.findCustomerPhone(tx, reminder.customerId)
  if (!customer) throw ruleViolated('The customer on this reminder is no longer on record.')

  const save = async (values: { status: string; mock: boolean | null; detail: string }) => {
    const updated = await repo.updateReminder(tx, reminder.id, {
      ...values,
      attempts: reminder.attempts + 1,
      lastAttemptAt: new Date(),
      updatedBy: principal.userId,
    })
    if (!updated) throw notFound('Reminder')
    await writeAudit(tx, {
      actor: principal,
      action: 'command',
      entity: 'appointment_reminder',
      entityId: reminder.id,
      before: { status: reminder.status },
      after: { command: 'send', status: values.status, mock: values.mock },
      ...meta,
    })
    return updated
  }

  try {
    const result = await messaging.dispatch({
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
    log.error({ err: error, reminderId: reminder.id }, 'reminder dispatch failed')
    return {
      kind: 'failed',
      reminder: await save({ status: 'failed', mock: null, detail: 'The messaging transport failed.' }),
    }
  }
}
