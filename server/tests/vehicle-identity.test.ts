/** The vehicle as four parts, the check-in odometer, and the garage directory.
 *
 *  0052 gave job cards, appointments and vehicles the parts of their one-line
 *  vehicle label (brand, series, model, year) and job cards the odometer read
 *  at check-in; 0053 gave branches a pin so a visitor can find the garage on
 *  a map and register with it. These tests pin what the migrations promise:
 *
 *    - the parts and the odometer are stored and presented back, and a label
 *      a caller leaves out is composed from the parts, never left empty;
 *    - the bounds hold at the API, not only in the CHECK (a year past next
 *      year, a negative odometer, both refused with a field);
 *    - a customer may add their own car, and it is theirs by construction:
 *      the link and the owner's name come from the principal, not the body;
 *    - a job card opened from a booking carries the booking's parts;
 *    - the public directory lists a pinned branch, nearest first, and lists
 *      nothing about a branch without a pin — with no credentials at all.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { customers, users } from '../src/db/schema'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { startHarness, SEED, type Harness } from './harness'
import { testPlate } from './plates'

let harness: Harness
let app: FastifyInstance
let admin: DbHandle
let ahmed = { customerId: '', userId: '' }

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  const [customer] = await withAuthPlane(admin.db, (tx) =>
    tx.select({ id: customers.id }).from(customers).where(eq(customers.name, 'Ahmed Al-Rashid')).limit(1),
  )
  const [user] = await withAuthPlane(admin.db, (tx) =>
    tx.select({ id: users.id }).from(users).where(eq(users.email, 'ahmed@example.sa')).limit(1),
  )
  if (!customer || !user) throw new Error('the seed carries no customer demo login')
  ahmed = { customerId: customer.id, userId: user.id }
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer?: string, payload?: unknown) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
      ...(payload !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    ...(payload !== undefined ? { payload: JSON.stringify(payload) } : {}),
  })
}

const body = <T = Record<string, unknown>>(payload: string): T => JSON.parse(payload) as T

describe('a job card carries the vehicle in parts and the check-in odometer', () => {
  it('stores and presents the parts, the label and the odometer', async () => {
    const bearer = await harness.token('advisor')
    const created = await call('POST', '/jobs', bearer, {
      customerName: 'Parts Test',
      vehiclePlate: testPlate(), vehicleLabel: 'Toyota Camry 2.5 GLE 2022',
      vehicleBrand: 'Toyota',
      vehicleSeries: 'Camry',
      vehicleModel: '2.5 GLE',
      vehicleYear: 2022,
      odometerKm: 42180,
      service: 'maintenance',
      priority: 'medium',
    })
    expect(created.statusCode, created.payload).toBe(201)
    const row = body(created.payload)
    expect(row.veh).toBe('Toyota Camry 2.5 GLE 2022')
    expect(row.vehicleBrand).toBe('Toyota')
    expect(row.vehicleSeries).toBe('Camry')
    expect(row.vehicleModel).toBe('2.5 GLE')
    expect(row.vehicleYear).toBe(2022)
    expect(row.odometerKm).toBe(42180)
  })

  it('composes the label from the parts when a caller sends only the parts', async () => {
    const bearer = await harness.token('advisor')
    const created = await call('POST', '/jobs', bearer, {
      customerName: 'Parts Only',
      vehiclePlate: testPlate(),
      vehicleBrand: 'Nissan',
      vehicleSeries: 'Patrol',
      vehicleYear: 2021,
      service: 'repair',
    })
    /* `vehicleLabel` is still required by the contract; this is the writer's
     * backstop for a caller that gets past it with the parts alone. Either
     * answer is honest: a 400 naming the label, or a card whose label agrees
     * with its parts. What must never happen is a card with parts and an
     * empty or stale label. */
    if (created.statusCode === 201) {
      expect(body(created.payload).veh).toBe('Nissan Patrol 2021')
    } else {
      expect(created.statusCode).toBe(400)
      expect(body<{ error: { field?: string } }>(created.payload).error.field).toBe('vehicleLabel')
    }
  })

  it('refuses a model year past next year and a negative odometer, naming the field', async () => {
    const bearer = await harness.token('advisor')
    const base = {
      customerName: 'Bounds',
      vehiclePlate: testPlate(),
      vehicleLabel: 'Kia Sportage',
      vehicleBrand: 'Kia',
      service: 'inspection',
    }
    const future = await call('POST', '/jobs', bearer, { ...base, vehicleYear: new Date().getFullYear() + 2 })
    expect(future.statusCode).toBe(400)
    expect(body<{ error: { field?: string } }>(future.payload).error.field).toBe('vehicleYear')

    const negative = await call('POST', '/jobs', bearer, { ...base, odometerKm: -1 })
    expect(negative.statusCode).toBe(400)
    expect(body<{ error: { field?: string } }>(negative.payload).error.field).toBe('odometerKm')
  })

  it('leaves the parts null on a card opened with a label only', async () => {
    const bearer = await harness.token('advisor')
    const created = await call('POST', '/jobs', bearer, {
      customerName: 'Label Only',
      vehiclePlate: testPlate(), vehicleLabel: 'Something Old 1999',
      service: 'diagnostic',
    })
    expect(created.statusCode, created.payload).toBe(201)
    const row = body(created.payload)
    expect(row.veh).toBe('Something Old 1999')
    expect(row.vehicleBrand).toBeNull()
    expect(row.vehicleYear).toBeNull()
    expect(row.odometerKm).toBeNull()
  })
})

describe('a job card opened from a booking carries the booking’s vehicle parts', () => {
  it('copies brand, series, model and year across', async () => {
    const bearer = await harness.token('advisor')
    const booked = await call('POST', '/appointments', bearer, {
      scheduledDate: '2031-03-03',
      timeLabel: '9:00 AM',
      startMinute: 540,
      durationMins: 60,
      customerName: 'Booking Parts',
      vehicleLabel: 'Hyundai Tucson 2023',
      vehicleBrand: 'Hyundai',
      vehicleSeries: 'Tucson',
      vehicleYear: 2023,
      vin: 'JTDBR32E720123456',
      plate: 'RUH 7777',
      serviceLabel: 'Maintenance',
      bay: 'Bay 9',
    })
    expect(booked.statusCode, booked.payload).toBe(201)
    const appointment = body(booked.payload)
    expect(appointment.vehicleBrand).toBe('Hyundai')
    expect(appointment.vin).toBe('JTDBR32E720123456')

    const opened = await call('POST', `/appointments/${appointment._id as string}/job-card`, bearer, {
      service: 'maintenance',
    })
    expect(opened.statusCode, opened.payload).toBe(201)
    const job = body(opened.payload)
    expect(job.veh).toBe('Hyundai Tucson 2023')
    expect(job.vehicleBrand).toBe('Hyundai')
    expect(job.vehicleSeries).toBe('Tucson')
    expect(job.vehicleYear).toBe(2023)
    /* The odometer is read at check-in, never promised at booking. */
    expect(job.odometerKm).toBeNull()
  })
})

describe('a customer adds their own car', () => {
  it('creates a vehicle linked to the principal, named after them, with the parts', async () => {
    const bearer = await harness.token('customer', { customerId: ahmed.customerId, sub: ahmed.userId, name: 'Ahmed Al-Rashid' })
    const created = await call('POST', '/vehicles', bearer, {
      plate: 'RUH 2468',
      makeModel: 'Mazda CX-5 2.5 2024',
      vehicleBrand: 'Mazda',
      vehicleSeries: 'CX-5',
      vehicleModel: '2.5',
      vehicleYear: 2024,
      mileageKm: 1200,
      /* The body tries to file the car under someone else; the server must
       * write the link from the principal and ignore this. */
      customerId: '01JAAAAAAAAAAAAAAAAAAAAAA9',
    })
    expect(created.statusCode, created.payload).toBe(201)
    const row = body(created.payload)
    expect(row.customerId).toBe(ahmed.customerId)
    expect(row.owner).toBe('Ahmed Al-Rashid')
    expect(row.make).toBe('Mazda CX-5 2.5 2024')
    expect(row.vehicleBrand).toBe('Mazda')
    expect(row.vehicleYear).toBe(2024)

    const listed = await call('GET', '/vehicles', bearer)
    expect(listed.statusCode).toBe(200)
    const plates = body<{ rows: { plate: string }[] }>(listed.payload).rows.map((vehicle) => vehicle.plate)
    expect(plates).toContain('RUH 2468')
  })

  it('names the owner after the principal even when the body names somebody else', async () => {
    const bearer = await harness.token('customer', { customerId: ahmed.customerId, sub: ahmed.userId, name: 'Ahmed Al-Rashid' })
    const created = await call('POST', '/vehicles', bearer, {
      plate: 'RUH 2469',
      makeModel: 'Kia Seltos 2023',
      vehicleBrand: 'Kia',
      vehicleYear: 2023,
      /* `ownerName` is a legitimate field for staff; from a customer it is
       * overwritten, not merely defaulted, so a car cannot be filed under
       * the customer and shown as somebody else's. */
      ownerName: 'Somebody Else',
    })
    expect(created.statusCode, created.payload).toBe(201)
    expect(body(created.payload).owner).toBe('Ahmed Al-Rashid')
  })

  it('still cannot edit or delete a vehicle', async () => {
    const bearer = await harness.token('customer', { customerId: ahmed.customerId, sub: ahmed.userId })
    const listed = await call('GET', '/vehicles', bearer)
    const first = body<{ rows: { _id: string }[] }>(listed.payload).rows[0]
    expect(first).toBeDefined()
    const edited = await call('PATCH', `/vehicles/${first._id}`, bearer, { mileageKm: 1 })
    expect(edited.statusCode).toBe(403)
  })
})

describe('the public garage directory', () => {
  it('lists the seeded pins to a caller with no credentials, nearest first, and a manager\'s pin shows through', async () => {
    /* The seed pins every branch it plants, so the directory starts full: the
     * visitor's own point near the Riyadh main branch is served first. */
    const listed = await call('GET', '/public/garages?lat=24.7&lng=46.7')
    expect(listed.statusCode, listed.payload).toBe(200)
    const { garages } = body<{ garages: Record<string, unknown>[] }>(listed.payload)
    expect(garages).toHaveLength(3)
    expect(garages[0]!.garageId).toBe(SEED.orgId)
    expect(garages[0]!.branchId).toBe(SEED.mainBranchId)
    /* Nearest first: every later pin is as far or farther than the one before. */
    const distances = garages.map((garage) => garage.distanceKm as number)
    expect(distances[0]).toBeGreaterThan(0)
    expect(distances[0]).toBeLessThan(10)
    for (let i = 1; i < distances.length; i++) {
      expect(distances[i]!).toBeGreaterThanOrEqual(distances[i - 1]!)
    }
    /* The shop front and nothing more. */
    expect(Object.keys(garages[0]!).sort()).toEqual(
      ['address', 'branchId', 'branchName', 'branchNameAr', 'city', 'distanceKm', 'garageId', 'lat', 'lng', 'name', 'nameAr', 'phone'].sort(),
    )

    const manager = await harness.token('manager')
    const pinned = await call('PATCH', `/branches/${SEED.mainBranchId}`, manager, {
      address: 'King Fahd Road, Al Olaya',
      phone: '+966 11 123 4567',
      latMicro: 24_713_600,
      lngMicro: 46_675_300,
    })
    expect(pinned.statusCode, pinned.payload).toBe(200)
    expect(body(pinned.payload).latMicro).toBe(24_713_600)

    const after = await call('GET', '/public/garages?lat=24.7&lng=46.7&limit=1')
    expect(after.statusCode).toBe(200)
    const [garage] = body<{ garages: Record<string, unknown>[] }>(after.payload).garages
    expect(garage.garageId).toBe(SEED.orgId)
    expect(garage.branchId).toBe(SEED.mainBranchId)
    expect(garage.address).toBe('King Fahd Road, Al Olaya')
    expect(garage.lat).toBeCloseTo(24.7136, 4)
    expect(garage.lng).toBeCloseTo(46.6753, 4)
    expect(garage.distanceKm).toBeGreaterThan(0)
    expect(garage.distanceKm).toBeLessThan(10)

    const filtered = await call('GET', '/public/garages?q=nowhere-like-this')
    expect(filtered.statusCode).toBe(200)
    expect(body<{ garages: unknown[] }>(filtered.payload).garages).toEqual([])
  })

  it('refuses half a pin', async () => {
    const manager = await harness.token('manager')
    const half = await call('PATCH', `/branches/${SEED.mainBranchId}`, manager, { latMicro: 1, lngMicro: null })
    expect(half.statusCode).toBe(400)
  })

  it('refuses half a pin that only the stored row reveals, with a field rather than a 500', async () => {
    const manager = await harness.token('manager')
    const unpinned = await call('PATCH', `/branches/${SEED.mainBranchId}`, manager, { latMicro: null, lngMicro: null })
    expect(unpinned.statusCode, unpinned.payload).toBe(200)
    /* Alone, `latMicro` passes the contract's within-body check; merged onto
     * a branch with no longitude it is half a pin, which the CHECK would
     * refuse as an unhandled 23514. */
    const half = await call('PATCH', `/branches/${SEED.mainBranchId}`, manager, { latMicro: 24_713_600 })
    expect(half.statusCode, half.payload).toBe(400)
    expect(body<{ error: { field?: string } }>(half.payload).error.field).toBe('lngMicro')

    const still = await call('GET', `/branches/${SEED.mainBranchId}`, manager)
    expect(body(still.payload).latMicro).toBeNull()

    /* A branch without a pin is invisible to the public directory — not an
     * error, simply absent: a garage is findable only when it chose to be. */
    const directory = await call('GET', '/public/garages')
    expect(directory.statusCode).toBe(200)
    expect(
      body<{ garages: { branchId: string }[] }>(directory.payload).garages.map((garage) => garage.branchId),
    ).toEqual(expect.not.arrayContaining([SEED.mainBranchId]))
  })

  it('offers no delete on branches, whatever the role holds on dashboard', async () => {
    /* `dashboard:d` is held by advisor, technician, frontdesk and the rest so
     * they can clear notifications; making branches writable for the pin
     * must not have made them deletable by the same letter. The generic
     * delete routes are not registered for this collection at all. */
    const advisor = await harness.token('advisor')
    const one = await call('DELETE', `/branches/${SEED.mainBranchId}`, advisor)
    expect(one.statusCode).toBe(404)
    const many = await call('POST', '/branches/bulk-delete', advisor, { ids: [SEED.mainBranchId] })
    expect(many.statusCode).toBe(404)

    const owner = await harness.token('owner')
    expect((await call('DELETE', `/branches/${SEED.mainBranchId}`, owner)).statusCode).toBe(404)

    const still = await call('GET', `/branches/${SEED.mainBranchId}`, advisor)
    expect(still.statusCode).toBe(200)
    expect(body(still.payload).isMain).toBe(true)
  })

  it('keeps isMain out of reach of a PATCH', async () => {
    const manager = await harness.token('manager')
    const promoted = await call('PATCH', `/branches/${SEED.mainBranchId}`, manager, { isMain: false })
    /* Either stripped (200 with isMain still true) or refused; never obeyed. */
    if (promoted.statusCode === 200) expect(body(promoted.payload).isMain).toBe(true)
    else expect([400, 422]).toContain(promoted.statusCode)
  })
})
