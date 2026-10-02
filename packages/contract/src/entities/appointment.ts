/** Appointments. A bay cannot be double-booked — enforced server-side by
 *  `rules/appointment.ts`, not by the calendar component. */
import { z } from 'zod'
import { isoDate, nonEmpty, plate, ulid, vin } from '../primitives'
import { appRow } from './common'
import { vehicleYear } from './jobCard'

export const appointmentStatus = z.enum(['confirmed', 'awaiting', 'no-show', 'cancelled', 'completed'])
export type AppointmentStatus = z.infer<typeof appointmentStatus>

/** The appointment lifecycle (enforced by `checkTransition('appointment', …)`
 *  in `rules/transitions.ts`).
 *
 *  A booking is `awaiting` or `confirmed` while it is open, and the two may
 *  swap freely. It ends one of three ways, each final:
 *
 *   - `completed` — the booking was kept. Only `POST /appointments/:id/job-card`
 *     enters it, from either open state, because a kept booking is one with a
 *     job card behind it; a PATCH cannot set it (it is left out of the edit
 *     whitelist), so a booking is never closed with no work recorded;
 *   - `cancelled` and `no-show` — the booking was not kept; set by an edit.
 *
 *  Nothing leaves a final state: a customer who rebooks gets a new
 *  appointment, so the history of the missed one survives. Creation is not a
 *  transition; a new booking starts where its create body says. */
export const APPOINTMENT_STATUS_TRANSITIONS: Readonly<Record<AppointmentStatus, readonly AppointmentStatus[]>> = {
  awaiting: ['confirmed', 'cancelled', 'no-show', 'completed'],
  confirmed: ['awaiting', 'cancelled', 'no-show', 'completed'],
  completed: [],
  cancelled: [],
  'no-show': [],
}

/** `"9:00 AM"` — the wall-clock label the design shows. Stored alongside the
 *  machine value so the render is exact and the arithmetic is still possible. */
export const timeLabel = z
  .string()
  .regex(/^(0?[1-9]|1[0-2]):[0-5][0-9] (AM|PM)$/, 'expected h:mm AM/PM')

export const appointmentCreate = z.object({
  scheduledDate: isoDate,
  timeLabel,
  /** Minutes from `timeLabel`, used for the overlap check. */
  startMinute: z.number().int().min(0).max(24 * 60 - 1),
  durationMins: z.number().int().min(5).max(24 * 60),
  /** The optional links and parts below are `nullable` as well as optional
   *  because the update is `partial()` of this shape and a PATCH is JSON:
   *  `undefined` is dropped on the wire, so the only way an edit can say
   *  "no technician any more" or "no series any more" is `null`. Absent
   *  keeps what is stored; `null` clears it. */
  customerId: ulid.nullable().optional(),
  customerName: nonEmpty.max(160),
  vehicleId: ulid.optional(),
  vehicleLabel: nonEmpty.max(120),
  /** The label's parts (see `jobCard.ts`), carried onto the job card the
   *  appointment opens. Optional: the customer portal books with a label. */
  vehicleBrand: nonEmpty.max(60).optional(),
  vehicleSeries: z.string().trim().max(80).nullable().optional(),
  vehicleModel: z.string().trim().max(60).nullable().optional(),
  vehicleYear: vehicleYear.optional(),
  /** Taken at booking when the customer has it to hand, so check-in can open
   *  the vehicle record without asking again. */
  vin: vin.nullable().optional(),
  plate,
  serviceLabel: nonEmpty.max(80),
  bay: nonEmpty.max(32),
  technicianId: ulid.nullable().optional(),
  technicianName: z.string().max(160).nullable().optional(),
  status: appointmentStatus.default('awaiting'),
})

export const appointmentUpdate = appointmentCreate.partial()

export type AppointmentCreate = z.infer<typeof appointmentCreate>
export type AppointmentUpdate = z.infer<typeof appointmentUpdate>

export const appointmentRow = appRow({
  time: z.string(),
  cust: z.string(),
  veh: z.string(),
  vehicleBrand: z.string().nullable(),
  vehicleSeries: z.string().nullable(),
  vehicleModel: z.string().nullable(),
  vehicleYear: z.number().int().nullable(),
  vin: z.string().nullable(),
  plate: z.string(),
  svc: z.string(),
  status: appointmentStatus,
  bay: z.string(),
  tech: z.string(),
  /** The booked technician's id, so an edit form reopens on the same name. */
  technicianId: ulid.nullable(),
  customerId: ulid.nullable(),
  mins: z.number().int(),
  scheduledDate: z.string().nullable(),
  startMinute: z.number().int(),
})

export type AppointmentRow = z.infer<typeof appointmentRow>

/** `"9:00 AM"` → `540`. Used on both sides so the overlap the form warns about
 *  and the overlap the server refuses are the same arithmetic. */
export function minuteOfDay(label: string): number {
  const match = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(label.trim())
  if (!match) throw new Error(`not a time label: ${label}`)
  const hour12 = Number(match[1]) % 12
  const minutes = Number(match[2])
  const offset = match[3] === 'PM' ? 12 * 60 : 0
  return hour12 * 60 + minutes + offset
}

export function formatTimeLabel(minute: number): string {
  const hour24 = Math.floor(minute / 60) % 24
  const minutes = minute % 60
  const suffix = hour24 >= 12 ? 'PM' : 'AM'
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12
  return `${hour12}:${String(minutes).padStart(2, '0')} ${suffix}`
}
