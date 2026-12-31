/** The staff page of one fleet (`drizzle/0230`, BOARD-057).
 *
 *  The fleet has a manager and a driver at the main branch, and a second
 *  manager with a car and an unpaid invoice at another branch, so every test
 *  below can tell "this branch" from "the whole fleet".
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { fleetStatementMessage, type FleetAccount } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import {
  auditLog, branches, customerNotifications, customers, estimates, fleets, invoices, jobCards, jobHolds, portalContactPrefs, serviceReminders, users, vehicles,
} from '../src/db/schema'
import { startHarness, SEED, type Harness } from './harness'

const id = {
  fleet: ulid(), other: ulid(), neighbour: ulid(), second: ulid(),
  waleed: ulid(), driver: ulid(), jeddah: ulid(), loner: ulid(), rival: ulid(), foreign: ulid(),
  waleedCar: ulid(), driverCar: ulid(), dueCar: ulid(), jeddahCar: ulid(),
  waleedJob: ulid(), driverJob: ulid(), jeddahJob: ulid(),
}

let harness: Harness
let admin: DbHandle
const plane = <T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> => withAuthPlane(admin.db, fn)

async function call(method: 'GET' | 'PUT' | 'POST' | 'DELETE' | 'PATCH', url: string, token: string, payload?: unknown) {
  return harness.app.inject({
    method, url: `/api/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload === undefined ? {} : { payload: payload as object }),
  })
}
const accountAs = async (role: Parameters<Harness['token']>[0], fleet = id.fleet): Promise<FleetAccount> => {
  const res = await call('GET', `/fleets/${fleet}/account`, await harness.token(role))
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as FleetAccount
}
const auditOf = (entity: string, entityId: string) =>
  plane((tx) => tx.select().from(auditLog).where(and(eq(auditLog.entity, entity), eq(auditLog.entityId, entityId))).orderBy(auditLog.ts))

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  await plane(async (tx) => {
    await tx.insert(branches).values({ id: id.second, orgId: SEED.orgId, name: 'Jeddah branch', city: 'Jeddah' } as never)
    await tx.insert(fleets).values([
      { id: id.fleet, orgId: SEED.orgId, name: 'Elite Cars', monthlyBudgetHalalas: 3_000_000, autoApprovalLimitHalalas: 150_000 },
      { id: id.other, orgId: SEED.orgId, name: 'Rival Cars' },
      { id: id.neighbour, orgId: SEED.otherOrgId, name: 'Neighbour Cars' },
    ] as never)
    let n = 10_000_000 + Math.floor(Math.random() * 80_000_000)
    const person = (cid: string, name: string, fleetId: string | null, manager: boolean, branchId: string, orgId: string = SEED.orgId) =>
      ({ id: cid, orgId, branchId, name, phone: `+9665${n++}`, type: 'fleet', fleetId, fleetPortalManager: manager })
    await tx.insert(customers).values([
      person(id.waleed, 'Waleed', id.fleet, true, SEED.mainBranchId),
      person(id.driver, 'Driver Salem', id.fleet, false, SEED.mainBranchId),
      person(id.jeddah, 'Jeddah Manager', id.fleet, true, id.second),
      person(id.loner, 'Not On A Fleet', null, false, SEED.mainBranchId),
      person(id.rival, 'Rival Manager', id.other, true, SEED.mainBranchId),
      person(id.foreign, 'Foreigner', null, false, SEED.otherBranchId, SEED.otherOrgId),
    ] as never)
    const waleedUser = ulid()
    await tx.insert(users).values({
      id: waleedUser, orgId: SEED.orgId, branchId: SEED.mainBranchId, email: `${waleedUser.toLowerCase()}@fleet.test`, name: 'Waleed', role: 'customer', customerId: id.waleed,
    } as never)
    await tx.insert(portalContactPrefs).values({ id: ulid(), orgId: SEED.orgId, userId: waleedUser, preferredLanguage: 'en' } as never)

    const car = (vid: string, customerId: string, plate: string, branchId: string) =>
      ({ id: vid, orgId: SEED.orgId, branchId, customerId, plate, makeModel: 'Toyota Camry', vehicleYear: 2023, mileageKm: 40_000, ownerName: 'x' })
    await tx.insert(vehicles).values([
      car(id.waleedCar, id.waleed, 'FAA 1001', SEED.mainBranchId),
      car(id.driverCar, id.driver, 'FAA 1002', SEED.mainBranchId),
      car(id.dueCar, id.driver, 'FAA 1003', SEED.mainBranchId),
      car(id.jeddahCar, id.jeddah, 'FAA 1004', id.second),
    ] as never)
    await tx.insert(serviceReminders).values({
      id: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, vehicleId: id.dueCar, serviceType: 'Oil change', dueKm: 39_000, status: 'pending',
    } as never)
    const job = (jid: string, customerId: string, vehicleId: string, code: string, stage: string, branchId: string) =>
      ({ id: jid, orgId: SEED.orgId, branchId, code, customerId, customerName: 'x', vehicleId, vehicleLabel: 'Camry', service: 'repair', status: 'in_progress', stage })
    await tx.insert(jobCards).values([
      job(id.waleedJob, id.waleed, id.waleedCar, 'FAC-1', 'repair', SEED.mainBranchId),
      job(id.driverJob, id.driver, id.driverCar, 'FAC-2', 'estimate', SEED.mainBranchId),
      job(id.jeddahJob, id.jeddah, id.jeddahCar, 'FAC-3', 'repair', id.second),
    ] as never)
    await tx.insert(jobHolds).values({ id: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, jobCardId: id.waleedJob, reason: 'parts' } as never)
    const estimate = (code: string, customerId: string, jobCardId: string, branchId: string, total: number, over: object) =>
      ({ id: ulid(), orgId: SEED.orgId, branchId, code, customerId, customerName: 'x', vehicleLabel: 'Camry', jobCardId, subtotalHalalas: total, totalHalalas: total, ...over })
    await tx.insert(estimates).values([
      estimate('FAC-E1', id.driver, id.driverJob, SEED.mainBranchId, 345_000, { status: 'sent' }),
      estimate('FAC-E2', id.jeddah, id.jeddahJob, id.second, 600_000, { status: 'approved', approvedAt: new Date() }),
    ] as never)
    const invoice = (code: string, customerId: string, branchId: string, total: number, paid: number, dueDate: string, status = 'unpaid') =>
      ({ id: ulid(), orgId: SEED.orgId, branchId, code, customerId, customerName: 'x', dueDate, issuedAt: new Date(), status, subtotalHalalas: total, totalHalalas: total, paidHalalas: paid })
    await tx.insert(invoices).values([
      invoice('FAC-I1', id.waleed, SEED.mainBranchId, 100_000, 20_000, '2099-01-01'),
      invoice('FAC-I2', id.jeddah, id.second, 50_000, 0, '2020-01-01'),
      invoice('FAC-I3', id.driver, SEED.mainBranchId, 900_000, 0, '2020-01-01', 'draft'),
    ] as never)
  })
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

describe('GET /fleets/:id/account', () => {
  it('puts the cars that need something first and says where each stands', async () => {
    const { vehicles: cars } = await accountAs('owner')
    expect(cars!.rows.map((v) => [v.plate, v.state, v.serviceDue])).toEqual([
      ['FAA 1002', 'awaiting_approval', false],
      ['FAA 1001', 'waiting_parts', false],
      ['FAA 1004', 'repair', false],
      ['FAA 1003', null, true],
    ])
    expect(cars).toMatchObject({ total: 4, inShop: 3, awaitingFleet: 1 })
    expect(cars!.cities).toContainEqual({ city: 'Jeddah', vehicles: 1 })
  })

  it('counts what is owed and spent over the whole fleet, a draft left out', async () => {
    const body = await accountAs('owner')
    expect(body.statement).toMatchObject({ totalHalalas: 130_000, overdueHalalas: 50_000, invoices: 2, creditUsedBps: null, sentAt: null })
    expect(body.statement!.overdueDays).toBeGreaterThan(365)
    expect(body.budget).toMatchObject({ monthlyBudgetHalalas: 3_000_000, spentHalalas: 600_000, committedHalalas: 600_000 })
    expect(body.branchOnly).toBe(false)
    expect(body.managersElsewhere).toBe(0)
  })

  it('shows a branch its own customers and cars, says so, and keeps the fleet’s one balance', async () => {
    const body = await accountAs('advisor')
    expect(body.branchOnly).toBe(true)
    expect(body.members.map((m) => m.name)).toEqual(['Waleed', 'Driver Salem'])
    expect(body.managersElsewhere).toBe(1)
    expect(body.vehicles!.rows.map((v) => v.plate)).not.toContain('FAA 1004')
    expect(body.vehicles!.total).toBe(3)
    expect(body.statement!.totalHalalas).toBe(130_000)
  })

  it('says who can sign in and in which language', async () => {
    const { members } = await accountAs('owner')
    expect(members.find((m) => m.customerId === id.waleed)).toMatchObject({ manager: true, hasLogin: true, language: 'en' })
    expect(members.find((m) => m.customerId === id.driver)).toMatchObject({ manager: false, hasLogin: false, language: null })
  })

  it('withholds from a technician what the role may not read', async () => {
    const body = await accountAs('technician')
    expect(body.statement).toBeNull()
    expect(body.budget).toBeNull()
    expect(body.vehicles?.inShop ?? null).toBeNull()
    expect(body.members.every((m) => m.phone === null)).toBe(true)
  })

  it('refuses a customer, and answers another tenant’s fleet with 404', async () => {
    expect((await call('GET', `/fleets/${id.fleet}/account`, await harness.token('customer'))).statusCode).toBe(403)
    const owner = await harness.token('owner')
    for (const [method, path, body] of [
      ['GET', 'account', undefined],
      ['PUT', 'terms', { labourRateHalalas: 1, partsDiscountBps: null, paymentDays: null, creditLimitHalalas: null }],
      ['POST', 'customers', { customerId: id.loner }],
      ['DELETE', `customers/${id.waleed}`, undefined],
      ['POST', 'statement', {}],
    ] as const) {
      expect((await call(method, `/fleets/${id.neighbour}/${path}`, owner, body)).statusCode, path).toBe(404)
    }
  })
})

describe('the agreed terms', () => {
  const terms = { labourRateHalalas: 13_500, partsDiscountBps: 800, paymentDays: 30, creditLimitHalalas: 1_000_000 }

  it('are saved, audited, and measure the credit used', async () => {
    const res = await call('PUT', `/fleets/${id.fleet}/terms`, await harness.token('advisor'), terms)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as FleetAccount
    expect(body.terms).toEqual(terms)
    expect(body.statement!.creditUsedBps).toBe(1_300)
    const [row] = await auditOf('fleet', id.fleet)
    expect(row).toMatchObject({ action: 'update', after: terms })
  })

  it('refuse a part-halala, a discount over 100% and a term over a year', async () => {
    const owner = await harness.token('owner')
    for (const bad of [{ labourRateHalalas: 1.5 }, { creditLimitHalalas: -1 }, { partsDiscountBps: 10_001 }, { paymentDays: 366 }, { surprise: 1 }]) {
      expect((await call('PUT', `/fleets/${id.fleet}/terms`, owner, { ...terms, ...bad })).statusCode, JSON.stringify(bad)).toBe(400)
    }
    await expect(plane((tx) => tx.execute(sql`update fleets set parts_discount_bps = 10001 where id = ${id.fleet}`))).rejects.toThrow()
  })

  it('need the customers edit grant', async () => {
    expect((await call('PUT', `/fleets/${id.fleet}/terms`, await harness.token('accountant'), terms)).statusCode).toBe(403)
  })
})

describe('who belongs to the fleet', () => {
  it('adds a customer once, and never one of another fleet or tenant', async () => {
    const advisor = await harness.token('advisor')
    for (let i = 0; i < 2; i++) {
      const res = await call('POST', `/fleets/${id.fleet}/customers`, advisor, { customerId: id.loner })
      expect(res.statusCode, res.body).toBe(200)
      expect((res.json() as FleetAccount).members.find((m) => m.customerId === id.loner)).toMatchObject({ manager: false })
    }
    expect(await auditOf('customer', id.loner)).toHaveLength(1)
    expect((await call('POST', `/fleets/${id.fleet}/customers`, advisor, { customerId: id.rival })).statusCode).toBe(409)
    expect((await call('POST', `/fleets/${id.fleet}/customers`, advisor, { customerId: id.foreign })).statusCode).toBe(404)
    expect((await call('POST', `/fleets/${id.fleet}/customers`, advisor, { customerId: id.jeddah })).statusCode).toBe(404)
  })

  it('takes one off and ends their fleet portal access', async () => {
    const owner = await harness.token('owner')
    await call('PUT', `/fleets/${id.fleet}/portal-settings`, owner, {
      monthlyBudgetHalalas: 3_000_000, autoApprovalLimitHalalas: 150_000, managerCustomerIds: [id.waleed, id.jeddah, id.loner],
    })
    const res = await call('DELETE', `/fleets/${id.fleet}/customers/${id.loner}`, owner)
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as FleetAccount).members.map((m) => m.customerId)).not.toContain(id.loner)
    const [row] = await plane((tx) => tx.select().from(customers).where(eq(customers.id, id.loner)))
    expect(row).toMatchObject({ fleetId: null, fleetPortalManager: false })
    expect((await call('DELETE', `/fleets/${id.fleet}/customers/${id.loner}`, owner)).statusCode).toBe(404)
    expect((await call('DELETE', `/fleets/${id.fleet}/customers/${id.rival}`, owner)).statusCode).toBe(404)
  })

  it('does not let a manager take the role to another fleet through the customer record', async () => {
    const owner = await harness.token('owner')
    const res = await call('PATCH', `/customers/${id.rival}`, owner, { fleetId: id.fleet })
    expect(res.statusCode, res.body).toBe(200)
    const [row] = await plane((tx) => tx.select().from(customers).where(eq(customers.id, id.rival)))
    expect(row).toMatchObject({ fleetId: id.fleet, fleetPortalManager: false })
    await call('DELETE', `/fleets/${id.fleet}/customers/${id.rival}`, owner)
  })

  it('keeps the managers of another branch when a branch saves its own', async () => {
    const res = await call('PUT', `/fleets/${id.fleet}/portal-settings`, await harness.token('manager'), {
      monthlyBudgetHalalas: 3_000_000, autoApprovalLimitHalalas: 150_000, managerCustomerIds: [id.waleed],
    })
    expect(res.statusCode, res.body).toBe(200)
    expect((await accountAs('owner')).members.filter((m) => m.manager).map((m) => m.name).sort()).toEqual(['Jeddah Manager', 'Waleed'])
  })
})

describe('sending the statement', () => {
  it('reaches each manager who can sign in, in their language, once an hour', async () => {
    const owner = await harness.token('owner')
    const first = await Promise.all([1, 2].map(() => call('POST', `/fleets/${id.fleet}/statement`, owner, {})))
    expect(first.map((r) => r.statusCode).sort()).toEqual([200, 409])
    expect(first.find((r) => r.statusCode === 200)!.json()).toMatchObject({ managers: 1 })
    const notices = await plane((tx) => tx.select().from(customerNotifications).where(eq(customerNotifications.customerId, id.waleed)))
    expect(notices).toHaveLength(1)
    expect(notices[0]).toMatchObject({ category: 'invoice', link: '/fleet-portal', title: 'Your fleet’s statement' })
    expect(notices[0]!.body).toContain('Elite Cars owes 1,300 SAR')
    expect(await plane((tx) => tx.select().from(customerNotifications).where(eq(customerNotifications.customerId, id.driver)))).toHaveLength(0)
    expect((await accountAs('owner')).statement!.sentAt).not.toBeNull()
  })

  it('is refused when nothing is owed, and to a role that cannot read invoices or edit customers', async () => {
    expect((await call('POST', `/fleets/${id.other}/statement`, await harness.token('owner'), {})).statusCode).toBe(422)
    expect((await call('POST', `/fleets/${id.fleet}/statement`, await harness.token('technician'), {})).statusCode).toBe(403)
    expect((await call('POST', `/fleets/${id.fleet}/statement`, await harness.token('accountant'), {})).statusCode).toBe(403)
  })

  it('is refused when no manager can sign in', async () => {
    await plane((tx) => tx.insert(invoices).values({
      id: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, code: 'FAC-I9', customerId: id.rival, customerName: 'x', dueDate: '2099-01-01',
      issuedAt: new Date(), status: 'unpaid', subtotalHalalas: 5_000, totalHalalas: 5_000,
    } as never))
    const owner = await harness.token('owner')
    await call('POST', `/fleets/${id.other}/customers`, owner, { customerId: id.rival })
    await call('PUT', `/fleets/${id.other}/portal-settings`, owner, { monthlyBudgetHalalas: null, autoApprovalLimitHalalas: null, managerCustomerIds: [id.rival] })
    const res = await call('POST', `/fleets/${id.other}/statement`, owner, {})
    expect(res.statusCode, res.body).toBe(422)
    expect(res.body).toContain('can sign in')
  })
})

it('writes the statement in Arabic with what is late', () => {
  const input = { fleetName: 'النخبة', totalHalalas: 1_842_000, overdueHalalas: 500_000, overdueDays: 8, invoices: 3 }
  expect(fleetStatementMessage('ar', input).body).toContain('18,420 SAR')
  expect(fleetStatementMessage('ar', input).body).toContain('متأخر 8')
  expect(fleetStatementMessage('ar', { ...input, overdueHalalas: 0, overdueDays: 0 }).body).not.toContain('متأخر')
})
