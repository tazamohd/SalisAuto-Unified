import { describe, expect, it } from 'vitest'
import { customerBookingCreate, customerBookingSlotsQuery } from '../src'
import { customerBookingSlots, customerBookingWindow, customerVisitMinutes } from '../src/rules'

const A = '01J00000000000000000000001'
const B = '01J00000000000000000000002'
const hours = Array.from({ length: 7 }, (_, day) =>
  day === 5
    ? { day, closed: true, opensAt: null, closesAt: null }
    : { day, closed: false, opensAt: '09:00', closesAt: '12:00' },
)
const FRIDAY = '2026-12-25'
const SATURDAY = '2026-12-26'

describe('the times a customer is offered', () => {
  it('run from opening to the last start whose visit ends by closing', () => {
    const slots = customerBookingSlots({
      window: customerBookingWindow(SATURDAY, hours),
      durationMins: 90,
      nowMinute: null,
      taken: [],
    })
    expect(slots.map((slot) => slot.timeLabel)).toEqual(['9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM'])
  })

  it('are none on a closed day, and the default working day when no hours are recorded', () => {
    expect(customerBookingWindow(FRIDAY, hours)).toBeNull()
    expect(customerBookingSlots({ window: null, durationMins: 60, nowMinute: null, taken: [] })).toEqual([])
    expect(customerBookingWindow(FRIDAY, null)).toEqual({ opens: 480, closes: 1080 })
  })

  it('are past up to the present minute and full where the visit would overlap', () => {
    const slots = customerBookingSlots({
      window: { opens: 540, closes: 720 },
      durationMins: 60,
      nowMinute: 570,
      taken: [{ startMinute: 660, durationMins: 30 }],
    })
    expect(slots.map((slot) => slot.state)).toEqual(['past', 'past', 'open', 'full', 'full'])
  })

  it('counts an hour for a service nobody has timed', () => {
    expect(customerVisitMinutes([])).toBe(60)
    expect(customerVisitMinutes([30, null])).toBe(90)
    expect(customerVisitMinutes([1440, 1440])).toBe(1440)
  })
})

describe('what a customer may send', () => {
  const body = { vehicleId: A, serviceIds: [B], scheduledDate: SATURDAY, startMinute: 540 }

  it('is their car, services, time and note, and nothing the workshop decides', () => {
    expect(customerBookingCreate.safeParse(body).success).toBe(true)
    for (const extra of [{ bay: 'Bay 2' }, { status: 'confirmed' }, { customerId: A }, { durationMins: 5 }]) {
      expect(customerBookingCreate.safeParse({ ...body, ...extra }).success).toBe(false)
    }
  })

  it('names at least one service, each once', () => {
    expect(customerBookingCreate.safeParse({ ...body, serviceIds: [] }).success).toBe(false)
    expect(customerBookingCreate.safeParse({ ...body, serviceIds: [B, B] }).success).toBe(false)
  })

  it('reads the services in a query as a list', () => {
    expect(customerBookingSlotsQuery.parse({ date: SATURDAY, serviceIds: `${A},${B}` }).serviceIds).toEqual([A, B])
    expect(customerBookingSlotsQuery.parse({ date: SATURDAY }).serviceIds).toEqual([])
    expect(customerBookingSlotsQuery.safeParse({ date: SATURDAY, serviceIds: 'oil' }).success).toBe(false)
  })
})
