/** A job card is linked to a vehicle in the register (audit W11), on the server.
 *
 *  A new card names a vehicle or a plate. An old card with neither is linked by
 *  an edit, by picking the car or by its plate, and then stands in that car's
 *  history. A card opened from a booking is not asked, and linking it later
 *  never makes the booker the car's owner. */
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { JOB_VEHICLE_REQUIRED, JOB_VEHICLE_REQUIRED_AR } from '@salis/contract/rules'
import { asPlatform, call, insertCustomer, SEED, startKit, type Kit } from './crm-loyalty-kit'
import { testPlate } from './plates'

let kit: Kit
let advisor: string
let customer: string

beforeAll(async () => {
  kit = await startKit()
  advisor = await kit.token('advisor')
  customer = await insertCustomer(kit, { name: 'Jvl Customer' })
}, 120_000)

afterAll(async () => {
  await kit?.close()
})

/** A card from before a new one had to name its vehicle. */
async function oldCard(position: { stage: string; status: string } = { stage: 'repair', status: 'in_progress' }): Promise<string> {
  const id = ulid()
  await asPlatform(
    kit,
    sql`insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_label, service, stage, status)
        values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`JVL-${id.slice(-8)}`}, ${customer}, 'Jvl Customer', 'Toyota Corolla', 'repair',
                ${position.stage}, ${position.status})`,
  )
  return id
}

async function registeredCar(plate: string, customerId: string | null = customer): Promise<string> {
  const id = ulid()
  await asPlatform(
    kit,
    sql`insert into vehicles (id, org_id, branch_id, plate, make_model, customer_id)
        values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${plate}, 'Toyota Corolla', ${customerId})`,
  )
  return id
}

const edit = (jobId: string, body: Record<string, unknown>, bearer = advisor) => call(kit.app, 'PATCH', `/jobs/${jobId}`, bearer, body)
const linkOf = async (jobId: string) =>
  (await asPlatform<{ vehicle_id: string | null }>(kit, sql`select vehicle_id from job_cards where id = ${jobId}`))[0]!.vehicle_id
const ownerOf = async (vehicleId: string) =>
  (await asPlatform<{ customer_id: string | null }>(kit, sql`select customer_id from vehicles where id = ${vehicleId}`))[0]!.customer_id
const historyOf = async (vehicleId: string) =>
  ((await call(kit.app, 'GET', `/jobs?filter[vehicleId]=${vehicleId}`, advisor)).body.rows as { _id: string }[]).map((row) => row._id)

describe('a new job card', () => {
  const body = { customerName: 'Walk In', vehicleLabel: 'Toyota Corolla', service: 'repair', odometerKm: 1000 }

  it('with neither a vehicle nor a plate is refused, in both languages', async () => {
    for (const none of [{}, { vehiclePlate: '   ' }]) {
      const refused = await call(kit.app, 'POST', '/jobs', advisor, { ...body, ...none })
      expect(refused.status).toBe(400)
      expect(refused.body.error.field).toBe('vehiclePlate')
    }
    const refused = await call(kit.app, 'POST', '/jobs', advisor, body)
    expect(refused.body.error).toMatchObject({
      message: JOB_VEHICLE_REQUIRED,
      messages: { en: JOB_VEHICLE_REQUIRED, ar: JOB_VEHICLE_REQUIRED_AR },
    })
  })

  it('opens with either one', async () => {
    const car = await registeredCar(testPlate())
    for (const one of [{ vehicleId: car }, { vehiclePlate: testPlate() }]) {
      const opened = await call(kit.app, 'POST', '/jobs', advisor, { ...body, ...one })
      expect(opened.status, opened.raw).toBe(201)
      expect(await linkOf(opened.body._id)).not.toBeNull()
    }
  })
})

describe('an old card with no vehicle', () => {
  it('is linked by picking the car, and is then in its history', async () => {
    const job = await oldCard()
    const car = await registeredCar(testPlate())
    expect(await historyOf(car)).toEqual([])
    const linked = await edit(job, { vehicleId: car })
    expect(linked.status, linked.raw).toBe(200)
    expect(linked.body.vehicleId).toBe(car)
    expect(await historyOf(car)).toEqual([job])
  })

  it('is linked by the plate, in the register or new to it', async () => {
    const plate = testPlate()
    const car = await registeredCar(plate)
    const job = await oldCard()
    expect((await edit(job, { vehiclePlate: plate.toLowerCase().replace(' ', '-') })).status).toBe(200)
    expect(await linkOf(job)).toBe(car)

    const other = await oldCard()
    expect((await edit(other, { vehiclePlate: testPlate() })).status).toBe(200)
    const added = await linkOf(other)
    expect(added).not.toBeNull()
    expect(await ownerOf(added!)).toBe(customer)
  })

  it('keeps another customer’s car theirs', async () => {
    const somebody = await insertCustomer(kit)
    const car = await registeredCar(testPlate(), somebody)
    const job = await oldCard()
    expect((await edit(job, { vehicleId: car })).status).toBe(200)
    expect(await ownerOf(car)).toBe(somebody)
  })

  it('can still have another field corrected first', async () => {
    const job = await oldCard()
    expect((await edit(job, { priority: 'high' })).status).toBe(200)
    expect(await linkOf(job)).toBeNull()
  })

  it('is linked when closed, as a closed card’s other fields are edited, and not by a technician', async () => {
    const job = await oldCard({ stage: 'closed', status: 'delivered' })
    const car = await registeredCar(testPlate())
    const technician = await kit.token('technician', { sub: SEED.techUserId })
    expect([403, 404]).toContain((await edit(job, { vehicleId: car }, technician)).status)
    expect(await linkOf(job)).toBeNull()
    expect((await edit(job, { priority: 'low' })).status).toBe(200)
    expect((await edit(job, { vehicleId: car })).status).toBe(200)
    expect(await linkOf(job)).toBe(car)
  })
})

describe('a card made from a booking', () => {
  it('opens as before, and linking it later takes no owner from the booking', async () => {
    const booking = await call(kit.app, 'POST', '/appointments', advisor, {
      scheduledDate: new Date(Date.now() + 6 * 86_400_000).toISOString().slice(0, 10),
      timeLabel: '9:00 AM', startMinute: 540, durationMins: 30,
      customerId: customer, customerName: 'Jvl Customer', vehicleLabel: 'Toyota Corolla', plate: testPlate(),
      serviceLabel: 'Oil change', bay: 'Jvl Bay', status: 'confirmed',
    })
    expect(booking.status, booking.raw).toBe(201)
    const card = await call(kit.app, 'POST', `/appointments/${booking.body._id}/job-card`, advisor, { service: 'maintenance' })
    expect(card.status, card.raw).toBe(201)
    const booked = await linkOf(card.body._id)
    expect(booked).not.toBeNull()
    expect(await ownerOf(booked!)).toBeNull()

    /* A booked card that could not be linked, as when its plate is another branch's. */
    await asPlatform(kit, sql`update job_cards set vehicle_id = null where id = ${card.body._id}`)
    const car = await registeredCar(testPlate(), null)
    expect((await edit(card.body._id, { vehicleId: car })).status).toBe(200)
    expect(await linkOf(card.body._id)).toBe(car)
    expect(await ownerOf(car)).toBeNull()
  })
})
