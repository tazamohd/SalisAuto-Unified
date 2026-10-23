/** V5-05: vehicle party roles, end to end.
 *
 *  Three claims, each with its own describe:
 *
 *  1. **0107 keeps every existing link.** The harness migrates an empty
 *     database and then seeds it, so the backfill has nothing to copy at that
 *     point. These tests create owners, drivers and fleet links the old way
 *     (through the routes that existed before 0107), then run 0107's own
 *     backfill statements — read from the migration file, not restated — and
 *     check every link arrived and nothing it copied from changed.
 *  2. **Roles are independent.** One customer holds several roles on one car,
 *     one role holds several parties, and changing one row leaves the others.
 *  3. **The job card and the invoice read the payer from here**, for the day
 *     asked, with the tenancy and portal boundaries intact.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { sql } from 'drizzle-orm'
import { ulid as mintUlid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ulid as ulidSchema } from '@salis/contract'
import { createDb } from '../src/db/client'
import { SEED, startHarness, type Harness } from './harness'
import { client, expectStatus } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const MIGRATION = path.join(
  path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  'drizzle',
  '0104_vehicle_parties.sql',
)

/** 0107's backfill, exactly as the migrator runs it: every statement from the
 *  scope raise to the scope reset. */
function backfillStatements(): string[] {
  const statements = fs
    .readFileSync(MIGRATION, 'utf8')
    .split('--> statement-breakpoint')
    .map((statement) => statement.trim())
  const start = statements.findIndex((s) => s.includes("set_config('app.scope', 'platform', true)"))
  expect(start, '0107 raises the platform scope before its backfill').toBeGreaterThan(-1)
  return statements.slice(start)
}

async function runBackfill(): Promise<void> {
  const admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
  try {
    await admin.db.transaction(async (tx) => {
      for (const statement of backfillStatements()) await tx.execute(sql.raw(statement))
    })
  } finally {
    await admin.close()
  }
}

/** Rows read with the platform scope, deleted ones included — the API hides
 *  soft-deleted rows, and the test needs to see that one was carried over. */
async function rawParties(vehicleId: string) {
  const admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
  try {
    return await admin.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      return (await tx.execute(sql`
        select id, role, party_kind, party_id, party_name, starts_on, ends_on, is_active, deleted_at, org_id
          from vehicle_parties where vehicle_id = ${vehicleId} order by role`)) as unknown as {
        id: string
        role: string
        party_kind: string
        party_id: string
        party_name: string
        starts_on: string | null
        ends_on: string | null
        is_active: boolean
        deleted_at: Date | null
        org_id: string
      }[]
    })
  } finally {
    await admin.close()
  }
}

let seq = 0
const next = () => (seq += 1)
/** `+966 55 818 0001`, `+966 55 818 0002`, … — unique per call, inside the
 *  contract's phone pattern, and outside the seeded customers' numbers. */
const phone = () => `+966 55 818 ${String(next()).padStart(4, '0')}`
const plate = () => `RUH ${String(5000 + next())}`

async function newFleet(name = `V5-05 Fleet ${next()}`) {
  return expectStatus(await api('manager').post('/api/v1/fleets', undefined, { name }), 201) as { _id: string; name: string }
}

async function newCustomer(extra: Record<string, unknown> = {}) {
  return expectStatus(
    await api('frontdesk').post('/api/v1/customers', undefined, { name: `V5-05 Customer ${next()}`, phone: phone(), ...extra }),
    201,
  ) as { _id: string; name: string }
}

async function newVehicle(extra: Record<string, unknown> = {}) {
  return expectStatus(
    await api('owner').post('/api/v1/vehicles', undefined, { plate: plate(), makeModel: 'Toyota Camry 2022', ...extra }),
    201,
  ) as { _id: string; owner: string; customerId: string | null }
}

async function newDriver(vehicleId: string) {
  return expectStatus(
    await api('owner').post('/api/v1/drivers', undefined, {
      name: `V5-05 Driver ${next()}`,
      licenceNumber: `LIC-V505-${seq}`,
      licenceExpiresOn: '2028-01-31',
      vehicleId,
    }),
    201,
  ) as { _id: string; name: string; vehicleId: string }
}

async function addRole(body: Record<string, unknown>, role: Parameters<typeof api>[0] = 'owner') {
  return api(role).post('/api/v1/vehicle-parties', undefined, body)
}

async function listRoles(vehicleId: string) {
  const reply = await api('owner').get('/api/v1/vehicle-parties', undefined, {
    query: { 'filter[vehicleId]': vehicleId, pageSize: 200 },
  })
  return expectStatus(reply, 200) as { rows: { _id: string; role: string; partyKind: string; partyId: string; partyName: string; isActive: boolean }[]; page: { total: number } }
}

/* ─────────────────────────────────────────────────────────────── 1. 0107 */

describe('0107 carries the existing owner, driver and fleet links over', () => {
  let fleet: { _id: string; name: string }
  let customer: { _id: string; name: string }
  let owned: { _id: string }
  let nameOnly: { _id: string }
  let deleted: { _id: string }
  let driver: { _id: string; name: string }

  beforeAll(async () => {
    fleet = await newFleet()
    customer = await newCustomer({ type: 'fleet', fleetId: fleet._id })
    owned = await newVehicle({ customerId: customer._id, ownerName: 'Name On The Vehicle' })
    nameOnly = await newVehicle({ ownerName: 'Walk-in Owner' })
    deleted = await newVehicle({ customerId: customer._id })
    driver = await newDriver(owned._id)
    expectStatus(await api('owner').delete('/api/v1/vehicles/:id', { id: deleted._id }), 204)
    /* Created the old way: no role rows yet. */
    expect((await listRoles(owned._id)).page.total).toBe(0)
    await runBackfill()
  })

  it('makes the vehicle customer its legal owner, under the customer’s name', async () => {
    const rows = (await listRoles(owned._id)).rows
    expect(rows.filter((r) => r.role === 'legal_owner')).toEqual([
      expect.objectContaining({ partyKind: 'customer', partyId: customer._id, partyName: customer.name, isActive: true }),
    ])
  })

  it('makes an assigned MM-01 driver an authorised driver of the vehicle', async () => {
    const rows = (await listRoles(owned._id)).rows
    expect(rows.filter((r) => r.role === 'authorized_driver')).toEqual([
      expect.objectContaining({ partyKind: 'driver', partyId: driver._id, partyName: driver.name }),
    ])
  })

  it('puts the vehicle under its owner’s fleet as the company', async () => {
    const rows = (await listRoles(owned._id)).rows
    expect(rows.filter((r) => r.role === 'company')).toEqual([
      expect.objectContaining({ partyKind: 'fleet', partyId: fleet._id, partyName: fleet.name }),
    ])
    expect(rows).toHaveLength(3)
  })

  it('invents no start date and no link for a vehicle that only carried a typed owner name', async () => {
    const [legal] = await rawParties(owned._id).then((rows) => rows.filter((r) => r.role === 'legal_owner'))
    expect(legal?.starts_on).toBeNull()
    expect(legal?.ends_on).toBeNull()
    expect(await rawParties(nameOnly._id)).toEqual([])
    /* …and the typed name itself is still on the vehicle. */
    const read = expectStatus(await api('owner').get('/api/v1/vehicles/:id', { id: nameOnly._id }), 200) as { owner: string }
    expect(read.owner).toBe('Walk-in Owner')
  })

  it('carries a deleted vehicle’s link as deleted, rather than dropping or reviving it', async () => {
    const rows = await rawParties(deleted._id)
    expect(rows).toHaveLength(2)
    for (const row of rows) expect(row.deleted_at).not.toBeNull()
    expect((await listRoles(deleted._id)).page.total).toBe(0)
  })

  it('changes nothing it copied from', async () => {
    const vehicle = expectStatus(await api('owner').get('/api/v1/vehicles/:id', { id: owned._id }), 200) as {
      customerId: string
      owner: string
    }
    expect(vehicle).toMatchObject({ customerId: customer._id, owner: 'Name On The Vehicle' })
    const onRoster = expectStatus(await api('owner').get('/api/v1/drivers/:id', { id: driver._id }), 200) as { vehicleId: string }
    expect(onRoster.vehicleId).toBe(owned._id)
    const person = expectStatus(await api('frontdesk').get('/api/v1/customers/:id', { id: customer._id }), 200) as { fleetId: string }
    expect(person.fleetId).toBe(fleet._id)
  })

  it('writes ids every ULID-validating route accepts, in the vehicle’s own tenant', async () => {
    for (const row of await rawParties(owned._id)) {
      expect(ulidSchema.safeParse(row.id).success, row.id).toBe(true)
      expect(row.org_id).toBe(SEED.orgId)
    }
  })

  it('adds nothing when it runs again', async () => {
    const before = (await rawParties(owned._id)).length
    await runBackfill()
    expect(await rawParties(owned._id)).toHaveLength(before)
  })
})

/* ──────────────────────────────────────────────────── 2. independent roles */

describe('roles are independent', () => {
  it('lets one customer be legal owner, authorised driver and beneficiary of the same car at once', async () => {
    const person = await newCustomer()
    const car = await newVehicle()
    for (const role of ['legal_owner', 'authorized_driver', 'beneficiary']) {
      expectStatus(await addRole({ vehicleId: car._id, role, partyKind: 'customer', partyId: person._id }), 201)
    }
    const rows = (await listRoles(car._id)).rows
    expect(rows.map((r) => r.role).sort()).toEqual(['authorized_driver', 'beneficiary', 'legal_owner'])
    expect(new Set(rows.map((r) => r.partyId))).toEqual(new Set([person._id]))
  })

  it('lets one role carry several parties — two co-owners', async () => {
    const car = await newVehicle()
    const a = await newCustomer()
    const b = await newCustomer()
    expectStatus(await addRole({ vehicleId: car._id, role: 'legal_owner', partyKind: 'customer', partyId: a._id }), 201)
    expectStatus(await addRole({ vehicleId: car._id, role: 'legal_owner', partyKind: 'customer', partyId: b._id }), 201)
    expect((await listRoles(car._id)).rows.filter((r) => r.role === 'legal_owner')).toHaveLength(2)
  })

  it('refuses the same live role for the same party twice, and allows it again once ended', async () => {
    const car = await newVehicle()
    const person = await newCustomer()
    const body = { vehicleId: car._id, role: 'registered_operator', partyKind: 'customer', partyId: person._id }
    const first = expectStatus(await addRole(body), 201) as { _id: string }
    expectStatus(await addRole(body), 409)
    expectStatus(await api('owner').patch('/api/v1/vehicle-parties/:id', { id: first._id }, { isActive: false }), 200)
    expectStatus(await addRole(body), 201)
  })

  it('deactivating one role leaves the same person’s other roles in force', async () => {
    const car = await newVehicle()
    const person = await newCustomer()
    const owner = expectStatus(await addRole({ vehicleId: car._id, role: 'legal_owner', partyKind: 'customer', partyId: person._id }), 201) as { _id: string }
    expectStatus(await addRole({ vehicleId: car._id, role: 'authorized_driver', partyKind: 'customer', partyId: person._id }), 201)
    expectStatus(await api('owner').patch('/api/v1/vehicle-parties/:id', { id: owner._id }, { isActive: false }), 200)
    const rows = (await listRoles(car._id)).rows
    expect(rows.find((r) => r.role === 'legal_owner')?.isActive).toBe(false)
    expect(rows.find((r) => r.role === 'authorized_driver')?.isActive).toBe(true)
  })

  it('takes the party name from the party’s own row, never the body', async () => {
    const car = await newVehicle()
    const person = await newCustomer()
    const created = expectStatus(
      await addRole({ vehicleId: car._id, role: 'beneficiary', partyKind: 'customer', partyId: person._id, partyName: 'Forged' }),
      201,
    ) as { partyName: string }
    expect(created.partyName).toBe(person.name)
  })

  it('judges a PATCH’s dates against the stored row', async () => {
    const car = await newVehicle()
    const person = await newCustomer()
    const created = expectStatus(
      await addRole({ vehicleId: car._id, role: 'beneficiary', partyKind: 'customer', partyId: person._id, startsOn: '2026-05-01' }),
      201,
    ) as { _id: string }
    const reply = await api('owner').patch('/api/v1/vehicle-parties/:id', { id: created._id }, { endsOn: '2026-04-01' })
    expect(expectStatus(reply, 400).error.field).toBe('endsOn')
  })

  it('404s a party or a vehicle the caller cannot see', async () => {
    const car = await newVehicle()
    expectStatus(await addRole({ vehicleId: car._id, role: 'beneficiary', partyKind: 'customer', partyId: mintUlid() }), 404)
    const person = await newCustomer()
    expectStatus(await addRole({ vehicleId: mintUlid(), role: 'beneficiary', partyKind: 'customer', partyId: person._id }), 404)
    /* The same customer id under the wrong register is not that customer. */
    expectStatus(await addRole({ vehicleId: car._id, role: 'beneficiary', partyKind: 'supplier', partyId: person._id }), 404)
  })

  it('refuses a role without vehicles:c, and a portal login outright', async () => {
    const car = await newVehicle()
    const person = await newCustomer()
    const body = { vehicleId: car._id, role: 'beneficiary', partyKind: 'customer', partyId: person._id }
    expectStatus(await addRole(body, 'technician'), 403)
    expectStatus(await api('customer', { customerId: person._id }).post('/api/v1/vehicle-parties', undefined, body), 403)
  })
})

/* ─────────────────────────────────────────── 3. job card and invoice payer */

describe('the job card and the invoice read the responsible payer from the vehicle', () => {
  let ownerPerson: { _id: string; name: string }
  let company: { _id: string; name: string }
  let car: { _id: string }
  let jobId: string
  let invoiceId: string

  beforeAll(async () => {
    ownerPerson = await newCustomer()
    company = await newFleet('V5-05 Paying Company')
    car = await newVehicle({ customerId: ownerPerson._id })
    const job = expectStatus(
      await api('owner').post('/api/v1/jobs', undefined, {
        customerName: ownerPerson.name,
        customerId: ownerPerson._id,
        vehicleId: car._id,
        vehicleLabel: 'Toyota Camry 2022',
        service: 'maintenance',
      }),
      201,
    ) as { _id: string }
    jobId = job._id
    const invoice = expectStatus(
      await api('accountant').post('/api/v1/invoices', undefined, {
        customerName: ownerPerson.name,
        customerId: ownerPerson._id,
        vehicleId: car._id,
        dueDate: '2026-12-31',
        lines: [{ description: 'Labour', kind: 'labour', qty: 1, unitPriceHalalas: 1840 }],
      }),
      201,
    ) as { _id: string }
    invoiceId = invoice._id
  })

  it('falls back to the vehicle’s own customer before any role is recorded', async () => {
    const reply = expectStatus(await api('owner').get('/api/v1/jobs/:id/responsible-payer', { id: jobId }), 200)
    expect(reply.payer).toEqual({
      partyKind: 'customer',
      partyId: ownerPerson._id,
      partyName: ownerPerson.name,
      source: 'vehicle_customer',
      vehiclePartyId: null,
    })
  })

  it('reads the legal owner when one is recorded and no payer is', async () => {
    const owner = expectStatus(await addRole({ vehicleId: car._id, role: 'legal_owner', partyKind: 'customer', partyId: ownerPerson._id }), 201) as { _id: string }
    const reply = expectStatus(await api('owner').get('/api/v1/jobs/:id/responsible-payer', { id: jobId }), 200)
    expect(reply.payer).toMatchObject({ source: 'legal_owner', partyId: ownerPerson._id, vehiclePartyId: owner._id })
  })

  it('reads the company once it is the responsible payer — on the job card and on the invoice', async () => {
    expectStatus(
      await addRole({ vehicleId: car._id, role: 'responsible_payer', partyKind: 'fleet', partyId: company._id, startsOn: '2026-01-01', endsOn: '2026-06-30' }),
      201,
    )
    expectStatus(
      await addRole({ vehicleId: car._id, role: 'responsible_payer', partyKind: 'customer', partyId: ownerPerson._id, startsOn: '2026-07-01' }),
      201,
    )
    const spring = { query: { on: '2026-03-01' } }
    const job = expectStatus(await api('owner').get('/api/v1/jobs/:id/responsible-payer', { id: jobId }, spring), 200)
    expect(job.payer).toMatchObject({ source: 'responsible_payer', partyKind: 'fleet', partyId: company._id, partyName: company.name })
    const invoice = expectStatus(await api('accountant').get('/api/v1/invoices/:id/responsible-payer', { id: invoiceId }, spring), 200)
    expect(invoice.payer).toMatchObject({ source: 'responsible_payer', partyKind: 'fleet', partyId: company._id })
    const autumn = expectStatus(
      await api('accountant').get('/api/v1/invoices/:id/responsible-payer', { id: invoiceId }, { query: { on: '2026-09-01' } }),
      200,
    )
    expect(autumn.payer).toMatchObject({ source: 'responsible_payer', partyKind: 'customer', partyId: ownerPerson._id })
  })

  it('refuses a second payer whose dates overlap one already recorded', async () => {
    const other = await newCustomer()
    const reply = await addRole({ vehicleId: car._id, role: 'responsible_payer', partyKind: 'customer', partyId: other._id, startsOn: '2026-06-01', endsOn: '2026-06-15' })
    expectStatus(reply, 409)
  })

  it('does not readdress the invoice: its buyer stays who the cashier named', async () => {
    const read = expectStatus(await api('accountant').get('/api/v1/invoices/:id', { id: invoiceId }), 200) as { cust: string }
    expect(read.cust).toBe(ownerPerson.name)
  })

  it('refuses a malformed day', async () => {
    const reply = await api('owner').get('/api/v1/jobs/:id/responsible-payer', { id: jobId }, { query: { on: 'tomorrow' } })
    expect(expectStatus(reply, 400).error.field).toBe('on')
  })

  it('is a 404 to another organization, never a 403', async () => {
    const stranger = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: mintUlid() }
    expectStatus(await api('owner', stranger).get('/api/v1/jobs/:id/responsible-payer', { id: jobId }), 404)
    expectStatus(await api('owner', stranger).get('/api/v1/invoices/:id/responsible-payer', { id: invoiceId }), 404)
    const listed = expectStatus(
      await api('owner', stranger).get('/api/v1/vehicle-parties', undefined, { query: { 'filter[vehicleId]': car._id } }),
      200,
    ) as { page: { total: number } }
    expect(listed.page.total).toBe(0)
    expectStatus(
      await api('owner', stranger).post('/api/v1/vehicle-parties', undefined, {
        vehicleId: car._id,
        role: 'beneficiary',
        partyKind: 'customer',
        partyId: ownerPerson._id,
      }),
      404,
    )
  })

  it('is not shown through the customer portal', async () => {
    const portal = api('customer', { customerId: ownerPerson._id })
    expectStatus(await portal.get('/api/v1/invoices/:id/responsible-payer', { id: invoiceId }), 403)
    const listed = await portal.get('/api/v1/vehicle-parties', undefined, { query: { 'filter[vehicleId]': car._id } })
    expect(expectStatus(listed, 200).page.total).toBe(0)
  })
})
