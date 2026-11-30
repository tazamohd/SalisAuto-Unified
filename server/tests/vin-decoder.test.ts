/** VIN Decoder routes (BLK-013): `POST /vin/decode`, the `vinDecodes`
 *  collection, `GET /vin/decodes/summary` and
 *  `POST /vin/decodes/:id/save-to-vehicle`, on the real database.
 *
 *  Summary assertions are deltas against a read taken first, so nothing here
 *  depends on the seed holding no decodes.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SEED, startHarness, type Harness } from './harness'
import { asPlatform, requester } from './workshop-ops-b-helpers'

let harness: Harness
let http: ReturnType<typeof requester>

const HONDA = '1HGCM82633A004352'
const ACURA = 'JH4KA7561PC008269'

interface Summary {
  total: number
  today: number
  matched: number
  unmatched: number
  invalid: number
  saved: number
}

async function summary(bearer: string): Promise<Summary> {
  const response = await http.get('/vin/decodes/summary', bearer)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as Summary
}

async function insertVehicle(opts: { plate: string; vin?: string | null; orgId?: string; branchId?: string | null }): Promise<string> {
  const id = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model, vin)
      values (${id}, ${opts.orgId ?? SEED.orgId}, ${opts.branchId === undefined ? SEED.mainBranchId : opts.branchId},
              ${opts.plate}, 'Test Vehicle', ${opts.vin ?? null})
    `),
  )
  return id
}

async function insertDecode(opts: { orgId: string; branchId: string | null; vin: string }): Promise<string> {
  const id = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into vin_decodes (id, org_id, branch_id, vin, wmi, valid, matched, check_digit)
      values (${id}, ${opts.orgId}, ${opts.branchId}, ${opts.vin}, ${opts.vin.slice(0, 3)}, true, true, 'valid')
    `),
  )
  return id
}

beforeAll(async () => {
  harness = await startHarness()
  http = requester(harness.app)
})

afterAll(async () => {
  await harness?.close()
})

describe('POST /vin/decode', () => {
  it('decodes offline, logs the decode, and returns both', async () => {
    const advisor = await harness.token('advisor')
    const before = await summary(advisor)
    const response = await http.post('/vin/decode', advisor, { vin: HONDA.toLowerCase() })
    expect(response.statusCode, response.body).toBe(201)
    const body = response.json() as { log: Record<string, unknown>; decode: Record<string, unknown>; service: unknown }
    expect(body.decode).toMatchObject({ vin: HONDA, valid: true, make: 'Honda', modelYear: 2003, matched: true })
    /* The default deployment selects no VIN service: nothing was sent out. */
    expect(body.service).toEqual({ state: 'unconfigured' })
    expect(body.log).toMatchObject({ vin: HONDA, valid: true, matched: true, make: 'Honda', checkDigit: 'valid', vehicleId: null })

    const after = await summary(advisor)
    expect(after.total).toBe(before.total + 1)
    expect(after.today).toBe(before.today + 1)
    expect(after.matched).toBe(before.matched + 1)
  })

  it('logs an unmatched or invalid VIN as such rather than refusing it', async () => {
    const advisor = await harness.token('advisor')
    const before = await summary(advisor)
    const unmatched = await http.post('/vin/decode', advisor, { vin: '1M8GDM9AXKP042788' })
    expect(unmatched.statusCode).toBe(201)
    const bad = await http.post('/vin/decode', advisor, { vin: '1HGCM82623A004352' })
    expect(bad.statusCode).toBe(201)
    expect((bad.json() as { log: { checkDigit: string; valid: boolean } }).log).toMatchObject({ checkDigit: 'invalid', valid: false })

    const after = await summary(advisor)
    expect(after.unmatched).toBe(before.unmatched + 1)
    expect(after.invalid).toBe(before.invalid + 1)
  })

  it('refuses an empty or oversized body with 400', async () => {
    const advisor = await harness.token('advisor')
    expect((await http.post('/vin/decode', advisor, {})).statusCode).toBe(400)
    expect((await http.post('/vin/decode', advisor, { vin: ' - ' })).statusCode).toBe(400)
    expect((await http.post('/vin/decode', advisor, { vin: 'X'.repeat(41) })).statusCode).toBe(400)
  })

  it('refuses a role without vehicles:c (technician holds only v)', async () => {
    const tech = await harness.token('technician', { sub: SEED.techUserId })
    expect((await http.post('/vin/decode', tech, { vin: HONDA })).statusCode).toBe(403)
    /* …but may read the log and its totals. */
    expect((await http.get('/vin/decodes/summary', tech)).statusCode).toBe(200)
    /* A role with no vehicles grant at all is refused the read too. */
    const parts = await harness.token('parts')
    expect((await http.get('/vin/decodes', parts)).statusCode).toBe(403)
    expect((await http.get('/vin/decodes/summary', parts)).statusCode).toBe(403)
  })
})

describe('the decode log', () => {
  it('never shows another tenant\'s decode: 404, not 403', async () => {
    const foreign = await insertDecode({ orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, vin: ACURA })
    const owner = await harness.token('owner')
    expect((await http.get(`/vin/decodes/${foreign}`, owner)).statusCode).toBe(404)
    const list = await http.get('/vin/decodes?pageSize=200', owner)
    expect(list.statusCode).toBe(200)
    expect(list.body).not.toContain(foreign)
    const vehicle = await insertVehicle({ plate: `SAV ${Date.now() % 10000}` })
    expect((await http.post(`/vin/decodes/${foreign}/save-to-vehicle`, owner, { vehicleId: vehicle })).statusCode).toBe(404)
  })

  it('narrows a branch-scoped manager to their own branch', async () => {
    const other = await insertDecode({ orgId: SEED.orgId, branchId: SEED.secondBranchId, vin: ACURA })
    const manager = await harness.token('manager')
    expect((await http.get(`/vin/decodes/${other}`, manager)).statusCode).toBe(404)
    const owner = await harness.token('owner')
    expect((await http.get(`/vin/decodes/${other}`, owner)).statusCode).toBe(200)
  })

  it('is invisible to a customer portal login', async () => {
    const customer = await harness.token('customer', { customerId: ulid() })
    const list = await http.get('/vin/decodes', customer)
    expect(list.statusCode).toBe(200)
    expect((list.json() as { rows: unknown[] }).rows).toEqual([])
  })

  it('is read-only through the generic router', async () => {
    const owner = await harness.token('owner')
    expect((await http.post('/vin/decodes', owner, { vin: HONDA })).statusCode).toBe(404)
  })
})

describe('POST /vin/decodes/:id/save-to-vehicle', () => {
  it('writes the VIN onto the real vehicle and marks the decode saved', async () => {
    const advisor = await harness.token('advisor')
    const vehicleId = await insertVehicle({ plate: 'VIN 0001' })
    const decoded = await http.post('/vin/decode', advisor, { vin: HONDA })
    const logId = (decoded.json() as { log: { _id: string } }).log._id
    const before = await summary(advisor)

    const saved = await http.post(`/vin/decodes/${logId}/save-to-vehicle`, advisor, { vehicleId })
    expect(saved.statusCode, saved.body).toBe(200)
    const body = saved.json() as { log: { vehicleId: string; savedAt: string }; vehicle: { vin: string } }
    expect(body.vehicle.vin).toBe(HONDA)
    expect(body.log.vehicleId).toBe(vehicleId)
    expect(body.log.savedAt).not.toBeNull()

    const vehicle = await http.get(`/vehicles/${vehicleId}`, advisor)
    expect((vehicle.json() as { vin: string }).vin).toBe(HONDA)
    expect((await summary(advisor)).saved).toBe(before.saved + 1)

    /* Saving the same VIN onto the same vehicle again is idempotent. */
    expect((await http.post(`/vin/decodes/${logId}/save-to-vehicle`, advisor, { vehicleId })).statusCode).toBe(200)
  })

  it('refuses a VIN another vehicle already carries, and a vehicle that carries a different one', async () => {
    const advisor = await harness.token('advisor')
    const decoded = await http.post('/vin/decode', advisor, { vin: ACURA })
    const logId = (decoded.json() as { log: { _id: string } }).log._id

    await insertVehicle({ plate: 'VIN 0002', vin: ACURA })
    const target = await insertVehicle({ plate: 'VIN 0003' })
    const taken = await http.post(`/vin/decodes/${logId}/save-to-vehicle`, advisor, { vehicleId: target })
    expect(taken.statusCode).toBe(409)

    /* A vehicle already carrying some other VIN is not silently overwritten. */
    const carrying = await insertVehicle({ plate: 'VIN 0004', vin: '1HGCM82603A004353' })
    const refused = await http.post(`/vin/decodes/${logId}/save-to-vehicle`, advisor, { vehicleId: carrying })
    expect(refused.statusCode).toBe(409)
  })

  it('refuses to save an invalid VIN (422), a malformed body (400), and a role without vehicles:e (403)', async () => {
    const advisor = await harness.token('advisor')
    const bad = await http.post('/vin/decode', advisor, { vin: '1HGCM82623A004352' })
    const badId = (bad.json() as { log: { _id: string } }).log._id
    const vehicleId = await insertVehicle({ plate: 'VIN 0005' })
    expect((await http.post(`/vin/decodes/${badId}/save-to-vehicle`, advisor, { vehicleId })).statusCode).toBe(422)
    expect((await http.post(`/vin/decodes/${badId}/save-to-vehicle`, advisor, { vehicleId: 'nope' })).statusCode).toBe(400)

    const callcenter = await harness.token('callcenter')
    expect((await http.post(`/vin/decodes/${badId}/save-to-vehicle`, callcenter, { vehicleId })).statusCode).toBe(403)
  })
})
