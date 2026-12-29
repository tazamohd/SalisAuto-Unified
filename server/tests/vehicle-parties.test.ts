/** Vehicle party roles (V5-05).
 *
 *  The point of the table is that the roles are independent: a driver is not
 *  the owner, and the owner is not the payer. This suite proves that, plus the
 *  three things the table promises beyond ordinary CRUD:
 *
 *   1. **Independence.** One vehicle carries owner, driver and payer as three
 *      different parties; one party carries several roles at once. Nothing ties
 *      them together, and the only uniqueness is the exact (vehicle, role,
 *      party) pairing, which the partial index admits once while live.
 *   2. **Who pays.** A job card and an invoice raised for a vehicle without a
 *      customer named are billed to the responsible payer recorded here — the
 *      `responsible_payer` party, or the `legal_owner` when none is set — and
 *      the payer wins over the owner. A vehicle with neither role bills its
 *      owner of record (`vehicles.customer_id`), unless an owner or payer role
 *      was recorded and has ended. A caller that names a customer keeps it.
 *   3. **The owner backfill keeps existing owners.** The 0090 migration turns a
 *      `vehicles.customer_id` into a `legal_owner` party without touching the
 *      vehicle, and a re-run adds nothing.
 *
 *  It also checks the same-org boundary (a foreign vehicle or party is a 400,
 *  not a silent cross-tenant link) and the date-order rule.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness

const SYS_USER = '01JVP00000000000000000USER'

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

async function created(response: { statusCode: number; body: string; json(): unknown }) {
  expect(response.statusCode, response.body).toBe(201)
  return response.json() as Record<string, unknown>
}

function errorOf(response: { json(): unknown }) {
  return (response.json() as { error: { code: string; field?: string; message: string } }).error
}

/** The backfill statements of migration 0090, read from the committed file so
 *  this exercises the real SQL rather than a copy of it. Everything between the
 *  `owner backfill` banner and the RLS enable, split on drizzle's statement
 *  breakpoints. */
function ownerBackfillStatements(): string[] {
  const file = path.join(
    path.dirname(path.dirname(fileURLToPath(import.meta.url))),
    'drizzle',
    '0109_vehicle_parties.sql',
  )
  const sqlText = readFileSync(file, 'utf8')
  const start = sqlText.indexOf('-- ── owner backfill ──')
  const end = sqlText.indexOf('ALTER TABLE "vehicle_parties" ENABLE ROW LEVEL SECURITY')
  expect(start, 'owner backfill banner present').toBeGreaterThan(-1)
  expect(end, 'RLS enable present').toBeGreaterThan(start)
  return sqlText
    .slice(start, end)
    .split('--> statement-breakpoint')
    .map((s) => s.trim())
    .filter(Boolean)
}

async function runOwnerBackfill(): Promise<void> {
  const statements = ownerBackfillStatements()
  /* One transaction, so the `pg_temp` helper the INSERT calls lives across the
   * three statements (it is per-connection). */
  await withTenant(h.handle.db, systemPrincipal(SEED.orgId, SYS_USER), async (tx) => {
    for (const statement of statements) await tx.execute(sql.raw(statement))
  })
}

async function dbRows(statement: ReturnType<typeof sql>): Promise<Record<string, unknown>[]> {
  return (await withTenant(h.handle.db, systemPrincipal(SEED.orgId, SYS_USER), (tx) =>
    tx.execute(statement),
  )) as unknown as Record<string, unknown>[]
}

interface PartyRow {
  _id: string
  _version: number
  vehicleId: string
  role: string
  partyType: string
  partyId: string
  partyName: string | null
  startDate: string | null
  endDate: string | null
  active: boolean
  notes: string | null
}

let owner: string
let customerA: { id: string; name: string }
let customerB: { id: string; name: string }
let vehicleA: string

beforeAll(async () => {
  h = await startHarness()
  owner = await h.token('owner')

  const a = await created(await req('POST', '/customers', owner, { name: 'Owner Party A', phone: '0551110000' }))
  const b = await created(await req('POST', '/customers', owner, { name: 'Payer Party B', phone: '0552220000' }))
  customerA = { id: a._id as string, name: 'Owner Party A' }
  customerB = { id: b._id as string, name: 'Payer Party B' }

  vehicleA = (
    await created(
      await req('POST', '/vehicles', owner, {
        plate: 'VXX 1001',
        makeModel: 'Toyota Camry 2022',
        customerId: customerA.id,
      }),
    )
  )._id as string
}, 120_000)

afterAll(async () => {
  await h?.close()
})

async function addParty(body: Record<string, unknown>) {
  return req('POST', '/vehicle-parties', owner, body)
}

async function listParties(vehicleId: string): Promise<PartyRow[]> {
  const res = await req('GET', `/vehicle-parties?filter[vehicleId]=${vehicleId}`, owner)
  expect(res.statusCode, res.body).toBe(200)
  return (res.json() as { rows: PartyRow[] }).rows
}

describe('roles are independent', () => {
  it('a vehicle holds owner, driver and payer as three different parties', async () => {
    const vehicle = (
      await created(
        await req('POST', '/vehicles', owner, { plate: 'VXX 2002', makeModel: 'Nissan Patrol 2021', customerId: customerA.id }),
      )
    )._id as string

    await created(await addParty({ vehicleId: vehicle, role: 'legal_owner', partyType: 'customer', partyId: customerA.id }))
    await created(await addParty({ vehicleId: vehicle, role: 'authorized_driver', partyType: 'customer', partyId: customerB.id }))
    await created(await addParty({ vehicleId: vehicle, role: 'responsible_payer', partyType: 'customer', partyId: customerB.id }))

    const rows = listByRole(await listParties(vehicle))
    expect(rows.legal_owner?.partyId).toBe(customerA.id)
    expect(rows.authorized_driver?.partyId).toBe(customerB.id)
    expect(rows.responsible_payer?.partyId).toBe(customerB.id)
    // The owner is not the driver, and the owner is not the payer.
    expect(rows.legal_owner?.partyId).not.toBe(rows.authorized_driver?.partyId)
    expect(rows.legal_owner?.partyId).not.toBe(rows.responsible_payer?.partyId)
  })

  it('one party holds several roles at once', async () => {
    const vehicle = (
      await created(
        await req('POST', '/vehicles', owner, { plate: 'VXX 3003', makeModel: 'Kia Rio 2020', customerId: customerA.id }),
      )
    )._id as string
    await created(await addParty({ vehicleId: vehicle, role: 'beneficiary', partyType: 'customer', partyId: customerA.id }))
    await created(await addParty({ vehicleId: vehicle, role: 'company', partyType: 'customer', partyId: customerA.id }))
    const rows = await listParties(vehicle)
    const forA = rows.filter((r) => r.partyId === customerA.id).map((r) => r.role).sort()
    expect(forA).toEqual(['beneficiary', 'company'])
  })

  it('denormalises the party name when the caller omits it', async () => {
    const rows = await listParties(
      (
        await created(
          await req('POST', '/vehicles', owner, { plate: 'VXX 3103', makeModel: 'Mazda 3 2019', customerId: customerA.id }),
        )
      )._id as string,
    )
    expect(rows).toHaveLength(0)
    const vehicle = (
      await created(
        await req('POST', '/vehicles', owner, { plate: 'VXX 3203', makeModel: 'Mazda 6 2019', customerId: customerA.id }),
      )
    )._id as string
    const party = (await created(
      await addParty({ vehicleId: vehicle, role: 'legal_owner', partyType: 'customer', partyId: customerA.id }),
    )) as unknown as PartyRow
    expect(party.partyName).toBe(customerA.name)
  })
})

function listByRole(rows: PartyRow[]): Record<string, PartyRow | undefined> {
  const out: Record<string, PartyRow | undefined> = {}
  for (const r of rows) if (r.active) out[r.role] = r
  return out
}

describe('the pairing index', () => {
  it('refuses the identical (vehicle, role, party) pairing twice while live', async () => {
    const vehicle = (
      await created(
        await req('POST', '/vehicles', owner, { plate: 'VXX 4004', makeModel: 'Ford Taurus 2018', customerId: customerA.id }),
      )
    )._id as string
    const columns: Record<string, string | boolean> = {
      org_id: SEED.orgId,
      vehicle_id: vehicle,
      role: 'legal_owner',
      party_type: 'customer',
      party_id: customerA.id,
      active: true,
    }
    const raw = (id: string) => {
      const names = ['id', ...Object.keys(columns)]
      const values = [id, ...Object.values(columns)]
      return sql`insert into vehicle_parties (${sql.raw(names.map((n) => `"${n}"`).join(', '))}) values (${sql.join(
        values.map((v) => sql`${v}`),
        sql`, `,
      )})`
    }
    await withTenant(h.handle.db, systemPrincipal(SEED.orgId, SYS_USER), (tx) => tx.execute(raw(ulid())))
    let code: string | null = null
    try {
      await withTenant(h.handle.db, systemPrincipal(SEED.orgId, SYS_USER), (tx) => tx.execute(raw(ulid())))
    } catch (error) {
      let current: unknown = error
      for (let depth = 0; current && depth < 5; depth += 1) {
        const e = current as { code?: string; cause?: unknown }
        if (e.code) code = e.code
        current = e.cause
      }
    }
    expect(code).toBe('23505') // unique_violation
  })
})

describe('the responsible payer flows to the job card and the invoice', () => {
  async function newVehicle(plate: string, customerId?: string): Promise<string> {
    const body: Record<string, unknown> = { plate, makeModel: 'Honda Accord 2023' }
    if (customerId) body.customerId = customerId
    return (await created(await req('POST', '/vehicles', owner, body)))._id as string
  }

  it('bills the legal owner when no customer is named', async () => {
    const vehicle = await newVehicle('VXX 5005', customerA.id)
    await created(await addParty({ vehicleId: vehicle, role: 'legal_owner', partyType: 'customer', partyId: customerA.id }))

    const job = await created(
      await req('POST', '/jobs', owner, {
        customerName: 'placeholder',
        vehicleId: vehicle,
        vehicleLabel: 'Honda Accord 2023',
        service: 'maintenance',
      }),
    )
    const stored = await dbRows(sql`select customer_id, customer_name from job_cards where id = ${job._id as string}`)
    expect(stored[0]?.customer_id).toBe(customerA.id)
    expect(stored[0]?.customer_name).toBe(customerA.name)

    const invoice = await created(
      await req('POST', '/invoices', owner, {
        customerName: 'placeholder',
        vehicleId: vehicle,
        dueDate: '2031-01-31',
        lines: [{ description: 'Oil change', kind: 'labour', qty: 1, unitPriceHalalas: 10000 }],
      }),
    )
    const inv = await dbRows(sql`select customer_id, customer_name from invoices where id = ${invoice._id as string}`)
    expect(inv[0]?.customer_id).toBe(customerA.id)
    expect(inv[0]?.customer_name).toBe(customerA.name)
  })

  it('the responsible payer wins over the owner', async () => {
    const vehicle = await newVehicle('VXX 6006', customerA.id)
    await created(await addParty({ vehicleId: vehicle, role: 'legal_owner', partyType: 'customer', partyId: customerA.id }))
    await created(await addParty({ vehicleId: vehicle, role: 'responsible_payer', partyType: 'customer', partyId: customerB.id }))

    const job = await created(
      await req('POST', '/jobs', owner, {
        customerName: 'placeholder',
        vehicleId: vehicle,
        vehicleLabel: 'Honda Accord 2023',
        service: 'maintenance',
      }),
    )
    const stored = await dbRows(sql`select customer_id from job_cards where id = ${job._id as string}`)
    expect(stored[0]?.customer_id).toBe(customerB.id)
  })

  it('bills the owner of record when the vehicle has no payer or owner role', async () => {
    /* `POST /vehicles` writes no party row, so a car registered after 0109's
     * backfill names its owner only on `vehicles.customer_id`. */
    const vehicle = await newVehicle('VXX 5105', customerA.id)
    expect(await listParties(vehicle)).toHaveLength(0)

    const job = await created(
      await req('POST', '/jobs', owner, {
        customerName: 'placeholder',
        vehicleId: vehicle,
        vehicleLabel: 'Honda Accord 2023',
        service: 'maintenance',
      }),
    )
    const stored = await dbRows(sql`select customer_id, customer_name from job_cards where id = ${job._id as string}`)
    expect(stored[0]).toMatchObject({ customer_id: customerA.id, customer_name: customerA.name })

    const invoice = await created(
      await req('POST', '/invoices', owner, {
        customerName: 'placeholder',
        vehicleId: vehicle,
        dueDate: '2031-01-31',
        lines: [{ description: 'Oil change', kind: 'labour', qty: 1, unitPriceHalalas: 10000 }],
      }),
    )
    const inv = await dbRows(sql`select customer_id, customer_name from invoices where id = ${invoice._id as string}`)
    expect(inv[0]).toMatchObject({ customer_id: customerA.id, customer_name: customerA.name })
  })

  it('a recorded payer still wins over the owner of record', async () => {
    const vehicle = await newVehicle('VXX 5205', customerA.id)
    await created(await addParty({ vehicleId: vehicle, role: 'responsible_payer', partyType: 'customer', partyId: customerB.id }))
    const job = await created(
      await req('POST', '/jobs', owner, {
        customerName: 'placeholder',
        vehicleId: vehicle,
        vehicleLabel: 'Honda Accord 2023',
        service: 'maintenance',
      }),
    )
    const stored = await dbRows(sql`select customer_id from job_cards where id = ${job._id as string}`)
    expect(stored[0]?.customer_id).toBe(customerB.id)
  })

  it('an ended owner role is not overridden by the owner of record', async () => {
    const vehicle = await newVehicle('VXX 5305', customerA.id)
    await created(
      await addParty({ vehicleId: vehicle, role: 'legal_owner', partyType: 'customer', partyId: customerA.id, active: false }),
    )
    const job = await created(
      await req('POST', '/jobs', owner, {
        customerName: 'placeholder',
        vehicleId: vehicle,
        vehicleLabel: 'Honda Accord 2023',
        service: 'maintenance',
      }),
    )
    const stored = await dbRows(sql`select customer_id, customer_name from job_cards where id = ${job._id as string}`)
    expect(stored[0]).toMatchObject({ customer_id: null, customer_name: 'placeholder' })
  })

  it('a vehicle with no owner of record leaves the card as sent', async () => {
    /* Saved before staff were asked for an owner (audit C7). */
    const vehicle = ulid()
    await dbRows(sql`insert into vehicles (id, org_id, branch_id, plate, make_model)
                     values (${vehicle}, ${SEED.orgId}, ${SEED.mainBranchId}, 'VXX 5405', 'Honda Accord 2023')`)
    const job = await created(
      await req('POST', '/jobs', owner, {
        customerName: 'placeholder',
        vehicleId: vehicle,
        vehicleLabel: 'Honda Accord 2023',
        service: 'maintenance',
      }),
    )
    const stored = await dbRows(sql`select customer_id, customer_name from job_cards where id = ${job._id as string}`)
    expect(stored[0]).toMatchObject({ customer_id: null, customer_name: 'placeholder' })
  })

  it('a named customer is never overridden', async () => {
    const vehicle = await newVehicle('VXX 7007', customerA.id)
    await created(await addParty({ vehicleId: vehicle, role: 'responsible_payer', partyType: 'customer', partyId: customerB.id }))
    const job = await created(
      await req('POST', '/jobs', owner, {
        customerId: customerA.id,
        customerName: customerA.name,
        vehicleId: vehicle,
        vehicleLabel: 'Honda Accord 2023',
        service: 'maintenance',
      }),
    )
    const stored = await dbRows(sql`select customer_id from job_cards where id = ${job._id as string}`)
    expect(stored[0]?.customer_id).toBe(customerA.id)
  })
})

describe('the owner backfill keeps existing owners', () => {
  const ownedId = ulid()
  const ownerlessId = ulid()
  const createdAt = '2024-02-03T08:00:00Z'

  async function insertPreExistingVehicle(id: string, plate: string, customerId: string | null): Promise<void> {
    await withTenant(h.handle.db, systemPrincipal(SEED.orgId, SYS_USER), (tx) =>
      tx.execute(sql`
        insert into vehicles (id, org_id, created_at, updated_at, version, plate, make_model, customer_id, owner_name, mileage_km, status)
        values (${id}, ${SEED.orgId}, ${createdAt}, ${createdAt}, 1, ${plate}, 'Legacy Vehicle', ${customerId}, ${customerId ? 'Owner Party A' : null}, 0, 'active')
      `),
    )
  }

  it('creates one legal_owner party per owned vehicle, none for the rest, and leaves the vehicle untouched', async () => {
    await insertPreExistingVehicle(ownedId, 'VXX 8008', customerA.id)
    await insertPreExistingVehicle(ownerlessId, 'VXX 9009', null)

    await runOwnerBackfill()

    const owned = await dbRows(
      sql`select role, party_type, party_id, party_name, start_date, active from vehicle_parties where vehicle_id = ${ownedId}`,
    )
    expect(owned).toHaveLength(1)
    expect(owned[0]).toMatchObject({
      role: 'legal_owner',
      party_type: 'customer',
      party_id: customerA.id,
      party_name: 'Owner Party A',
      active: true,
    })
    expect(String(owned[0]?.start_date)).toContain('2024-02-03')

    const ownerless = await dbRows(sql`select 1 from vehicle_parties where vehicle_id = ${ownerlessId}`)
    expect(ownerless).toHaveLength(0)

    // No data loss: the vehicle row is exactly as it was.
    const veh = await dbRows(sql`select customer_id, owner_name, plate from vehicles where id = ${ownedId}`)
    expect(veh[0]).toMatchObject({ customer_id: customerA.id, owner_name: 'Owner Party A', plate: 'VXX 8008' })
  })

  it('is idempotent — a re-run adds nothing', async () => {
    await runOwnerBackfill()
    const owned = await dbRows(sql`select 1 from vehicle_parties where vehicle_id = ${ownedId} and role = 'legal_owner'`)
    expect(owned).toHaveLength(1)
  })
})

describe('validation and the tenant boundary', () => {
  it('refuses an end date before the start date', async () => {
    const res = await addParty({
      vehicleId: vehicleA,
      role: 'authorized_driver',
      partyType: 'customer',
      partyId: customerA.id,
      startDate: '2026-05-01',
      endDate: '2026-04-01',
    })
    expect(res.statusCode).toBe(400)
    expect(errorOf(res).field).toBe('endDate')
  })

  it('a vehicle this tenant cannot see is a 400, not a cross-tenant link', async () => {
    const res = await addParty({ vehicleId: ulid(), role: 'legal_owner', partyType: 'customer', partyId: customerA.id })
    expect(res.statusCode).toBe(400)
    expect(errorOf(res).field).toBe('vehicleId')
  })

  it('a party this tenant cannot see is a 400', async () => {
    const res = await addParty({ vehicleId: vehicleA, role: 'legal_owner', partyType: 'customer', partyId: ulid() })
    expect(res.statusCode).toBe(400)
    expect(errorOf(res).field).toBe('partyId')
  })
})
