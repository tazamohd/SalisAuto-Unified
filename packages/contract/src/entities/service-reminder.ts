/** Service reminders (kilometre-based) — what a vehicle will need next, and
 *  the two independent clocks it can come due on.
 *
 *  A reminder says: this vehicle needs `serviceType` again, either at a
 *  mileage (`dueKm` — "next oil change at 85,000 km"), on a date (`dueDate`),
 *  or both, whichever arrives first. The odometer half rides the capture
 *  machinery the workshop already runs (CC-04: check-in, walkaround, delivery
 *  each write a reading and move the vehicle's `mileage_km`) — a reminder is
 *  never due by kilometres until a real reading crosses its threshold, and a
 *  reading that crosses it is a fact about the car, not a schedule guess.
 *
 *  **Status.** `pending` until the threshold or the date arrives, `due` from
 *  then on, `sent` once the workshop has actually pushed the reminder out
 *  through the messaging transport, and `done` / `dismissed` as the two
 *  endings. `due` is a fact the system observes; `sent` is an action staff
 *  take; the endings are decisions. The transitions are pinned in
 *  `SERVICE_REMINDER_STATUS_TRANSITIONS` and the route refuses anything else.
 *
 *  **Where a reminder comes from.** `createdFrom` names the surface that
 *  raised it — a completed `job`'s follow-up, an `invoice`, work the customer
 *  declined (`declined_job`, BOARD-014), or `manual` entry — and everything except `manual` must name the row it came from
 *  (`sourceId`), so a reminder can always be traced back to the work that
 *  suggested it.
 *
 *  **There is no scheduler.** The date half is evaluated when the reminder
 *  list is read (the same honest choice the appointment reminders made): a
 *  reminder whose date has passed reads as `due` the next time anybody
 *  looks, and the sweep that flips it files the staff notification after its
 *  own commit. Nothing sends by itself, and the screen says so.
 */
import { z } from 'zod'
import { isoDate, nonEmpty, ulid } from '../primitives'

/** The odometer as the reminders accept it — same ceiling the fuel log and the
 *  readings themselves use. */
export const serviceReminderDueKm = z
  .number()
  .int()
  .min(0)
  .max(10_000_000)

export const SERVICE_REMINDER_STATUSES = ['pending', 'due', 'sent', 'dismissed', 'done'] as const
export type ServiceReminderStatus = (typeof SERVICE_REMINDER_STATUSES)[number]

export const serviceReminderStatus = z.enum(SERVICE_REMINDER_STATUSES)

/** The only status changes the route accepts. `pending` and `due` are the
 *  system's to set (the sweep and the odometer capture own them); staff act
 *  from `due` onwards — sending it, closing it out, or dismissing it. A
 *  `dismissed` or `done` reminder is finished and takes no further status. */
export const SERVICE_REMINDER_STATUS_TRANSITIONS: Record<
  ServiceReminderStatus,
  readonly ServiceReminderStatus[]
> = {
  pending: ['due', 'dismissed'],
  due: ['sent', 'done', 'dismissed'],
  sent: ['done', 'dismissed'],
  dismissed: [],
  done: [],
}

export const SERVICE_REMINDER_CREATED_FROM = ['job', 'invoice', 'manual', 'declined_job'] as const
export type ServiceReminderCreatedFrom = (typeof SERVICE_REMINDER_CREATED_FROM)[number]

export const serviceReminderCreatedFrom = z.enum(SERVICE_REMINDER_CREATED_FROM)

/** One reminder, as `POST /service-reminders` accepts it. At least one of
 *  `dueKm` / `dueDate` must be present — a reminder due on neither is a
 *  reminder due never, and the route refuses it rather than filing a row
 *  nothing will ever surface. */
export const serviceReminderCreate = z
  .object({
    vehicleId: ulid,
    serviceType: nonEmpty.max(80),
    dueKm: serviceReminderDueKm.optional(),
    dueDate: isoDate.optional(),
    createdFrom: serviceReminderCreatedFrom.default('manual'),
    /** The job, invoice or declined line the reminder grew out of. Required for
     *  each of them, refused for `manual` — a manual reminder names no source
     *  because it has none. */
    sourceId: ulid.optional(),
    notes: z.string().max(2000).optional(),
  })
  .strict()
  .refine((input) => input.dueKm !== undefined || input.dueDate !== undefined, {
    message: 'a reminder is due at a mileage, on a date, or both — at least one is required',
  })
  .refine(
    (input) =>
      input.createdFrom === 'manual' ? input.sourceId === undefined : input.sourceId !== undefined,
    {
      message:
        'a reminder created from a job, an invoice or declined work names the row it came from; a manual one names none',
    },
  )
export type ServiceReminderCreate = z.infer<typeof serviceReminderCreate>

/** The one change `PATCH /service-reminders/:id` accepts: a status move, taken
 *  from the transition table, against the row's current version. */
export const serviceReminderStatusPatch = z
  .object({
    status: serviceReminderStatus,
    version: z.number().int().min(0),
  })
  .strict()
export type ServiceReminderStatusPatch = z.infer<typeof serviceReminderStatusPatch>

/** What the evaluation rule says about one reminder, given the vehicle's
 *  latest known odometer and the moment of the evaluation. This is the whole
 *  rule, stated once and shared by the capture-time flip and the list sweep:
 *  a reminder is due when the vehicle's latest reading has reached `dueKm`
 *  **or** `dueDate` has passed — whichever comes first. A reminder with
 *  neither bound cannot be evaluated (the create schema refuses one, so this
 *  answers `pending` rather than guessing). */
export function serviceReminderDue(
  reminder: { dueKm?: number | null; dueDate?: string | null },
  observed: { latestKm: number | null; now: Date },
): boolean {
  if (reminder.dueKm != null && observed.latestKm != null && observed.latestKm >= reminder.dueKm) {
    return true
  }
  if (reminder.dueDate != null) {
    /* The due date is a calendar day on the workshop's own clock: it has
     * passed when the day is over, i.e. at the end of that UTC day. */
    const endOfDay = new Date(`${reminder.dueDate}T23:59:59.999Z`)
    return observed.now.getTime() >= endOfDay.getTime()
  }
  return false
}
