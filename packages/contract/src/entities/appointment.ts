/** Appointments. A bay cannot be double-booked — enforced server-side by
 *  `rules/appointment.ts`, not by the calendar component. */
import { z } from 'zod'
import { isoDate, nonEmpty, plate, plateOther, ulid, vin } from '../primitives'
import { appRow } from './common'
import { vehicleYear } from './jobCard'
import { appointmentServiceRow } from './service-catalog'

/** How often a series books again: `weekly` every seven days from the first
 *  date, `monthly` on the same day-of-month, skipping a month whose day the
 *  first date does not have (31 January → 28 February, then 31 March again).
 *  There is no "every N weeks": a garage's service interval is stated in
 *  weeks or months, and an interval of 3 is a cadence, not a rule. */
export const recurrenceFrequency = z.enum(['weekly', 'monthly'])
export type RecurrenceFrequency = z.infer<typeof recurrenceFrequency>

/** The bound on how many dates one series may name. A weekly series for a year
 *  is 53 dates; a monthly one for four years is 48. Anything beyond this is a
 *  mistake in the end date rather than a booking plan, and materialising it
 *  would write rows nobody asked for. */
export const MAX_RECURRENCE_OCCURRENCES = 120

/** What a recurring occurrence was not booked for.
 *
 *  - `skipped` — the date passed with no booking against it. The counter says
 *    "not this week", and the series carries on.
 *  - `cancelled` — a booking was made for the date and has since been called
 *    off; it stands cancelled on the board, with its history intact.
 *
 *  The two are kept apart because they answer different questions: a customer
 *  who asks "was my service booked for the 14th?" is answered by a booking, not
 *  by a skip, and a skip must never be shown as though it were one. */
export const recurrenceException = z.enum(['skipped', 'cancelled'])
export type RecurrenceException = z.infer<typeof recurrenceException>

/** `POST /appointment-series/:id/occurrences/skip` and `/cancel` — one date of
 *  a series, and no other. `date` must be a date the series actually reaches,
 *  which the server checks against the same `recurrenceDates` it materialised
 *  from: a typo cannot silently mark a real visit as skipped. */
export const occurrenceDateBody = z.object({
  date: isoDate,
  /** Why the date is passed. Kept so the board can answer "why is there nothing
   *  on the 14th?" without guessing. */
  reason: z.string().trim().max(200).optional(),
})

/** `POST /appointment-series/:id/end` — stop the series after a date. Bookings
 *  already made are left alone: a customer who turns up for a date the series
 *  promised has a booking, not a series. */
export const endSeriesBody = z.object({
  /** The last date the series may book. Earlier than today ends it outright. */
  endDate: isoDate,
})

/** The days of the month, zero-based, so a monthly step is arithmetic on them
 *  rather than a calendar library. */
const addMonths = (isoDay: string, months: number): string | null => {
  const [year, month, day] = isoDay.split('-').map(Number) as [number, number, number]
  const target = month - 1 + months
  const daysInTarget = new Date(Date.UTC(year, target + 1, 0)).getUTCDate()
  /* The 31st has no date in a short month. Rather than drift to the 28th and
   * then creep forward a day a month, the month is passed over: 31 January,
   * 28 February, 31 March. A shop booked on the 31st means "the month is out",
   *  not "the 28th, and the 28th after that". */
  const landed = Math.min(day, daysInTarget)
  if (landed !== day) return null
  return `${String(year + Math.floor(target / 12)).padStart(4, '0')}-${String((target % 12) + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** Every date a series books, first date included, up to and including
 *  `endDate`. Pure and shared: the server materialises from it and the form
 *  previews from it, so the bookings a counter was shown and the bookings
 *  written are the same list.
 *
 *  Throws rather than truncating: a series whose end date is before its first
 *  date, or which would name more than `MAX_RECURRENCE_OCCURRENCES` dates, is
 *  refused at the edge (`appointmentSeriesCreate`) where the message can name
 *  the field. */
export function recurrenceDates(args: {
  startDate: string
  endDate: string
  frequency: RecurrenceFrequency
}): string[] {
  const { startDate, endDate, frequency } = args
  if (endDate < startDate) throw new Error('a series must end on or after its first date')
  const out: string[] = []
  let cursor = startDate
  for (let step = 0; cursor <= endDate; step += 1) {
    if (step >= MAX_RECURRENCE_OCCURRENCES) {
      throw new Error(`a series may not name more than ${MAX_RECURRENCE_OCCURRENCES} dates`)
    }
    out.push(cursor)
    if (frequency === 'weekly') {
      const [y, m, d] = cursor.split('-').map(Number) as [number, number, number]
      cursor = new Date(Date.UTC(y, m - 1, d + 7)).toISOString().slice(0, 10)
    } else {
      let probe = 1
      let next = addMonths(cursor, probe)
      while (next === null && probe < 12) {
        probe += 1
        next = addMonths(cursor, probe)
      }
      if (next === null) return out
      cursor = next
    }
  }
  return out
}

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

/** The most services one booking may name. */
export const MAX_BOOKING_SERVICES = 10
/** The longest service text a booking stores (`appointments.service_label`). */
export const BOOKING_SERVICE_LABEL_MAX = 240

/** The one line a booking with these services is read by: the calendar, the
 *  reminder and the job card's complaint all show a single service text. Names
 *  that do not fit are counted rather than cut in half. */
export function bookingServiceLabel(labels: readonly string[]): string {
  for (let shown = labels.length; shown > 0; shown -= 1) {
    const rest = labels.length - shown
    const text = labels.slice(0, shown).join(' + ') + (rest > 0 ? ` +${rest}` : '')
    if (text.length <= BOOKING_SERVICE_LABEL_MAX) return text
  }
  return ''
}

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
  plateOther,
  /** What the booking is for, in words. With `serviceIds` the server writes it
   *  from the services' names, so the two cannot disagree. */
  serviceLabel: nonEmpty.max(BOOKING_SERVICE_LABEL_MAX),
  /** The services from the workshop's own list, in the order picked (0204).
   *  The server copies each one's name, time and price as they stand. Left
   *  out, a `serviceLabel` that names one of them is linked to it. */
  serviceIds: z
    .array(ulid)
    .min(1)
    .max(MAX_BOOKING_SERVICES)
    .refine((ids) => new Set(ids).size === ids.length, 'A service is listed once.')
    .optional(),
  /** What the workshop should know before the visit. Staff only: a customer
   *  reading their own booking is not sent it. */
  notes: z.string().trim().max(1000).nullable().optional(),
  /** The bay's name — the text the bay-overlap rule compares. As long as a
   *  service bay's name may be (`serviceBayCreate`). */
  bay: nonEmpty.max(120),
  /** The organization's service bay this booking names (0196). Optional: when
   *  it is left out the server links the bay that `bay` names, if there is one.
   *  `null` stores the name with no link. */
  bayId: ulid.nullable().optional(),
  technicianId: ulid.nullable().optional(),
  technicianName: z.string().max(160).nullable().optional(),
  status: appointmentStatus.default('awaiting'),
})

export const appointmentUpdate = appointmentCreate.partial()

export type AppointmentCreate = z.infer<typeof appointmentCreate>
export type AppointmentUpdate = z.infer<typeof appointmentUpdate>

/** `POST /appointment-series` — one booking, to be repeated.
 *
 *  The body is an ordinary `appointmentCreate` plus how often to repeat it and
 *  how long for, so a series is booked by the same form a single booking uses
 *  and cannot drift from it: every occurrence is created from this one body
 *  through the same bay rule the single booking goes through. */
export const appointmentSeriesCreate = appointmentCreate
  .extend({
    /** How often the booking repeats. */
    frequency: recurrenceFrequency,
    /** The last date the series may book, inclusive. Required: a series that
     *  runs "until it is stopped" is one whose bookings pile up unseen, and
     *  `endDate` is what bounds the list a counter reads. */
    endDate: isoDate,
    /** What to do when an occurrence's bay is already booked for that slot.
     *
     *  `skip` (the default) books every occurrence it can and reports the rest
     *  as conflicts — the customer keeps the series and the garage keeps its
     *  bay. `fail` refuses the whole series, so a counter who would rather
     *  choose another bay is told to, before anything is written. Neither
     *  books over an existing booking: that is the bay rule, unchanged. */
    onConflict: z.enum(['skip', 'fail']).default('skip'),
  })
  /* The start minute is derived from the time label when it is not sent, the
   *  same way the single-booking writer derives it — so a caller that knows
   *  "9:00 AM" does not have to do the arithmetic to say so. */
  .extend({ startMinute: z.number().int().min(0).max(24 * 60 - 1).optional() })
  .refine((value) => value.endDate >= value.scheduledDate, {
    message: 'A series must end on or after its first date.',
    path: ['endDate'],
  })

export type AppointmentSeriesCreate = z.infer<typeof appointmentSeriesCreate>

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
  /** `APT-26-00001`; null on a booking made before bookings were numbered. */
  number: z.string().nullable(),
  notes: z.string().nullable(),
  /** The listed services on it; empty for a booking made with typed words. */
  services: z.array(appointmentServiceRow),
  /** The sum of its services' prices before VAT, as booked. Null when none has
   *  a price, or for a role prices are hidden from. */
  estimateHalalas: z.number().int().nullable(),
  status: appointmentStatus,
  bay: z.string(),
  tech: z.string(),
  /** The booked technician's id, so an edit form reopens on the same name. */
  technicianId: ulid.nullable(),
  customerId: ulid.nullable(),
  mins: z.number().int(),
  scheduledDate: z.string().nullable(),
  startMinute: z.number().int(),
  /** The series this booking is one date of, or null for a one-off. Present
   *  so a screen can offer "skip this date" / "end the series" on exactly the
   *  bookings that belong to one. */
  seriesId: ulid.nullable(),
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
