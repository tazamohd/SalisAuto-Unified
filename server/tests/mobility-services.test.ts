/** Vehicle & mobility services (BLK-013 wave 2, pack AD) — loaners and loans,
 *  tow operators and requests, vehicle storage, tires and tread readings, and
 *  the vehicle-health and VIN-lookup read models.
 *
 *  What is worth proving, register by register:
 *    - the lifecycle is the transition table, server-side: an illegal move is
 *      a 422 whatever the client sends, a create cannot skip ahead, and the
 *      transition timestamps and names are the server's;
 *    - what a person reads off the car (odometer, fuel, tread depth) is
 *      required by the move that needs it, and accepted only with it;
 *    - the database holds the invariants whatever a writer does — one active
 *      loan per loaner, one stored record per vehicle, one fitted tire per
 *      position, a return odometer not below the hand-over;
 *    - every derived figure follows from recorded values, and an unconfigured
 *      organization value (D-120…D-123) yields no figure rather than a guess;
 *    - another organization's rows are 404, never 403; roles the matrix does
 *      not grant are 403; branch-scoped roles are narrowed by RLS.
 */
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { RoleId } from '@salis/contract'
import { addDays, todayIso } from '../src/compliance-derive'
import { startHarness, SEED, type Harness, type TokenOverrides } from './harness'

let h: Harness
const TODAY = todayIso()

type Json = Record<string, unknown>

async function tok(role: RoleId, overrides: Partial<TokenOverrides> = {}) {
  return h.token(role, overrides)
}

async function otherOrgOwner() {
  return h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
}

function call(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, bearer: string, body?: unknown) {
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

async function create(path: string, bearer: string, body: Json): Promise<Json> {
  const res = await call('POST', path, bearer, body)
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as Json
}

async function patch(path: string, id: unknown, bearer: string, body: Json) {
  return call('PATCH', `${path}/${String(id)}`, bearer, body)
}

async function get<T = Json>(url: string, bearer: string): Promise<T> {
  const res = await call('GET', url, bearer)
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as T
}

function errorCode(res: { json(): unknown }): string {
  return (res.json() as { error: { code: string } }).error.code
}

/** Runs raw SQL as the platform scope, the way the seed does — for the tests
 *  that prove a constraint holds even when no writer is in the way. */
async function asPlatform<T>(fn: (tx: Parameters<Parameters<Harness['handle']['db']['transaction']>[0]>[0]) => Promise<T>) {
  return h.handle.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    return fn(tx)
  })
}

/** The constraint a rejected statement tripped, dug out of the driver error
 *  under drizzle's wrapper — so a test proves *which* rule refused the row,
 *  not merely that something did. */
async function constraintOf(pending: Promise<unknown>): Promise<string | null> {
  try {
    await pending
  } catch (error) {
    let current: unknown = error
    for (let depth = 0; depth < 6 && current; depth += 1) {
      const name = (current as { constraint_name?: string }).constraint_name
      if (name) return name
      current = (current as { cause?: unknown }).cause
    }
    return 'unknown'
  }
  return null
}

let customerId = ''
let vehicleIds: string[] = []
let plates: string[] = []

beforeAll(async () => {
  h = await startHarness()
  const owner = await tok('owner')
  const customers = await get<{ rows: Json[] }>('/customers?pageSize=5', owner)
  customerId = String(customers.rows[0]?._id)
  /* The seed carries five vehicles; these tests want a few of their own so
   * each register works on a car no other test has touched. */
  for (const n of [1, 2, 3]) {
    await create('/vehicles', owner, { plate: `MOB ${n}00${n}`, makeModel: `Test car ${n}` })
  }
  const vehicles = await get<{ rows: Json[] }>('/vehicles?pageSize=20', owner)
  vehicleIds = vehicles.rows.map((r) => String(r._id))
  plates = vehicles.rows.map((r) => String(r.plate))
  expect(vehicleIds.length).toBeGreaterThanOrEqual(8)
}, 120_000)

afterAll(async () => {
  await h?.close()
})

/* ================================================================== loaners */

describe('loaner vehicles and loans', () => {
  const FLEET = '/loaners/vehicles'
  const LOANS = '/loaners/loans'

  async function loaner(plate: string, bearer?: string) {
    return create(FLEET, bearer ?? (await tok('advisor')), { plate, makeModel: 'Toyota Yaris 2024', color: 'White' })
  }

  it('registers a loaner active, whatever the body claims', async () => {
    const row = await create(FLEET, await tok('advisor'), {
      plate: 'lnr 1001',
      makeModel: 'Hyundai Accent 2024',
      status: 'retired',
    })
    expect(row.status).toBe('active')
    expect(row.plate).toBe('LNR 1001')
    expect(String(row.code)).toMatch(/^LNR-[0-9A-Z]{6}$/)
    const dup = await call('POST', FLEET, await tok('advisor'), { plate: 'LNR 1001', makeModel: 'Other' })
    expect(dup.statusCode).toBe(409)
  })

  it('reserves a loaner for a real customer, reads the name, and holds one active loan per loaner', async () => {
    const car = await loaner('LNR 2001')
    const advisor = await tok('advisor', { name: 'Omar Advisor' })
    const loan = await create(LOANS, advisor, {
      loanerVehicleId: car._id,
      customerId,
      dueBackOn: addDays(TODAY, 3),
      status: 'out',
      outAt: '2020-01-01T00:00:00Z',
    })
    expect(loan.status).toBe('reserved')
    expect(loan.outAt).toBeNull()
    expect(typeof loan.customerName).toBe('string')
    expect(loan.loanerPlate).toBe('LNR 2001')
    expect(String(loan.code)).toMatch(/^LNL-[0-9A-Z]{6}$/)

    const second = await call('POST', LOANS, advisor, { loanerVehicleId: car._id, customerId })
    expect(second.statusCode).toBe(409)

    const status = await get<{ counts: Json; rows: Json[] }>('/loaners/status', await tok('owner'))
    const mine = status.rows.find((r) => r.loanerVehicleId === car._id) as Json
    expect(mine.availability).toBe('reserved')
    expect((mine.loan as Json).code).toBe(loan.code)
  })

  it('walks reserved → out → returned only with the readings, dated and named by the server', async () => {
    const car = await loaner('LNR 3001')
    const advisor = await tok('advisor', { name: 'Omar Advisor' })
    const loan = await create(LOANS, advisor, { loanerVehicleId: car._id, customerId })

    const skip = await patch(LOANS, loan._id, advisor, { status: 'returned', returnOdometerKm: 10, returnFuelEighths: 8 })
    expect(skip.statusCode).toBe(422)
    expect(errorCode(skip)).toBe('rule_violated')

    const bare = await patch(LOANS, loan._id, advisor, { status: 'out' })
    expect(bare.statusCode).toBe(422)

    const early = await patch(LOANS, loan._id, advisor, { outOdometerKm: 12000, outFuelEighths: 8 })
    expect(early.statusCode).toBe(422)

    const out = await patch(LOANS, loan._id, advisor, { status: 'out', outOdometerKm: 12000, outFuelEighths: 8 })
    expect(out.statusCode, out.body).toBe(200)
    const outBody = out.json() as Json
    expect(typeof outBody.outAt).toBe('string')
    expect(outBody.outRecordedByName).toBe('Omar Advisor')

    const rewrite = await patch(LOANS, loan._id, advisor, { outOdometerKm: 11000 })
    expect(rewrite.statusCode).toBe(422)

    const backwards = await patch(LOANS, loan._id, advisor, {
      status: 'returned',
      returnOdometerKm: 11999,
      returnFuelEighths: 6,
    })
    expect(backwards.statusCode).toBe(422)

    const back = await patch(LOANS, loan._id, await tok('frontdesk', { name: 'Reem Desk' }), {
      status: 'returned',
      returnOdometerKm: 12180,
      returnFuelEighths: 6,
    })
    expect(back.statusCode, back.body).toBe(200)
    const backBody = back.json() as Json
    expect(backBody.distanceKm).toBe(180)
    expect(backBody.returnRecordedByName).toBe('Reem Desk')
    expect(typeof backBody.returnedAt).toBe('string')

    const reopen = await patch(LOANS, loan._id, advisor, { status: 'out' })
    expect(reopen.statusCode).toBe(422)
    const edit = await patch(LOANS, loan._id, advisor, { dueBackOn: TODAY })
    expect(edit.statusCode).toBe(422)

    /* Returned frees the loaner: a new loan may be reserved. */
    expect((await call('POST', LOANS, advisor, { loanerVehicleId: car._id, customerId })).statusCode).toBe(201)
  })

  it('derives overdue from the due-back date while out', async () => {
    const car = await loaner('LNR 4001')
    const advisor = await tok('advisor')
    const past = await call('POST', LOANS, advisor, { loanerVehicleId: car._id, customerId, dueBackOn: addDays(TODAY, -1) })
    expect(past.statusCode).toBe(422)
    const loan = await create(LOANS, advisor, { loanerVehicleId: car._id, customerId, dueBackOn: TODAY })
    await patch(LOANS, loan._id, advisor, { status: 'out', outOdometerKm: 500, outFuelEighths: 4 })
    const late = await patch(LOANS, loan._id, advisor, { dueBackOn: addDays(TODAY, -2) })
    expect(late.statusCode).toBe(200)
    expect((late.json() as Json).overdue).toBe(true)
    const status = await get<{ counts: { overdue: number; onLoan: number } }>('/loaners/status', await tok('owner'))
    expect(status.counts.overdue).toBeGreaterThanOrEqual(1)
    expect(status.counts.onLoan).toBeGreaterThanOrEqual(1)
  })

  it('will not take a held loaner out of service, nor lend one that is', async () => {
    const car = await loaner('LNR 5001')
    const advisor = await tok('advisor')
    const loan = await create(LOANS, advisor, { loanerVehicleId: car._id, customerId })
    expect((await patch(FLEET, car._id, advisor, { status: 'out_of_service' })).statusCode).toBe(422)
    expect((await patch(LOANS, loan._id, advisor, { status: 'cancelled' })).statusCode).toBe(200)
    expect((await patch(FLEET, car._id, advisor, { status: 'out_of_service' })).statusCode).toBe(200)
    const refused = await call('POST', LOANS, advisor, { loanerVehicleId: car._id, customerId })
    expect(refused.statusCode).toBe(422)
    expect((await patch(FLEET, car._id, advisor, { status: 'retired' })).statusCode).toBe(200)
    expect((await patch(FLEET, car._id, advisor, { status: 'active' })).statusCode).toBe(422)
  })

  it('holds the invariants in the database whatever a writer does', async () => {
    const car = await loaner('LNR 6001')
    await create(LOANS, await tok('advisor'), { loanerVehicleId: car._id, customerId })
    const insertLoan = (status: string, extra = sql``) =>
      asPlatform((tx) =>
        tx.execute(sql`
          insert into loaner_loans (id, org_id, code, loaner_vehicle_id, loaner_plate, customer_id, customer_name, status ${extra})
          values (${ulid()}, ${SEED.orgId}, ${`LNL-T${Math.floor(Math.random() * 1e5)}`}, ${String(car._id)}, 'LNR 6001', ${customerId}, 'x', ${status})
        `),
      )
    expect(await constraintOf(insertLoan('reserved'))).toBe('loaner_loans_org_loaner_vehicle_id_idx')
    expect(await constraintOf(insertLoan('out'))).toBe('loaner_loans_out_readings_recorded')
    expect(await constraintOf(insertLoan('available'))).toBe('loaner_loans_status_known')
    expect(
      await constraintOf(
      asPlatform((tx) =>
        tx.execute(sql`
          insert into loaner_loans (id, org_id, code, loaner_vehicle_id, loaner_plate, customer_id, customer_name, status,
                                    out_at, out_odometer_km, out_fuel_eighths, returned_at, return_odometer_km, return_fuel_eighths)
          values (${ulid()}, ${SEED.orgId}, 'LNL-BACKWD', ${String(car._id)}, 'LNR 6001', ${customerId}, 'x', 'returned',
                  now(), 1000, 4, now(), 900, 4)
        `),
      ),
      ),
    ).toBe('loaner_loans_return_odometer_not_below_out')
    expect(
      await constraintOf(
      asPlatform((tx) =>
        tx.execute(sql`
          insert into loaner_loans (id, org_id, code, loaner_vehicle_id, loaner_plate, customer_id, customer_name, status,
                                    out_at, out_odometer_km, out_fuel_eighths)
          values (${ulid()}, ${SEED.orgId}, 'LNL-FUEL09', ${String(car._id)}, 'LNR 6001', ${customerId}, 'x', 'cancelled',
                  now(), 1000, 9)
        `),
      ),
      ),
    ).toBe('loaner_loans_fuel_in_eighths')
  })

  it("keeps another organization's loaners out of reach: 404, never 403", async () => {
    const foreign = await loaner('LNR 9001', await otherOrgOwner())
    const owner = await tok('owner')
    expect((await call('GET', `${FLEET}/${String(foreign._id)}`, owner)).statusCode).toBe(404)
    expect((await patch(FLEET, foreign._id, owner, { color: 'Red' })).statusCode).toBe(404)
    const list = await get<{ rows: Json[] }>(`${FLEET}?pageSize=200`, owner)
    expect(list.rows.some((r) => r._id === foreign._id)).toBe(false)
    const borrow = await call('POST', LOANS, owner, { loanerVehicleId: foreign._id, customerId })
    expect(borrow.statusCode).toBe(404)
    const status = await get<{ rows: Json[] }>('/loaners/status', owner)
    expect(status.rows.some((r) => r.loanerVehicleId === foreign._id)).toBe(false)
  })

  it('refuses the roles the matrix does not grant, and the portals', async () => {
    for (const role of ['parts', 'hr', 'procurement', 'supplier'] as RoleId[]) {
      const bearer = await tok(role)
      expect((await call('GET', FLEET, bearer)).statusCode, role).toBe(403)
      expect((await call('GET', '/loaners/status', bearer)).statusCode, role).toBe(403)
    }
    for (const role of ['technician', 'qc', 'accountant', 'callcenter'] as RoleId[]) {
      const bearer = await tok(role)
      expect((await call('GET', FLEET, bearer)).statusCode, role).toBe(200)
      expect((await call('POST', FLEET, bearer, { plate: 'NOPE 1', makeModel: 'x' })).statusCode, role).toBe(403)
    }
    /* A customer holds vehicles:v for their own portal; the loaner register
     * is not theirs — RLS empties it, and the report refuses outright. */
    const customer = await tok('customer', { customerId })
    const theirs = await get<{ rows: Json[] }>(FLEET, customer)
    expect(theirs.rows).toHaveLength(0)
    expect((await call('GET', '/loaners/status', customer)).statusCode).toBe(403)
  })

  it("narrows a branch manager to their own branch's loaners", async () => {
    const second = await tok('manager', { branchId: SEED.secondBranchId })
    const theirs = await loaner('LNR 7001', second)
    expect((await call('GET', `${FLEET}/${String(theirs._id)}`, await tok('manager'))).statusCode).toBe(404)
    expect((await call('GET', `${FLEET}/${String(theirs._id)}`, await tok('owner'))).statusCode).toBe(200)
    const borrow = await call('POST', LOANS, await tok('advisor'), { loanerVehicleId: theirs._id, customerId })
    expect(borrow.statusCode).toBe(404)
  })
})

/* =================================================================== towing */

describe('tow requests and operators', () => {
  const PROVIDERS = '/towing/providers'
  const REQUESTS = '/towing/requests'

  it('records a request with names read from the customer, vehicle and branch rows', async () => {
    const callcenter = await tok('callcenter')
    const row = await create(REQUESTS, callcenter, {
      customerId,
      vehicleId: vehicleIds[0],
      pickupLocation: 'King Fahd Rd, exit 7, northbound shoulder',
      destinationBranchId: SEED.mainBranchId,
      status: 'delivered',
      deliveredAt: '2020-01-01T00:00:00Z',
    })
    expect(row.status).toBe('requested')
    expect(row.deliveredAt).toBeNull()
    expect(row.plate).toBe(plates[0])
    expect(typeof row.destinationBranchName).toBe('string')
    expect(String(row.destinationBranchName).length).toBeGreaterThan(0)
    expect(String(row.code)).toMatch(/^TOW-[0-9A-Z]{6}$/)
    expect(typeof row.requestedAt).toBe('string')
  })

  it('needs a caller and a vehicle description when neither is on file', async () => {
    const advisor = await tok('advisor')
    const base = { pickupLocation: 'Exit 9', destinationBranchId: SEED.mainBranchId }
    expect((await call('POST', REQUESTS, advisor, { ...base, vehicleLabel: 'White Camry' })).statusCode).toBe(422)
    expect((await call('POST', REQUESTS, advisor, { ...base, contactName: 'Walk-in caller' })).statusCode).toBe(422)
    const ok = await create(REQUESTS, advisor, { ...base, contactName: 'Walk-in caller', vehicleLabel: 'White Camry' })
    expect(ok.customerName).toBe('Walk-in caller')
    const unknownBranch = await call('POST', REQUESTS, advisor, {
      ...base,
      contactName: 'x',
      vehicleLabel: 'y',
      destinationBranchId: SEED.otherBranchId,
    })
    expect(unknownBranch.statusCode).toBe(404)
  })

  it('dispatches only with an operator, dates every move, and counts the month on the server', async () => {
    const advisor = await tok('advisor')
    const provider = await create(PROVIDERS, advisor, { name: 'Najm Recovery', phone: '+966 55 000 0000' })
    const row = await create(REQUESTS, advisor, {
      contactName: 'Fahad',
      vehicleLabel: 'Nissan Patrol',
      pickupLocation: 'Olaya St',
      destinationBranchId: SEED.mainBranchId,
    })
    const noOperator = await patch(REQUESTS, row._id, advisor, { status: 'dispatched' })
    expect(noOperator.statusCode).toBe(422)
    const jump = await patch(REQUESTS, row._id, advisor, { status: 'delivered' })
    expect(jump.statusCode).toBe(422)

    const dispatched = await patch(REQUESTS, row._id, advisor, {
      status: 'dispatched',
      providerId: provider._id,
      providerRef: 'NJ-4471',
    })
    expect(dispatched.statusCode, dispatched.body).toBe(200)
    expect((dispatched.json() as Json).providerName).toBe('Najm Recovery')
    expect(typeof (dispatched.json() as Json).dispatchedAt).toBe('string')
    expect((await patch(REQUESTS, row._id, advisor, { providerId: null })).statusCode).toBe(422)

    expect((await patch(REQUESTS, row._id, advisor, { status: 'en_route' })).statusCode).toBe(200)
    const delivered = await patch(REQUESTS, row._id, advisor, { status: 'delivered' })
    expect(delivered.statusCode).toBe(200)
    expect(typeof (delivered.json() as Json).deliveredAt).toBe('string')
    expect((await patch(REQUESTS, row._id, advisor, { status: 'cancelled' })).statusCode).toBe(422)
    expect((await patch(REQUESTS, row._id, advisor, { pickupLocation: 'elsewhere' })).statusCode).toBe(422)
    expect((await patch(REQUESTS, row._id, advisor, { status: 'arrived' })).statusCode).toBe(400)

    const summary = await get<{
      counts: { deliveredToday: number; deliveredThisMonth: number; active: number }
      avgRequestToDeliveredMinutes: number | null
      etaTracked: boolean
    }>('/towing/summary', advisor)
    expect(summary.counts.deliveredToday).toBe(1)
    expect(summary.counts.deliveredThisMonth).toBe(1)
    expect(summary.counts.active).toBeGreaterThanOrEqual(1)
    expect(typeof summary.avgRequestToDeliveredMinutes).toBe('number')
    expect(summary.etaTracked).toBe(false)
  })

  it('refuses an inactive or foreign operator', async () => {
    const advisor = await tok('advisor')
    const idle = await create(PROVIDERS, advisor, { name: 'Idle Towing' })
    await patch(PROVIDERS, idle._id, advisor, { active: false })
    const foreign = await create(PROVIDERS, await otherOrgOwner(), { name: 'Neighbour Towing' })
    const row = await create(REQUESTS, advisor, {
      contactName: 'x',
      vehicleLabel: 'y',
      pickupLocation: 'z',
      destinationBranchId: SEED.mainBranchId,
    })
    expect((await patch(REQUESTS, row._id, advisor, { providerId: idle._id })).statusCode).toBe(422)
    expect((await patch(REQUESTS, row._id, advisor, { providerId: foreign._id })).statusCode).toBe(404)
  })

  it("keeps another organization's requests out of reach, and refuses roles without appointments", async () => {
    const foreign = await create(REQUESTS, await otherOrgOwner(), {
      contactName: 'x',
      vehicleLabel: 'y',
      pickupLocation: 'z',
      destinationBranchId: SEED.otherBranchId,
    })
    const owner = await tok('owner')
    expect((await call('GET', `${REQUESTS}/${String(foreign._id)}`, owner)).statusCode).toBe(404)
    expect((await patch(REQUESTS, foreign._id, owner, { status: 'cancelled' })).statusCode).toBe(404)
    for (const role of ['qc', 'parts', 'accountant', 'hr', 'supplier'] as RoleId[]) {
      const bearer = await tok(role)
      expect((await call('GET', REQUESTS, bearer)).statusCode, role).toBe(403)
      expect((await call('GET', '/towing/summary', bearer)).statusCode, role).toBe(403)
    }
    expect((await call('POST', PROVIDERS, await tok('technician'), { name: 'T' })).statusCode).toBe(403)
    const customer = await tok('customer', { customerId })
    expect((await call('GET', '/towing/summary', customer)).statusCode).toBe(403)
    expect((await get<{ rows: Json[] }>(REQUESTS, customer)).rows).toHaveLength(0)
  })

  it("narrows a branch-scoped advisor to their own branch's requests", async () => {
    const second = await tok('advisor', { branchId: SEED.secondBranchId })
    const theirs = await create(REQUESTS, second, {
      contactName: 'x',
      vehicleLabel: 'y',
      pickupLocation: 'z',
      destinationBranchId: SEED.secondBranchId,
    })
    expect((await call('GET', `${REQUESTS}/${String(theirs._id)}`, await tok('advisor'))).statusCode).toBe(404)
    expect((await call('GET', `${REQUESTS}/${String(theirs._id)}`, await tok('owner'))).statusCode).toBe(200)
  })
})

/* ================================================================== storage */

describe('vehicle storage', () => {
  const PATH = '/vehicle-storage/records'

  it('stores a vehicle once, reads its plate and owner, and derives the days', async () => {
    const advisor = await tok('advisor')
    const row = await create(PATH, advisor, {
      vehicleId: vehicleIds[1],
      reason: 'awaiting_parts',
      slotCode: 'Y-01',
      storedOn: addDays(TODAY, -10),
      status: 'released',
    })
    expect(row.status).toBe('stored')
    expect(row.plate).toBe(plates[1])
    expect(row.daysStored).toBe(10)
    expect(String(row.code)).toMatch(/^STG-[0-9A-Z]{6}$/)

    expect((await call('POST', PATH, advisor, { vehicleId: vehicleIds[1], reason: 'other' })).statusCode).toBe(409)
    const slotTaken = await call('POST', PATH, advisor, { vehicleId: vehicleIds[2], reason: 'other', slotCode: 'Y-01' })
    expect(slotTaken.statusCode).toBe(409)
    const future = await call('POST', PATH, advisor, { vehicleId: vehicleIds[2], reason: 'other', storedOn: addDays(TODAY, 1) })
    expect(future.statusCode).toBe(422)
    const today = await create(PATH, advisor, { vehicleId: vehicleIds[2], reason: 'awaiting_collection' })
    expect(today.storedOn).toBe(TODAY)
    expect(today.daysStored).toBe(0)
  })

  it('reports no chargeable days and no fee until D-120 and D-121 are set, then derives them', async () => {
    const owner = await tok('owner')
    const before = await get<{
      counts: { stored: number; chargeable: number | null }
      accruedFeeHalalas: number | null
      config: { decisions: { dailyFee: string; freeDays: string } }
      rows: Json[]
    }>('/vehicle-storage/summary', owner)
    expect(before.counts.stored).toBe(2)
    expect(before.counts.chargeable).toBeNull()
    expect(before.accruedFeeHalalas).toBeNull()
    expect(before.config.decisions).toEqual({ dailyFee: 'D-120', freeDays: 'D-121' })
    expect(before.rows.every((r) => r.chargeableDays === null && r.accruedFeeHalalas === null)).toBe(true)

    const put = (key: string, value: unknown) =>
      h.app.inject({
        method: 'PUT',
        url: `/api/v1/org-decisions/${key}`,
        payload: { value } as object,
        headers: { authorization: `Bearer ${owner}` },
      })
    expect((await put('storage.freeDays', 3)).statusCode).toBe(200)
    const freeOnly = await get<{ counts: { chargeable: number | null }; accruedFeeHalalas: number | null }>(
      '/vehicle-storage/summary',
      owner,
    )
    expect(freeOnly.counts.chargeable).toBe(1)
    expect(freeOnly.accruedFeeHalalas).toBeNull()

    expect((await put('storage.dailyFeeHalalas', 1500)).statusCode).toBe(200)
    const after = await get<{ accruedFeeHalalas: number; rows: Json[] }>('/vehicle-storage/summary', owner)
    /* Ten days held, three free: seven chargeable days at SAR 15.00. */
    expect(after.accruedFeeHalalas).toBe(7 * 1500)
    const longest = after.rows[0] as Json
    expect(longest.daysStored).toBe(10)
    expect(longest.chargeableDays).toBe(7)
  })

  it('releases on the day of the move, and a release is final', async () => {
    const advisor = await tok('advisor')
    const row = await create(PATH, advisor, { vehicleId: vehicleIds[3], reason: 'insurance_hold', storedOn: addDays(TODAY, -2) })
    const released = await patch(PATH, row._id, advisor, { status: 'released', releasedOn: '2020-01-01' })
    expect(released.statusCode, released.body).toBe(200)
    expect((released.json() as Json).releasedOn).toBe(TODAY)
    expect((released.json() as Json).daysStored).toBe(2)
    expect((await patch(PATH, row._id, advisor, { status: 'stored' })).statusCode).toBe(422)
    expect((await patch(PATH, row._id, advisor, { slotCode: 'Z-9' })).statusCode).toBe(422)
    /* Released frees the vehicle for a new record. */
    expect((await call('POST', PATH, advisor, { vehicleId: vehicleIds[3], reason: 'other' })).statusCode).toBe(201)
  })

  it('is isolated per organization and gated on vehicles', async () => {
    const owner = await tok('owner')
    const foreignVehicle = await create('/vehicles', await otherOrgOwner(), { plate: 'OTH 1234', makeModel: 'Kia Rio' })
    expect((await call('POST', PATH, owner, { vehicleId: foreignVehicle._id, reason: 'other' })).statusCode).toBe(404)
    const foreign = await create(PATH, await otherOrgOwner(), { vehicleId: foreignVehicle._id, reason: 'other' })
    expect((await call('GET', `${PATH}/${String(foreign._id)}`, owner)).statusCode).toBe(404)
    for (const role of ['parts', 'hr', 'procurement', 'supplier'] as RoleId[]) {
      expect((await call('GET', '/vehicle-storage/summary', await tok(role))).statusCode, role).toBe(403)
    }
    expect((await call('POST', PATH, await tok('technician'), { vehicleId: vehicleIds[4], reason: 'other' })).statusCode).toBe(403)
    expect((await call('GET', '/vehicle-storage/summary', await tok('customer', { customerId }))).statusCode).toBe(403)
  })
})

/* ==================================================================== tires */

describe('tires and tread readings', () => {
  const TIRES = '/tires/records'
  const READINGS = '/tires/readings'

  it('records a fitted tire, derives its manufacture week, and holds one per position', async () => {
    const advisor = await tok('advisor')
    const tire = await create(TIRES, advisor, {
      vehicleId: vehicleIds[4],
      position: 'front_left',
      brand: 'Bridgestone',
      size: '225/45R17',
      dotWeekYear: '2423',
      fittedOn: addDays(TODAY, -100),
      status: 'removed',
    })
    expect(tire.status).toBe('fitted')
    expect(tire.plate).toBe(plates[4])
    /* ISO week 24 of 2023 starts on Monday 12 June. */
    expect(tire.manufacturedOn).toBe('2023-06-12')

    const clash = await call('POST', TIRES, advisor, {
      vehicleId: vehicleIds[4],
      position: 'front_left',
      brand: 'Michelin',
      size: '225/45R17',
      fittedOn: TODAY,
    })
    expect(clash.statusCode).toBe(409)
    const badDot = await call('POST', TIRES, advisor, {
      vehicleId: vehicleIds[4],
      position: 'front_right',
      brand: 'Michelin',
      size: '225/45R17',
      fittedOn: TODAY,
      dotWeekYear: '5723',
    })
    expect(badDot.statusCode).toBe(400)
    const future = await call('POST', TIRES, advisor, {
      vehicleId: vehicleIds[4],
      position: 'front_right',
      brand: 'Michelin',
      size: '225/45R17',
      fittedOn: addDays(TODAY, 1),
    })
    expect(future.statusCode).toBe(422)

    /* Storing the set frees the position for the replacement. */
    expect((await patch(TIRES, tire._id, advisor, { status: 'stored' })).statusCode).toBe(200)
    expect(
      (
        await call('POST', TIRES, advisor, {
          vehicleId: vehicleIds[4],
          position: 'front_left',
          brand: 'Michelin',
          size: '225/45R17',
          fittedOn: TODAY,
        })
      ).statusCode,
    ).toBe(201)
    /* …and refitting the stored one onto an occupied position is refused. */
    expect((await patch(TIRES, tire._id, advisor, { status: 'fitted' })).statusCode).toBe(409)
  })

  it('judges tread only against configured thresholds (D-122, D-123)', async () => {
    const advisor = await tok('advisor', { name: 'Omar Advisor' })
    const mk = (position: string) =>
      create(TIRES, advisor, { vehicleId: vehicleIds[5], position, brand: 'Hankook', size: '205/55R16', fittedOn: TODAY })
    const worn = await mk('rear_left')
    const low = await mk('rear_right')
    const good = await mk('front_right')
    await mk('front_left')

    const reading = await create(READINGS, advisor, { tireId: worn._id, measuredOn: TODAY, depthTenthsMm: 12 })
    expect(reading.measuredByName).toBe('Omar Advisor')
    await create(READINGS, advisor, { tireId: low._id, measuredOn: TODAY, depthTenthsMm: 25 })
    await create(READINGS, advisor, { tireId: good._id, measuredOn: addDays(TODAY, -30), depthTenthsMm: 20 })
    await create(READINGS, advisor, { tireId: good._id, measuredOn: TODAY, depthTenthsMm: 50 })
    expect(
      (await call('POST', READINGS, advisor, { tireId: good._id, measuredOn: addDays(TODAY, 1), depthTenthsMm: 50 })).statusCode,
    ).toBe(422)
    expect((await call('POST', READINGS, advisor, { tireId: good._id, measuredOn: TODAY, depthTenthsMm: 301 })).statusCode).toBe(400)

    const owner = await tok('owner')
    type Status = { counts: Json; rows: Array<Json>; config: Json; rotationTracked: boolean }
    const before = await get<Status>('/tires/status', owner)
    expect(before.counts.belowLegal).toBeNull()
    expect(before.rotationTracked).toBe(false)
    const state = (s: Status, id: unknown) => s.rows.find((r) => r.tireId === id)?.treadState
    expect(state(before, worn._id)).toBe('not_configured')

    const put = (key: string, value: unknown) =>
      h.app.inject({
        method: 'PUT',
        url: `/api/v1/org-decisions/${key}`,
        payload: { value } as object,
        headers: { authorization: `Bearer ${owner}` },
      })
    expect((await put('tires.legalMinTreadTenthsMm', 16)).statusCode).toBe(200)
    expect((await put('tires.replaceSoonTreadTenthsMm', 30)).statusCode).toBe(200)
    const after = await get<Status>('/tires/status', owner)
    expect(state(after, worn._id)).toBe('below_legal')
    expect(state(after, low._id)).toBe('replace_soon')
    expect(state(after, good._id)).toBe('ok')
    const goodRow = after.rows.find((r) => r.tireId === good._id) as Json
    expect(goodRow.latestDepthTenthsMm).toBe(50)
    expect(goodRow.readings).toBe(2)
    expect(after.counts.belowLegal).toBe(1)

    /* Removal is final and dated by the server; a removed tire takes no reading. */
    const removed = await patch(TIRES, worn._id, advisor, { status: 'removed', removalReason: 'Below legal tread' })
    expect((removed.json() as Json).removedOn).toBe(TODAY)
    expect((await patch(TIRES, worn._id, advisor, { status: 'fitted' })).statusCode).toBe(422)
    expect((await call('POST', READINGS, advisor, { tireId: worn._id, measuredOn: TODAY, depthTenthsMm: 10 })).statusCode).toBe(422)
  })

  it('is isolated per organization and refuses roles without vehicles', async () => {
    const owner = await tok('owner')
    const foreignVehicle = await create('/vehicles', await otherOrgOwner(), { plate: 'OTH 5678', makeModel: 'Kia Rio' })
    const foreign = await create(TIRES, await otherOrgOwner(), {
      vehicleId: foreignVehicle._id,
      position: 'spare',
      brand: 'x',
      size: 'y',
      fittedOn: TODAY,
    })
    expect((await call('GET', `${TIRES}/${String(foreign._id)}`, owner)).statusCode).toBe(404)
    expect((await call('POST', READINGS, owner, { tireId: foreign._id, measuredOn: TODAY, depthTenthsMm: 40 })).statusCode).toBe(404)
    for (const role of ['parts', 'hr', 'supplier'] as RoleId[]) {
      expect((await call('GET', '/tires/status', await tok(role))).statusCode, role).toBe(403)
    }
  })
})

/* =========================================================== vehicle health */

describe('vehicle health — recorded signals, no score', () => {
  it('flags a vehicle from an urgent inspection finding on its latest inspected job card', async () => {
    const owner = await tok('owner')
    const vehicleId = vehicleIds[0]!
    const job = await create('/jobs', owner, {
      customerName: 'Health check',
      vehicleId,
      vehicleLabel: 'Health check car',
      service: 'inspection',
    })
    const finding = await call('POST', `/job-cards/${String(job._id)}/inspection-findings`, owner, {
      category: 'Brakes',
      item: 'Front pads',
      severity: 'urgent',
    })
    expect(finding.statusCode, finding.body).toBe(201)

    const report = await get<{
      counts: Json
      rows: Array<Json>
      scoreComputed: boolean
      workshopSignals: boolean
    }>('/vehicle-health', owner)
    expect(report.scoreComputed).toBe(false)
    expect(report.workshopSignals).toBe(true)
    const row = report.rows.find((r) => r.vehicleId === vehicleId) as Json
    expect(row.flagged).toBe(true)
    const inspection = row.latestInspection as { jobCardCode: string; counts: Record<string, number> }
    expect(inspection.jobCardCode).toBe(job.id)
    expect(inspection.counts.urgent).toBe(1)
    expect((row.jobs as Json).total).toBeGreaterThanOrEqual(1)
    expect(report.counts.withUrgentFindings as number).toBeGreaterThanOrEqual(1)
    expect(report.rows[0]?.flagged).toBe(true)
  })

  it('attributes DTCs only through a device recorded against the vehicle, excluding mock and cleared readings', async () => {
    const owner = await tok('owner')
    const target = 5
    const devicePlate = plates[target]!.toLowerCase().replace(/\s/g, '')
    const deviceId = ulid()
    await asPlatform(async (tx) => {
      await tx.execute(sql`
        insert into obd_devices (id, org_id, code, plate, status, dtc_count)
        values (${deviceId}, ${SEED.orgId}, 'OBD-T01', ${devicePlate}, 'live', 2)
      `)
      for (const [code, cleared, mock] of [
        ['P0301', false, false],
        ['P0420', false, true],
        ['P0171', true, false],
      ] as const) {
        await tx.execute(sql`
          insert into obd_dtc_readings (id, org_id, device_id, device_code, dtc_code, source, cleared, mock)
          values (${ulid()}, ${SEED.orgId}, ${deviceId}, 'OBD-T01', ${code}, 'manual', ${cleared}, ${mock})
        `)
      }
    })
    const report = await get<{ rows: Array<Json>; counts: Json }>('/vehicle-health', owner)
    const row = report.rows.find((r) => r.vehicleId === vehicleIds[target]) as Json
    expect(row.dtc).toEqual({ devices: 1, activeCodes: ['P0301'] })
    expect(row.flagged).toBe(true)
    /* vehicleIds[5] carries a tire under the legal minimum only if one was
     * recorded there; the tire test removed the worn one, so tires are ok. */
    expect((row.tires as Json | null)?.belowLegal ?? 0).toBe(0)
  })

  it('is for staff holding vehicles, and isolated per organization', async () => {
    for (const role of ['parts', 'hr', 'procurement', 'supplier'] as RoleId[]) {
      expect((await call('GET', '/vehicle-health', await tok(role))).statusCode, role).toBe(403)
    }
    expect((await call('GET', '/vehicle-health', await tok('customer', { customerId }))).statusCode).toBe(403)
    const other = await get<{ rows: Json[] }>('/vehicle-health', await otherOrgOwner())
    expect(other.rows.some((r) => vehicleIds.includes(String(r.vehicleId)))).toBe(false)
  })
})

/* =============================================================== VIN lookup */

describe('VIN lookup', () => {
  it("finds the organization's own vehicle by VIN, whatever the spacing, and nobody else's", async () => {
    const owner = await tok('owner')
    const vin = '1M8GDM9AXKP042788'
    const res = await patch('/vehicles', vehicleIds[6] ?? vehicleIds[1], owner, { vin })
    expect(res.statusCode, res.body).toBe(200)
    const hit = await get<{ normalized: string; matches: Json[] }>('/vehicle-lookup/vin?vin=1m8gdm9a%20xkp-042788', owner)
    expect(hit.normalized).toBe(vin)
    expect(hit.matches).toHaveLength(1)
    const miss = await get<{ matches: Json[] }>(`/vehicle-lookup/vin?vin=${vin}`, await otherOrgOwner())
    expect(miss.matches).toHaveLength(0)
    expect((await call('GET', '/vehicle-lookup/vin?vin=', owner)).statusCode).toBe(400)
    expect((await call('GET', '/vehicle-lookup/vin?vin=ABC%24', owner)).statusCode).toBe(400)
    expect((await call('GET', `/vehicle-lookup/vin?vin=${vin}`, await tok('parts'))).statusCode).toBe(403)
  })
})
