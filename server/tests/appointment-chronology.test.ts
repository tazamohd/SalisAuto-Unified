/** P1-3: the appointments list is chronological — date first, then start
 *  minute within that date. The old default sorted by `startMinute` alone,
 *  which put tomorrow morning above today afternoon. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { appointments } from '../src/db/schema'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let admin: DbHandle

/* Four bookings inserted out of order: across two dates, and within a date. */
const ids = {
  day1Morning: '',
  day1Evening: '',
  day2Morning: '',
  day2Afternoon: '',
}
const expectedChronological = () => [ids.day1Morning, ids.day1Evening, ids.day2Morning, ids.day2Afternoon]

async function asPlatform<T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> {
  return withAuthPlane(admin.db, fn)
}

async function call(url: string, bearer: string) {
  return app.inject({
    method: 'GET',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
  })
}

function row(id: string, scheduledDate: string, startMinute: number, timeLabel: string) {
  return {
    id,
    orgId: SEED.orgId,
    branchId: SEED.mainBranchId,
    scheduledDate,
    timeLabel,
    startMinute,
    durationMins: 30,
    customerName: 'Chronology Customer',
    vehicleLabel: 'Toyota Camry 2022',
    plate: 'CHR 1001',
    serviceLabel: 'Oil Change',
    bay: 'Bay 1',
    status: 'confirmed',
  }
}

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)

  for (const key of Object.keys(ids) as (keyof typeof ids)[]) ids[key] = ulid()

  await asPlatform((tx) =>
    tx.insert(appointments).values([
      row(ids.day2Afternoon, '2031-03-02', 840, '2:00 PM'),
      row(ids.day1Evening, '2031-03-01', 1020, '5:00 PM'),
      row(ids.day2Morning, '2031-03-02', 540, '9:00 AM'),
      row(ids.day1Morning, '2031-03-01', 480, '8:00 AM'),
    ]),
  )
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

function orderOf(rows: { _id?: string; id?: string }[]): string[] {
  const ours = new Set(Object.values(ids))
  const order: string[] = []
  for (const row of rows) {
    const id = row._id ?? row.id ?? ''
    if (ours.has(id)) order.push(id)
  }
  return order
}

describe('the appointments list is chronological', () => {
  it('default order sorts by date, then by start minute', async () => {
    const res = await call('/appointments?pageSize=200', await harness.token('manager'))
    expect(res.statusCode, res.body).toBe(200)
    const rows = (res.json() as { rows: { _id?: string; id?: string }[] }).rows
    expect(orderOf(rows)).toEqual(expectedChronological())
  })

  it('an explicit sort still sorts by its single column', async () => {
    const res = await call('/appointments?sort=startMinute:asc&pageSize=200', await harness.token('manager'))
    expect(res.statusCode, res.body).toBe(200)
    const rows = (res.json() as { rows: { _id?: string; id?: string }[] }).rows
    /* By minute alone: 8:00 AM (day 1), 9:00 AM (day 2), 2:00 PM (day 2), 5:00 PM (day 1). */
    expect(orderOf(rows)).toEqual([ids.day1Morning, ids.day2Morning, ids.day2Afternoon, ids.day1Evening])
  })
})
