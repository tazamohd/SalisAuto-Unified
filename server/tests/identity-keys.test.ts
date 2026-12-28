/** drizzle/0185: phones, plates and SKUs unique per tenant on their key, and
 *  job cards linked to the vehicle register.
 *
 *  Four things are pinned here:
 *
 *  1. The SQL key functions and the contract's TypeScript agree on one table
 *     of cases (`packages/contract/test/identity-key-cases.ts`).
 *  2. Through the API, a value typed another way is the same record: a 409 on
 *     the field, and a customer's phone is stored in E.164.
 *  3. A job card opened by plate links to the register — or registers the car
 *     — and a card opened for a customer gives an ownerless car its owner,
 *     except a card opened from a booking.
 *     Only a caller who may edit vehicles assigns that owner.
 *  4. The migration itself, run over data that already collides, flags the
 *     later rows instead of failing or deleting anything, and back-fills only
 *     the links that are certain — never an owner from a matching name. */
import { readFileSync, readdirSync, mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import { ulid } from 'ulid'
import { normalizePhone, phoneKey, plateKey, skuKey } from '@salis/contract'
import { PHONE_CASES, PLATE_CASES, SKU_CASES } from '../../packages/contract/test/identity-key-cases'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { resolveJobVehicle } from '../src/vehicle-registry'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness
let admin: postgres.Sql

beforeAll(async () => {
  h = await startHarness()
  admin = postgres(h.env.DATABASE_ADMIN_URL ?? h.env.DATABASE_URL, { max: 1, onnotice: () => {} })
}, 120_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await h?.close()
})

function req(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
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

const errorOf = (response: { json(): unknown }) =>
  (response.json() as { error: { code: string; field?: string; message: string } }).error

/** A number no seeded customer holds, in local form. */
let serial = 0
const localMobile = () => `05${String(70_000_000 + Date.now() % 10_000_000 + (serial += 1)).slice(-8)}`
const freshPlate = () => `TST ${String((Date.now() + (serial += 1)) % 10_000).padStart(4, '0')}`

describe('the SQL key functions match the contract', () => {
  it.each(PHONE_CASES)('phone %j', async (input, e164, key) => {
    const [row] = await admin`select public.salis_phone_e164(${input}) as e164, public.salis_phone_key(${input}) as key`
    expect(row).toEqual({ e164, key })
    expect(normalizePhone(input)).toBe(e164)
    expect(phoneKey(input)).toBe(key)
  })

  it.each(PLATE_CASES)('plate %j', async (input, key) => {
    const [row] = await admin`select public.salis_plate_key(${input}) as key`
    expect(row?.key).toBe(key)
    expect(plateKey(input)).toBe(key)
  })

  it.each(SKU_CASES)('sku %j', async (input, key) => {
    const [row] = await admin`select public.salis_sku_key(${input}) as key`
    expect(row?.key).toBe(key)
    expect(skuKey(input)).toBe(key)
  })
})

describe('unique per tenant on the key', () => {
  it('stores a customer phone in E.164 and refuses the same number typed another way', async () => {
    const owner = await h.token('owner')
    const local = localMobile()
    const first = await req('POST', '/customers', owner, { name: 'Key Customer', phone: local.replace(/(\d{3})(\d{3})/, '$1 $2 ') })
    expect(first.statusCode, first.body).toBe(201)
    const e164 = `+966${local.slice(1)}`
    /* Stored in E.164, presented the way the design writes it. */
    const [stored] = await admin`select phone from customers where id = ${(first.json() as { _id: string })._id}`
    expect(stored?.phone).toBe(e164)
    expect((first.json() as { phone: string }).phone).toBe(`+966 ${local.slice(1, 3)} ${local.slice(3, 6)} ${local.slice(6)}`)

    const again = await req('POST', '/customers', owner, { name: 'Key Customer Twin', phone: `00966 ${local.slice(1)}` })
    expect(again.statusCode, again.body).toBe(409)
    expect(errorOf(again).field).toBe('phone')

    /* Another tenant's customer is that tenant's business. */
    const neighbour = await h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const theirs = await req('POST', '/customers', neighbour, { name: 'Neighbour Customer', phone: local })
    expect(theirs.statusCode, theirs.body).toBe(201)
  })

  it('refuses a plate typed in another case or spacing, and frees a deleted car’s plate', async () => {
    const owner = await h.token('owner')
    const plate = freshPlate()
    const first = await req('POST', '/vehicles', owner, { plate, makeModel: 'Toyota Camry 2022' })
    expect(first.statusCode, first.body).toBe(201)

    const again = await req('POST', '/vehicles', owner, { plate: plate.toLowerCase().replace(' ', '-'), makeModel: 'Toyota Camry' })
    expect(again.statusCode, again.body).toBe(409)
    expect(errorOf(again).field).toBe('plate')

    const removed = await req('DELETE', `/vehicles/${(first.json() as { _id: string })._id}`, owner)
    expect([200, 204]).toContain(removed.statusCode)
    const reRegistered = await req('POST', '/vehicles', owner, { plate: plate.replace(' ', ''), makeModel: 'Toyota Camry 2022' })
    expect(reRegistered.statusCode, reRegistered.body).toBe(201)
  })

  it('refuses a SKU typed in another case', async () => {
    const owner = await h.token('owner')
    const sku = `KEY-${Date.now() % 100_000}-a`
    const first = await req('POST', '/inventory', owner, { name: 'Key filter', sku, priceHalalas: 1000, costHalalas: 600 })
    expect(first.statusCode, first.body).toBe(201)
    const again = await req('POST', '/inventory', owner, { name: 'Key filter twin', sku: sku.toUpperCase(), priceHalalas: 1000, costHalalas: 600 })
    expect(again.statusCode, again.body).toBe(409)
    expect(errorOf(again).field).toBe('sku')
  })

  it('catches a CSV row that matches a record on file only by key', async () => {
    const owner = await h.token('owner')
    const local = localMobile()
    const created = await req('POST', '/customers', owner, { name: 'CSV Existing', phone: local })
    expect(created.statusCode, created.body).toBe(201)
    const csv = `name,phone\nCSV New,+966 ${local.slice(1)}\n`
    const response = await req('POST', '/data-import/customers?dryRun=true', owner, { csv })
    expect(response.statusCode, response.body).toBe(200)
    const result = response.json() as { valid: number; errors: { column: string; message: string }[] }
    expect(result.valid).toBe(0)
    expect(result.errors[0]?.column).toBe('phone')
  })
})

describe('job cards link to the vehicle register', () => {
  async function customer(bearer: string): Promise<{ id: string; name: string }> {
    const response = await req('POST', '/customers', bearer, { name: `Owner ${serial += 1}`, phone: localMobile() })
    expect(response.statusCode, response.body).toBe(201)
    const row = response.json() as { _id: string; name: string }
    return { id: row._id, name: row.name }
  }

  async function vehicleRow(id: string) {
    const [row] = await admin`select id, plate, customer_id, owner_name, make_model from vehicles where id = ${id}`
    return row
  }

  async function jobVehicleId(jobId: string): Promise<string | null> {
    const [row] = await admin`select vehicle_id from job_cards where id = ${jobId}`
    return (row?.vehicle_id as string | null) ?? null
  }

  const openJob = (bearer: string, body: Record<string, unknown>) =>
    req('POST', '/jobs', bearer, { service: 'maintenance', vehicleLabel: 'Hyundai Elantra 2021', odometerKm: 1000, ...body })

  it('finds the registered car by plate, however it is typed, and gives it its owner', async () => {
    const owner = await h.token('owner')
    const plate = freshPlate()
    const car = await req('POST', '/vehicles', owner, { plate, makeModel: 'Hyundai Elantra 2021' })
    expect(car.statusCode, car.body).toBe(201)
    const carId = (car.json() as { _id: string })._id
    const who = await customer(owner)

    const job = await openJob(await h.token('frontdesk'), {
      customerId: who.id,
      customerName: who.name,
      vehiclePlate: plate.toLowerCase().replace(' ', ''),
    })
    expect(job.statusCode, job.body).toBe(201)
    expect(await jobVehicleId((job.json() as { _id: string })._id)).toBe(carId)
    const linked = await vehicleRow(carId)
    expect(linked?.customer_id).toBe(who.id)
  })

  it('registers a plate the register does not hold, owned by the card’s customer', async () => {
    const owner = await h.token('owner')
    const who = await customer(owner)
    const plate = freshPlate()
    const job = await openJob(await h.token('advisor'), { customerId: who.id, customerName: who.name, vehiclePlate: plate })
    expect(job.statusCode, job.body).toBe(201)
    const vehicleId = await jobVehicleId((job.json() as { _id: string })._id)
    expect(vehicleId).not.toBeNull()
    const registered = await vehicleRow(vehicleId!)
    expect(registered).toMatchObject({ plate, customer_id: who.id, owner_name: who.name, make_model: 'Hyundai Elantra 2021' })
  })

  it('leaves an owned car’s owner alone', async () => {
    const owner = await h.token('owner')
    const first = await customer(owner)
    const second = await customer(owner)
    const plate = freshPlate()
    const car = await req('POST', '/vehicles', owner, { plate, makeModel: 'Kia K5', customerId: first.id, ownerName: first.name })
    expect(car.statusCode, car.body).toBe(201)
    const carId = (car.json() as { _id: string })._id
    const job = await openJob(owner, { customerId: second.id, customerName: second.name, vehicleId: carId })
    expect(job.statusCode, job.body).toBe(201)
    expect((await vehicleRow(carId))?.customer_id).toBe(first.id)
  })

  it('does not let a technician editing a card make a customer the car’s owner', async () => {
    const owner = await h.token('owner')
    const plate = freshPlate()
    const car = await req('POST', '/vehicles', owner, { plate, makeModel: 'Mazda 6' })
    expect(car.statusCode, car.body).toBe(201)
    const carId = (car.json() as { _id: string })._id
    const who = await customer(owner)
    const [tech] = await admin`select id from technicians where org_id = ${SEED.orgId} and user_id = ${SEED.techUserId} and deleted_at is null limit 1`
    expect(tech, 'the seed links a technician record to the demo technician').toBeDefined()
    const opened = await openJob(owner, { customerId: who.id, customerName: who.name, assignedTechId: tech!.id })
    expect(opened.statusCode, opened.body).toBe(201)
    const jobId = (opened.json() as { _id: string })._id

    const technician = await h.token('technician', { sub: SEED.techUserId })
    const edited = await req('PATCH', `/jobs/${jobId}`, technician, { vehicleId: carId })
    expect(edited.statusCode, edited.body).toBe(200)
    expect(await jobVehicleId(jobId)).toBe(carId)
    const after = await vehicleRow(carId)
    expect(after?.customer_id).toBeNull()
    const [linked] = await admin`select count(*)::int as n from audit_log where entity_id = ${carId} and after->>'event' = 'owner_linked_from_job_card'`
    expect(linked?.n).toBe(0)
  })

  it('links a card opened from a booking to the car by the booking’s plate', async () => {
    const owner = await h.token('owner')
    const plate = freshPlate()
    const car = await req('POST', '/vehicles', owner, { plate, makeModel: 'GMC Yukon' })
    expect(car.statusCode, car.body).toBe(201)
    const booking = await req('POST', '/appointments', owner, {
      scheduledDate: '2027-03-01',
      timeLabel: '9:00 AM',
      startMinute: 540,
      durationMins: 60,
      customerName: 'Booked Walk-in',
      vehicleLabel: 'GMC Yukon',
      plate: plate.toLowerCase(),
      serviceLabel: 'Full service',
      bay: `Bay K${serial += 1}`,
      status: 'confirmed',
    })
    expect(booking.statusCode, booking.body).toBe(201)
    const job = await req('POST', `/appointments/${(booking.json() as { _id: string })._id}/job-card`, owner, { service: 'maintenance' })
    expect(job.statusCode, job.body).toBe(201)
    expect(await jobVehicleId((job.json() as { _id: string })._id)).toBe((car.json() as { _id: string })._id)
  })

  it('does not let a booking make its customer the owner of a registered car', async () => {
    const owner = await h.token('owner')
    const plate = freshPlate()
    const car = await req('POST', '/vehicles', owner, { plate, makeModel: 'Toyota Land Cruiser' })
    expect(car.statusCode, car.body).toBe(201)
    const carId = (car.json() as { _id: string })._id
    const who = await customer(owner)
    /* A booking the customer made for themselves with the plate of a car that is
     * not theirs, as the desk's route let them until 2026-12-26; the counter
     * then opens the card from it. */
    const userId = ulid()
    await admin`insert into users (id, org_id, branch_id, email, name, role, customer_id)
                values (${userId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`claim-${userId}@example.sa`}, ${who.name}, 'customer', ${who.id})`
    const bookingId = ulid()
    await admin`insert into appointments (id, org_id, branch_id, created_by, customer_id, scheduled_date, time_label, start_minute, duration_mins,
                                          customer_name, vehicle_label, plate, service_label, bay, status)
                values (${bookingId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${userId}, ${who.id}, '2027-03-02', '10:00 AM', 600, 60,
                        ${who.name}, 'Toyota Land Cruiser', ${plate}, 'Oil change', ${`Bay C${serial += 1}`}, 'confirmed')`
    const job = await req('POST', `/appointments/${bookingId}/job-card`, owner, { service: 'maintenance' })
    expect(job.statusCode, job.body).toBe(201)
    expect(await jobVehicleId((job.json() as { _id: string })._id)).toBe(carId)
    expect((await vehicleRow(carId))?.customer_id).toBeNull()
    const [linked] = await admin`select count(*)::int as n from audit_log where entity_id = ${carId} and after->>'event' = 'owner_linked_from_job_card'`
    expect(linked?.n).toBe(0)
  })

  it('refuses a vehicle id this tenant does not hold', async () => {
    const neighbour = await h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const theirs = await req('POST', '/vehicles', neighbour, { plate: freshPlate(), makeModel: 'Nissan Patrol' })
    expect(theirs.statusCode, theirs.body).toBe(201)
    const job = await openJob(await h.token('owner'), {
      customerName: 'Walk-in',
      vehicleId: (theirs.json() as { _id: string })._id,
    })
    expect(job.statusCode, job.body).toBe(404)
  })

  it('opens a booking’s card unlinked when its plate is registered in a branch the caller cannot see', async () => {
    const plate = freshPlate()
    const car = await req('POST', '/vehicles', await h.token('owner', { branchId: SEED.secondBranchId }), { plate, makeModel: 'Lexus LX' })
    expect(car.statusCode, car.body).toBe(201)
    const carId = (car.json() as { _id: string })._id
    const [placed] = await admin`select branch_id from vehicles where id = ${carId}`
    expect(placed?.branch_id, 'the car sits in the second branch').toBe(SEED.secondBranchId)

    /* An advisor is branch-scoped: the main-branch advisor cannot see the car,
     * but the plate index is organization-wide. */
    const advisor = await h.token('advisor', { branchId: SEED.mainBranchId })
    const booking = await req('POST', '/appointments', advisor, {
      scheduledDate: '2027-03-03',
      timeLabel: '11:00 AM',
      startMinute: 660,
      durationMins: 60,
      customerName: 'Walk-in',
      vehicleLabel: 'Lexus LX',
      plate,
      serviceLabel: 'Inspection',
      bay: `Bay B${serial += 1}`,
      status: 'confirmed',
    })
    expect(booking.statusCode, booking.body).toBe(201)
    const job = await req('POST', `/appointments/${(booking.json() as { _id: string })._id}/job-card`, advisor, { service: 'maintenance' })
    expect(job.statusCode, job.body).toBe(201)
    expect(await jobVehicleId((job.json() as { _id: string })._id)).toBeNull()
    const [count] = await admin`select count(*)::int as n from vehicles where plate_key = public.salis_plate_key(${plate})`
    expect(count?.n).toBe(1)
  })

  it('links the visible winner when two requests register the same plate at once', async () => {
    const plate = freshPlate()
    const winnerId = ulid()
    const principal = { ...systemPrincipal(SEED.orgId, SEED.systemUserId), branchId: SEED.mainBranchId }

    let inserted!: () => void
    const winnerInserted = new Promise<void>((resolve) => {
      inserted = resolve
    })
    let release!: () => void
    const commitGate = new Promise<void>((resolve) => {
      release = resolve
    })

    /* The winner inserts the plate and keeps its transaction open. */
    const winner = withTenant(h.handle.db, systemPrincipal(SEED.orgId, SEED.systemUserId), async (tx) => {
      await tx.execute(sql`
        insert into vehicles (id, org_id, branch_id, plate, make_model, owner_name, created_by, updated_by)
        values (${winnerId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${plate}, 'Concurrent Winner', '',
                ${SEED.systemUserId}, ${SEED.systemUserId})
      `)
      inserted()
      await commitGate
    })

    await winnerInserted
    /* The loser cannot see the uncommitted row: it misses the plate, attempts
     * the same insert, and blocks on the plate index until the winner commits. */
    const loser = withTenant(h.handle.db, principal, (tx) =>
      resolveJobVehicle(tx, principal, { vehiclePlate: plate, vehicleLabel: 'Concurrent Loser' }),
    )

    let blocked = 0
    try {
      for (let attempt = 0; attempt < 100 && blocked === 0; attempt += 1) {
        const [waiting] = await admin`select count(*)::int as n from pg_stat_activity
          where datname = current_database() and wait_event_type = 'Lock' and query ilike '%insert into "vehicles"%'`
        blocked = waiting?.n ?? 0
        if (blocked === 0) await new Promise((resolve) => setTimeout(resolve, 50))
      }
      expect(blocked, 'the losing insert waits on the plate index').toBeGreaterThan(0)
    } finally {
      release()
    }
    await winner
    expect(await loser).toBe(winnerId)
  })
})

/* ───────────────────────────────────────────── the migration over real data */

describe('drizzle/0185 over data that already collides', () => {
  const drizzleDir = fileURLToPath(new URL('../drizzle', import.meta.url))
  const migration = readFileSync(path.join(drizzleDir, '0185_identity_keys_vehicle_links.sql'), 'utf8')
  let scratch: postgres.Sql
  let database: string
  let folder: string
  const notices: string[] = []

  beforeAll(async () => {
    /* A database migrated to 0184 only: the journal is cut before 0185 in a
     * copy of the folder, so the drizzle migrator stops there and 0185 is
     * applied by hand below, once the colliding data is in place. Later
     * migrations must not run here: they can depend on what 0185 creates
     * (0219's plate guard calls salis_plate_key()). */
    folder = mkdtempSync(path.join(tmpdir(), 'salis-0185-'))
    cpSync(drizzleDir, folder, { recursive: true })
    for (const file of readdirSync(folder)) if (file.endsWith('.sql') && file >= '0185_') rmSync(path.join(folder, file))
    const journalPath = path.join(folder, 'meta', '_journal.json')
    const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { tag: string }[] }
    journal.entries = journal.entries.filter((entry) => entry.tag < '0185_')
    writeFileSync(journalPath, JSON.stringify(journal))

    database = `salis_0185_${ulid().toLowerCase().slice(-10)}`
    await admin.unsafe(`create database "${database}"`)
    const url = new URL(h.env.DATABASE_ADMIN_URL ?? h.env.DATABASE_URL)
    url.pathname = `/${database}`
    scratch = postgres(url.toString(), {
      max: 1,
      onnotice: (notice) => {
        if (typeof notice.message === 'string') notices.push(notice.message)
      },
    })
    await migrate(drizzle(scratch), { migrationsFolder: folder })
  }, 300_000)

  afterAll(async () => {
    await scratch?.end({ timeout: 5 })
    if (database) await admin.unsafe(`drop database if exists "${database}" with (force)`)
    if (folder) rmSync(folder, { recursive: true, force: true })
  })

  it('flags the later of each colliding pair, rewrites customer and staff sign-in phones, links what is certain and drops nothing', async () => {
    const org = ulid()
    const other = ulid()
    const t = (minutes: number) => new Date(Date.UTC(2026, 0, 1, 0, minutes)).toISOString()
    const id = () => ulid()
    const ids = {
      custA: id(), custB: id(), custOther: id(), custNamed: id(), custTwinName1: id(), custTwinName2: id(),
      vehA: id(), vehB: id(), vehDeleted: id(), vehOwnerless: id(), vehAmbiguous: id(), vehParty: id(),
      partA: id(), partB: id(), appt: id(), jobByPlate: id(), jobByLabel: id(), jobUnlinked: id(),
      staffOld: id(), staffTaken: id(), staffHolder: id(), staffDeleted: id(), staffElsewhere: id(),
    }
    await scratch.begin(async (tx) => {
      await tx`select set_config('app.scope', 'platform', true)`
      for (const o of [org, other]) {
        await tx`insert into organizations (id, name, slug) values (${o}, ${`Org ${o}`}, ${`org-${o.toLowerCase()}`})`
      }
      /* Staff sign-in phones the old login normaliser stored as +96605… */
      const user = (uid: string, o: string, phone: string, deleted = false) =>
        tx`insert into users (id, org_id, email, name, role, phone, deleted_at)
           values (${uid}, ${o}, ${`${uid.toLowerCase()}@example.test`}, 'Staff', 'advisor', ${phone}, ${deleted ? t(99) : null})`
      await user(ids.staffOld, org, '+9660550000001')
      await user(ids.staffElsewhere, other, '+966550000001')
      await user(ids.staffTaken, org, '+9660550000002')
      await user(ids.staffHolder, org, '+966550000002')
      await user(ids.staffDeleted, org, '+9660550000003', true)

      const customer = (cid: string, o: string, name: string, phone: string, at: string) =>
        tx`insert into customers (id, org_id, name, phone, created_at) values (${cid}, ${o}, ${name}, ${phone}, ${at})`
      await customer(ids.custA, org, 'Ahmed First', '+966551234567', t(1))
      await customer(ids.custB, org, 'Ahmed Again', '055 123 4567', t(2))
      await customer(ids.custOther, other, 'Elsewhere', '0551234567', t(3))
      await customer(ids.custNamed, org, 'Sara Owner', '0560000001', t(4))
      await customer(ids.custTwinName1, org, 'Same Name', '0560000002', t(5))
      await customer(ids.custTwinName2, org, 'same name ', '0560000003', t(6))

      const vehicle = (vid: string, name: string, plate: string, at: string, extra: { owner?: string; deleted?: boolean; customer?: string } = {}) =>
        tx`insert into vehicles (id, org_id, plate, make_model, owner_name, customer_id, created_at, deleted_at)
           values (${vid}, ${org}, ${plate}, ${name}, ${extra.owner ?? null}, ${extra.customer ?? null}, ${at}, ${extra.deleted ? t(99) : null})`
      await vehicle(ids.vehA, 'Toyota Camry', 'RUH 4821', t(1), { customer: ids.custA })
      await vehicle(ids.vehB, 'Toyota Camry', 'ruh4821', t(2))
      await vehicle(ids.vehDeleted, 'Old Car', 'RUH-4821', t(0), { deleted: true })
      await vehicle(ids.vehOwnerless, 'Honda Accord', 'JED 1000', t(3), { owner: ' sara owner' })
      await vehicle(ids.vehAmbiguous, 'Kia Rio', 'DMM 2000', t(4), { owner: 'Same Name' })
      await vehicle(ids.vehParty, 'Lexus ES', 'RUH 3000', t(5))
      await tx`insert into vehicle_parties (id, org_id, vehicle_id, role, party_type, party_id)
               values (${id()}, ${org}, ${ids.vehParty}, 'legal_owner', 'customer', ${ids.custNamed})`

      await tx`insert into parts (id, org_id, name, sku, created_at) values (${ids.partA}, ${org}, 'Filter', 'abc-100', ${t(1)})`
      await tx`insert into parts (id, org_id, name, sku, created_at) values (${ids.partB}, ${org}, 'Filter', 'ABC-100', ${t(2)})`

      await tx`insert into appointments (id, org_id, scheduled_date, time_label, start_minute, duration_mins, customer_name, vehicle_label, plate, service_label, bay, status)
               values (${ids.appt}, ${org}, '2026-01-02', '09:00', 540, 60, 'Ahmed First', 'Honda Accord', 'jed-1000', 'Oil', 'Bay 1', 'completed')`
      const job = (jid: string, code: string, extra: { appt?: string; customer?: string; label: string }) =>
        tx`insert into job_cards (id, org_id, code, customer_id, customer_name, vehicle_label, service, appointment_id)
           values (${jid}, ${org}, ${code}, ${extra.customer ?? null}, 'Someone', ${extra.label}, 'maintenance', ${extra.appt ?? null})`
      await job(ids.jobByPlate, 'J0184A', { appt: ids.appt, label: 'Honda Accord' })
      await job(ids.jobByLabel, 'J0184B', { customer: ids.custA, label: 'toyota camry' })
      await job(ids.jobUnlinked, 'J0184C', { customer: ids.custB, label: 'Something else' })
    })

    await scratch.begin(async (tx) => {
      for (const statement of migration.split('--> statement-breakpoint')) {
        if (statement.trim()) await tx.unsafe(statement)
      }
    })

    const customers = await scratch`select id, phone, duplicate_of_id from customers where org_id in (${org}, ${other}) order by created_at`
    expect(customers).toHaveLength(6)
    const byId = new Map(customers.map((row) => [row.id as string, row]))
    expect(byId.get(ids.custA)).toMatchObject({ phone: '+966551234567', duplicate_of_id: null })
    expect(byId.get(ids.custB)).toMatchObject({ phone: '+966551234567', duplicate_of_id: ids.custA })
    expect(byId.get(ids.custOther)).toMatchObject({ phone: '+966551234567', duplicate_of_id: null })

    const vehicles = new Map(
      (await scratch`select id, duplicate_of_id, customer_id, deleted_at from vehicles where org_id = ${org}`).map((row) => [row.id as string, row]),
    )
    expect(vehicles.size).toBe(6)
    expect(vehicles.get(ids.vehA)?.duplicate_of_id).toBeNull()
    expect(vehicles.get(ids.vehB)?.duplicate_of_id).toBe(ids.vehA)
    /* A deleted car is outside the index: neither flagged nor chosen. */
    expect(vehicles.get(ids.vehDeleted)?.duplicate_of_id).toBeNull()
    /* A customer's name matching the car's owner name is not proof: a
     * customer can rename themselves in the portal. Left for staff. */
    expect(vehicles.get(ids.vehOwnerless)?.customer_id).toBeNull()
    expect(vehicles.get(ids.vehAmbiguous)?.customer_id).toBeNull()
    expect(vehicles.get(ids.vehParty)?.customer_id).toBe(ids.custNamed)

    const parts = new Map((await scratch`select id, duplicate_of_id from parts where org_id = ${org}`).map((row) => [row.id as string, row]))
    expect(parts.get(ids.partB)?.duplicate_of_id).toBe(ids.partA)

    const jobs = new Map((await scratch`select id, vehicle_id from job_cards where org_id = ${org}`).map((row) => [row.id as string, row]))
    expect(jobs.get(ids.jobByPlate)?.vehicle_id).toBe(ids.vehOwnerless)
    expect(jobs.get(ids.jobByLabel)?.vehicle_id).toBe(ids.vehA)
    expect(jobs.get(ids.jobUnlinked)?.vehicle_id).toBeNull()

    const staff = new Map(
      (await scratch`select id, phone from users where org_id in (${org}, ${other})`).map((row) => [row.id as string, row.phone]),
    )
    /* Rewritten, though another organization holds the same number. */
    expect(staff.get(ids.staffOld)).toBe('+966550000001')
    expect(staff.get(ids.staffElsewhere)).toBe('+966550000001')
    /* Another live account here already has it: left for a person, and counted. */
    expect(staff.get(ids.staffTaken)).toBe('+9660550000002')
    expect(staff.get(ids.staffHolder)).toBe('+966550000002')
    /* A removed account is left as it was. */
    expect(staff.get(ids.staffDeleted)).toBe('+9660550000003')
    expect(notices.some((n) => n.includes('0185 staff sign-in phones: 1 live account(s)'))).toBe(true)

    expect(notices.some((n) => n.includes('1 customer(s) share a phone') && n.includes('1 vehicle(s) a plate') && n.includes('1 part(s) a SKU'))).toBe(true)

    /* From now on the index holds: a third Ahmed is refused. */
    await expect(
      scratch.begin(async (tx) => {
        await tx`select set_config('app.scope', 'platform', true)`
        await tx`insert into customers (id, org_id, name, phone) values (${id()}, ${org}, 'Ahmed Third', '00966551234567')`
      }),
    ).rejects.toMatchObject({ constraint_name: 'customers_org_phone_idx' })
  })
})
