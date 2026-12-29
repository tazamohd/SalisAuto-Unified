/** Bookings with several services, a note and a number, and the priced list
 *  the services come from (`drizzle/0204`, BOARD-042).
 *
 *  Everything here goes through the API, so each claim is one a screen can
 *  rely on: the line other screens read is written from the services picked,
 *  a booking keeps the prices it was made at, numbers count per organization
 *  without a gap or a repeat, and neither the note nor a price the role may
 *  not see leaves the server — by the booking or by its history. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { CustomerBookingMade, CustomerBookingOptions } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness
let owner: string
let manager: string
let advisor: string
let customer: string
let car: string
let otherOwner: string

type Body = Record<string, unknown>
interface Service extends Body {
  _id: string
  _version: number
  label: string
  priceHalalas: number | null
}
interface Booking extends Body {
  _id: string
  _version: number
  number: string | null
  notes: string | null
  svc: string
  estimateHalalas: number | null
  services: { serviceId: string; label: string; durationMins: number | null }[]
}

async function call<T = Body>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
  const response = await h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  return { status: response.statusCode, raw: response.payload, body: (response.payload ? JSON.parse(response.payload) : null) as T }
}

let day = 1
/** A booking on a day of its own, so no two contend for a bay. */
const booking = (extra: Body = {}): Body => ({
  scheduledDate: `2033-${String(Math.ceil(day / 28)).padStart(2, '0')}-${String((day++ % 28) + 1).padStart(2, '0')}`,
  timeLabel: '9:00 AM',
  startMinute: 540,
  durationMins: 60,
  customerName: 'Services Fixture',
  vehicleLabel: 'Toyota Camry',
  plate: 'SVK 0204',
  serviceLabel: 'Something the list does not have',
  bay: 'Reception',
  ...extra,
})

async function book(extra: Body = {}, bearer = advisor): Promise<Booking> {
  const made = await call<Booking>('POST', '/appointments', bearer, booking(extra))
  expect(made.status, made.raw).toBe(201)
  return made.body
}

/** A visit the customer books for themselves, on the booking page's own route. */
async function bookOwn(startMinute: number): Promise<CustomerBookingMade & { _id: string }> {
  const options = await call<CustomerBookingOptions>('GET', '/customer-app/booking', customer)
  const scheduledDate = options.body.days.filter((entry) => !entry.closed).at(-1)!.date
  const made = await call<CustomerBookingMade>('POST', '/customer-app/bookings', customer, {
    vehicleId: car, serviceIds: [oil._id], scheduledDate, startMinute,
  })
  expect(made.status, made.raw).toBe(201)
  return { ...made.body, _id: made.body.id }
}

async function addService(label: string, extra: Body = {}): Promise<Service> {
  const made = await call<Service>('POST', '/service-catalog', manager, { label, ...extra })
  expect(made.status, made.raw).toBe(201)
  return made.body
}

let oil: Service
let brakes: Service
let unpriced: Service

beforeAll(async () => {
  h = await startHarness()
  owner = await h.token('owner')
  manager = await h.token('manager')
  advisor = await h.token('advisor')
  otherOwner = await h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
  const [ahmed] = (await withAuthPlane(h.handle.db, (tx) =>
    tx.execute(sql`select c.id, v.id as car from customers c join vehicles v on v.customer_id = c.id
      where c.name = 'Ahmed Al-Rashid' and c.org_id = ${SEED.orgId} limit 1`),
  )) as unknown as { id: string; car: string }[]
  car = ahmed!.car
  customer = await h.token('customer', { customerId: ahmed!.id } as never)
  oil = await addService('0204 Oil', { labelAr: 'زيت 0204', durationMins: 45, priceHalalas: 18000 })
  brakes = await addService('0204 Brakes', { durationMins: 90, priceHalalas: 27050 })
  unpriced = await addService('0204 Unpriced')
}, 120_000)

afterAll(async () => {
  await h.close()
})

describe('the services list', () => {
  it('is read by whoever books, and edited by the owner and the manager only', async () => {
    const listed = await call<{ rows: Service[] }>('GET', '/service-catalog?pageSize=100', advisor)
    expect(listed.status, listed.raw).toBe(200)
    expect(listed.body.rows.find((row) => row._id === oil._id)).toMatchObject({
      label: '0204 Oil',
      labelAr: 'زيت 0204',
      durationMins: 45,
      priceHalalas: 18000,
    })
    expect((await call('POST', '/service-catalog', advisor, { label: 'Not mine to add' })).status).toBe(403)
    expect((await call('PATCH', `/service-catalog/${oil._id}`, advisor, { priceHalalas: 1 })).status).toBe(403)
    expect((await call('DELETE', `/service-catalog/${oil._id}`, advisor)).status).toBe(403)
    expect((await call('PATCH', `/service-catalog/${unpriced._id}`, owner, { durationMins: 30 })).status).toBe(200)
  })

  it('refuses a second service of the same name, in both languages', async () => {
    const twice = await call<{ error: { code: string; field: string; messages: { ar: string } } }>(
      'POST',
      '/service-catalog',
      manager,
      { label: ' 0204 oil ' },
    )
    expect(twice.status, twice.raw).toBe(409)
    expect(twice.body.error.field).toBe('label')
    expect(twice.body.error.messages.ar).toMatch(/بهذا الاسم/)
    expect((await call('PATCH', `/service-catalog/${brakes._id}`, manager, { label: '0204 Oil' })).status).toBe(409)
    /* Its own name is not a duplicate. */
    expect((await call('PATCH', `/service-catalog/${brakes._id}`, manager, { label: '0204 Brakes' })).status).toBe(200)
  })

  it('refuses a negative price and a time outside a day', async () => {
    expect((await call('POST', '/service-catalog', manager, { label: 'x', priceHalalas: -1 })).status).toBe(400)
    expect((await call('POST', '/service-catalog', manager, { label: 'x', durationMins: 0 })).status).toBe(400)
  })

  it('is one organization’s own: another finds none of it, by list or by id', async () => {
    const theirs = await call<{ rows: Service[] }>('GET', '/service-catalog?pageSize=100', otherOwner)
    expect(theirs.body.rows.some((row) => row._id === oil._id)).toBe(false)
    expect((await call('GET', `/service-catalog/${oil._id}`, otherOwner)).status).toBe(404)
    expect((await call('PATCH', `/service-catalog/${oil._id}`, otherOwner, { priceHalalas: 1 })).status).toBe(404)
  })

  it('leaves the pairs the portals read as they were', async () => {
    const pairs = await call<{ rows: unknown[] }>('GET', '/services?pageSize=100', advisor)
    expect(pairs.body.rows).toContainEqual([oil.icon, '0204 Oil'])
  })
})

describe('booking services', () => {
  it('writes the line other screens read from the services, in the order picked', async () => {
    const made = await book({ serviceIds: [brakes._id, oil._id], notes: 'Noise from the front' })
    expect(made.svc).toBe('0204 Brakes + 0204 Oil')
    expect(made.services.map((service) => service.label)).toEqual(['0204 Brakes', '0204 Oil'])
    expect(made.estimateHalalas).toBe(45050)
    expect(made.notes).toBe('Noise from the front')

    const read = await call<Booking>('GET', `/appointments/${made._id}`, advisor)
    expect(read.body).toMatchObject({ services: made.services, estimateHalalas: 45050, notes: made.notes })
    const listed = await call<{ rows: Booking[] }>('GET', `/appointments?q=${made.number}`, advisor)
    expect(listed.body.rows.map((row) => row._id)).toEqual([made._id])
  })

  it('sums only the priced services, and says nothing rather than zero when none is', async () => {
    expect((await book({ serviceIds: [oil._id, unpriced._id] })).estimateHalalas).toBe(18000)
    expect((await book({ serviceIds: [unpriced._id] })).estimateHalalas).toBeNull()
  })

  it('links a service named in words, and leaves other words alone', async () => {
    const named = await book({ serviceLabel: '0204 Oil' })
    expect(named.services.map((service) => service.serviceId)).toEqual([oil._id])
    expect(named.estimateHalalas).toBe(18000)
    const words = await book()
    expect(words.svc).toBe('Something the list does not have')
    expect(words.services).toEqual([])
    expect(words.estimateHalalas).toBeNull()
  })

  it('refuses a service that is not on this organization’s list, and books nothing', async () => {
    const theirs = await call<Service>('POST', '/service-catalog', otherOwner, { label: 'Theirs' })
    expect(theirs.status, theirs.raw).toBe(201)
    const before = await call<{ rows: Booking[] }>('GET', '/appointments?q=REFUSED', advisor)
    const refused = await call<{ error: { field: string; messages: { ar: string } } }>(
      'POST',
      '/appointments',
      advisor,
      booking({ serviceIds: [oil._id, theirs.body._id], plate: 'REFUSED', plateOther: true }),
    )
    expect(refused.status, refused.raw).toBe(400)
    expect(refused.body.error.field).toBe('serviceIds')
    expect(refused.body.error.messages.ar).toMatch(/قائمة الورشة/)
    expect((await call('POST', '/appointments', advisor, booking({ serviceIds: [oil._id, oil._id] }))).status).toBe(400)
    const after = await call<{ rows: Booking[] }>('GET', '/appointments?q=REFUSED', advisor)
    expect(after.body.rows).toEqual(before.body.rows)
  })

  it('keeps what it was booked at when the service is repriced, renamed or removed', async () => {
    const wash = await addService('0204 Wash', { durationMins: 20, priceHalalas: 5000 })
    const made = await book({ serviceIds: [wash._id] })
    expect((await call('PATCH', `/service-catalog/${wash._id}`, manager, { priceHalalas: 9900, label: '0204 Detail' })).status).toBe(200)
    expect((await call('DELETE', `/service-catalog/${wash._id}`, manager)).status).toBeLessThan(300)

    const read = (await call<Booking>('GET', `/appointments/${made._id}`, advisor)).body
    expect(read.estimateHalalas).toBe(5000)
    expect(read.services[0]!.label).toBe('0204 Wash')
    /* And adding to it does not lose or reprice the one no longer offered. */
    const added = await call<Booking>('PATCH', `/appointments/${made._id}`, advisor, { serviceIds: [wash._id, oil._id] })
    expect(added.status, added.raw).toBe(200)
    expect(added.body.svc).toBe('0204 Wash + 0204 Oil')
    expect(added.body.estimateHalalas).toBe(23000)
    /* A new booking cannot take it. */
    expect((await call('POST', '/appointments', advisor, booking({ serviceIds: [wash._id] }))).status).toBe(400)
  })

  it('leaves the services alone on an edit that does not mention them', async () => {
    const made = await book({ serviceIds: [oil._id, brakes._id], notes: 'Keep' })
    const moved = await call<Booking>('PATCH', `/appointments/${made._id}`, advisor, {
      startMinute: 600,
      timeLabel: '10:00 AM',
      serviceLabel: made.svc,
    })
    expect(moved.status, moved.raw).toBe(200)
    expect(moved.body).toMatchObject({ services: made.services, estimateHalalas: 45050, notes: 'Keep', number: made.number })
    /* Changing the words is changing the service. */
    const reworded = await call<Booking>('PATCH', `/appointments/${made._id}`, advisor, { serviceLabel: 'Only a look', notes: '' })
    expect(reworded.body).toMatchObject({ services: [], estimateHalalas: null, notes: null })
  })

  it('opens a job card with the whole line as its complaint, and not the note', async () => {
    const made = await book({ serviceIds: [oil._id, brakes._id], notes: 'Between us' })
    const opened = await call('POST', `/appointments/${made._id}/job-card`, manager, { service: 'oil_change' })
    expect(opened.status, opened.raw).toBe(201)
    expect(opened.raw).toContain('0204 Oil + 0204 Brakes')
    expect(opened.raw).not.toContain('Between us')
  })
})

describe('booking numbers', () => {
  const year = String(new Date().getUTCFullYear() % 100).padStart(2, '0')

  it('count up by one, whoever books, and never repeat when made at once', async () => {
    const first = await book()
    expect(first.number).toMatch(new RegExp(`^APT-${year}-\\d{5}$`))
    const counter = (value: string | null) => Number(value!.split('-')[2])
    const rest = await Promise.all(Array.from({ length: 6 }, (_, index) => (index === 3 ? bookOwn(540) : book())))
    expect(rest.map((row) => counter(row.number)).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 6 }, (_, index) => counter(first.number) + index + 1),
    )
  })

  it('are not spent on a booking that is refused', async () => {
    const before = await book()
    expect((await call('POST', '/appointments', advisor, booking({ serviceIds: ['01J00000000000000000000000'] }))).status).toBe(400)
    const after = await book()
    expect(Number(after.number!.split('-')[2])).toBe(Number(before.number!.split('-')[2]) + 1)
  })

  it('start at one in another organization, and cannot be set by the caller', async () => {
    const made = await call<Booking>('POST', '/appointments', otherOwner, booking())
    expect(made.status, made.raw).toBe(201)
    expect(made.body.number).toBe(`APT-${year}-00001`)
    const mine = await book()
    const forged = await call<Booking>('PATCH', `/appointments/${mine._id}`, advisor, { number: 'APT-26-99999' })
    expect((await call<Booking>('GET', `/appointments/${mine._id}`, advisor)).body.number).toBe(mine.number)
    expect([200, 400]).toContain(forged.status)
  })

  it('are given to each date of a recurring booking, with its services and note', async () => {
    const made = await call<{ id: string; booked: number }>('POST', '/appointment-series', advisor, {
      ...booking({ serviceIds: [oil._id, brakes._id], notes: 'Fleet car' }),
      scheduledDate: '2034-03-01',
      frequency: 'weekly',
      endDate: '2034-03-15',
    })
    expect(made.status, made.raw).toBe(201)
    expect(made.body.booked).toBe(3)
    const listed = await call<{ rows: Booking[] }>('GET', '/appointments?pageSize=200&q=SVK%200204', advisor)
    const dates = listed.body.rows.filter((row) => row.seriesId === made.body.id)
    expect(dates).toHaveLength(3)
    expect(new Set(dates.map((row) => row.number)).size).toBe(3)
    for (const row of dates) {
      expect(row).toMatchObject({ svc: '0204 Oil + 0204 Brakes', estimateHalalas: 45050, notes: 'Fleet car' })
      expect(row.services).toHaveLength(2)
    }
  })
})

describe('what a customer sees of their own booking', () => {
  it('is its number and services, never the note', async () => {
    const mine = await bookOwn(660)
    expect(mine.number).not.toBeNull()
    expect((await call('PATCH', `/appointments/${mine._id}`, advisor, { notes: 'Difficult customer' })).status).toBe(200)

    const read = await call<Booking>('GET', `/appointments/${mine._id}`, customer)
    expect(read.status).toBe(200)
    expect(read.body.services.map((service) => service.label)).toEqual(['0204 Oil'])
    expect(read.raw).not.toContain('Difficult')

    const history = await call('GET', `/appointments/${mine._id}/history`, customer)
    expect(history.raw).not.toContain('Difficult')
    /* The workshop's own history still says it. */
    expect((await call('GET', `/appointments/${mine._id}/history`, manager)).raw).toContain('Difficult')
  })

  it('is not another customer’s services', async () => {
    const theirs = await book({ serviceIds: [oil._id] })
    expect((await call('GET', `/appointments/${theirs._id}`, customer)).status).toBe(404)
  })
})
