/** Which times a customer is offered on a day (BOARD-063). Pure, so the list
 *  the customer sees and the check on what they send are the same answer. */
import { formatTimeLabel } from '../entities/appointment'
import type { CustomerBookingSlot, CustomerBookingSlotState } from '../entities/customer-booking'
import type { BusinessHoursDay } from '../entities/org-settings'

/** What a service with no recorded time is counted as. */
export const DEFAULT_SERVICE_MINUTES = 60
/** The working day offered when the workshop has recorded no hours. */
const DEFAULT_WINDOW = { opens: 8 * 60, closes: 18 * 60 }
const STEP_MINUTES = 30

/** How long to hold for these services; the default when none is picked. */
export function customerVisitMinutes(durations: readonly (number | null)[]): number {
  if (durations.length === 0) return DEFAULT_SERVICE_MINUTES
  return Math.min(durations.reduce<number>((sum, mins) => sum + (mins ?? DEFAULT_SERVICE_MINUTES), 0), 24 * 60)
}

const minuteOfClock = (clock: string): number => {
  const [hours, minutes] = clock.split(':').map(Number) as [number, number]
  return hours * 60 + minutes
}

/** Opening and closing on a `YYYY-MM-DD` day, or null when it is closed. */
export function customerBookingWindow(
  date: string,
  hours: readonly BusinessHoursDay[] | null,
): { opens: number; closes: number } | null {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay()
  const row = hours?.find((entry) => entry.day === weekday)
  if (!row) return DEFAULT_WINDOW
  if (row.closed || !row.opensAt || !row.closesAt) return null
  return { opens: minuteOfClock(row.opensAt), closes: minuteOfClock(row.closesAt) }
}

/** Every half-hour start whose visit ends by closing. */
export function customerBookingSlots(args: {
  window: { opens: number; closes: number } | null
  durationMins: number
  /** Minutes past midnight now when the day is today; otherwise null. */
  nowMinute: number | null
  taken: readonly { startMinute: number; durationMins: number }[]
}): CustomerBookingSlot[] {
  const { window, durationMins, nowMinute, taken } = args
  if (!window) return []
  const slots: CustomerBookingSlot[] = []
  for (let start = window.opens; start + durationMins <= window.closes; start += STEP_MINUTES) {
    const state: CustomerBookingSlotState =
      nowMinute !== null && start <= nowMinute
        ? 'past'
        : taken.some((held) => held.startMinute < start + durationMins && start < held.startMinute + held.durationMins)
          ? 'full'
          : 'open'
    slots.push({ startMinute: start, timeLabel: formatTimeLabel(start), state })
  }
  return slots
}
