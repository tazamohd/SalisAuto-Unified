/** The staff vehicle list (BOARD-013): `GET /vehicle-register` and its figures,
 *  on the real database.
 *
 *  Rows are inserted directly, because what is pinned is how the list reads job
 *  cards, holds, reminders, bookings and papers that other features write.
 *  Figures are deltas against a read taken first. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { VehicleRegisterFigures, VehicleRegisterPage, VehicleRegisterRow } from '@salis/contract'
import { SEED, startHarness, type Harness } from './harness'
import { asPlatform, requester, technicianAssignedTo } from './workshop-ops-b-helpers'

let harness: Harness
let http: ReturnType<typeof requester>
let manager: string
let before: VehicleRegisterFigures
let foreignPlate: string
let seq = 0

const DAY = 86_400_000
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString()
const day = (ahead: number) => ago(-ahead).slice(0, 10)

async function customer(type: string) {
  const id = ulid()
  seq += 1
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into customers (id, org_id, branch_id, name, phone, type)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`Vreg ${seq}`}, ${`+96650222${1000 + seq}`}, ${type})`),
  )
  return id
}

async function car(plate: string, opts: { customerId?: string; km?: number; status?: string; vin?: string; orgId?: string } = {}) {
  const id = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, customer_id, plate, make_model, mileage_km, status, vin)
      values (${id}, ${opts.orgId ?? SEED.orgId}, ${opts.orgId ? null : SEED.mainBranchId}, ${opts.customerId ?? null}, ${plate},
              ${`Vreg model ${plate}`}, ${opts.km ?? 0}, ${opts.status ?? 'active'}, ${opts.vin ?? null})`),
  )
  return id
}

async function job(vehicleId: string, status: string, daysAgo: number, bayId: string | null = null) {
  const id = ulid()
  seq += 1
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, vehicle_id, customer_name, vehicle_label, service, status, bay_id, created_at)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`JC-VR-${seq}`}, ${vehicleId}, 'Vreg', 'Vreg car', 'Oil change',
              ${status}, ${bayId}, ${ago(daysAgo)}::timestamptz)`),
  )
  return id
}

const hold = (jobId: string, released: boolean) =>
  asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into job_holds (id, org_id, branch_id, job_card_id, reason, raised_at, released_at)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${jobId}, 'parts', ${ago(1)}::timestamptz, ${released ? ago(0) : null}::timestamptz)`),
  )

const reminder = (vehicleId: string, status: string, due: { km?: number; date?: string }) =>
  asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into service_reminders (id, org_id, branch_id, vehicle_id, service_type, due_km, due_date, created_from, status)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${vehicleId}, 'Oil change', ${due.km ?? null}, ${due.date ?? null}::date, 'manual', ${status})`),
  )

const paper = (vehicleId: string, kind: string, expires: string, superseded = false) =>
  asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into vehicle_documents (id, org_id, branch_id, vehicle_id, kind, expiry_date, deleted_at)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${vehicleId}, ${kind}, ${expires}::date, ${superseded ? ago(0) : null}::timestamptz)`),
  )

const booking = (plate: string, vehicleId: string | null, minute: number, status: string) =>
  asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into appointments (id, org_id, branch_id, scheduled_date, time_label, start_minute, duration_mins, customer_name,
                                vehicle_id, vehicle_label, plate, service_label, bay, status)
      select ${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, (now() at time zone coalesce(s.timezone, 'Asia/Riyadh'))::date, 'x', ${minute}, 30, 'Vreg',
             ${vehicleId}, 'Vreg car', ${plate}, 'Oil change', ${`Vreg bay ${minute}`}, ${status}
        from organizations o left join org_settings s on s.org_id = o.id where o.id = ${SEED.orgId}`),
  )

async function list(bearer: string, query: string): Promise<VehicleRegisterPage> {
  const response = await http.get(`/vehicle-register?${query}`, bearer)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as VehicleRegisterPage
}
async function figures(bearer: string): Promise<VehicleRegisterFigures> {
  const response = await http.get('/vehicle-register/figures', bearer)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as VehicleRegisterFigures
}
const only = async (bearer: string, plate: string): Promise<VehicleRegisterRow> => {
  const { rows } = await list(bearer, `q=${encodeURIComponent(plate)}`)
  expect(rows.map((row) => row.plate)).toEqual([plate])
  return rows[0]!
}
const platesIn = async (view: string) =>
  (await list(manager, `view=${view}&q=Vreg%20model&pageSize=100`)).rows.map((row) => row.plate).sort()

beforeAll(async () => {
  harness = await startHarness()
  http = requester(harness.app)
  manager = await harness.token('manager')
  before = await figures(manager)

  const person = await customer('individual')
  const company = await customer('fleet')
  const bay = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`insert into service_bays (id, org_id, branch_id, code, name) values (${bay}, ${SEED.orgId}, ${SEED.mainBranchId}, 'VREG', 'Vreg bay')`),
  )

  const inBay = await car('VRA 1001', { customerId: person, km: 50_000, vin: '1HGCM82633A004352' })
  await job(inBay, 'delivered', 200)
  await job(inBay, 'in_progress', 2, bay)
  await reminder(inBay, 'pending', { km: 80_000 })
  await reminder(inBay, 'pending', { km: 50_600 })
  await paper(inBay, 'insurance', day(20))
  await paper(inBay, 'periodic_inspection', day(5))
  await paper(inBay, 'registration', day(-3), true)

  const held = await car('VRB 1002', { customerId: company })
  await hold(await job(held, 'pending', 1), false)
  await hold(await job(held, 'delivered', 40), true)

  const overdue = await car('VRC 1003', { customerId: company, km: 90_000 })
  await job(overdue, 'delivered', 120)
  await job(overdue, 'cancelled', 3)
  await hold(await job(overdue, 'delivered', 130), false)
  await reminder(overdue, 'pending', { date: day(200) })
  await reminder(overdue, 'pending', { km: 85_000 })
  await paper(overdue, 'registration', day(-40))

  await job(await car('VRD 1004', { status: 'inactive' }), 'cancelled', 5)
  await booking('vrd-1004', null, 900, 'confirmed')
  await booking('VRD 1004', null, 540, 'cancelled')

  const fine = await car('VRE 1005', { customerId: person })
  await reminder(fine, 'done', { km: 1 })
  await reminder(fine, 'pending', { km: 40_000, date: day(300) })
  await paper(fine, 'insurance', day(90))

  foreignPlate = 'VRF 1006'
  await car(foreignPlate, { orgId: SEED.otherOrgId })
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('what the list says about a vehicle', () => {
  it('says it is in the shop and dates the last visit by the newest job card', async () => {
    const { facts } = await only(manager, 'VRA 1001')
    expect(facts).toMatchObject({ inShop: true, waitingForParts: false, fleet: false })
    expect(Date.now() - Date.parse(facts.lastVisitAt!)).toBeLessThan(3 * DAY)
    expect((await only(manager, 'VRE 1005')).facts).toMatchObject({ inShop: false, lastVisitAt: null })
  })

  it('does not take a cancelled job for a visit', async () => {
    const { lastVisitAt } = (await only(manager, 'VRC 1003')).facts
    expect(Date.now() - Date.parse(lastVisitAt!)).toBeGreaterThan(119 * DAY)
    expect((await only(manager, 'VRD 1004')).facts.lastVisitAt).toBeNull()
  })

  it('marks one waiting for parts only while an open card is held for them', async () => {
    expect((await only(manager, 'VRB 1002')).facts).toMatchObject({ inShop: true, waitingForParts: true, fleet: true })
    expect((await only(manager, 'VRC 1003')).facts).toMatchObject({ inShop: false, waitingForParts: false })
  })

  it('names the reminder that matters: due, then near, then ahead', async () => {
    expect((await only(manager, 'VRC 1003')).facts.nextService).toMatchObject({ dueKm: 85_000, state: 'due' })
    expect((await only(manager, 'VRA 1001')).facts.nextService).toMatchObject({ dueKm: 50_600, state: 'near' })
    expect((await only(manager, 'VRE 1005')).facts.nextService).toMatchObject({ dueKm: 40_000, dueDate: day(300), state: 'later' })
    expect((await only(manager, 'VRD 1004')).facts.nextService).toBeNull()
  })

  it('names the paper that ends first, and says when it already has', async () => {
    expect((await only(manager, 'VRA 1001')).facts.paper).toEqual({ kind: 'periodic_inspection', expiryDate: day(5), expired: false })
    expect((await only(manager, 'VRC 1003')).facts.paper).toMatchObject({ kind: 'registration', expired: true })
    expect((await only(manager, 'VRE 1005')).facts.paper).toBeNull()
  })

  it('finds today’s open booking by the plate, however it was typed', async () => {
    expect((await only(manager, 'VRD 1004')).facts.bookedTodayMinute).toBe(900)
    expect((await only(manager, 'VRE 1005')).facts.bookedTodayMinute).toBeNull()
  })
})

describe('the views and the search', () => {
  it('narrows over every row', async () => {
    expect(await platesIn('shop')).toEqual(['VRA 1001', 'VRB 1002'])
    expect(await platesIn('due')).toEqual(['VRC 1003'])
    expect(await platesIn('papers')).toEqual(['VRA 1001', 'VRC 1003'])
    expect(await platesIn('fleet')).toEqual(['VRB 1002', 'VRC 1003'])
    expect(await platesIn('inactive')).toEqual(['VRD 1004'])
    expect(await platesIn('ownerless')).toEqual(['VRD 1004'])
  })

  it.each(['VRA-1001', 'vra 1001', 'VRA ١٠٠١'])('finds a plate typed as %s', async (q) => {
    const { rows } = await list(manager, `q=${encodeURIComponent(q)}`)
    expect(rows.map((row) => row.plate)).toEqual(['VRA 1001'])
  })

  it('finds a plate typed without its space, and a VIN', async () => {
    expect((await list(manager, 'q=vra1001')).rows.map((row) => row.plate)).toEqual(['VRA 1001'])
    expect((await list(manager, 'q=1HGCM82633A004352')).rows.map((row) => row.plate)).toEqual(['VRA 1001'])
    expect((await list(manager, 'q=%25%25%25')).rows).toEqual([])
  })

  it('pages', async () => {
    const page = await list(manager, 'q=Vreg%20model&pageSize=2&page=3')
    expect(page.rows).toHaveLength(1)
    expect(page.page).toMatchObject({ page: 3, total: 5, totalPages: 3 })
  })

  it('refuses a view or a parameter it does not know', async () => {
    expect((await http.get('/vehicle-register?view=sold', manager)).statusCode).toBe(400)
    expect((await http.get('/vehicle-register?sort=plate', manager)).statusCode).toBe(400)
  })
})

describe('the figures', () => {
  it('counts each vehicle once, and splits the shop by who stands in a bay', async () => {
    const after = await figures(manager)
    const delta = Object.fromEntries(
      Object.entries(after).map(([key, value]) => [key, Number(value) - Number(before[key as keyof VehicleRegisterFigures])]),
    )
    expect(delta).toEqual({
      vehicles: 5, inactive: 1, fleet: 2, individuals: 3, inShop: 2, inBay: 1, serviceDue: 1, papersExpiring: 2, ownerless: 1,
    })
  })
})

describe('who may read what', () => {
  it('says nothing of the shop, the owner or bookings to a technician, and refuses the views built on them', async () => {
    const { _id: vehicleId } = await only(manager, 'VRA 1001')
    const technician = await technicianAssignedTo(harness, { vehicleId })
    expect((await only(technician, 'VRA 1001')).facts).toMatchObject({
      fleet: null, inShop: null, waitingForParts: null, lastVisitAt: null, bookedTodayMinute: null,
    })
    expect(await figures(technician)).toMatchObject({ fleet: null, individuals: null, ownerless: null, inShop: null, inBay: null })
    expect((await http.get('/vehicle-register?view=shop', technician)).statusCode).toBe(403)
    expect((await http.get('/vehicle-register?view=fleet', technician)).statusCode).toBe(403)
    expect((await http.get('/vehicle-register?view=ownerless', technician)).statusCode).toBe(403)
  })

  it('is refused to a customer and to a visitor', async () => {
    const customerToken = await harness.token('customer')
    for (const path of ['/vehicle-register', '/vehicle-register/figures']) {
      expect((await http.get(path, customerToken)).statusCode).toBe(403)
      expect((await harness.app.inject({ url: `/api/v1${path}` })).statusCode).toBe(401)
    }
  })

  it('never lists another organization’s vehicle', async () => {
    expect((await list(await harness.token('owner'), `q=${encodeURIComponent(foreignPlate)}`)).rows).toEqual([])
  })
})
