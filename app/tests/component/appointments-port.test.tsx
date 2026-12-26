import { describe, expect, it } from 'vitest'
import { apptDate, apptKey, rangeLabel } from '@/screens/workshop/CalendarGrid'
import { isoDay, overlaps, SLOT_MINUTES } from '@/screens/workshop/BookingSlots'
import { arrivalLines, openFirst } from '@/screens/workshop-ops/arrivals-parts'
import type { Appointment } from '@/screens/workshop/schedule'
import type { ExpectedArrival, ReceptionQueueEntry } from '@/data/repository'

/** The appointments group's pure pieces: the calendar's day maths, the
 *  booking page's bay-overlap check, and the arrivals list's time order. */

const booking = (over: Partial<Appointment>): Appointment =>
  ({
    time: '10:00 AM',
    cust: 'Customer',
    veh: 'Vehicle',
    plate: 'RUH 1000',
    svc: 'Maintenance',
    status: 'confirmed',
    bay: 'Bay 1',
    tech: '',
    mins: 60,
    ...over,
  }) as Appointment

describe('calendar day maths', () => {
  it('reads a bare scheduled date as that local day, not the UTC one', () => {
    const day = apptDate(booking({ scheduledDate: '2026-10-24' }), new Date(2000, 0, 1))
    expect([day.getFullYear(), day.getMonth(), day.getDate()]).toEqual([2026, 9, 24])
  })

  it('falls back to the grid day for a fixture row with no date', () => {
    const fallback = new Date(2026, 10, 12)
    expect(apptDate(booking({}), fallback)).toBe(fallback)
  })

  it('keys a booking by its id, or by customer and start when it has none', () => {
    expect(apptKey(booking({ _id: 'A1' }))).toBe('A1')
    expect(apptKey(booking({ cust: 'Layla', time: '3:00 PM' }))).toBe('Layla-900')
  })

  it('labels the time range from the start and the duration', () => {
    expect(rangeLabel(booking({ time: '3:00 PM', mins: 90 }))).toBe('3:00 PM–4:30 PM')
  })
})

describe('booking page slots', () => {
  const taken = [booking({ time: '10:00 AM', mins: 60 })]

  it('offers the half-hour grid from 07:00 to 21:00', () => {
    expect(SLOT_MINUTES[0]).toBe(7 * 60)
    expect(SLOT_MINUTES.at(-1)).toBe(21 * 60)
    expect(SLOT_MINUTES).toHaveLength(29)
  })

  it('marks a slot taken when the booking asked for would overlap', () => {
    expect(overlaps(10 * 60, 30, taken)).toBe(true)
    expect(overlaps(10 * 60 + 30, 30, taken)).toBe(true)
    // 9:30 for an hour runs into the 10:00 booking.
    expect(overlaps(9 * 60 + 30, 60, taken)).toBe(true)
  })

  it('leaves the slots either side free', () => {
    expect(overlaps(9 * 60, 60, taken)).toBe(false)
    expect(overlaps(11 * 60, 30, taken)).toBe(false)
  })

  it('writes a day as the contract’s local YYYY-MM-DD', () => {
    expect(isoDay(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})

describe('arrivals list order', () => {
  const ticket = (over: Partial<ReceptionQueueEntry>): ReceptionQueueEntry => ({
    id: 'T',
    ticketNumber: 1,
    serviceDate: '2026-11-12',
    source: 'walk_in',
    appointmentId: null,
    appointmentTime: null,
    customerId: null,
    customerName: 'Walk-in',
    phone: null,
    vehicleId: null,
    vehicleLabel: null,
    plate: null,
    reason: null,
    status: 'waiting',
    arrivedAt: '2026-11-12T08:15:00Z',
    calledAt: null,
    servedAt: null,
    leftAt: null,
    jobCardId: null,
    position: 1,
    waitedMinutes: 5,
    ...over,
  })
  const expected = (over: Partial<ExpectedArrival>): ExpectedArrival => ({
    appointmentId: 'E',
    timeLabel: '3:00 PM',
    customerName: 'Expected',
    vehicleLabel: 'Yukon',
    plate: 'RUH 9035',
    serviceLabel: 'Inspection',
    status: 'confirmed',
    customerId: null,
    phone: null,
    state: 'expected',
    lateMinutes: null,
    jobCardId: null,
    ...over,
  })

  it('puts a booked arrival at its booking time, a walk-in at its arrival, and an expected booking at its time', () => {
    const lines = arrivalLines(
      [
        ticket({ id: 'walk', arrivedAt: '2026-11-12T08:15:00Z' }),
        ticket({ id: 'booked', source: 'appointment', appointmentTime: '9:00 AM', arrivedAt: '2026-11-12T05:55:00Z' }),
      ],
      [expected({ appointmentId: 'later', timeLabel: '3:00 PM' }), expected({ appointmentId: 'noon', timeLabel: '12:30 PM' })],
    )
    expect(lines.map((line) => line.key)).toEqual(['booked', 'walk', 'noon', 'later'])
    expect(lines.map((line) => line.kind)).toEqual(['ticket', 'ticket', 'booking', 'booking'])
    /* 08:15 UTC is a quarter past eleven at the counter, wherever it is read. */
    expect(lines[1]!.minute).toBe(11 * 60 + 15)
  })

  it('puts what is settled after what still needs the desk, for the phone', () => {
    const lines = arrivalLines(
      [ticket({ id: 'served', status: 'served', arrivedAt: '2026-11-12T05:00:00Z' })],
      [
        expected({ appointmentId: 'gone', timeLabel: '9:00 AM', state: 'no_show' }),
        expected({ appointmentId: 'late', timeLabel: '10:00 AM', state: 'late', lateMinutes: 5 }),
        expected({ appointmentId: 'due', timeLabel: '3:00 PM' }),
      ],
    )
    expect(openFirst(lines).map((line) => line.key)).toEqual(['late', 'due', 'served', 'gone'])
  })
})
