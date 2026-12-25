import { describe, expect, it } from 'vitest'
import {
  addDays,
  freeBays,
  freeTechnician,
  slotState,
  startsFor,
  windowFor,
  type DayPicture,
} from '@/screens/workshop/booking-availability'
import { customerSearchTerm } from '@/screens/workshop/BookingCustomer'
import type { Appointment } from '@/screens/workshop/schedule'

/** What the booking page offers on a day (BOARD-042). */

const HOURS = [0, 1, 2, 3, 4, 5, 6].map((day) =>
  day === 5
    ? { day, closed: true, opensAt: null, closesAt: null }
    : { day, closed: false, opensAt: '08:00', closesAt: '18:00' },
)
const booking = (over: Partial<Appointment>): Appointment =>
  ({ time: '10:00 AM', mins: 60, bay: 'Bay 1', status: 'confirmed', tech: '', technicianId: null, ...over }) as Appointment
const picture = (over: Partial<DayPicture> = {}): DayPicture => ({
  window: null,
  nowMinute: null,
  bookings: [],
  bays: ['Bay 1', 'Bay 2'],
  bay: '',
  ...over,
})

describe('opening hours', () => {
  it('closes the day the workshop closes, and opens the others from their own hours', () => {
    // 2032-03-05 is a Friday.
    expect(windowFor('2032-03-05', HOURS)).toBe('closed')
    expect(windowFor('2032-03-06', HOURS)).toEqual({ opens: 480, closes: 1080 })
    expect(windowFor('2032-03-05', null)).toBeNull()
  })

  it('lists half-hour starts inside the hours, and 07:00 to 21:00 without any', () => {
    expect(startsFor({ opens: 480, closes: 1080 })).toHaveLength(20)
    expect(startsFor({ opens: 480, closes: 1080 }).at(-1)).toBe(1050)
    expect(startsFor('closed')).toEqual([])
    expect(startsFor(null)).toHaveLength(29)
  })

  it('refuses a visit that would end after closing, and takes one that ends at it', () => {
    const day = picture({ window: { opens: 480, closes: 1080 } })
    expect(slotState(1020, 60, day)).toBe('free')
    expect(slotState(1050, 60, day)).toBe('late')
  })

  it('steps days across a month end', () => {
    expect(addDays('2032-02-29', 1)).toBe('2032-03-01')
  })
})

describe('free times', () => {
  it('does not offer a time that has passed today', () => {
    expect(slotState(600, 30, picture({ nowMinute: 600 }))).toBe('past')
    expect(slotState(630, 30, picture({ nowMinute: 600 }))).toBe('free')
  })

  it('without a bay, is taken only when every bay is', () => {
    const one = [booking({})]
    expect(slotState(600, 30, picture({ bookings: one }))).toBe('free')
    expect(slotState(600, 30, picture({ bookings: one, bay: 'Bay 1' }))).toBe('taken')
    expect(slotState(600, 30, picture({ bookings: [...one, booking({ bay: 'Bay 2' })] }))).toBe('taken')
  })

  it('lets a cancelled or missed booking give its bay back', () => {
    const bookings = [booking({ status: 'cancelled' }), booking({ status: 'no-show' })]
    expect(slotState(600, 30, picture({ bookings, bay: 'Bay 1' }))).toBe('free')
  })

  it('names the bays free for the whole visit', () => {
    expect(freeBays(570, 60, picture({ bookings: [booking({})] }))).toEqual(['Bay 2'])
  })
})

describe('technician suggestion', () => {
  const roster = [
    { id: 'T1', name: 'Saeed' },
    { id: 'T2', name: 'Omar' },
    { id: 'T3', name: 'Nawaf' },
  ]

  it('skips one who is booked, and prefers the one with fewer bookings that day', () => {
    const bookings = [
      booking({ technicianId: 'T1' }),
      booking({ technicianId: 'T2', time: '2:00 PM' }),
      booking({ technicianId: null, tech: 'Nawaf', time: '3:00 PM' }),
      booking({ technicianId: 'T3', time: '4:00 PM' }),
    ]
    expect(freeTechnician(600, 60, bookings, roster)).toEqual({ id: 'T2', name: 'Omar' })
  })

  it('names nobody when all are booked', () => {
    expect(freeTechnician(600, 60, [booking({ technicianId: 'T1' })], [roster[0]!])).toBeNull()
  })
})

describe('customer search', () => {
  it('cuts a mobile number to the digits every spelling shares', () => {
    for (const typed of ['055 913 4470', '+966 55 913 4470', '00966559134470', '559134470']) {
      expect(customerSearchTerm(typed)).toBe('559134470')
    }
    expect(customerSearchTerm(' Sultan ')).toBe('Sultan')
  })
})
