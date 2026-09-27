/** OEM Software Subscriptions (BLK-013): the subscription terms added to
 *  `oem_tools`, `GET /integrations/oem-subscriptions/summary`,
 *  `POST /integrations/oem-subscriptions` and
 *  `PATCH /integrations/oem-subscriptions/:id`, on the real database.
 *
 *  The seeded tools carry no terms, which is the honest starting state: every
 *  figure is null until someone records it, and the summary counts only what
 *  is recorded. Assertions are deltas against a read taken first.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SEED, startHarness, type Harness } from './harness'
import { asPlatform, requester } from './workshop-ops-b-helpers'

let harness: Harness
let http: ReturnType<typeof requester>

interface Summary {
  tools: number
  withTerms: number
  active: number
  expiringSoon: number
  expired: number
  seats: number | null
  seatsRecorded: number
  seatsInUse: number | null
  annualCostHalalas: number | null
  annualCostRecorded: number
}

interface Tool {
  _id: string
  brand: string
  tool: string
  status: string
  seats: number | null
  seatsInUse: number | null
  annualCostHalalas: number | null
  subscriptionStatus: string | null
  renewsOn: string | null
  expires: string
}

async function summary(bearer: string): Promise<Summary> {
  const response = await http.get('/integrations/oem-subscriptions/summary', bearer)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as Summary
}

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

beforeAll(async () => {
  harness = await startHarness()
  http = requester(harness.app)
})

afterAll(async () => {
  await harness?.close()
})

describe('OEM subscription terms', () => {
  it('serves the seeded tools with every term null — not recorded, not zero', async () => {
    const owner = await harness.token('owner')
    const list = await http.get('/integrations/oem-tools', owner)
    expect(list.statusCode).toBe(200)
    const rows = (list.json() as { rows: Tool[] }).rows
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(row.seats).toBeNull()
      expect(row.annualCostHalalas).toBeNull()
      expect(row.subscriptionStatus).toBeNull()
    }
    const s = await summary(owner)
    expect(s.seats).toBeNull()
    expect(s.annualCostHalalas).toBeNull()
  })

  it('adds a tool with terms, and counts only the recorded figures', async () => {
    const owner = await harness.token('owner')
    const before = await summary(owner)
    const created = await http.post('/integrations/oem-subscriptions', owner, {
      brand: 'Toyota / Lexus',
      tool: 'Techstream Pro',
      seats: 4,
      seatsInUse: 3,
      annualCostHalalas: 1_250_000,
      subscriptionStatus: 'active',
      renewsOn: inDays(10),
    })
    expect(created.statusCode, created.body).toBe(201)
    const tool = created.json() as Tool
    expect(tool).toMatchObject({ status: 'available', seats: 4, seatsInUse: 3, annualCostHalalas: 1_250_000, renewsOn: inDays(10) })

    const after = await summary(owner)
    expect(after.tools).toBe(before.tools + 1)
    expect(after.active).toBe(before.active + 1)
    expect(after.expiringSoon).toBe(before.expiringSoon + 1)
    expect(after.seats).toBe((before.seats ?? 0) + 4)
    expect(after.seatsInUse).toBe((before.seatsInUse ?? 0) + 3)
    expect(after.annualCostHalalas).toBe((before.annualCostHalalas ?? 0) + 1_250_000)
    expect(after.annualCostRecorded).toBe(before.annualCostRecorded + 1)
  })

  it('sets a seeded tool\'s terms, writing the renewal onto the date OEM Integrations reads', async () => {
    const owner = await harness.token('owner')
    const rows = ((await http.get('/integrations/oem-tools', owner)).json() as { rows: Tool[] }).rows
    const seeded = rows.find((r) => r.expires === '—')!
    const response = await http.patch(`/integrations/oem-subscriptions/${seeded._id}`, owner, {
      seats: 2,
      subscriptionStatus: 'trial',
      renewsOn: inDays(90),
    })
    expect(response.statusCode, response.body).toBe(200)
    const updated = response.json() as Tool
    expect(updated).toMatchObject({ seats: 2, subscriptionStatus: 'trial', renewsOn: inDays(90), expires: inDays(90) })
    /* The connection facts are OEM Integrations', and are untouched. */
    expect(updated.brand).toBe(seeded.brand)
    expect(updated.status).toBe(seeded.status)

    /* null clears a term back to "not recorded". */
    const cleared = await http.patch(`/integrations/oem-subscriptions/${seeded._id}`, owner, { seats: null })
    expect((cleared.json() as Tool).seats).toBeNull()
  })

  it('counts a subscription past its renewal date as expired', async () => {
    const owner = await harness.token('owner')
    const before = await summary(owner)
    await http.post('/integrations/oem-subscriptions', owner, {
      brand: 'Hyundai / Kia',
      tool: 'GDS Legacy',
      subscriptionStatus: 'active',
      renewsOn: inDays(-5),
    })
    const after = await summary(owner)
    expect(after.expired).toBe(before.expired + 1)
    expect(after.expiringSoon).toBe(before.expiringSoon)
  })

  it('refuses invalid terms: negative cost or seats (400), more seats in use than licensed (400 / 422)', async () => {
    const owner = await harness.token('owner')
    const post = (body: unknown) => http.post('/integrations/oem-subscriptions', owner, body)
    expect((await post({ brand: 'A', tool: 'B', annualCostHalalas: -1 })).statusCode).toBe(400)
    expect((await post({ brand: 'A', tool: 'B', annualCostHalalas: 12.5 })).statusCode).toBe(400)
    expect((await post({ brand: 'A', tool: 'B', seats: -2 })).statusCode).toBe(400)
    expect((await post({ brand: 'A', tool: 'B', seats: 2, seatsInUse: 3 })).statusCode).toBe(400)
    expect((await post({ brand: 'A', tool: 'B', subscriptionStatus: 'lifetime' })).statusCode).toBe(400)
    expect((await post({ brand: '', tool: 'B' })).statusCode).toBe(400)

    const created = (await post({ brand: 'A', tool: 'B', seats: 2 })).json() as Tool
    /* Only seatsInUse in the body: checked against the seats already recorded. */
    expect((await http.patch(`/integrations/oem-subscriptions/${created._id}`, owner, { seatsInUse: 5 })).statusCode).toBe(422)
  })

  it('is gated on settings: manager may edit but not add, advisor may do neither', async () => {
    const manager = await harness.token('manager')
    const advisor = await harness.token('advisor')
    const owner = await harness.token('owner')
    const tool = (await http.post('/integrations/oem-subscriptions', owner, { brand: 'M', tool: 'T' })).json() as Tool

    expect((await http.post('/integrations/oem-subscriptions', manager, { brand: 'X', tool: 'Y' })).statusCode).toBe(403)
    expect((await http.patch(`/integrations/oem-subscriptions/${tool._id}`, manager, { seats: 1 })).statusCode).toBe(200)
    expect((await http.get('/integrations/oem-subscriptions/summary', advisor)).statusCode).toBe(403)
    expect((await http.patch(`/integrations/oem-subscriptions/${tool._id}`, advisor, { seats: 1 })).statusCode).toBe(403)
  })

  it('never reads, counts or edits another tenant\'s tool: 404', async () => {
    const foreign = ulid()
    await asPlatform(harness, (tx) =>
      tx.execute(sql`
        insert into oem_tools (id, org_id, brand, tool, status, seats, annual_cost_halalas, subscription_status)
        values (${foreign}, ${SEED.otherOrgId}, 'Foreign', 'Tool', 'connected', 99, 999999, 'active')
      `),
    )
    const owner = await harness.token('owner')
    const before = await summary(owner)
    expect((await http.patch(`/integrations/oem-subscriptions/${foreign}`, owner, { seats: 1 })).statusCode).toBe(404)
    const after = await summary(owner)
    expect(after).toEqual(before)
  })
})
