/** WF2: a booking carries everything into its job card, from the arrivals list.
 *
 *  The desk marks the visitor arrived, calls the ticket, opens the card from the
 *  booking and serves the ticket with it. The card holds the booking's customer,
 *  car, year, plate and technician, the booking is completed and named by the
 *  card, and no order of presses gives the booking a second card. */
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { asPlatform, call, insertCustomer, SEED, startKit, type Kit } from './crm-loyalty-kit'
import { testPlate } from './plates'

let kit: Kit
let desk: string
let customer: string
let technician: { id: string; name: string }

beforeAll(async () => {
  kit = await startKit()
  desk = await kit.token('frontdesk')
  customer = await insertCustomer(kit, { name: 'Wf2 Customer' })
  const [tech] = await asPlatform<{ id: string; name: string }>(
    kit,
    sql`select id, name from technicians where org_id = ${SEED.orgId} and branch_id = ${SEED.mainBranchId} and deleted_at is null order by id limit 1`,
  )
  technician = tech!
}, 120_000)

afterAll(async () => {
  await kit?.close()
})

const post = (url: string, body: unknown = {}, bearer = desk) => call(kit.app, 'POST', url, bearer, body)

let day = 5
/** A booking on a day of its own, so the technician and the bay are free. */
async function book(plate: string): Promise<string> {
  day += 1
  const booked = await post('/appointments', {
    scheduledDate: new Date(Date.now() + day * 86_400_000).toISOString().slice(0, 10),
    timeLabel: '9:00 AM', startMinute: 540, durationMins: 30,
    customerId: customer, customerName: 'Wf2 Customer',
    vehicleLabel: 'Toyota RAV4 2023', vehicleBrand: 'Toyota', vehicleSeries: 'RAV4', vehicleYear: 2023, plate,
    technicianId: technician.id, serviceLabel: 'Oil change', bay: 'Wf2 Bay', status: 'confirmed',
  })
  expect(booked.status, booked.raw).toBe(201)
  return booked.body._id
}

/** The booked visitor at the counter: arrived, then called. */
async function calledTicket(appointmentId: string): Promise<string> {
  const arrived = await post(`/appointments/${appointmentId}/arrive`)
  expect(arrived.status, arrived.raw).toBe(201)
  const called = await post(`/reception/queue/${arrived.body.id}/transition`, { to: 'called' })
  expect(called.status, called.raw).toBe(200)
  return arrived.body.id
}

const openCard = (appointmentId: string) => post(`/appointments/${appointmentId}/job-card`, { service: 'oil_change', priority: 'high' })
const serve = (ticketId: string, jobCardId: string) => post(`/reception/queue/${ticketId}/transition`, { to: 'served', jobCardId })
const cardsOf = async (appointmentId: string) =>
  (await call(kit.app, 'GET', `/jobs?filter[appointmentId]=${appointmentId}`, desk)).body.rows as { _id: string }[]

describe('a booked visitor is checked in', () => {
  it('into a card holding the booking’s customer, car, year, plate and technician', async () => {
    const plate = testPlate()
    const appointmentId = await book(plate)
    const ticketId = await calledTicket(appointmentId)

    const card = await openCard(appointmentId)
    expect(card.status, card.raw).toBe(201)
    const read = await call(kit.app, 'GET', `/jobs/${card.body.id}`, desk)
    expect(read.body).toMatchObject({
      appointmentId,
      customerId: customer,
      cust: 'Wf2 Customer',
      veh: 'Toyota RAV4 2023',
      vehicleBrand: 'Toyota',
      vehicleSeries: 'RAV4',
      vehicleYear: 2023,
      plate,
      assignedTechId: technician.id,
      assignedTechName: technician.name,
      svc: 'oil_change',
      pr: 'high',
      stage: 'checkin',
    })

    const booking = await call(kit.app, 'GET', `/appointments/${appointmentId}`, desk)
    expect(booking.body.status).toBe('completed')
    const served = await serve(ticketId, card.body._id)
    expect(served.status, served.raw).toBe(200)
    expect(served.body).toMatchObject({ status: 'served', jobCardId: card.body._id })
  })

  it('linked by its plate, to a registered car or to a new one that waits for its owner', async () => {
    const registered = testPlate()
    const car = await post('/vehicles', { plate: registered, makeModel: 'Toyota RAV4', customerId: customer })
    expect(car.status, car.raw).toBe(201)
    const known = await openCard(await book(registered))
    expect(known.body.vehicleId).toBe(car.body._id)

    const fresh = testPlate()
    const added = await openCard(await book(fresh))
    expect(added.status, added.raw).toBe(201)
    expect(added.body.vehicleId).not.toBeNull()
    const [vehicle] = await asPlatform<{ plate: string; customer_id: string | null; vehicle_year: number }>(
      kit,
      sql`select plate, customer_id, vehicle_year from vehicles where id = ${added.body.vehicleId}`,
    )
    expect(vehicle).toMatchObject({ plate: fresh, customer_id: null, vehicle_year: 2023 })
  })

  it('once, however many counters press at the same moment', async () => {
    const appointmentId = await book(testPlate())
    const presses = await Promise.all([1, 2, 3, 4].map(() => openCard(appointmentId)))
    expect(presses.map((press) => press.status).sort()).toEqual([201, 409, 409, 409])
    expect(await cardsOf(appointmentId)).toHaveLength(1)
  })

  it('once, when the ticket failed after the card was made and the desk presses again', async () => {
    const appointmentId = await book(testPlate())
    const ticketId = await calledTicket(appointmentId)
    const card = await openCard(appointmentId)
    expect(card.status, card.raw).toBe(201)
    /* The ticket never heard of it: the desk presses again. */
    expect((await openCard(appointmentId)).status).toBe(409)
    const found = await cardsOf(appointmentId)
    expect(found.map((row) => row._id)).toEqual([card.body._id])
    expect((await serve(ticketId, found[0]!._id)).body).toMatchObject({ status: 'served', jobCardId: card.body._id })
    expect(await cardsOf(appointmentId)).toHaveLength(1)
  })
})

describe('a walk-in', () => {
  it('still opens a card from what the ticket holds, and is served with it', async () => {
    const plate = testPlate()
    const taken = await post('/reception/queue', {
      customerName: 'Wf2 Customer', customerId: customer, plate, vehicleLabel: 'Toyota Corolla 2020', reason: 'Brake noise',
    })
    expect(taken.status, taken.raw).toBe(201)
    const ticket = taken.body
    expect((await post(`/reception/queue/${ticket.id}/transition`, { to: 'called' })).status).toBe(200)

    const card = await post('/jobs', {
      customerName: ticket.customerName, customerId: ticket.customerId, vehicleLabel: ticket.vehicleLabel,
      vehiclePlate: ticket.plate, complaint: ticket.reason, service: 'repair', odometerKm: 1000,
    })
    expect(card.status, card.raw).toBe(201)
    expect(card.body).toMatchObject({ customerId: customer, appointmentId: null })
    expect((await call(kit.app, 'GET', `/jobs/${card.body.id}`, desk)).body.plate).toBe(plate)
    expect((await serve(ticket.id, card.body._id)).body).toMatchObject({ status: 'served', jobCardId: card.body._id })
  })
})

it('needs both the right to open job cards and the right to edit bookings', async () => {
  const appointmentId = await book(testPlate())
  /* callcenter may edit bookings and open no card; a technician neither. */
  for (const role of ['callcenter', 'technician'] as const) {
    expect((await post(`/appointments/${appointmentId}/job-card`, { service: 'repair' }, await kit.token(role))).status).toBe(403)
  }
  expect(await cardsOf(appointmentId)).toEqual([])
})
