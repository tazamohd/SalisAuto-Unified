/** The vehicles in the workshop, counted by the server (task 3.8.1).
 *
 *  A vehicle is in the workshop while one of its job cards is open. The
 *  register's own `status` is a directory flag somebody types, so a count
 *  taken from it says what the last person entered rather than what the
 *  workshop is doing — the count has to come from the job cards.
 *
 *  These tests pin that: an open card puts its vehicle in the count, a closed
 *  card takes it out, a vehicle with two open cards is one vehicle, and
 *  another tenant's vehicles are never counted.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { applyTenantContext } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'
import { client, expectStatus } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

interface Presence {
  asOf: string
  totalVehicles: number
  inWorkshop: number
  vehicles: { vehicleId: string; plate: string; jobCode: string; jobStatus: string }[]
}

/** The count, as the server answers it. */
async function presence(role: 'owner' | 'advisor' | 'customer' = 'owner'): Promise<Presence> {
  const res = await api(role).get('/api/v1/vehicle-presence')
  return expectStatus(res, 200) as Presence
}

/** A vehicle in the register. */
async function aVehicle(plate: string, orgId: string = SEED.orgId, branchId: string = SEED.mainBranchId): Promise<string> {
  const res = await api('owner', { orgId, branchId }).post(
    '/api/v1/vehicles',
    undefined,
    { plate, makeModel: 'Toyota Camry 2022' },
  )
  const row = expectStatus(res, 201) as { _id: string }
  return row._id
}

/** A job card on the vehicle: open, as a card is when it is opened. */
async function aJobCard(vehicleId: string, plate: string, orgId: string = SEED.orgId, branchId: string = SEED.mainBranchId): Promise<string> {
  const res = await api('owner', { orgId, branchId }).post(
    '/api/v1/jobs',
    undefined,
    { customerName: 'Presence test customer', vehicleId, vehicleLabel: plate, service: 'maintenance' },
  )
  const row = expectStatus(res, 201) as { _id: string }
  return row._id
}

/** The work is finished: the card is closed, so the vehicle is back on the
 *  road. Written the way the transition route writes it, under the tenant's
 *  own context. */
async function closeJobCard(jobId: string): Promise<void> {
  await harness.handle.db.transaction(async (tx) => {
    await applyTenantContext(tx, {
      userId: SEED.systemUserId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      role: 'owner',
      scope: 'all',
      name: 'vehicle-presence-test',
    })
    await tx.execute(sql`update job_cards set status = 'completed' where id = ${jobId} and org_id = ${SEED.orgId}`)
  })
}

describe('the vehicles in the workshop (3.8.1)', () => {
  it('counts a vehicle that has an open job card', async () => {
    const before = await presence()
    const vehicleId = await aVehicle('PRES-001')
    await aJobCard(vehicleId, 'PRES-001')

    const after = await presence()
    expect(after.inWorkshop).toBe(before.inWorkshop + 1)
    expect(after.vehicles.some((row) => row.vehicleId === vehicleId)).toBe(true)
  })

  it('takes the vehicle out again when its card is closed', async () => {
    const before = await presence()
    const vehicleId = await aVehicle('PRES-002')
    const jobId = await aJobCard(vehicleId, 'PRES-002')
    await closeJobCard(jobId)

    const after = await presence()
    expect(after.inWorkshop).toBe(before.inWorkshop)
    expect(after.vehicles.some((row) => row.vehicleId === vehicleId)).toBe(false)
  })

  it('counts a vehicle once, however many open cards it has', async () => {
    const before = await presence()
    const vehicleId = await aVehicle('PRES-003')
    await aJobCard(vehicleId, 'PRES-003')
    await aJobCard(vehicleId, 'PRES-003')

    const after = await presence()
    expect(after.inWorkshop).toBe(before.inWorkshop + 1)
  })

  it('does not count a vehicle with no job card at all', async () => {
    const before = await presence()
    await aVehicle('PRES-004')

    const after = await presence()
    expect(after.inWorkshop).toBe(before.inWorkshop)
    expect(after.totalVehicles).toBe(before.totalVehicles + 1)
  })

  it("does not count another organization's vehicles", async () => {
    const before = await presence()
    const vehicleId = await aVehicle('PRES-005', SEED.otherOrgId, SEED.otherBranchId)
    await aJobCard(vehicleId, 'PRES-005', SEED.otherOrgId, SEED.otherBranchId)

    const after = await presence()
    expect(after.inWorkshop).toBe(before.inWorkshop)
    expect(after.vehicles.some((row) => row.vehicleId === vehicleId)).toBe(false)
  })

  it('refuses a role that may not read the vehicles', async () => {
    /* The parts role may read the job cards but not the vehicles, and the
     * count is read from both — so it is refused. */
    const res = await api('parts').get('/api/v1/vehicle-presence')
    expect(res.status).toBe(403)
  })

  it("gives the customer only what the customer's own scope shows", async () => {
    /* The customer holds reads on the vehicles and on the job cards — the
     * portal's five reads — so the route answers it, as it answers every
     * other reader. What it answers is the caller's scope: row-level
     * security narrows the count to the rows that caller may see, so the
     * workshop's vehicles are not in it. */
    const res = await api('customer').get('/api/v1/vehicle-presence')
    expect(res.status).toBe(200)
    const body = res.body as Presence
    expect(body.vehicles.every((row) => !row.plate.startsWith('PRES-'))).toBe(true)
  })
})