/** BOARD-004: the calendar's booking panel offers "Open job card" on a
 *  completed booking, so it needs the card that booking became.
 *  `job_cards.appointment_id` (DF-007) records it and
 *  `job_cards_appointment_idx` indexes it; this suite proves `GET /jobs`
 *  filters on it, and that the filter is no way around tenancy: another
 *  organization asking for the same booking id reads nothing. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

function call(method: 'GET' | 'POST', url: string, bearer: string, payload?: unknown) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(payload !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    ...(payload !== undefined ? { payload: JSON.stringify(payload) } : {}),
  })
}

const body = <T = Record<string, unknown>>(payload: string): T => JSON.parse(payload) as T

async function book(bearer: string, customerName: string, startMinute: number): Promise<string> {
  const booked = await call('POST', '/appointments', bearer, {
    scheduledDate: '2031-04-07',
    timeLabel: `${((Math.floor(startMinute / 60) + 11) % 12) + 1}:00 ${startMinute < 12 * 60 ? 'AM' : 'PM'}`,
    startMinute,
    durationMins: 60,
    customerName,
    vehicleLabel: 'Toyota Camry 2022',
    plate: 'RUH 4242',
    serviceLabel: 'Maintenance',
    bay: 'Bay 8',
  })
  expect(booked.statusCode, booked.payload).toBe(201)
  return body(booked.payload)._id as string
}

describe('job cards read by the booking they were opened from', () => {
  it('finds the card a booking became, and no other', async () => {
    const bearer = await harness.token('advisor')
    const kept = await book(bearer, 'Kept Booking', 8 * 60)
    const other = await book(bearer, 'Other Booking', 10 * 60)

    const opened = await call('POST', `/appointments/${kept}/job-card`, bearer, { service: 'maintenance' })
    expect(opened.statusCode, opened.payload).toBe(201)
    const job = body(opened.payload)

    const found = await call('GET', `/jobs?filter[appointmentId]=${kept}`, bearer)
    expect(found.statusCode, found.payload).toBe(200)
    const rows = body<{ rows: { id: string; appointmentId: string | null }[] }>(found.payload).rows
    expect(rows.map((row) => row.id)).toEqual([job.id])
    expect(rows[0]?.appointmentId).toBe(kept)

    const none = await call('GET', `/jobs?filter[appointmentId]=${other}`, bearer)
    expect(none.statusCode, none.payload).toBe(200)
    expect(body<{ rows: unknown[] }>(none.payload).rows).toEqual([])
  })

  it('answers an empty list, not an error, for an id that is no booking at all', async () => {
    const bearer = await harness.token('advisor')
    const read = await call('GET', '/jobs?filter[appointmentId]=not-a-ulid', bearer)
    expect(read.statusCode, read.payload).toBe(200)
    expect(body<{ rows: unknown[] }>(read.payload).rows).toEqual([])
  })

  it("reads nothing for another organization's booking id", async () => {
    const bearer = await harness.token('advisor')
    const kept = await book(bearer, 'Tenant Booking', 12 * 60)
    const opened = await call('POST', `/appointments/${kept}/job-card`, bearer, { service: 'maintenance' })
    expect(opened.statusCode, opened.payload).toBe(201)

    const outsider = await harness.token('advisor', { orgId: SEED.otherOrgId, branchId: null })
    const read = await call('GET', `/jobs?filter[appointmentId]=${kept}`, outsider)
    expect(read.statusCode, read.payload).toBe(200)
    expect(body<{ rows: unknown[] }>(read.payload).rows).toEqual([])
  })
})
