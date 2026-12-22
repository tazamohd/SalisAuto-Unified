/** The bay is not double-booked — through `POST /appointments`, not just the rule.
 *
 *  `rules.test.ts` proves `checkBayFree` as a function: half-open intervals, the
 *  boundary case, the message. `coverage-appointments.test.ts` proves the *bulk
 *  edit* still runs it. What nothing exercised at the HTTP boundary is the
 *  ordinary booking the advisor makes: the generic collection writer
 *  (`server/src/writers/writers.ts`, the `appointments` slot check) is what decides
 *  whether a walk-in can take a bay another booking already holds, and a rule
 *  that is wired to nothing reads exactly like a rule that works.
 *
 *  GP-MVP-01 `REG-04` and GP-MVP-02 `CYC-01` both state the control as a
 *  behaviour — "two advisors book the same bay and time: one appointment is
 *  created and the other is refused" — so this file asserts the behaviour and
 *  then reads the table back to prove the refused booking was not written.
 *
 *  Three cases, because the rule has three edges a wiring mistake can lose:
 *
 *   - the same slot twice: refused `422 rule_violated`, one row;
 *   - a partial overlap: refused; a booking that merely *touches* the end at
 *     11:00 after a 10:00–11:00 booking: allowed (half-open, no collision);
 *   - a cancelled booking: the slot is free again, because a customer who
 *     cancelled is not holding the bay. `no-show` is the same case and is
 *     covered by the writer's own filter, not duplicated here.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { startHarness, type Harness } from './harness'

let h: Harness

const DAY = '2032-03-11'
const BAY = 'MVP Clash Bay'

function call(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function book(
  bearer: string,
  options: { plate: string; startMinute: number; durationMins?: number; bay?: string },
) {
  return call('POST', '/appointments', bearer, {
    scheduledDate: DAY,
    timeLabel: '10:00 AM',
    startMinute: options.startMinute,
    durationMins: options.durationMins ?? 60,
    customerName: 'Clash Fixture Customer',
    vehicleLabel: 'Toyota Hilux 2021',
    plate: options.plate,
    serviceLabel: 'Oil change',
    bay: options.bay ?? BAY,
  })
}

/** Live rows in the bay on the fixture day — a refused booking must leave this
 *  count alone, and a cancelled one must stay in the table while freeing it. */
async function liveRows(bay = BAY): Promise<{ plate: string; status: string }[]> {
  return (await withAuthPlane(h.handle.db, async (tx) =>
    (await tx.execute(sql`
      select plate, status from appointments
      where bay = ${bay} and scheduled_date = ${DAY} and deleted_at is null
      order by start_minute, plate
    `)) as unknown as { plate: string; status: string }[],
  )) as { plate: string; status: string }[]
}

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

const tok = (role: RoleId) => h.token(role)

describe('POST /appointments · a bay holds one booking at a time', () => {
  it('refuses the same slot twice, names the bay, and writes only the first', async () => {
    const advisor = await tok('advisor')
    const first = await book(advisor, { plate: 'CLS 1001', startMinute: 600 })
    expect(first.statusCode, first.body).toBe(201)

    const second = await book(advisor, { plate: 'CLS 1002', startMinute: 600 })
    expect(second.statusCode, second.body).toBe(422)
    const error = (second.json() as { error: { code: string; message: string } }).error
    expect(error.code).toBe('rule_violated')
    expect(error.message).toContain(BAY)
    expect(error.message).toContain('already booked')

    expect(await liveRows()).toEqual([{ plate: 'CLS 1001', status: 'awaiting' }])
  })

  it('refuses a partial overlap but allows a booking that only touches the end', async () => {
    const advisor = await tok('advisor')
    /* 10:00–11:00 is held from the first case. */
    const overlap = await book(advisor, { plate: 'CLS 2001', startMinute: 630 })
    expect(overlap.statusCode, overlap.body).toBe(422)

    const touching = await book(advisor, { plate: 'CLS 2002', startMinute: 660, durationMins: 30 })
    expect(touching.statusCode, touching.body).toBe(201)

    expect((await liveRows()).map((row) => row.plate)).toEqual(['CLS 1001', 'CLS 2002'])
  })

  it('frees the slot when the booking holding it is cancelled', async () => {
    const advisor = await tok('advisor')
    const held = (await withAuthPlane(h.handle.db, async (tx) =>
      (await tx.execute(
        sql`select id from appointments where plate = 'CLS 1001' and deleted_at is null`,
      )) as unknown as { id: string }[],
    )) as { id: string }[]
    expect(held.length).toBe(1)

    const cancelled = await call('PATCH', `/appointments/${held[0]!.id}`, advisor, {
      status: 'cancelled',
    })
    expect(cancelled.statusCode, cancelled.body).toBe(200)

    const rebooked = await book(advisor, { plate: 'CLS 3001', startMinute: 600 })
    expect(rebooked.statusCode, rebooked.body).toBe(201)

    /* The cancelled row stays — history, not deletion — and no longer blocks. */
    expect(await liveRows()).toEqual([
      { plate: 'CLS 1001', status: 'cancelled' },
      { plate: 'CLS 3001', status: 'awaiting' },
      { plate: 'CLS 2002', status: 'awaiting' },
    ])
  })
})

describe('POST /appointments · two counters at the same moment', () => {
  it('books the slot once when the same bay and time are requested concurrently', async () => {
    const advisor = await tok('advisor')
    const bay = 'MVP Race Bay'
    /* Without the per-slot lock each request reads an empty bay, passes the
     * rule and inserts. With it, the later ones wait, read the first booking
     * and are refused. */
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) => book(advisor, { plate: `RCE ${4001 + i}`, startMinute: 780, bay })),
    )
    const codes = results.map((r) => r.statusCode).sort()
    expect(codes, results.map((r) => r.body).join('\n')).toEqual([201, 422, 422, 422, 422, 422])
    expect((await liveRows(bay)).length).toBe(1)
  })
})

describe('POST /appointments/bulk-update · takes its bay locks in one order', () => {
  it('does not deadlock with a transaction holding the same bay-date locks in bay-then-date order', async () => {
    const advisor = await tok('advisor')
    const bay = 'MVP Order Bay'
    const early = '2032-03-12'
    const late = '2032-03-13'
    const later = await call('POST', '/appointments', advisor, {
      scheduledDate: late, timeLabel: '9:00 AM', startMinute: 540, durationMins: 60,
      customerName: 'Clash Fixture Customer', vehicleLabel: 'Toyota Hilux 2021',
      plate: 'ORD 5001', serviceLabel: 'Oil change', bay,
    })
    const earlier = await call('POST', '/appointments', advisor, {
      scheduledDate: early, timeLabel: '9:00 AM', startMinute: 540, durationMins: 60,
      customerName: 'Clash Fixture Customer', vehicleLabel: 'Toyota Hilux 2021',
      plate: 'ORD 5002', serviceLabel: 'Oil change', bay,
    })
    expect(later.statusCode, later.body).toBe(201)
    expect(earlier.statusCode, earlier.body).toBe(201)
    const ids = [String(later.json()._id), String(earlier.json()._id)]
    const orgId = ((await withAuthPlane(h.handle.db, async (tx) =>
      (await tx.execute(sql`select org_id as "orgId" from appointments where id = ${ids[0]!}`)) as unknown as { orgId: string }[],
    )) as { orgId: string }[])[0]!.orgId
    const key = (date: string) => `appointment-bay:${orgId}:${bay}:${date}`

    /* This transaction stands in for a series booking both dates: it takes
     * the early date, then the late one, the order `lockBaySlots` uses. The
     * bulk edit names the late row first. Taking each row's lock as it went,
     * the edit would hold the late date while waiting for the early one, this
     * transaction would wait for the late one, and PostgreSQL would abort one
     * of the two as a deadlock. Locking up front in the same order, the edit
     * waits for the early date holding nothing, and both finish. */
    let pending: ReturnType<typeof call> | undefined
    await withAuthPlane(h.handle.db, async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key(early)}, 0))`)
      pending = call('POST', '/appointments/bulk-update', advisor, { ids, patch: { serviceLabel: 'Brake check' } })
      await new Promise((resolve) => setTimeout(resolve, 400))
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key(late)}, 0))`)
    })
    const res = await pending!
    expect(res.statusCode, res.body).toBe(200)
  })
})
