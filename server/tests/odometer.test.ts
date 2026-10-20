/** Odometer history and the rollback check (CC-04).
 *
 *  A reading is only worth keeping if it can be compared with the one before
 *  it. This file pins the rule that comparison rests on:
 *
 *    - each of the three capture points — the job card's check-in, a digital
 *      walkaround, the delivery sign-off — writes one row to
 *      `odometer_readings`, and the vehicle's `mileage_km` ends up holding
 *      the latest of them;
 *    - a reading below the vehicle's highest earlier reading is a rollback:
 *      it is refused (`rule_violated`) unless the capture carries a
 *      supervisor override with a reason, and the row is then written
 *      `flagged` with that override stamped on it;
 *    - `org_settings.odometer_rollback_tolerance_km` widens the band a
 *      reading may fall below the peak before it counts as a rollback.
 *
 *  The refusals are asserted at the HTTP surface, because a rule the API does
 *  not enforce is a rule a screen cannot rely on.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance

const OVERRIDE_REASON = 'Cluster replaced under warranty — the old reading is void.'

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

type Json = Record<string, any>

async function call(
  method: 'GET' | 'POST' | 'PATCH',
  url: string,
  bearer: string,
  body?: unknown,
) {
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

const BOUNDARY = '----odometerTestBoundary'
/** A hand-built multipart body — `@fastify/multipart` only needs a
 *  well-formed stream, not a codec-valid image. */
function multipartFile(bytes: Buffer, filename: string, mimeType: string): Buffer {
  const pre = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mimeType}\r\n\r\n`
  const post = `\r\n--${BOUNDARY}--\r\n`
  return Buffer.concat([Buffer.from(pre), bytes, Buffer.from(post)])
}

function uploadSignature(url: string, bearer: string) {
  return app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      'content-type': `multipart/form-data; boundary=${BOUNDARY}`,
    },
    payload: multipartFile(Buffer.from('a-signature-with-bytes'), 'signature.png', 'image/png'),
  })
}

/** A vehicle with a known odometer, written under the org's own RLS context —
 *  the seed holds no vehicle at a known mileage, and the rule is about a
 *  vehicle's own history. */
async function freshVehicle(mileageKm: number): Promise<string> {
  const id = ulid()
  await harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    await tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model, owner_name, mileage_km)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`OD${id.slice(-7)}`}, 'Toyota Hilux 2023', 'Odometer Fixture', ${mileageKm})
    `)
  })
  return id
}

/** The vehicle's readings, newest first — the list the vehicle screen shows. */
async function readingsOf(vehicleId: string, bearer: string) {
  const res = await get(`/odometer-readings?filter[vehicleId]=${vehicleId}`, bearer)
  expect(res.status, JSON.stringify(res.body)).toBe(200)
  return res.body.rows as Json[]
}

/** The org's rollback tolerance, in whole km. */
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

/** A job card against a vehicle, with no reading of its own — so the capture
 *  point under test is the only one that writes a row. */
async function freshJob(vehicleId: string, bearer: string): Promise<string> {
  const res = await post('/jobs', bearer, {
    customerName: 'Odometer Fixture',
    vehicleLabel: 'Toyota Hilux 2023',
    vehicleId,
    service: 'maintenance',
  })
  expect(res.status, JSON.stringify(res.body)).toBe(201)
  return res.body._id as string
}

describe('a reading below the vehicle’s highest earlier reading is a rollback', () => {
  it('refuses the check-in reading, and records nothing at all', async () => {
    const owner = await harness.token('owner')
    const vehicleId = await freshVehicle(50_000)

    const created = await post('/jobs', owner, {
      customerName: 'Odometer Rollback',
      vehicleLabel: 'Toyota Hilux 2023',
      vehicleId,
      odometerKm: 40_000,
      service: 'maintenance',
    })

    expect(created.status, JSON.stringify(created.body)).toBe(422)
    expect(created.body.error.code).toBe('rule_violated')
    /* The refusal names the field the reading was refused on, so a screen can
     * put the message next to the input rather than at the top of the page. */
    expect(created.body.error.field).toBe('odometerKm')

    /* Nothing was written: the rule is enforced inside the capture's own
     * transaction, so the job card rolled back with it. */
    expect(await readingsOf(vehicleId, owner)).toHaveLength(0)
    const vehicle = await get(`/vehicles/${vehicleId}`, owner)
    expect(vehicle.status).toBe(200)
    expect(vehicle.body.mileageKm).toBe(50_000)
  })

  it('lets it through when a supervisor overrides it with a reason, and flags the row', async () => {
    const owner = await harness.token('owner')
    const vehicleId = await freshVehicle(50_000)

    const created = await post('/jobs', owner, {
      customerName: 'Odometer Override',
      vehicleLabel: 'Toyota Hilux 2023',
      vehicleId,
      odometerKm: 40_000,
      service: 'maintenance',
      odometerOverride: { reason: OVERRIDE_REASON },
    })

    expect(created.status, JSON.stringify(created.body)).toBe(201)
    const rows = await readingsOf(vehicleId, owner)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      vehicleId,
      source: 'checkin',
      km: 40_000,
      flagged: true,
      overrideReason: OVERRIDE_REASON,
    })
    /* The override names who let it through — the acting principal when the
     * capture did not name one. */
    expect(rows[0].overrideBy).toBeTruthy()
    expect(rows[0].overrideAt).toBeTruthy()

    /* The vehicle keeps the latest reading, which after an override is the
     * overridden one: it is what the car is believed to have read today. */
    const vehicle = await get(`/vehicles/${vehicleId}`, owner)
    expect(vehicle.body.mileageKm).toBe(40_000)
  })

  it('refuses a rollback at the walkaround and at the delivery sign-off too', async () => {
    const owner = await harness.token('owner')
    const vehicleId = await freshVehicle(50_000)

    const walkaround = await post('/vehicle-walkarounds', owner, {
      vehicleId,
      kind: 'checkin',
      odometerKm: 41_000,
    })
    expect(walkaround.status, JSON.stringify(walkaround.body)).toBe(422)
    expect(walkaround.body.error.code).toBe('rule_violated')

    const jobId = await freshJob(vehicleId, owner)
    const uploaded = await uploadSignature(`/job-cards/${jobId}/delivery-signoff`, owner)
    expect(uploaded.statusCode, uploaded.body).toBe(201)
    const signoffId = (JSON.parse(uploaded.body) as { _id: string })._id

    const delivery = await patch(`/delivery-signoffs/${signoffId}`, owner, {
      odometerOut: 40_500,
    })
    expect(delivery.status, JSON.stringify(delivery.body)).toBe(422)
    expect(delivery.body.error.code).toBe('rule_violated')

    /* Neither refused capture left a row, and the vehicle's own mileage is
     * untouched. */
    expect(await readingsOf(vehicleId, owner)).toHaveLength(0)
    const vehicle = await get(`/vehicles/${vehicleId}`, owner)
    expect(vehicle.body.mileageKm).toBe(50_000)

    /* And each of them takes a lower reading when a supervisor says why it
     * is lower — the same rule at every capture point, in both directions. */
    const overriddenWalkaround = await post('/vehicle-walkarounds', owner, {
      vehicleId,
      kind: 'checkin',
      odometerKm: 41_000,
      odometerOverride: { reason: OVERRIDE_REASON },
    })
    expect(overriddenWalkaround.status, JSON.stringify(overriddenWalkaround.body)).toBe(201)

    const overriddenDelivery = await patch(`/delivery-signoffs/${signoffId}`, owner, {
      odometerOut: 40_500,
      odometerOverride: { reason: OVERRIDE_REASON },
    })
    expect(overriddenDelivery.status, JSON.stringify(overriddenDelivery.body)).toBe(200)

    const rows = await readingsOf(vehicleId, owner)
    expect(rows).toHaveLength(2)
    expect(rows.map((row) => row.source).sort()).toEqual(['delivery', 'walkaround'])
    for (const row of rows) {
      expect(row.flagged).toBe(true)
      expect(row.overrideReason).toBe(OVERRIDE_REASON)
    }
  })
})

describe('the rollback tolerance', () => {
  it('widens the band a reading may fall below the peak', async () => {
    const owner = await harness.token('owner')
    await setTolerance(owner, 500)
    const vehicleId = await freshVehicle(50_000)

    /* 400 km below the peak — inside the 500 km band, so an ordinary reading
     * and not a rollback. */
    const inside = await post('/jobs', owner, {
      customerName: 'Odometer Tolerance',
      vehicleLabel: 'Toyota Hilux 2023',
      vehicleId,
      odometerKm: 49_600,
      service: 'maintenance',
    })
    expect(inside.status, JSON.stringify(inside.body)).toBe(201)

    const rows = await readingsOf(vehicleId, owner)
    expect(rows).toHaveLength(1)
    expect(rows[0].flagged).toBe(false)
    expect(rows[0].overrideReason).toBeNull()

    /* 600 km below the peak the vehicle now stands at — outside the band, so
     * still a rollback. The peak is the highest of the vehicle's own mileage
     * and its recorded readings, so the reading just taken counts. */
    const outside = await post('/jobs', owner, {
      customerName: 'Odometer Tolerance Out',
      vehicleLabel: 'Toyota Hilux 2023',
      vehicleId,
      odometerKm: 49_000,
      service: 'maintenance',
    })
    expect(outside.status, JSON.stringify(outside.body)).toBe(422)
    expect(outside.body.error.code).toBe('rule_violated')
  })

  it('is zero when the organization has not configured one', async () => {
    const owner = await harness.token('owner')
    await setTolerance(owner, null)
    const vehicleId = await freshVehicle(50_000)

    /* The same 400 km drop the 500 km band let through. */
    const refused = await post('/jobs', owner, {
      customerName: 'Odometer Strict',
      vehicleLabel: 'Toyota Hilux 2023',
      vehicleId,
      odometerKm: 49_600,
      service: 'maintenance',
    })
    expect(refused.status, JSON.stringify(refused.body)).toBe(422)
    expect(refused.body.error.code).toBe('rule_violated')
    expect(await readingsOf(vehicleId, owner)).toHaveLength(0)
  })
})

describe('the odometer history', () => {
  it('holds one row per capture, and the vehicle keeps the latest reading', async () => {
    const owner = await harness.token('owner')
    const vehicleId = await freshVehicle(10_000)

    const jobId = await freshJob(vehicleId, owner)
    const checkin = await post('/jobs', owner, {
      customerName: 'Odometer History',
      vehicleLabel: 'Toyota Hilux 2023',
      vehicleId,
      odometerKm: 10_500,
      service: 'maintenance',
    })
    expect(checkin.status, JSON.stringify(checkin.body)).toBe(201)

    const walkaround = await post('/vehicle-walkarounds', owner, {
      vehicleId,
      jobCardId: jobId,
      kind: 'checkin',
      odometerKm: 10_600,
    })
    expect(walkaround.status, JSON.stringify(walkaround.body)).toBe(201)

    const uploaded = await uploadSignature(`/job-cards/${jobId}/delivery-signoff`, owner)
    expect(uploaded.statusCode, uploaded.body).toBe(201)
    const signoffId = (JSON.parse(uploaded.body) as { _id: string })._id
    const delivery = await patch(`/delivery-signoffs/${signoffId}`, owner, {
      odometerOut: 10_700,
    })
    expect(delivery.status, JSON.stringify(delivery.body)).toBe(200)

    const rows = await readingsOf(vehicleId, owner)
    expect(rows).toHaveLength(3)
    expect(rows.map((row) => row.source).sort()).toEqual(['checkin', 'delivery', 'walkaround'])
    expect(rows.map((row) => row.km).sort((a, b) => a - b)).toEqual([10_500, 10_600, 10_700])
    /* The job card the reading belongs to is kept, so the history can be
     * read against the work that took it. */
    expect(rows.find((row) => row.source === 'delivery')?.jobCardId).toBe(jobId)

    const vehicle = await get(`/vehicles/${vehicleId}`, owner)
    expect(vehicle.body.mileageKm).toBe(10_700)
  })

  it('is readable by the role that reads the vehicle, and hidden from another tenant', async () => {
    const advisor = await harness.token('advisor')
    const foreign = await harness.token('owner', { orgId: SEED.otherOrgId })
    const vehicleId = await freshVehicle(10_000)

    const created = await post('/jobs', advisor, {
      customerName: 'Odometer Read',
      vehicleLabel: 'Toyota Hilux 2023',
      vehicleId,
      odometerKm: 10_500,
      service: 'maintenance',
    })
    expect(created.status, JSON.stringify(created.body)).toBe(201)

    expect(await readingsOf(vehicleId, advisor)).toHaveLength(1)
    /* Another tenant's org id names a vehicle it does not have, so the list is
     * empty rather than a leak of the reading itself. */
    expect(await readingsOf(vehicleId, foreign)).toHaveLength(0)
  })
})
