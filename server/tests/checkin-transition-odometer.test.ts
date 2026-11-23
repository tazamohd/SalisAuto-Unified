/** Completing check-in records the odometer reading (audit H3 / B5).
 *
 *  The check-in screen finishes with `POST /jobs/:id/transition` to
 *  `inspection`. The reading used to travel only as free text inside `reason`,
 *  so a rollback was accepted and nothing reached the vehicle — the exact
 *  finding of the live audit. Carried structured (`odometerKm` on the
 *  transition body), it now runs the same CC-04 rule as every other capture
 *  point, inside the transition's own transaction:
 *
 *    - a reading below the vehicle's highest earlier one (past the org's
 *      tolerance band) is refused 422 `rule_violated`, bilingually, and the
 *      transition rolls back with it;
 *    - an accepted reading lands in `odometer_readings`, moves the vehicle's
 *      `mileage_km`, and stamps the card's own `odometer_km`;
 *    - a supervisor override lets a genuine rollback through, flagged.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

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
  return {
    status: response.statusCode,
    body: (response.body ? JSON.parse(response.body) : null) as Json,
  }
}

const get = (url: string, bearer: string) => call('GET', url, bearer)
const post = (url: string, bearer: string, body: unknown) => call('POST', url, bearer, body)
const patch = (url: string, bearer: string, body: unknown) => call('PATCH', url, bearer, body)

/** A vehicle with a known odometer, written under the org's own RLS context. */
async function freshVehicle(mileageKm: number): Promise<string> {
  const id = ulid()
  await harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    await tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model, owner_name, mileage_km)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`CT${id.slice(-7)}`}, 'Toyota Hilux 2023', 'Checkin Fixture', ${mileageKm})
    `)
  })
  return id
}

async function readingsOf(vehicleId: string, bearer: string) {
  const res = await get(`/odometer-readings?filter[vehicleId]=${vehicleId}`, bearer)
  expect(res.status, JSON.stringify(res.body)).toBe(200)
  return res.body.rows as Json[]
}

async function setTolerance(bearer: string, km: number | null): Promise<void> {
  const current = await get('/org-settings', bearer)
  expect(current.status, JSON.stringify(current.body)).toBe(200)
  const version = current.body.org?._version ?? 0
  const res = await patch('/org-settings/org', bearer, {
    _version: version,
    odometerRollbackToleranceKm: km,
  })
  expect(res.status, JSON.stringify(res.body)).toBeLessThan(300)
}

/** A job card at `checkin` against the vehicle, with no reading of its own —
 *  so the transition under test is the only capture that writes. */
async function freshJob(vehicleId: string, bearer: string): Promise<string> {
  const res = await post('/jobs', bearer, {
    customerName: 'Checkin Fixture',
    vehicleLabel: 'Toyota Hilux 2023',
    vehicleId,
    service: 'maintenance',
  })
  expect(res.status, JSON.stringify(res.body)).toBe(201)
  return res.body._id as string
}

const complete = (jobId: string, bearer: string, body: Json) =>
  post(`/jobs/${jobId}/transition`, bearer, { to: 'inspection', ...body })

describe('completing check-in with an odometer reading (H3/B5)', () => {
  it('refuses a rollback 422, bilingually, and the card stays at check-in', async () => {
    const owner = await harness.token('owner')
    const vehicleId = await freshVehicle(42_500)
    const jobId = await freshJob(vehicleId, owner)

    const refused = await complete(jobId, owner, { odometerKm: 40_000, reason: 'odometer 40000' })
    expect(refused.status, JSON.stringify(refused.body)).toBe(422)
    expect(refused.body.error.code).toBe('rule_violated')
    /* Named field, so the screen can put the refusal next to the input and
     * offer the supervisor-override path. */
    expect(refused.body.error.field).toBe('odometerKm')
    /* Both languages travel with the refusal, for the screen to show as-is. */
    expect(refused.body.error.messages.en).toContain('42500')
    expect(refused.body.error.messages.ar).toContain('42500')

    /* The whole transition rolled back: no history row, the vehicle untouched,
     * the card still at check-in. */
    expect(await readingsOf(vehicleId, owner)).toHaveLength(0)
    const vehicle = await get(`/vehicles/${vehicleId}`, owner)
    expect(vehicle.body.mileageKm).toBe(42_500)
    const job = await get(`/jobs/${jobId}`, owner)
    expect(job.body.stage).toBe('checkin')
  })

  it('persists an accepted reading to the history, the vehicle and the card', async () => {
    const owner = await harness.token('owner')
    const vehicleId = await freshVehicle(42_500)
    const jobId = await freshJob(vehicleId, owner)

    const moved = await complete(jobId, owner, { odometerKm: 43_100 })
    expect(moved.status, JSON.stringify(moved.body)).toBe(200)
    expect(moved.body.stage).toBe('inspection')
    /* The response is the card as the server left it — the reading included. */
    expect(moved.body.odometerKm).toBe(43_100)

    const rows = await readingsOf(vehicleId, owner)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      vehicleId,
      jobCardId: jobId,
      source: 'checkin',
      km: 43_100,
      flagged: false,
    })

    const vehicle = await get(`/vehicles/${vehicleId}`, owner)
    expect(vehicle.body.mileageKm).toBe(43_100)
    const job = await get(`/jobs/${jobId}`, owner)
    expect(job.body.odometerKm).toBe(43_100)
  })

  it('lets a supervisor override a genuine rollback, flagged with the reason', async () => {
    const owner = await harness.token('owner')
    const vehicleId = await freshVehicle(42_500)
    const jobId = await freshJob(vehicleId, owner)

    const reason = 'Cluster replaced under warranty — the old reading is void.'
    const moved = await complete(jobId, owner, {
      odometerKm: 40_000,
      odometerOverride: { reason },
    })
    expect(moved.status, JSON.stringify(moved.body)).toBe(200)

    const rows = await readingsOf(vehicleId, owner)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ source: 'checkin', km: 40_000, flagged: true, overrideReason: reason })
    expect(rows[0].overrideBy).toBeTruthy()

    const vehicle = await get(`/vehicles/${vehicleId}`, owner)
    expect(vehicle.body.mileageKm).toBe(40_000)
  })

  it('honours the org tolerance band before calling a lower reading a rollback', async () => {
    const owner = await harness.token('owner')
    await setTolerance(owner, 500)
    try {
      const vehicleId = await freshVehicle(42_500)
      const jobId = await freshJob(vehicleId, owner)

      /* 400 km below the peak — inside the 500 km band, an ordinary reading. */
      const inside = await complete(jobId, owner, { odometerKm: 42_100 })
      expect(inside.status, JSON.stringify(inside.body)).toBe(200)
      const rows = await readingsOf(vehicleId, owner)
      expect(rows).toHaveLength(1)
      expect(rows[0]).toMatchObject({ km: 42_100, flagged: false })

      /* And past the band it is still refused. The accepted dip is now the
       * vehicle's latest reading, so the peak the rule compares against is
       * 42 100 — 41 500 sits 600 below it, outside the 500 km band. */
      const secondJob = await freshJob(vehicleId, owner)
      const past = await complete(secondJob, owner, { odometerKm: 41_500 })
      expect(past.status, JSON.stringify(past.body)).toBe(422)
      expect(past.body.error.field).toBe('odometerKm')
    } finally {
      await setTolerance(owner, null)
    }
  })
})
