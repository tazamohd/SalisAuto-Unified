/** Towing (BLK-013): the `towProviders`, `towTrucks` and `towRequests`
 *  collections, `GET /towing/summary` and `GET /towing/route-plan`, on the real
 *  database.
 *
 *  Summary assertions are deltas against a read taken first.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { haversineMetres } from '@salis/contract'
import { SEED, startHarness, type Harness } from './harness'
import { asPlatform, requester } from './workshop-ops-b-helpers'

let harness: Harness
let http: ReturnType<typeof requester>

interface TowRow {
  _id: string
  _version: number
  code: string
  status: string
  providerId: string | null
  truckId: string | null
  feeHalalas: number | null
  dispatchedAt: string | null
  arrivedAt: string | null
  completedAt: string | null
  cancelledAt: string | null
  pickupLatMicro: number | null
}

interface Summary {
  total: number
  active: number
  delayed: number
  completedThisMonth: number
  completedToday: number
  cancelled: number
  withCoordinates: number
  avgResponseMinutes: number | null
  responseSample: number
  feesThisMonthHalalas: number
  byStatus: { status: string; requests: number }[]
}

async function summary(bearer: string): Promise<Summary> {
  const response = await http.get('/towing/summary', bearer)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as Summary
}

async function createProvider(bearer: string, name = `Provider ${ulid()}`): Promise<string> {
  const response = await http.post('/towing/providers', bearer, { name, phone: '+966 55 000 0000' })
  expect(response.statusCode, response.body).toBe(201)
  return (response.json() as { _id: string })._id
}

async function createRequest(bearer: string, body: Record<string, unknown> = {}): Promise<TowRow> {
  const response = await http.post('/towing/requests', bearer, {
    pickupLocation: 'King Fahd Rd, exit 7',
    dropLocation: 'Main workshop',
    ...body,
  })
  expect(response.statusCode, response.body).toBe(201)
  return response.json() as TowRow
}

async function move(bearer: string, row: TowRow, patch: Record<string, unknown>) {
  return http.patch(`/towing/requests/${row._id}`, bearer, patch)
}

beforeAll(async () => {
  harness = await startHarness()
  http = requester(harness.app)
})

afterAll(async () => {
  await harness?.close()
})

describe('tow providers and trucks', () => {
  it('creates a provider and a truck that points at it', async () => {
    const advisor = await harness.token('advisor')
    const providerId = await createProvider(advisor, 'Najm Recovery')
    const truck = await http.post('/towing/trucks', advisor, { providerId, plate: `TRK ${Date.now() % 10000}`, kind: 'flatbed' })
    expect(truck.statusCode, truck.body).toBe(201)
    expect(truck.json()).toMatchObject({ providerId, kind: 'flatbed', status: 'available' })
  })

  it('refuses a truck on a provider the caller cannot see (another tenant\'s): 404', async () => {
    const foreign = ulid()
    await asPlatform(harness, (tx) =>
      tx.execute(sql`insert into tow_providers (id, org_id, name) values (${foreign}, ${SEED.otherOrgId}, 'Foreign Tow')`),
    )
    const advisor = await harness.token('advisor')
    const refused = await http.post('/towing/trucks', advisor, { providerId: foreign, plate: 'TRK 9999' })
    expect(refused.statusCode).toBe(404)
    expect((await http.get(`/towing/providers/${foreign}`, advisor)).statusCode).toBe(404)
  })

  it('validates status and kind against their enums', async () => {
    const advisor = await harness.token('advisor')
    expect((await http.post('/towing/providers', advisor, { name: 'X', status: 'busy' })).statusCode).toBe(400)
    const providerId = await createProvider(advisor)
    expect((await http.post('/towing/trucks', advisor, { providerId, plate: 'TRK 1', kind: 'crane' })).statusCode).toBe(400)
  })
})

describe('tow requests', () => {
  it('creates a request with a server-assigned code, status and no typed timestamps', async () => {
    const advisor = await harness.token('advisor')
    const row = await createRequest(advisor, { pickupLatMicro: 24_713_600, pickupLngMicro: 46_675_300, feeHalalas: 35_000 })
    expect(row.code).toMatch(/^TOW-[0-9A-F]{8}$/)
    expect(row.status).toBe('requested')
    expect(row.feeHalalas).toBe(35_000)
    expect(row.dispatchedAt).toBeNull()

    /* A client cannot backdate a clock: the timestamps are not input. */
    const typed = await http.post('/towing/requests', advisor, {
      pickupLocation: 'A',
      dropLocation: 'B',
      arrivedAt: '2020-01-01T00:00:00Z',
    })
    expect(typed.statusCode).toBe(201)
    expect((typed.json() as TowRow).arrivedAt).toBeNull()
  })

  it('refuses bad input with 400: missing locations, a half coordinate, a negative or fractional fee', async () => {
    const advisor = await harness.token('advisor')
    expect((await http.post('/towing/requests', advisor, { dropLocation: 'B' })).statusCode).toBe(400)
    expect((await http.post('/towing/requests', advisor, { pickupLocation: 'A', dropLocation: 'B', pickupLatMicro: 24_000_000 })).statusCode).toBe(400)
    expect((await http.post('/towing/requests', advisor, { pickupLocation: 'A', dropLocation: 'B', feeHalalas: -1 })).statusCode).toBe(400)
    expect((await http.post('/towing/requests', advisor, { pickupLocation: 'A', dropLocation: 'B', feeHalalas: 10.5 })).statusCode).toBe(400)
    expect((await http.post('/towing/requests', advisor, { pickupLocation: 'A', dropLocation: 'B', pickupLatMicro: 91_000_000, pickupLngMicro: 0 })).statusCode).toBe(400)
    /* `status` is not create input — a request always starts `requested` — so
     * it is dropped rather than trusted. */
    const unasked = await http.post('/towing/requests', advisor, { pickupLocation: 'A', dropLocation: 'B', status: 'delivered' })
    expect(unasked.statusCode).toBe(201)
    expect((unasked.json() as TowRow).status).toBe('requested')
  })

  it('walks the lifecycle, stamping each timestamp from the server clock', async () => {
    const advisor = await harness.token('advisor')
    const providerId = await createProvider(advisor)
    let row = await createRequest(advisor)

    const early = await move(advisor, row, { status: 'dispatched' })
    expect(early.statusCode).toBe(422) // no provider named yet

    let response = await move(advisor, row, { providerId, status: 'dispatched' })
    expect(response.statusCode, response.body).toBe(200)
    row = response.json() as TowRow
    expect(row.dispatchedAt).not.toBeNull()

    for (const status of ['en_route', 'arrived', 'towing', 'delivered'] as const) {
      response = await move(advisor, row, { status })
      expect(response.statusCode, `${status}: ${response.body}`).toBe(200)
      row = response.json() as TowRow
      expect(row.status).toBe(status)
    }
    expect(row.arrivedAt).not.toBeNull()
    expect(row.completedAt).not.toBeNull()

    /* Delivered is terminal. */
    expect((await move(advisor, row, { notes: 'late edit' })).statusCode).toBe(422)
    expect((await move(advisor, row, { status: 'cancelled' })).statusCode).toBe(422)
  })

  it('refuses a skipped or backward step (422)', async () => {
    const advisor = await harness.token('advisor')
    const row = await createRequest(advisor)
    expect((await move(advisor, row, { status: 'delivered' })).statusCode).toBe(422)
    expect((await move(advisor, row, { status: 'arrived' })).statusCode).toBe(422)
    const cancelled = await move(advisor, row, { status: 'cancelled' })
    expect(cancelled.statusCode).toBe(200)
    expect((cancelled.json() as TowRow).cancelledAt).not.toBeNull()
    expect((await move(advisor, cancelled.json() as TowRow, { status: 'requested' })).statusCode).toBe(422)
  })

  it('refuses a truck that belongs to a different provider than the one named (422)', async () => {
    const advisor = await harness.token('advisor')
    const a = await createProvider(advisor)
    const b = await createProvider(advisor)
    const truck = await http.post('/towing/trucks', advisor, { providerId: b, plate: `TRK ${ulid().slice(-6)}` })
    const truckId = (truck.json() as { _id: string })._id
    const refused = await http.post('/towing/requests', advisor, {
      pickupLocation: 'A',
      dropLocation: 'B',
      providerId: a,
      truckId,
    })
    expect(refused.statusCode).toBe(422)
    /* Naming only the truck fills in its provider and dispatches. */
    const ok = await createRequest(advisor, { truckId })
    expect(ok.providerId).toBe(b)
    expect(ok.status).toBe('dispatched')
  })

  it('refuses a PATCH that leaves half a coordinate pair (422)', async () => {
    const advisor = await harness.token('advisor')
    const row = await createRequest(advisor, { pickupLatMicro: 24_000_000, pickupLngMicro: 46_000_000 })
    expect((await move(advisor, row, { pickupLatMicro: null })).statusCode).toBe(422)
    expect((await move(advisor, row, { pickupLatMicro: null, pickupLngMicro: null })).statusCode).toBe(200)
  })

  it('is gated on jobcards: technician may not create, hr may not read', async () => {
    const tech = await harness.token('technician', { sub: SEED.techUserId })
    expect((await http.post('/towing/requests', tech, { pickupLocation: 'A', dropLocation: 'B' })).statusCode).toBe(403)
    const parts = await harness.token('parts')
    expect((await http.post('/towing/requests', parts, { pickupLocation: 'A', dropLocation: 'B' })).statusCode).toBe(403)
    const hr = await harness.token('hr')
    expect((await http.get('/towing/requests', hr)).statusCode).toBe(403)
    expect((await http.get('/towing/summary', hr)).statusCode).toBe(403)
    expect((await http.get('/towing/route-plan', hr)).statusCode).toBe(403)
  })

  it('never reads or writes another tenant\'s request: 404', async () => {
    const foreign = ulid()
    await asPlatform(harness, (tx) =>
      tx.execute(sql`
        insert into tow_requests (id, org_id, code, pickup_location, drop_location)
        values (${foreign}, ${SEED.otherOrgId}, ${`TOW-F${ulid().slice(-7)}`}, 'Foreign pickup', 'Foreign drop')
      `),
    )
    const owner = await harness.token('owner')
    expect((await http.get(`/towing/requests/${foreign}`, owner)).statusCode).toBe(404)
    expect((await http.patch(`/towing/requests/${foreign}`, owner, { notes: 'x' })).statusCode).toBe(404)
    const list = await http.get('/towing/requests?pageSize=200', owner)
    expect(list.body).not.toContain('Foreign pickup')
  })

  it('narrows a branch-scoped manager to their own branch, and denies a customer login', async () => {
    const other = ulid()
    await asPlatform(harness, (tx) =>
      tx.execute(sql`
        insert into tow_requests (id, org_id, branch_id, code, pickup_location, drop_location)
        values (${other}, ${SEED.orgId}, ${SEED.secondBranchId}, ${`TOW-B${ulid().slice(-7)}`}, 'Second branch pickup', 'Drop')
      `),
    )
    const manager = await harness.token('manager')
    expect((await http.get(`/towing/requests/${other}`, manager)).statusCode).toBe(404)
    const owner = await harness.token('owner')
    expect((await http.get(`/towing/requests/${other}`, owner)).statusCode).toBe(200)

    const customer = await harness.token('customer', { customerId: ulid() })
    const list = await http.get('/towing/requests', customer)
    expect(list.statusCode).toBe(200)
    expect((list.json() as { rows: unknown[] }).rows).toEqual([])
  })
})

describe('GET /towing/summary', () => {
  it('counts over every request, measures response only once a request has arrived, and flags past-ETA as delayed', async () => {
    const advisor = await harness.token('advisor')
    const owner = await harness.token('owner')
    const before = await summary(owner)

    const providerId = await createProvider(advisor)
    const late = await createRequest(advisor, { providerId, etaAt: new Date(Date.now() - 3_600_000).toISOString() })
    const onTime = await createRequest(advisor, { providerId, etaAt: new Date(Date.now() + 3_600_000).toISOString(), feeHalalas: 50_000 })
    let row = onTime
    for (const status of ['en_route', 'arrived', 'towing', 'delivered']) {
      row = (await move(advisor, row, { status })).json() as TowRow
    }

    const after = await summary(owner)
    expect(after.total).toBe(before.total + 2)
    expect(after.delayed).toBe(before.delayed + 1)
    expect(after.completedThisMonth).toBe(before.completedThisMonth + 1)
    expect(after.completedToday).toBe(before.completedToday + 1)
    expect(after.feesThisMonthHalalas).toBe(before.feesThisMonthHalalas + 50_000)
    expect(after.responseSample).toBe(before.responseSample + 1)
    expect(after.avgResponseMinutes).not.toBeNull()
    expect(after.byStatus.reduce((sum, s) => sum + s.requests, 0)).toBe(after.total)
    expect(late.status).toBe('dispatched')
  })
})

describe('GET /towing/route-plan', () => {
  it('orders the open pickups by straight-line distance and names the ones without coordinates', async () => {
    const owner = await harness.token('owner')
    /* Isolate the plan to this case's stops: cancel every open request first. */
    const open = await http.get('/towing/requests?pageSize=200', owner)
    for (const r of (open.json() as { rows: TowRow[] }).rows) {
      if (['requested', 'dispatched', 'en_route'].includes(r.status)) {
        const cancelled = await move(owner, r, { status: 'cancelled' })
        expect(cancelled.statusCode, cancelled.body).toBe(200)
      }
    }

    /* Three pickups on a line of longitude, created out of order. */
    const east = await createRequest(owner, { pickupLocation: 'East', pickupLatMicro: 24_700_000, pickupLngMicro: 46_900_000 })
    const west = await createRequest(owner, { pickupLocation: 'West', pickupLatMicro: 24_700_000, pickupLngMicro: 46_500_000 })
    const middle = await createRequest(owner, { pickupLocation: 'Middle', pickupLatMicro: 24_700_000, pickupLngMicro: 46_700_000 })
    await createRequest(owner, { pickupLocation: 'Somewhere unmapped' })

    const response = await http.get('/towing/route-plan', owner)
    expect(response.statusCode, response.body).toBe(200)
    const plan = response.json() as {
      distanceBasis: string
      method: string
      totalMetres: number
      stops: { requestId: string; legMetres: number }[]
      withoutCoordinates: { pickupLocation: string }[]
    }
    expect(plan.distanceBasis).toBe('straight_line')
    expect(plan.method).toBe('exact')
    const order = plan.stops.map((s) => s.requestId)
    /* End to end, never zig-zagging through the middle twice. */
    expect([order, [...order].reverse()]).toContainEqual([west._id, middle._id, east._id])
    expect(plan.totalMetres).toBe(
      haversineMetres({ latMicro: 24_700_000, lngMicro: 46_500_000 }, { latMicro: 24_700_000, lngMicro: 46_700_000 }) +
        haversineMetres({ latMicro: 24_700_000, lngMicro: 46_700_000 }, { latMicro: 24_700_000, lngMicro: 46_900_000 }),
    )
    expect(plan.stops[0]!.legMetres).toBe(0)
    expect(plan.withoutCoordinates.map((w) => w.pickupLocation)).toContain('Somewhere unmapped')

    /* Deterministic: the same data yields the same plan. */
    expect((await http.get('/towing/route-plan', owner)).json()).toEqual(plan)

    /* A pinned start begins there; an unknown one is a 400. */
    const pinned = await http.get(`/towing/route-plan?startId=${middle._id}`, owner)
    expect((pinned.json() as { stops: { requestId: string }[] }).stops[0]!.requestId).toBe(middle._id)
    expect((await http.get(`/towing/route-plan?startId=${ulid()}`, owner)).statusCode).toBe(400)
  })
})
