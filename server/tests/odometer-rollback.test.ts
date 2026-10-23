/** Odometer history and rollback check (CC-04).
 *
 *  Each of the three capture points — job card check-in, walkaround, delivery
 *  sign-off — writes an `odometer_readings` row and moves the vehicle's
 *  `mileage_km`. A reading lower than the vehicle's highest earlier reading is
 *  refused (and leaves nothing behind) unless a supervisor override with a
 *  reason rides along; the org's `odometer_rollback_tolerance_km` widens the
 *  band; the history is tenant-scoped and read-only over HTTP.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SignJWT } from 'jose'
import type { FastifyInstance } from 'fastify'
import type { RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'

let env: Env
let handle: DbHandle
let app: FastifyInstance

const U = {
  owner: '01JODOOWNER0000000000001',
  manager: '01JODOMANAGER00000000001',
  advisor: '01JODOADVISOR00000000001',
  frontdesk: '01JODOFRONTDESK000000001',
  foreign: '01JODOFOREIGNOWNER000001',
}

async function token(role: RoleId, sub: string, foreignOrg = false): Promise<string> {
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  return new SignJWT({
    role,
    org_id: foreignOrg ? SEED.otherOrgId : SEED.orgId,
    branch_id: foreignOrg ? SEED.otherBranchId : SEED.mainBranchId,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

type Json = Record<string, any>

async function call(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown) {
  const response = await app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  return { status: response.statusCode, body: (response.body ? JSON.parse(response.body) : null) as Json }
}

async function asOrg<T>(orgId: string, fn: (tx: any) => Promise<T>): Promise<T> {
  return handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}

async function freshVehicle(mileage: number, orgId: string = SEED.orgId): Promise<string> {
  const id = ulid()
  const branch = orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId
  await asOrg(orgId, (tx) =>
    tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model, owner_name, mileage_km)
      values (${id}, ${orgId}, ${branch}, ${`O${id.slice(-7)}`}, 'Toyota Hilux 2023', 'Odo Owner', ${mileage})
    `),
  )
  return id
}

async function mileageOf(vehicleId: string): Promise<number> {
  const rows = await asOrg(SEED.orgId, (tx) =>
    tx.execute(sql`select mileage_km from vehicles where id = ${vehicleId}`),
  )
  return Number((rows as unknown as { mileage_km: number }[])[0]?.mileage_km)
}

/** Through the real settings route, so the test proves the knob is reachable. */
async function setTolerance(km: number | null): Promise<void> {
  const owner = await token('owner', U.owner)
  const current = await call('GET', '/org-settings', owner)
  expect(current.status).toBe(200)
  const version = current.body.org?._version as number | undefined
  const res = await call('PATCH', '/org-settings/org', owner, {
    odometerRollbackToleranceKm: km,
    ...(version === undefined ? {} : { _version: version }),
  })
  expect([200, 201], JSON.stringify(res.body)).toContain(res.status)
}

async function history(vehicleId: string, bearer: string): Promise<Json[]> {
  const res = await call('GET', `/odometer-readings?filter[vehicleId]=${vehicleId}&sort=recordedAt`, bearer)
  expect(res.status, JSON.stringify(res.body)).toBe(200)
  return res.body.rows as Json[]
}

function checkIn(vehicleId: string, odometerKm: number, odometerOverride?: unknown) {
  return {
    customerName: 'Odo Owner',
    vehicleId,
    vehicleLabel: 'Toyota Hilux 2023',
    service: 'maintenance',
    odometerKm,
    ...(odometerOverride ? { odometerOverride } : {}),
  }
}

beforeAll(async () => {
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env })
  await app.ready()
}, 120_000)

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

describe('the three capture points write history and keep the latest reading', () => {
  it('records check-in, walkaround and delivery readings and moves mileage_km', async () => {
    const vehicleId = await freshVehicle(10000)
    const advisor = await token('advisor', U.advisor)
    const desk = await token('frontdesk', U.frontdesk)

    const job = await call('POST', '/jobs', desk, checkIn(vehicleId, 10100))
    expect(job.status, JSON.stringify(job.body)).toBe(201)
    expect(await mileageOf(vehicleId)).toBe(10100)

    const walk = await call('POST', '/vehicle-walkarounds', desk, {
      vehicleId,
      jobCardId: job.body._id,
      kind: 'checkin',
      odometerKm: 10110,
      damage: [],
    })
    expect(walk.status, JSON.stringify(walk.body)).toBe(201)
    expect(await mileageOf(vehicleId)).toBe(10110)

    // The signature upload is multipart and covered by delivery-signoff.test.ts;
    // this test needs only the sign-off row, so it is seeded directly.
    const signoffId = ulid()
    await asOrg(SEED.orgId, (tx) =>
      tx.execute(sql`
        insert into delivery_signoffs (id, org_id, branch_id, job_card_id, signed_by_name, agreed_at, storage_key, mime_type, size_bytes, checklist)
        values (${signoffId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${job.body._id}, 'Odo Owner', now(), 'k', 'image/png', 4, '{}'::jsonb)
      `),
    )
    const out = await call('PATCH', `/delivery-signoffs/${signoffId}`, advisor, { odometerOut: 10150 })
    expect(out.status, JSON.stringify(out.body)).toBe(200)
    expect(await mileageOf(vehicleId)).toBe(10150)

    const rows = await history(vehicleId, advisor)
    expect(rows.map((r) => [r.source, r.km, r.flagged])).toEqual([
      ['checkin', 10100, false],
      ['walkaround', 10110, false],
      ['delivery', 10150, false],
    ])
    expect(rows.every((r) => r.recordedBy && r.recordedAt)).toBe(true)
    expect(rows[0]!.jobCardId).toBe(job.body._id)
  })
})

describe('rollback is blocked without a supervisor override', () => {
  it('refuses a lower check-in reading and leaves no job card, history row or mileage change', async () => {
    const vehicleId = await freshVehicle(50000)
    const manager = await token('manager', U.manager)
    const desk = await token('frontdesk', U.frontdesk)

    const refused = await call('POST', '/jobs', desk, checkIn(vehicleId, 40000))
    expect(refused.status, JSON.stringify(refused.body)).toBe(422)
    expect(await mileageOf(vehicleId)).toBe(50000)
    expect(await history(vehicleId, manager)).toHaveLength(0)
  })

  it('refuses a blank-reason override', async () => {
    const vehicleId = await freshVehicle(50000)
    const desk = await token('frontdesk', U.frontdesk)
    const blank = await call('POST', '/jobs', desk, checkIn(vehicleId, 40000, { reason: '   ' }))
    expect(blank.status).toBe(400)
    expect(await mileageOf(vehicleId)).toBe(50000)
  })

  it('refuses an override from a role without approval authority', async () => {
    const vehicleId = await freshVehicle(50000)
    const desk = await token('frontdesk', U.frontdesk)
    const res = await call('POST', '/jobs', desk, checkIn(vehicleId, 40000, { reason: 'Cluster replaced' }))
    expect(res.status, JSON.stringify(res.body)).toBe(403)
    expect(await mileageOf(vehicleId)).toBe(50000)
  })

  it('refuses an override that names a different supervisor', async () => {
    const vehicleId = await freshVehicle(50000)
    const manager = await token('manager', U.manager)
    const res = await call(
      'POST',
      '/jobs',
      manager,
      checkIn(vehicleId, 40000, { reason: 'Cluster replaced', supervisorId: ulid() }),
    )
    expect(res.status, JSON.stringify(res.body)).toBe(403)
    expect(await history(vehicleId, manager)).toHaveLength(0)
  })

  it('refuses a lower walkaround reading and rolls the walkaround back with it', async () => {
    const vehicleId = await freshVehicle(50000)
    const manager = await token('manager', U.manager)
    const desk = await token('frontdesk', U.frontdesk)
    const body = { vehicleId, kind: 'checkin', odometerKm: 49000, damage: [] }
    const refused = await call('POST', '/vehicle-walkarounds', desk, body)
    expect(refused.status, JSON.stringify(refused.body)).toBe(422)
    const walks = await call('GET', `/vehicle-walkarounds?filter[vehicleId]=${vehicleId}`, manager)
    expect(walks.body.rows).toHaveLength(0)
    expect(await mileageOf(vehicleId)).toBe(50000)
  })

  it('refuses a lower delivery reading', async () => {
    const vehicleId = await freshVehicle(50000)
    const advisor = await token('advisor', U.advisor)
    const jobId = ulid()
    const signoffId = ulid()
    await asOrg(SEED.orgId, async (tx) => {
      await tx.execute(sql`
        insert into job_cards (id, org_id, branch_id, code, vehicle_id, customer_name, vehicle_label, service, status, stage)
        values (${jobId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`ODO${jobId.slice(-8)}`}, ${vehicleId}, 'Odo Owner', 'Hilux', 'general', 'in_progress', 'delivery')
      `)
      await tx.execute(sql`
        insert into delivery_signoffs (id, org_id, branch_id, job_card_id, signed_by_name, agreed_at, storage_key, mime_type, size_bytes, checklist)
        values (${signoffId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${jobId}, 'Odo Owner', now(), 'k', 'image/png', 4, '{}'::jsonb)
      `)
    })
    const refused = await call('PATCH', `/delivery-signoffs/${signoffId}`, advisor, { odometerOut: 45000 })
    expect(refused.status, JSON.stringify(refused.body)).toBe(422)
    expect(await mileageOf(vehicleId)).toBe(50000)
    expect(await history(vehicleId, advisor)).toHaveLength(0)
  })
})

describe('a supervisor override lets a rollback through, flagged and stamped', () => {
  it('records the reading flagged with the override reason and the supervisor', async () => {
    const vehicleId = await freshVehicle(50000)
    const manager = await token('manager', U.manager)
    const res = await call('POST', '/jobs', manager, checkIn(vehicleId, 40000, { reason: 'Cluster replaced' }))
    expect(res.status, JSON.stringify(res.body)).toBe(201)
    expect(await mileageOf(vehicleId)).toBe(40000)
    const [row] = await history(vehicleId, manager)
    expect(row).toMatchObject({
      km: 40000,
      source: 'checkin',
      flagged: true,
      overrideBy: U.manager,
      overrideReason: 'Cluster replaced',
    })
    expect(row!.overrideAt).toBeTruthy()
  })

  it('lets a supervisor override a lower walkaround reading', async () => {
    const vehicleId = await freshVehicle(50000)
    const manager = await token('manager', U.manager)
    const res = await call('POST', '/vehicle-walkarounds', manager, {
      vehicleId,
      kind: 'checkin',
      odometerKm: 49000,
      odometerOverride: { reason: 'Dash replaced' },
      damage: [],
    })
    expect(res.status, JSON.stringify(res.body)).toBe(201)
    expect(await mileageOf(vehicleId)).toBe(49000)
    const [row] = await history(vehicleId, manager)
    expect(row).toMatchObject({ source: 'walkaround', flagged: true, overrideReason: 'Dash replaced' })
  })

  it('lets a supervisor override a lower delivery reading', async () => {
    const vehicleId = await freshVehicle(50000)
    const manager = await token('manager', U.manager)
    const jobId = ulid()
    const signoffId = ulid()
    await asOrg(SEED.orgId, async (tx) => {
      await tx.execute(sql`
        insert into job_cards (id, org_id, branch_id, code, vehicle_id, customer_name, vehicle_label, service, status, stage)
        values (${jobId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`ODO${jobId.slice(-8)}`}, ${vehicleId}, 'Odo Owner', 'Hilux', 'general', 'in_progress', 'delivery')
      `)
      await tx.execute(sql`
        insert into delivery_signoffs (id, org_id, branch_id, job_card_id, signed_by_name, agreed_at, storage_key, mime_type, size_bytes, checklist)
        values (${signoffId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${jobId}, 'Odo Owner', now(), 'k', 'image/png', 4, '{}'::jsonb)
      `)
    })
    const res = await call('PATCH', `/delivery-signoffs/${signoffId}`, manager, {
      odometerOut: 45000,
      odometerOverride: { reason: 'Odometer module swapped' },
    })
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    const [row] = await history(vehicleId, manager)
    expect(row).toMatchObject({ source: 'delivery', km: 45000, flagged: true })
    // Saving the same figure again (the checklist is patched with it) adds no row.
    const again = await call('PATCH', `/delivery-signoffs/${signoffId}`, manager, { odometerOut: 45000, checklist: {} })
    expect(again.status, JSON.stringify(again.body)).toBe(200)
    expect(await history(vehicleId, manager)).toHaveLength(1)
  })

  it('judges a reading against the highest recorded in history, not the vehicle field alone', async () => {
    const vehicleId = await freshVehicle(10000)
    const manager = await token('manager', U.manager)
    const desk = await token('frontdesk', U.frontdesk)
    expect((await call('POST', '/jobs', desk, checkIn(vehicleId, 50000))).status).toBe(201)
    // The vehicle field is edited down behind the history's back.
    await asOrg(SEED.orgId, (tx) => tx.execute(sql`update vehicles set mileage_km = 20000 where id = ${vehicleId}`))
    const res = await call('POST', '/jobs', desk, checkIn(vehicleId, 45000))
    expect(res.status, JSON.stringify(res.body)).toBe(422)
    expect(await history(vehicleId, manager)).toHaveLength(1)
  })
})

describe('the rollback tolerance is configurable', () => {
  it('accepts a small dip inside the tolerance and refuses one outside it', async () => {
    const vehicleId = await freshVehicle(50000)
    const desk = await token('frontdesk', U.frontdesk)
    const manager = await token('manager', U.manager)
    try {
      await setTolerance(100)
      const inside = await call('POST', '/jobs', desk, checkIn(vehicleId, 49950))
      expect(inside.status, JSON.stringify(inside.body)).toBe(201)
      const [row] = await history(vehicleId, manager)
      expect(row).toMatchObject({ km: 49950, flagged: false })
      const outside = await call('POST', '/jobs', desk, checkIn(vehicleId, 49800))
      expect(outside.status).toBe(422)
    } finally {
      await setTolerance(null)
    }
  })

  it('treats an unset tolerance as zero', async () => {
    const vehicleId = await freshVehicle(50000)
    const desk = await token('frontdesk', U.frontdesk)
    const res = await call('POST', '/jobs', desk, checkIn(vehicleId, 49999))
    expect(res.status).toBe(422)
  })
})

describe('the history endpoint', () => {
  it('is read-only over HTTP', async () => {
    const manager = await token('manager', U.manager)
    const res = await call('POST', '/odometer-readings', manager, {
      vehicleId: await freshVehicle(1),
      source: 'checkin',
      km: 1,
    })
    expect(res.status).toBe(404)
  })

  it("does not reveal another organization's readings", async () => {
    const foreignVehicle = await freshVehicle(7000, SEED.otherOrgId)
    const foreign = await token('owner', U.foreign, true)
    const manager = await token('manager', U.manager)
    const created = await call('POST', '/jobs', foreign, checkIn(foreignVehicle, 7100))
    expect(created.status, JSON.stringify(created.body)).toBe(201)
    expect(await history(foreignVehicle, manager)).toHaveLength(0)
    expect(await history(foreignVehicle, foreign)).toHaveLength(1)
  })

  it('shows a portal customer no readings: the self scope is denied by RLS', async () => {
    const vehicleId = await freshVehicle(1000)
    const manager = await token('manager', U.manager)
    const desk = await token('frontdesk', U.frontdesk)
    expect((await call('POST', '/jobs', desk, checkIn(vehicleId, 1100))).status).toBe(201)
    expect(await history(vehicleId, manager)).toHaveLength(1)
    const customer = await token('customer', '01JODOCUSTOMER00000000001')
    const res = await call('GET', `/odometer-readings?filter[vehicleId]=${vehicleId}`, customer)
    expect(res.status).toBe(200)
    expect(res.body.rows).toHaveLength(0)
  })
})
