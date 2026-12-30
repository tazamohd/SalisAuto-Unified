/** Service reminders: the list sweep, raising a reminder, sending it through
 *  the messaging transport and moving it along its status lifecycle.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them and turns a send's
 *  outcome into the HTTP answer. Queries live in
 *  `service-reminders.repository.ts`; the evaluation rule itself lives in
 *  `src/service-reminders.ts`. The route has already checked the `vehicles`
 *  grant and refused a `self`-scoped caller before any of this runs.
 */
import { ulid } from 'ulid'
import type { FastifyBaseLogger } from 'fastify'
import {
  SERVICE_REMINDER_STATUS_TRANSITIONS,
  serviceReminderDue,
  type ServiceReminderCreate,
  type ServiceReminderStatus,
  type ServiceReminderStatusPatch,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { MessagingUnavailable, type MessagingTransport } from '../../integrations/messaging'
import type { Notifier } from '../../notifications/events'
import {
  fileReminderDueNotification,
  platesForReminders,
  sweepDueServiceReminders,
} from '../../service-reminders'
import * as repo from './service-reminders.repository'
import type { ReminderListRow, ReminderRow } from './service-reminders.repository'

export type { ReminderListRow, ReminderRow } from './service-reminders.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

export const LIST_LIMIT = 200

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

async function loadReminder(tx: Tx, id: string): Promise<ReminderRow> {
  const row = await repo.findReminderForUpdate(tx, id)
  if (!row) throw notFound('Reminder')
  return row
}

/** The vehicle a reminder is created against, resolved under the caller's
 *  RLS — a foreign tenant's vehicle and a missing one get the same 404. */
async function loadVehicle(tx: Tx, principal: Principal, vehicleId: string) {
  const vehicle = await repo.findVehicle(tx, principal.orgId, vehicleId)
  if (!vehicle) throw notFound('Vehicle')
  return vehicle
}

/** The job, invoice or declined line a reminder grew out of, resolved under the
 *  caller's RLS — the create schema requires a `sourceId` for each. */
async function loadSource(
  tx: Tx,
  principal: Principal,
  createdFrom: ServiceReminderCreate['createdFrom'],
  sourceId: string,
  vehicleId: string,
) {
  if (createdFrom === 'declined_job') {
    const declined = await repo.findDeclinedJobForUpdate(tx, principal.orgId, sourceId)
    if (!declined) throw notFound('Declined job')
    const declinedOn =
      declined.vehicleId ??
      (declined.jobCardId ? await repo.findJobCardVehicle(tx, principal.orgId, declined.jobCardId) : null)
    if (declinedOn !== null && declinedOn !== vehicleId) {
      throw ruleViolated('That work was declined on another vehicle.', 'sourceId', {
        en: 'That work was declined on another vehicle.',
        ar: 'رُفض هذا العمل على مركبة أخرى.',
      })
    }
    if (await repo.findOpenReminderFrom(tx, sourceId)) {
      throw conflict('This work already has a reminder.', {
        en: 'This work already has a reminder.',
        ar: 'لهذا العمل تذكير مسجل بالفعل.',
      })
    }
    return
  }
  if (createdFrom === 'job') {
    const job = await repo.findJobCard(tx, principal.orgId, sourceId)
    if (!job) throw notFound('Job card')
    return
  }
  const invoice = await repo.findInvoice(tx, principal.orgId, sourceId)
  if (!invoice) throw notFound('Invoice')
}

/* ──────────────────────────────────────────────────────────────── list */

export interface SweepResult {
  flipped: ReminderRow[]
  plates: Map<string, string>
}

/** The date half of the rule, plus the km safety net, evaluated before the
 *  read: what the list shows is due *is* due. What the sweep flips is
 *  notified after this transaction commits (`fileDueNotifications`). */
export async function sweepDue(tx: Tx, principal: Principal): Promise<SweepResult> {
  const flipped = await sweepDueServiceReminders(tx, principal.orgId, new Date())
  const plates = await platesForReminders(tx, principal.orgId, flipped)
  return { flipped, plates }
}

/** Files the staff notification for each reminder the sweep flipped. Called
 *  after the sweep's transaction committed, never inside it. */
export async function fileDueNotifications(notifier: Notifier | undefined, crossed: SweepResult): Promise<void> {
  for (const row of crossed.flipped) {
    const plate = crossed.plates.get(row.vehicleId)
    if (plate) await fileReminderDueNotification(notifier, row, plate)
  }
}

export async function listReminders(
  tx: Tx,
  principal: Principal,
  vehicleId: string,
): Promise<{ summary: Record<string, number | null> | undefined; rows: ReminderListRow[] }> {
  const summary = await repo.statusSummary(tx, principal)
  const rows = await repo.listReminders(tx, principal, vehicleId, LIST_LIMIT)
  return { summary, rows }
}

/* ────────────────────────────────────────────────────────────── create */

export async function createReminder(
  tx: Tx,
  principal: Principal,
  input: ServiceReminderCreate,
): Promise<ReminderRow> {
  const vehicle = await loadVehicle(tx, principal, input.vehicleId)
  if (input.createdFrom !== 'manual' && input.sourceId) {
    await loadSource(tx, principal, input.createdFrom, input.sourceId, vehicle.id)
  }

  const row = await repo.insertReminder(tx, {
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
    const flipped = await repo.updateReminder(tx, row.id, { status: 'due', updatedBy: principal.userId })
    if (flipped) return flipped
  }
  return row
}

/* ──────────────────────────────────────────────────────────────── send */

export type SendOutcome =
  | { kind: 'ok'; reminder: ReminderRow }
  | { kind: 'unavailable'; error: MessagingUnavailable }
  | { kind: 'failed' }

/** Sends a due reminder and marks it `sent` only after the transport
 *  accepted the message. */
export async function sendReminder(
  tx: Tx,
  principal: Principal,
  id: string,
  messaging: MessagingTransport,
  log: FastifyBaseLogger,
  meta: AuditMeta = {},
): Promise<SendOutcome> {
  const reminder = await loadReminder(tx, id)
  if (reminder.status !== 'due') {
    throw ruleViolated(
      reminder.status === 'pending'
        ? 'This reminder is not due yet — nothing has been sent.'
        : `This reminder has already been ${reminder.status}.`,
    )
  }
  const vehicle = await repo.findVehicleContact(tx, reminder.vehicleId)
  if (!vehicle) throw ruleViolated('The vehicle on this reminder is no longer on record.')
  if (!vehicle.customerId) {
    throw ruleViolated(
      'This vehicle is not linked to a customer record, so there is no one to remind.',
    )
  }
  const customer = await repo.findCustomerPhone(tx, vehicle.customerId)
  if (!customer) throw ruleViolated('The customer on this reminder is no longer on record.')

  const body = `Service reminder: ${vehicle.plate} is due for ${reminder.serviceType}${
    reminder.dueKm != null ? ` at ${reminder.dueKm} km` : ''
  }.`

  try {
    const result = await messaging.dispatch({
      kind: 'message',
      channel: 'sms',
      to: customer.phone,
      body,
      reference: { entity: 'service_reminder', id: reminder.id },
    })
    const updated = await repo.updateReminder(tx, reminder.id, {
      status: 'sent',
      sentAt: new Date(),
      updatedBy: principal.userId,
    })
    if (!updated) throw notFound('Reminder')
    await writeAudit(tx, {
      actor: principal,
      action: 'command',
      entity: 'service_reminder',
      entityId: reminder.id,
      before: { status: reminder.status },
      after: { command: 'send', status: 'sent', mock: result.mock },
      ...meta,
    })
    return { kind: 'ok', reminder: updated }
  } catch (error) {
    if (error instanceof MessagingUnavailable) {
      /* Nothing was sent and nothing is marked as sent: the reminder
       * stays `due` and the 503 names the missing settings. */
      return { kind: 'unavailable', error }
    }
    log.error({ err: error, reminderId: reminder.id }, 'reminder dispatch failed')
    return { kind: 'failed' }
  }
}

/* ────────────────────────────────────────────────────────────── status */

export async function changeStatus(
  tx: Tx,
  principal: Principal,
  id: string,
  input: ServiceReminderStatusPatch,
  meta: AuditMeta = {},
): Promise<ReminderRow> {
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
  const row = await repo.updateReminder(tx, reminder.id, { status: input.status, updatedBy: principal.userId })
  if (!row) throw notFound('Reminder')
  await writeAudit(tx, {
    actor: principal,
    action: 'command',
    entity: 'service_reminder',
    entityId: reminder.id,
    before: { status: reminder.status },
    after: { status: input.status },
    ...meta,
  })
  return row
}
