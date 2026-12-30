// Design: project/workshop-flow/BookAppointment.dc.html
import type { BusinessHoursDay } from '@/data/repository'
import { durationOf, minuteOf, type Appointment } from './schedule'

/** What the booking page can offer on a day, worked out from what the
 *  workshop has recorded: its opening hours, its bays, its technicians and the
 *  bookings already made. Pure functions, so the day strip, the time grid and
 *  the bay suggestion read one answer.
 *
 *  Nothing here is a rule the server enforces except the bay overlap
 *  (`checkBayFree`): opening hours are the workshop's own statement of when it
 *  works, and the page follows it. */

/** Bookings that still hold their bay: a cancelled or no-show one does not. */
export const holdsBay = (appt: Appointment) => appt.status !== 'cancelled' && appt.status !== 'no-show'

/** Does a booking of `length` minutes from `start` overlap any of these? */
export function overlaps(start: number, length: number, taken: readonly Appointment[]): boolean {
  const end = start + length
  return taken.some((appt) => {
    const from = minuteOf(appt)
    if (from === null) return false
    return from < end && start < from + durationOf(appt)
  })
}

/** The working day a page offers when the workshop has set no hours. */
export const DEFAULT_OPEN_MINUTE = 7 * 60
export const DEFAULT_LAST_START_MINUTE = 21 * 60
const STEP = 30

export interface OpenWindow {
  opens: number
  closes: number
}

const minuteOfClock = (clock: string): number => {
  const [hours, minutes] = clock.split(':').map(Number) as [number, number]
  return hours * 60 + minutes
}

/** The weekday of a `YYYY-MM-DD` day, 0 = Sunday, whatever the reader's zone. */
export const weekdayOf = (day: string): number => new Date(`${day}T00:00:00Z`).getUTCDay()

/** The `YYYY-MM-DD` day `count` days after another. */
export function addDays(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}

/** A day's opening window, `closed`, or null when no hours are recorded. */
export function windowFor(day: string, hours: readonly BusinessHoursDay[] | null): OpenWindow | 'closed' | null {
  const row = hours?.find((entry) => entry.day === weekdayOf(day))
  if (!row) return null
  if (row.closed) return 'closed'
  if (!row.opensAt || !row.closesAt) return null
  return { opens: minuteOfClock(row.opensAt), closes: minuteOfClock(row.closesAt) }
}

/** The half-hour starts a day shows. */
export function startsFor(window: OpenWindow | 'closed' | null): number[] {
  if (window === 'closed') return []
  const first = window?.opens ?? DEFAULT_OPEN_MINUTE
  const last = window ? window.closes - STEP : DEFAULT_LAST_START_MINUTE
  const out: number[] = []
  for (let minute = first; minute <= last; minute += STEP) out.push(minute)
  return out
}

export type SlotState = 'free' | 'taken' | 'past' | 'late'

export interface DayPicture {
  window: OpenWindow | 'closed' | null
  /** Minutes past midnight now, when the day is today; otherwise null. */
  nowMinute: number | null
  bookings: readonly Appointment[]
  /** The names of the bays that can take a booking. */
  bays: readonly string[]
  /** The bay picked on the form, or empty. */
  bay: string
}

const inBay = (bookings: readonly Appointment[], bay: string) =>
  bookings.filter((appt) => holdsBay(appt) && (appt.bay ?? '').trim() === bay)

/** The bays with nothing booked for the whole visit, in the workshop's order. */
export function freeBays(start: number, length: number, picture: Pick<DayPicture, 'bookings' | 'bays'>): string[] {
  return picture.bays.filter((bay) => !overlaps(start, length, inBay(picture.bookings, bay)))
}

/** Whether a start can be offered. With a bay picked it is that bay that has
 *  to be free; without one, any bay will do. */
export function slotState(start: number, length: number, picture: DayPicture): SlotState {
  if (picture.nowMinute !== null && start <= picture.nowMinute) return 'past'
  if (picture.window && picture.window !== 'closed' && start + length > picture.window.closes) return 'late'
  if (picture.bay) return overlaps(start, length, inBay(picture.bookings, picture.bay)) ? 'taken' : 'free'
  if (picture.bays.length > 0 && freeBays(start, length, picture).length === 0) return 'taken'
  return 'free'
}

export interface RosterEntry {
  id: string
  name: string
}

/** The technician with no booking that overlaps the visit, and the fewest
 *  bookings that day when several are free. */
export function freeTechnician(
  start: number,
  length: number,
  bookings: readonly Appointment[],
  roster: readonly RosterEntry[],
): RosterEntry | null {
  const held = bookings.filter(holdsBay)
  const load = roster.map((tech) => ({
    tech,
    mine: held.filter((appt) =>
      appt.technicianId ? appt.technicianId === tech.id : (appt.tech ?? '').trim() === tech.name.trim(),
    ),
  }))
  const free = load.filter((entry) => !overlaps(start, length, entry.mine))
  free.sort((a, b) => a.mine.length - b.mine.length)
  return free[0]?.tech ?? null
}
