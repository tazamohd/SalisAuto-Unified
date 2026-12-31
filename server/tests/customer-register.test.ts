/** The staff customer list (BOARD-011): `GET /customer-register` and
 *  `/customer-register/figures`, on the real database. And the profile of one
 *  customer (BOARD-012), `GET /customer-register/:id`.
 *
 *  Rows are inserted directly, because what is pinned is how the list reads
 *  invoices, job cards, reminders and points that other features write.
 *  Figures are deltas against a read taken first. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { CustomerProfile, CustomerRegisterFigures, CustomerRegisterPage, CustomerRegisterRow } from '@salis/contract'
import { SEED, startHarness, type Harness } from './harness'
import { asPlatform, requester, technicianAssignedTo } from './workshop-ops-b-helpers'

let harness: Harness
let http: ReturnType<typeof requester>
let manager: string
let before: CustomerRegisterFigures
let seq = 0

const DAY = 86_400_000
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString()

async function customer(name: string, opts: { type?: string; orgId?: string; addedDaysAgo?: number } = {}) {
  const id = ulid()
  seq += 1
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into customers (id, org_id, branch_id, name, phone, type, created_at)
      values (${id}, ${opts.orgId ?? SEED.orgId}, ${opts.orgId ? null : SEED.mainBranchId}, ${name},
              ${`+96650111${String(1000 + seq)}`}, ${opts.type ?? 'individual'}, ${ago(opts.addedDaysAgo ?? 0)}::timestamptz)`),
  )
  return id
}

async function car(customerId: string, plate: string, makeModel: string, opts: { deleted?: boolean; km?: number; order?: number } = {}) {
  const id = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, customer_id, plate, make_model, mileage_km, created_at, deleted_at)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${customerId}, ${plate}, ${makeModel}, ${opts.km ?? 0},
              ${ago(10 - (opts.order ?? 0))}::timestamptz, ${opts.deleted ? ago(0) : null}::timestamptz)`),
  )
  return id
}

async function job(customerId: string, status: string, daysAgo: number) {
  seq += 1
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_label, service, status, created_at)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`JC-REG-${seq}`}, ${customerId}, 'Register', 'Register car', 'Oil change',
              ${status}, ${ago(daysAgo)}::timestamptz)`),
  )
}

async function invoice(customerId: string, status: string, money: { total: number; paid?: number; credit?: number }) {
  seq += 1
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into invoices (id, org_id, branch_id, code, customer_id, customer_name, status, due_date,
                            subtotal_halalas, tax_halalas, total_halalas, paid_halalas, credit_applied_halalas, credited_halalas)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`INV-REG-${seq}`}, ${customerId}, 'Register', ${status}, ${ago(-30).slice(0, 10)}::date,
              ${money.total}, 0, ${money.total}, ${money.paid ?? 0}, ${money.credit ?? 0}, ${money.credit ?? 0})`),
  )
}

async function reminder(vehicleId: string, status: string, due: { km?: number; date?: string }) {
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into service_reminders (id, org_id, branch_id, vehicle_id, service_type, due_km, due_date, created_from, status)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${vehicleId}, 'Oil change', ${due.km ?? null}, ${due.date ?? null}::date, 'manual', ${status})`),
  )
}

async function list(bearer: string, query: string): Promise<CustomerRegisterPage> {
  const response = await http.get(`/customer-register?${query}`, bearer)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as CustomerRegisterPage
}

async function figures(bearer: string): Promise<CustomerRegisterFigures> {
  const response = await http.get('/customer-register/figures', bearer)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as CustomerRegisterFigures
}

const only = async (bearer: string, q: string): Promise<CustomerRegisterRow> => {
  const { rows } = await list(bearer, `q=${encodeURIComponent(q)}`)
  expect(rows.map((row) => row.name)).toEqual([q])
  return rows[0]!
}

beforeAll(async () => {
  harness = await startHarness()
  http = requester(harness.app)
  manager = await harness.token('manager')
  before = await figures(manager)

  const regular = await customer('Zz Regular', { addedDaysAgo: 400 })
  await car(regular, 'ZRA 4821', 'Toyota Camry', { order: 0 })
  await car(regular, 'ZRB 1190', 'Lexus ES', { order: 1 })
  await car(regular, 'ZRD 7777', 'Sold car', { deleted: true })
  await job(regular, 'delivered', 200)
  await job(regular, 'in_progress', 2)
  await invoice(regular, 'partial', { total: 100_000, paid: 30_000, credit: 10_000 })
  await invoice(regular, 'unpaid', { total: 5_000 })
  await invoice(regular, 'draft', { total: 900_000 })
  await invoice(regular, 'cancelled', { total: 800_000 })

  const gone = await customer('Zz Lapsed', { addedDaysAgo: 400 })
  const lapsedCar = await car(gone, 'ZLA 1420', 'Kia Sportage', { km: 90_000 })
  await job(gone, 'delivered', 120)
  /* Booked since, and called off: neither a visit nor activity. */
  await job(gone, 'cancelled', 3)
  await invoice(gone, 'paid', { total: 20_000, paid: 20_000 })
  /* Past its kilometres, though nothing has marked it due yet. */
  await reminder(lapsedCar, 'pending', { km: 85_000 })

  const later = await customer('Zz Later')
  const laterCar = await car(later, 'ZTA 9035', 'GMC Yukon', { km: 100 })
  await reminder(laterCar, 'pending', { km: 50_000, date: ago(-90).slice(0, 10) })
  await reminder(laterCar, 'done', { km: 50 })

  const company = await customer('Zz Company', { type: 'fleet' })
  await car(company, 'ZCA 1', 'Hilux 1')
  await car(company, 'ZCB 2', 'Hilux 2')
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('what the list says about a customer', () => {
  it('names the first vehicle and counts the live ones', async () => {
    const { facts } = await only(manager, 'Zz Regular')
    expect(facts.vehicleCount).toBe(2)
    expect(facts.firstVehicle).toEqual({ plate: 'ZRA 4821', makeModel: 'Toyota Camry' })
  })

  it('adds up what is owed on issued invoices only, net of payments and credit', async () => {
    expect((await only(manager, 'Zz Regular')).facts.balanceHalalas).toBe(65_000)
    expect((await only(manager, 'Zz Lapsed')).facts.balanceHalalas).toBe(0)
  })

  it('dates the last visit by the newest job card and says who is in the shop', async () => {
    const regular = (await only(manager, 'Zz Regular')).facts
    expect(regular.inShop).toBe(true)
    expect(Date.now() - Date.parse(regular.lastVisitAt!)).toBeLessThan(3 * DAY)
    const later = (await only(manager, 'Zz Later')).facts
    expect(later).toMatchObject({ inShop: false, lastVisitAt: null, visitsKnown: true })
    const lapsed = (await only(manager, 'Zz Lapsed')).facts
    expect(Date.now() - Date.parse(lapsed.lastVisitAt!)).toBeGreaterThan(119 * DAY)
  })

  it('marks a service due once its kilometres or its date is reached', async () => {
    expect((await only(manager, 'Zz Lapsed')).facts.serviceDue).toBe(true)
    expect((await only(manager, 'Zz Later')).facts.serviceDue).toBe(false)
  })
})

describe('the loyalty tier', () => {
  it('is the highest one their earned points reach, and only for a role that reads loyalty', async () => {
    const id = await customer('Zz Loyal')
    await asPlatform(harness, async (tx) => {
      await tx.execute(sql`delete from loyalty_tiers where org_id = ${SEED.orgId}`)
      await tx.execute(sql`
        insert into loyalty_tiers (id, org_id, name, min_lifetime_points)
        values (${ulid()}, ${SEED.orgId}, 'Silver', 100), (${ulid()}, ${SEED.orgId}, 'Gold', 500), (${ulid()}, ${SEED.orgId}, 'Black', 5000)`)
      const earn = ulid()
      await tx.execute(sql`
        insert into loyalty_entries (id, org_id, customer_id, kind, points, source)
        values (${earn}, ${SEED.orgId}, ${id}, 'earn', 6000, 'referral'), (${ulid()}, ${SEED.orgId}, ${id}, 'earn', 700, 'referral')`)
      await tx.execute(sql`
        insert into loyalty_entries (id, org_id, customer_id, kind, points, source, reverses_entry_id)
        values (${ulid()}, ${SEED.orgId}, ${id}, 'reversal', -6000, 'staff', ${earn})`)
    })
    try {
      expect((await only(manager, 'Zz Loyal')).facts.loyaltyTier).toBe('Gold')
      expect((await only(manager, 'Zz Regular')).facts.loyaltyTier).toBeNull()
      expect((await only(await harness.token('accountant'), 'Zz Loyal')).facts.loyaltyTier).toBeNull()
    } finally {
      await asPlatform(harness, (tx) => tx.execute(sql`update customers set deleted_at = now() where id = ${id}`))
    }
  })
})

describe('search and views', () => {
  it.each(['ZRB 1190', 'zrb1190', 'ZRB11', 'zrb-1190', 'ZRB ١١٩٠'])('finds the owner by the plate %s', async (q) => {
    const { rows } = await list(manager, `q=${encodeURIComponent(q)}`)
    expect(rows.map((row) => row.name)).toEqual(['Zz Regular'])
  })

  it('does not find an owner by a deleted vehicle', async () => {
    expect((await list(manager, 'q=ZRD7777')).rows).toEqual([])
  })

  it('reads % and _ as the characters typed', async () => {
    expect((await list(manager, `q=${encodeURIComponent('Zz_Regular')}`)).rows).toEqual([])
  })

  it('narrows to the customers who owe and to those with a service due', async () => {
    const owing = (await list(manager, 'view=balance&q=Zz&pageSize=100')).rows.map((row) => row.name)
    expect(owing).toEqual(['Zz Regular'])
    const due = (await list(manager, 'view=due&q=Zz&pageSize=100')).rows.map((row) => row.name)
    expect(due).toEqual(['Zz Lapsed'])
    const fleet = (await list(manager, 'view=fleet&q=Zz&pageSize=100')).rows.map((row) => row.name)
    expect(fleet).toEqual(['Zz Company'])
  })

  it('pages on the server and reports the whole total', async () => {
    const page = await list(manager, 'q=Zz&page=2&pageSize=3')
    expect(page.page).toMatchObject({ page: 2, pageSize: 3, total: 4, totalPages: 2 })
    expect(page.rows).toHaveLength(1)
  })

  it('refuses a view it does not know', async () => {
    expect((await http.get('/customer-register?view=vip', manager)).statusCode).toBe(400)
  })
})

describe('the figures', () => {
  it('count every customer in scope and agree with the views', async () => {
    const now = await figures(manager)
    expect(now.customers - before.customers).toBe(4)
    expect(now.corporate - before.corporate).toBe(1)
    expect(now.individuals - before.individuals).toBe(3)
    expect(now.addedThisMonth - before.addedThisMonth).toBe(2)
    expect(now.corporateVehicles! - before.corporateVehicles!).toBe(2)
    expect(now.activeCustomers! - before.activeCustomers!).toBe(1)
    expect(now.serviceDue! - before.serviceDue!).toBe(1)
    expect(now.withBalance! - before.withBalance!).toBe(1)
    expect((await list(manager, 'view=balance')).page.total).toBe(now.withBalance)
    expect((await list(manager, 'view=due')).page.total).toBe(now.serviceDue)
  })
})

describe('who may read what', () => {
  it('keeps money, contact details and other people’s visits from a technician', async () => {
    const { _id: customerId } = await only(manager, 'Zz Regular')
    /* The customer has two cars; the technician's job is on one. */
    const [car] = await asPlatform(harness, (tx) =>
      tx.execute(sql`select id from vehicles where customer_id = ${customerId} order by created_at, id limit 1`),
    )
    const technician = await technicianAssignedTo(harness, { customerId, vehicleId: String(car!.id) })
    const row = await only(technician, 'Zz Regular')
    expect(row.phone ?? null).toBeNull()
    expect(row.facts).toMatchObject({
      balanceHalalas: null,
      lastVisitAt: null,
      visitsKnown: false,
      inShop: null,
      loyaltyTier: null,
      vehicleCount: 1,
    })
    expect(await figures(technician)).toMatchObject({ activeCustomers: null, withBalance: null })
    expect((await http.get('/customer-register?view=balance', technician)).statusCode).toBe(403)
  })

  it('does not let a hidden mobile number be confirmed by searching for it', async () => {
    const { phone, _id: customerId } = await only(manager, 'Zz Regular')
    const q = encodeURIComponent(phone)
    expect((await list(manager, `q=${q}`)).rows).toHaveLength(1)
    const technician = await technicianAssignedTo(harness, { customerId })
    await only(technician, 'Zz Regular')
    expect((await list(technician, `q=${q}`)).rows).toEqual([])
  })

  it.each(['qc', 'parts', 'customer', 'supplier'] as const)('refuses %s', async (role) => {
    const bearer = await harness.token(role)
    expect((await http.get('/customer-register', bearer)).statusCode).toBe(403)
    expect((await http.get('/customer-register/figures', bearer)).statusCode).toBe(403)
  })

  it('never shows another organization’s customers', async () => {
    const other = await harness.token('manager', { orgId: SEED.otherOrgId, branchId: null })
    expect((await list(other, 'q=Zz')).rows).toEqual([])
    expect((await list(other, 'q=ZRA4821')).rows).toEqual([])
  })
})

describe('one customer’s profile', () => {
  const day = (offset: number) => ago(-offset).slice(0, 10)
  let id: string
  let near: string
  let due: string
  let far: string

  async function profile(bearer: string, of = id): Promise<CustomerProfile> {
    const response = await http.get(`/customer-register/${of}`, bearer)
    expect(response.statusCode, response.body).toBe(200)
    return response.json() as CustomerProfile
  }

  beforeAll(async () => {
    id = await customer('Pp Profile')
    near = await car(id, 'PPA 1001', 'Hyundai Elantra', { km: 84_400, order: 0 })
    due = await car(id, 'PPB 1002', 'Toyota Camry', { km: 48_200, order: 1 })
    far = await car(id, 'PPD 1003', 'Lexus ES', { km: 100, order: 2 })
    await car(id, 'PPE 1004', 'Sold car', { deleted: true })
    await reminder(near, 'pending', { km: 85_000 })
    await reminder(near, 'pending', { km: 200_000 })
    /* Its date has passed and nothing has marked it due yet. */
    await reminder(due, 'pending', { date: day(-2) })
    await reminder(due, 'pending', { km: 48_900 })
    await reminder(due, 'dismissed', { km: 10 })
    await reminder(far, 'pending', { km: 9_000, date: day(200) })
    await job(id, 'delivered', 50)
    await job(id, 'cancelled', 40)
    await asPlatform(harness, (tx) =>
      tx.execute(sql`
        insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_id, vehicle_label, service, status)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, 'JC-PROFILE-IN', ${id}, 'Pp Profile', ${due}, 'Toyota Camry', 'Oil change', 'in_progress')`),
    )
    await invoice(id, 'paid', { total: 10_000, paid: 10_000 })
    await invoice(id, 'partial', { total: 20_001, paid: 5_001 })
    await invoice(id, 'draft', { total: 900_000 })
    await invoice(id, 'cancelled', { total: 900_000 })
    await asPlatform(harness, async (tx) => {
      const estimateId = ulid()
      await tx.execute(sql`
        insert into estimates (id, org_id, branch_id, code, customer_id, customer_name, vehicle_label)
        values (${estimateId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'EST-PROFILE', ${id}, 'Pp Profile', 'Toyota Camry')`)
      await tx.execute(sql`
        insert into declined_jobs (id, org_id, branch_id, estimate_id, customer_id, customer_name, vehicle_label, description, value_halalas, declined_at)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${estimateId}, ${id}, 'Pp Profile', 'Toyota Camry', 'Rear discs', 42_000, ${ago(9)}::timestamptz),
               (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${estimateId}, ${id}, 'Pp Profile', 'Toyota Camry', 'Wiper blades', 8_000, ${ago(3)}::timestamptz)`)
      await tx.execute(sql`
        insert into customer_feedback (id, org_id, branch_id, rating, comment, customer_id, customer_name)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, 5, 'Quick and clear', ${id}, 'Pp Profile')`)
    })
  }, 60_000)

  it('counts every visit but a cancelled one, and averages the invoices that billed them', async () => {
    expect(await profile(manager)).toMatchObject({ visits: 2, averageInvoiceHalalas: 15_001, balanceHalalas: 15_000 })
  })

  it('has no average for a customer never invoiced', async () => {
    const fresh = await customer('Pp Fresh')
    expect(await profile(manager, fresh)).toMatchObject({
      visits: 0,
      averageInvoiceHalalas: null,
      balanceHalalas: 0,
      loyaltyTier: null,
      vehicles: [],
      declined: [],
      reviews: [],
    })
  })

  it('says for each live vehicle whether it is in the shop and what service is due or near', async () => {
    const { vehicles } = await profile(manager)
    expect(vehicles!.map((vehicle) => vehicle.id)).toEqual([near, due, far])
    expect(vehicles![0]).toMatchObject({ inShop: false, reminder: { dueKm: 85_000, kmLeft: 600, due: false } })
    expect(vehicles![1]).toMatchObject({ inShop: true, reminder: { dueKm: null, dueDate: day(-2), due: true } })
    expect(vehicles![2]).toMatchObject({ inShop: false, reminder: null })
  })

  it('marks what it calls due as due, so it can be sent', async () => {
    const { vehicles } = await profile(manager)
    const reminderId = vehicles![1]!.reminder!.id
    const [row] = (await asPlatform(harness, (tx) =>
      tx.execute(sql`select status from service_reminders where id = ${reminderId}`),
    )) as unknown as { status: string }[]
    expect(row!.status).toBe('due')
  })

  it('lists the work they declined, newest first, and their ratings', async () => {
    const found = await profile(manager)
    expect(found.declined!.map((row) => [row.description, row.valueHalalas])).toEqual([
      ['Wiper blades', 8_000],
      ['Rear discs', 42_000],
    ])
    expect(found.reviews).toMatchObject([{ rating: 5, comment: 'Quick and clear' }])
  })

  it('says how they asked to be contacted, and their latest marketing decision on each channel', async () => {
    expect(await profile(manager)).toMatchObject({
      contact: { language: null, channels: [] },
      marketing: ['email', 'sms', 'whatsapp'].map((channel) => ({ channel, granted: null, decidedAt: null })),
    })

    const told = await customer('Pp Told')
    await asPlatform(harness, async (tx) => {
      const userId = ulid()
      await tx.execute(sql`
        insert into users (id, org_id, branch_id, email, name, role, status, customer_id)
        values (${userId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`${userId.toLowerCase()}@told.test`}, 'Pp Told', 'customer', 'active', ${told})`)
      await tx.execute(sql`
        insert into portal_contact_prefs (id, org_id, branch_id, user_id, preferred_language, notify_whatsapp, notify_email)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${userId}, 'ar', true, true)`)
      await tx.execute(sql`
        insert into marketing_consent_records (id, org_id, customer_id, channel, decision, policy_version, locale, created_at)
        values (${ulid()}, ${SEED.orgId}, ${told}, 'sms', 'granted', '1', 'ar', ${ago(20)}::timestamptz),
               (${ulid()}, ${SEED.orgId}, ${told}, 'sms', 'withdrawn', '1', 'ar', ${ago(5)}::timestamptz),
               (${ulid()}, ${SEED.orgId}, ${told}, 'whatsapp', 'granted', '1', 'ar', ${ago(4)}::timestamptz)`)
    })
    const marketing = [
      { channel: 'email', granted: null, decidedAt: null },
      { channel: 'sms', granted: false, decidedAt: expect.stringContaining(day(-5)) },
      { channel: 'whatsapp', granted: true, decidedAt: expect.stringContaining(day(-4)) },
    ]
    expect(await profile(manager, told)).toMatchObject({
      contact: { language: 'ar', channels: ['whatsapp', 'email'] },
      marketing,
    })
    /* The database shows a technician only their own contact choices, so theirs
     * is "unknown", never "none chosen". */
    expect(await profile(await technicianAssignedTo(harness, { customerId: told }), told)).toMatchObject({ contact: null, marketing })
  })

  it('keeps from a technician what the technician may not read', async () => {
    const cars = await asPlatform(harness, (tx) => tx.execute(sql`select id from vehicles where customer_id = ${id}`))
    let technician = await technicianAssignedTo(harness, { customerId: id })
    expect((await profile(technician)).vehicles, 'no job on any of the cars').toEqual([])
    for (const car of cars) technician = await technicianAssignedTo(harness, { vehicleId: String(car.id) })
    const found = await profile(technician)
    expect(found).toMatchObject({
      visits: null,
      averageInvoiceHalalas: null,
      balanceHalalas: null,
      loyaltyTier: null,
      reviews: null,
    })
    expect(found.vehicles!.map((vehicle) => vehicle.inShop)).toEqual([null, null, null])
    for (const row of found.declined ?? []) expect(row.valueHalalas).toBeNull()
  })

  it('refuses a customer login, and reads as not found from another organization or for no one', async () => {
    expect((await http.get(`/customer-register/${id}`, await harness.token('customer'))).statusCode).toBe(403)
    const other = await harness.token('manager', { orgId: SEED.otherOrgId, branchId: null })
    expect((await http.get(`/customer-register/${id}`, other)).statusCode).toBe(404)
    expect((await http.get(`/customer-register/${ulid()}`, manager)).statusCode).toBe(404)
  })
})
