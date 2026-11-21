/** `GET /equipment-warranties/summary` (F-169) and the terminal transition
 *  fence — statuses derived server-side, never on a page of rows. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import type { RoleId } from '@salis/contract'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let admin: postgres.Sql

beforeAll(async () => {
  harness = await startHarness()
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1 })
  /* The seed holds its own warranty rows; sweep them so the assertions
   * describe the fixture rows only. */
  await admin`delete from equipment_warranties where org_id = ${SEED.orgId}`
})

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness.close()
})

async function token(role: RoleId): Promise<string> {
  return harness.token(role, { sub: `01JWARRANTY${role.toUpperCase().padEnd(15, 'X').slice(0, 15)}` })
}

/** The server's own calendar day (Asia/Riyadh), so the fixture sits on the
 *  same boundary the summary is computed against. */
async function riyadhToday(): Promise<string> {
  const [row] = await admin`select (now() at time zone 'Asia/Riyadh')::date::text as d`
  return row.d as string
}

function shiftDay(day: string, delta: number): string {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + delta)
  return d.toISOString().slice(0, 10)
}

async function createWarranty(bearer: string, body: Record<string, unknown>) {
  const res = await harness.app.inject({
    method: 'POST',
    url: '/api/v1/equipment-warranties',
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: JSON.stringify(body),
  })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as { _id: string; id: string; status: string }
}

describe('GET /equipment-warranties/summary', () => {
  it('derives active, expiring, claimed and expired totals from status and coverage end', async () => {
    const accountant = await token('accountant')
    const today = await riyadhToday()
    await createWarranty(accountant, { itemName: 'Long cover', provider: 'P', startDate: today, endDate: shiftDay(today, 400) })
    await createWarranty(accountant, { itemName: 'Soon', provider: 'P', startDate: today, endDate: shiftDay(today, 30) })
    await createWarranty(accountant, { itemName: 'Claimed', provider: 'P', startDate: today, endDate: shiftDay(today, 400), status: 'claimed' })
    await createWarranty(accountant, { itemName: 'Expired by status', provider: 'P', startDate: shiftDay(today, -400), endDate: shiftDay(today, -300), status: 'expired' })
    await createWarranty(accountant, { itemName: 'Lapsed cover', provider: 'P', startDate: shiftDay(today, -400), endDate: shiftDay(today, -10) })
    /* A soft-deleted row leaves the totals. */
    const doomed = await createWarranty(accountant, { itemName: 'Doomed', provider: 'P', startDate: today, endDate: shiftDay(today, 400) })
    const del = await harness.app.inject({
      method: 'DELETE',
      url: `/api/v1/equipment-warranties/${doomed._id}`,
      headers: { authorization: `Bearer ${accountant}` },
    })
    expect(del.statusCode, del.body).toBe(204)

    const res = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/equipment-warranties/summary',
      headers: { authorization: `Bearer ${accountant}` },
    })
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as {
      total: number
      active: number
      expiring: number
      claimed: number
      expired: number
      windowDays: number
      asOf: string
    }
    expect(body.total).toBe(5)
    expect(body.active).toBe(2)
    expect(body.expiring).toBe(1)
    expect(body.claimed).toBe(1)
    expect(body.expired).toBe(2)
    expect(body.windowDays).toBe(90)
    expect(body.asOf).toBe(today)
  })

  it('gates the summary on accounting:v', async () => {
    for (const role of ['frontdesk', 'technician'] as RoleId[]) {
      const res = await harness.app.inject({
        method: 'GET',
        url: '/api/v1/equipment-warranties/summary',
        headers: { authorization: `Bearer ${await token(role)}` },
      })
      expect(res.statusCode, `${role} should be refused`).toBe(403)
    }
  })
})
