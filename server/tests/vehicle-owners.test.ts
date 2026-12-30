/** Every vehicle has an owner (audit C7), on the server.
 *
 *  Staff cannot add a vehicle without one, an old vehicle that has none can be
 *  opened and fixed, and nobody can take an owner away. A car registered from a
 *  job card belongs to the customer picked on the card; a typed name is never
 *  matched to anybody, and a booking never decides an owner. A customer adding
 *  their own car, and an import, work as before. */
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { VEHICLE_OWNER_REQUIRED, VEHICLE_OWNER_REQUIRED_AR } from '@salis/contract/rules'
import { asPlatform, call, insertCustomer, SEED, startKit, type Kit } from './crm-loyalty-kit'

let kit: Kit
let advisor: string
let buyer: string

beforeAll(async () => {
  kit = await startKit()
  advisor = await kit.token('advisor')
  buyer = await insertCustomer(kit, { name: 'Vown Buyer' })
}, 120_000)

afterAll(async () => {
  await kit?.close()
})

/** A car saved before an owner was asked for. */
async function ownerlessCar(plate: string, ownerName = ''): Promise<string> {
  const id = ulid()
  await asPlatform(
    kit,
    sql`insert into vehicles (id, org_id, branch_id, plate, make_model, owner_name)
        values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${plate}, 'Toyota Camry', ${ownerName})`,
  )
  return id
}

const ownerOf = async (id: string) =>
  (await asPlatform<{ customer_id: string | null; owner_name: string }>(kit, sql`select customer_id, owner_name from vehicles where id = ${id}`))[0]

const addCar = (body: Record<string, unknown>, bearer = advisor) =>
  call(kit.app, 'POST', '/vehicles', bearer, { makeModel: 'Toyota Camry', ...body })

const openCard = (body: Record<string, unknown>) =>
  call(kit.app, 'POST', '/jobs', advisor, { vehicleLabel: 'Toyota Camry', service: 'repair', odometerKm: 1000, ...body })

const vehicleOfCard = async (jobId: string) =>
  (await asPlatform<{ vehicle_id: string | null }>(kit, sql`select vehicle_id from job_cards where id = ${jobId}`))[0]!.vehicle_id!

describe('a vehicle staff add', () => {
  it.each(['owner', 'manager', 'advisor', 'frontdesk'] as const)('is refused without an owner for %s, in both languages', async (role) => {
    const refused = await addCar({ plate: 'ABJ 6100', ownerName: 'Vown Buyer' }, await kit.token(role))
    expect(refused.status).toBe(400)
    expect(refused.body.error).toMatchObject({
      field: 'customerId',
      message: VEHICLE_OWNER_REQUIRED,
      messages: { en: VEHICLE_OWNER_REQUIRED, ar: VEHICLE_OWNER_REQUIRED_AR },
    })
  })

  it('is saved for its owner, with the name from the customer’s record when none is sent', async () => {
    const saved = await addCar({ plate: 'ABJ 6101', customerId: buyer })
    expect(saved.status, saved.raw).toBe(201)
    expect(await ownerOf(saved.body._id)).toEqual({ customer_id: buyer, owner_name: 'Vown Buyer' })
  })

  it('is refused for a customer of another organization', async () => {
    const theirs = await insertCustomer(kit, { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const refused = await addCar({ plate: 'ABJ 6102', customerId: theirs })
    expect(refused.status).toBe(400)
    expect(refused.body.error.field).toBe('customerId')
  })
})

describe('an old vehicle with no owner', () => {
  it('can be given one, which cannot be emptied afterwards', async () => {
    const id = await ownerlessCar('ABJ 6110')
    const fixed = await call(kit.app, 'PATCH', `/vehicles/${id}`, advisor, { customerId: buyer })
    expect(fixed.status, fixed.raw).toBe(200)
    expect(await ownerOf(id)).toEqual({ customer_id: buyer, owner_name: 'Vown Buyer' })
    for (const customerId of [null, '']) {
      expect((await call(kit.app, 'PATCH', `/vehicles/${id}`, advisor, { customerId })).status).toBe(400)
    }
    expect((await ownerOf(id))?.customer_id).toBe(buyer)
  })
})

describe('a car registered from a job card', () => {
  it('belongs to the customer picked on the card', async () => {
    const card = await openCard({ customerId: buyer, customerName: 'Vown Buyer', vehiclePlate: 'ABJ 6120' })
    expect(card.status, card.raw).toBe(201)
    expect(await ownerOf(await vehicleOfCard(card.body._id))).toEqual({ customer_id: buyer, owner_name: 'Vown Buyer' })
  })

  it('has no owner when only a name was typed, even a name on file', async () => {
    const card = await openCard({ customerName: 'Vown Buyer', vehiclePlate: 'ABJ 6121' })
    expect(card.status, card.raw).toBe(201)
    expect((await ownerOf(await vehicleOfCard(card.body._id)))?.customer_id).toBeNull()
  })

  it('has no owner when the card comes from a booking', async () => {
    const booking = await call(kit.app, 'POST', '/appointments', advisor, {
      scheduledDate: new Date(Date.now() + 6 * 86_400_000).toISOString().slice(0, 10),
      timeLabel: '9:00 AM', startMinute: 540, durationMins: 30,
      customerId: buyer, customerName: 'Vown Buyer', vehicleLabel: 'Toyota Camry', plate: 'ABJ 6122',
      serviceLabel: 'Oil change', bay: 'Vown Bay', status: 'confirmed',
    })
    expect(booking.status, booking.raw).toBe(201)
    const card = await call(kit.app, 'POST', `/appointments/${booking.body._id}/job-card`, advisor, { service: 'maintenance' })
    expect(card.status, card.raw).toBe(201)
    expect((await ownerOf(await vehicleOfCard(card.body._id)))?.customer_id).toBeNull()
  })
})

describe('what stays as it was', () => {
  it('lets a customer add their own car without naming an owner', async () => {
    const userId = ulid()
    await asPlatform(
      kit,
      sql`insert into users (id, org_id, branch_id, email, name, role, customer_id)
          values (${userId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`vown-${userId}@example.sa`}, 'Vown Buyer', 'customer', ${buyer})`,
    )
    const own = await addCar({ plate: 'ABJ 6130' }, await kit.token('customer', { sub: userId, customerId: buyer }))
    expect(own.status, own.raw).toBe(201)
    expect((await ownerOf(own.body._id))?.customer_id).toBe(buyer)
  })

  it('imports a car whose file names no owner', async () => {
    const res = await call(kit.app, 'POST', '/data-import/vehicles?dryRun=false', await kit.token('owner'), {
      csv: 'plate,makeModel\nABJ 6131,Toyota Camry\n',
    })
    expect(res.status, res.raw).toBeLessThan(300)
    const [row] = await asPlatform<{ customer_id: string | null }>(kit, sql`select customer_id from vehicles where org_id = ${SEED.orgId} and plate = 'ABJ 6131'`)
    expect(row).toEqual({ customer_id: null })
  })
})

describe('a car whose make and model is corrected', () => {
  const partsOf = async (id: string) =>
    (await asPlatform(kit, sql`select make_model, vehicle_brand, vehicle_series, vehicle_year from vehicles where id = ${id}`))[0]

  it('forgets the brand, series and year of the old name, and keeps them when the name stays', async () => {
    const saved = await addCar({
      plate: 'ABJ 6140',
      customerId: buyer,
      makeModel: 'Hyundai Tucson 2021',
      vehicleBrand: 'Hyundai',
      vehicleSeries: 'Tucson',
      vehicleYear: 2021,
    })
    expect(saved.status, saved.raw).toBe(201)
    const id = saved.body._id as string

    const same = await call(kit.app, 'PATCH', `/vehicles/${id}`, advisor, { makeModel: 'Hyundai Tucson 2021', mileageKm: 900 })
    expect(same.status, same.raw).toBe(200)
    expect(await partsOf(id)).toMatchObject({ vehicle_brand: 'Hyundai', vehicle_series: 'Tucson', vehicle_year: 2021 })

    const corrected = await call(kit.app, 'PATCH', `/vehicles/${id}`, advisor, { makeModel: 'Toyota RAV4' })
    expect(corrected.status, corrected.raw).toBe(200)
    expect(await partsOf(id)).toEqual({ make_model: 'Toyota RAV4', vehicle_brand: null, vehicle_series: null, vehicle_year: null })
  })
})
