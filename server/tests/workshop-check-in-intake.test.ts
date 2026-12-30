/** The structured check-in intake, and the vehicle whose mileage it moves
 *  (`POST /jobs/:id/transition`, `checkin → inspection`; 0173).
 *
 *  Completing a check-in is the intake act: the odometer, the fuel level, the
 *  belongings and the customer's reported issues are stored on the job card,
 *  and the odometer goes through the one odometer writer (CC-04,
 *  `odometer.ts`) so the vehicle's `mileage_km` and the `odometer_readings`
 *  history move with it — in the same transaction as the stage.
 *
 *  The angles this file pins, each at the HTTP surface with the database read
 *  back afterwards:
 *
 *    - the vehicle is the one the *card* is linked to. Two cars with the same
 *      label and the same owner are the case the screen used to get wrong
 *      (it matched by name); a caller naming the other one changes nothing.
 *    - a blank reading is not a zero: `null` moves nothing, `0` is recorded.
 *    - a rollback is refused and leaves card, vehicle and intake untouched.
 *    - a repeat check-in is refused by the stage machine and writes nothing.
 *    - a card opened from a label alone keeps its reading and moves no car.
 *    - another tenant can neither read nor change the intake.
 *    - an intake on any other edge is refused, not dropped.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth/context'
import { auditLog, odometerReadings, vehicles } from '../src/db/schema'
import { startHarness, SEED, type Harness } from './harness'
import { testPlate } from './plates'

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
  let parsed: Json = {}
  try {
    parsed = response.json()
  } catch {
    parsed = {}
  }
  return { status: response.statusCode, body: parsed, text: response.body }
}

const get = (url: string, bearer: string) => call('GET', url, bearer)
const post = (url: string, bearer: string, body: unknown) => call('POST', url, bearer, body)

/** A vehicle written under the org's own context, with a known mileage. The
 *  seed holds no two cars a screen could confuse, and the point here is two
 *  that differ in nothing but their id and their mileage. */
async function vehicle(
  mileageKm: number,
  names: { owner: string; label: string },
  org: { orgId: string; branchId: string } = { orgId: SEED.orgId, branchId: SEED.mainBranchId },
): Promise<string> {
  const id = ulid()
  await harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${org.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    await tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model, owner_name, mileage_km)
      values (${id}, ${org.orgId}, ${org.branchId}, ${`CK${id.slice(-7)}`}, ${names.label}, ${names.owner}, ${mileageKm})
    `)
  })
  return id
}

/** The vehicle as the database holds it — mileage and all — read on the
 *  platform scope, so the number is the row's and not a presenter's. */
async function mileageOf(vehicleId: string): Promise<number | null> {
  const rows = await withAuthPlane(harness.handle.db, (tx) =>
    tx.select({ mileageKm: vehicles.mileageKm }).from(vehicles).where(eq(vehicles.id, vehicleId)).limit(1),
  )
  return rows[0]?.mileageKm ?? null
}

/** The odometer readings on record for one vehicle. */
async function readingsOf(vehicleId: string): Promise<Json[]> {
  const rows = await withAuthPlane(harness.handle.db, (tx) =>
    tx
      .select({
        source: odometerReadings.source,
        job_card_id: odometerReadings.jobCardId,
        km: odometerReadings.km,
        flagged: odometerReadings.flagged,
      })
      .from(odometerReadings)
      .where(and(eq(odometerReadings.vehicleId, vehicleId), isNull(odometerReadings.deletedAt)))
      .orderBy(asc(odometerReadings.createdAt)),
  )
  return rows as Json[]
}

/** The latest transition audit row for one card. */
async function lastTransition(jobId: string): Promise<Json | undefined> {
  const rows = await withAuthPlane(harness.handle.db, (tx) =>
    tx
      .select({ before: auditLog.before, after: auditLog.after, reason: auditLog.reason })
      .from(auditLog)
      .where(and(eq(auditLog.entity, 'job_card'), eq(auditLog.entityId, jobId), eq(auditLog.action, 'transition')))
      .orderBy(desc(auditLog.ts))
      .limit(1),
  )
  return rows[0] as Json | undefined
}

async function freshJob(bearer: string, body: Json): Promise<Json> {
  const res = await post('/jobs', bearer, { service: 'maintenance', ...body })
  expect(res.status, res.text).toBe(201)
  return res.body
}

const SAMENAME = { owner: 'Nasser Al-Qahtani', label: 'Toyota Camry 2022' }

/** A card from before a new one had to name its vehicle (audit W11). */
async function unlinkedJob(bearer: string): Promise<Json> {
  const job = await freshJob(bearer, { customerName: SAMENAME.owner, vehicleLabel: SAMENAME.label, vehiclePlate: testPlate() })
  await withAuthPlane(harness.handle.db, (tx) => tx.execute(sql`update job_cards set vehicle_id = null where id = ${job._id}`))
  return job
}

const INTAKE = {
  odometerKm: 41_250,
  fuelLevel: 'quarter',
  belongings: ['documents', 'spare_key'],
  reportedIssues: 'Grinding from the front left when braking',
  addOnsAccepted: ['Brake fluid change'],
}

describe('completing a check-in with an intake', () => {
  it('stores the intake on the card and moves the linked vehicle’s mileage — and only that vehicle', async () => {
    const owner = await harness.token('owner')
    /* Two cars that differ in nothing a screen could see: same owner, same
     * label. Only their ids and their mileages tell them apart. */
    const linked = await vehicle(40_000, SAMENAME)
    const twin = await vehicle(60_000, SAMENAME)
    const job = await freshJob(owner, {
      customerName: SAMENAME.owner,
      vehicleLabel: SAMENAME.label,
      vehicleId: linked,
    })
    const jobId = job._id as string

    const done = await post(`/jobs/${jobId}/transition`, owner, { to: 'inspection', intake: INTAKE })
    expect(done.status, done.text).toBe(200)
    expect(done.body).toMatchObject({
      id: job.id,
      stage: 'inspection',
      vehicleId: linked,
      odometerKm: 41_250,
      fuelEighths: 2,
      belongings: ['documents', 'spare_key'],
      reportedIssues: INTAKE.reportedIssues,
      addOnsAccepted: ['Brake fluid change'],
    })

    /* Reloaded, the card holds every field of the intake. */
    const reloaded = await get(`/jobs/${jobId}`, owner)
    expect(reloaded.status, reloaded.text).toBe(200)
    expect(reloaded.body).toMatchObject({
      stage: 'inspection',
      vehicleId: linked,
      odometerKm: 41_250,
      fuelEighths: 2,
      belongings: ['documents', 'spare_key'],
      reportedIssues: INTAKE.reportedIssues,
      addOnsAccepted: ['Brake fluid change'],
    })

    /* The linked car took the reading, through the one odometer writer: its
     * mileage is the reading, its history holds one check-in row for this
     * card. The twin is exactly as it was. */
    expect(await mileageOf(linked)).toBe(41_250)
    expect(await readingsOf(linked)).toEqual([
      { source: 'checkin', job_card_id: jobId, km: 41_250, flagged: false },
    ])
    expect(await mileageOf(twin)).toBe(60_000)
    expect(await readingsOf(twin)).toEqual([])

    const twinRead = await get(`/vehicles/${twin}`, owner)
    expect(twinRead.body.mileageKm).toBe(60_000)
    const linkedRead = await get(`/vehicles/${linked}`, owner)
    expect(linkedRead.body.mileageKm).toBe(41_250)

    /* And the trail says what the counter saw, beside the stage move. */
    const trail = await lastTransition(jobId)
    expect(trail?.before).toEqual({ stage: 'checkin', status: 'pending' })
    expect(trail?.after).toMatchObject({
      stage: 'inspection',
      intake: {
        odometerKm: 41_250,
        fuelEighths: 2,
        belongings: ['documents', 'spare_key'],
        reportedIssues: INTAKE.reportedIssues,
        addOnsAccepted: ['Brake fluid change'],
      },
    })
  })

  it('takes the vehicle from the card, never from the caller', async () => {
    const owner = await harness.token('owner')
    const linked = await vehicle(10_000, SAMENAME)
    const twin = await vehicle(20_000, SAMENAME)
    const job = await freshJob(owner, { customerName: SAMENAME.owner, vehicleLabel: SAMENAME.label, vehicleId: linked })

    /* A caller that tries to name the other car — inside the intake, where
     * the contract strips it, and beside `to`, where no such field exists. */
    const done = await post(`/jobs/${job._id}/transition`, owner, {
      to: 'inspection',
      vehicleId: twin,
      intake: { ...INTAKE, odometerKm: 12_000, vehicleId: twin },
    })
    expect(done.status, done.text).toBe(200)
    expect(done.body.vehicleId).toBe(linked)

    expect(await mileageOf(linked)).toBe(12_000)
    expect(await mileageOf(twin)).toBe(20_000)
    expect(await readingsOf(twin)).toEqual([])
  })

  it('tells a blank reading from a zero', async () => {
    const owner = await harness.token('owner')

    /* Blank: nothing read, nothing recorded, the car keeps its mileage. */
    const unread = await vehicle(5_000, SAMENAME)
    const blankJob = await freshJob(owner, { customerName: SAMENAME.owner, vehicleLabel: SAMENAME.label, vehicleId: unread })
    const blank = await post(`/jobs/${blankJob._id}/transition`, owner, {
      to: 'inspection',
      intake: { odometerKm: null, fuelLevel: 'half' },
      /* A blank odometer holds the card at check-in; the owner lets it go. */
      exception: { reason: 'Instrument cluster is dead' },
    })
    expect(blank.status, blank.text).toBe(200)
    expect(blank.body).toMatchObject({ odometerKm: null, fuelEighths: 4 })
    expect(await mileageOf(unread)).toBe(5_000)
    expect(await readingsOf(unread)).toEqual([])

    /* Zero: a real reading on a car whose record still holds the default 0
     * (a new car, never read), recorded like any other — the dash read 0 and
     * that is what the history now says, where the blank above left none. */
    const fresh = await vehicle(0, SAMENAME)
    const zeroJob = await freshJob(owner, { customerName: SAMENAME.owner, vehicleLabel: SAMENAME.label, vehicleId: fresh })
    const zero = await post(`/jobs/${zeroJob._id}/transition`, owner, {
      to: 'inspection',
      intake: { odometerKm: 0, fuelLevel: 'full', reportedIssues: 'First service' },
    })
    expect(zero.status, zero.text).toBe(200)
    expect(zero.body.odometerKm).toBe(0)
    expect(await mileageOf(fresh)).toBe(0)
    expect(await readingsOf(fresh)).toEqual([{ source: 'checkin', job_card_id: zeroJob._id, km: 0, flagged: false }])
  })

  it('refuses a rollback and leaves the card, the vehicle and the intake untouched', async () => {
    const owner = await harness.token('owner')
    const car = await vehicle(50_000, SAMENAME)
    const job = await freshJob(owner, { customerName: SAMENAME.owner, vehicleLabel: SAMENAME.label, vehicleId: car })
    const jobId = job._id as string

    const refused = await post(`/jobs/${jobId}/transition`, owner, {
      to: 'inspection',
      intake: { ...INTAKE, odometerKm: 40_000 },
    })
    expect(refused.status, refused.text).toBe(422)
    expect(refused.body.error.code).toBe('rule_violated')
    expect(refused.body.error.field).toBe('odometerKm')

    /* Everything is as it was: still at check-in, no intake, no reading, the
     * car's mileage unmoved. The rule ran inside the transition's own
     * transaction, so a refusal took the lot with it. */
    const after = await get(`/jobs/${jobId}`, owner)
    expect(after.body).toMatchObject({
      stage: 'checkin',
      fuelEighths: null,
      belongings: [],
      addOnsAccepted: [],
      reportedIssues: null,
      odometerKm: null,
    })
    expect(await mileageOf(car)).toBe(50_000)
    expect(await readingsOf(car)).toEqual([])
    expect(await lastTransition(jobId)).toBeUndefined()
  })

  it('refuses a repeat check-in and writes nothing the second time', async () => {
    const owner = await harness.token('owner')
    const car = await vehicle(30_000, SAMENAME)
    const job = await freshJob(owner, { customerName: SAMENAME.owner, vehicleLabel: SAMENAME.label, vehicleId: car })
    const jobId = job._id as string
    expect((await post(`/jobs/${jobId}/transition`, owner, { to: 'inspection', intake: INTAKE })).status).toBe(200)

    /* The same link submitted again — a double tap, a retried request — with
     * a different reading and a different fuel level. */
    const again = await post(`/jobs/${jobId}/transition`, owner, {
      to: 'inspection',
      intake: { ...INTAKE, odometerKm: 99_999, fuelLevel: 'full' },
    })
    expect(again.status, again.text).toBe(422)
    expect(again.body.error.code).toBe('rule_violated')

    const after = await get(`/jobs/${jobId}`, owner)
    expect(after.body).toMatchObject({ odometerKm: 41_250, fuelEighths: 2 })
    expect(await mileageOf(car)).toBe(41_250)
    expect(await readingsOf(car)).toHaveLength(1)
  })

  it('keeps the reading on a card opened from a label alone, and moves no car', async () => {
    const owner = await harness.token('owner')
    const car = await vehicle(45_000, SAMENAME)
    /* No `vehicleId`: an older card that names its car but does not link it.
     * Nothing may guess which car it means from the label. */
    const job = await unlinkedJob(owner)
    expect((await get(`/jobs/${job._id}`, owner)).body.vehicleId).toBeNull()

    const done = await post(`/jobs/${job._id}/transition`, owner, { to: 'inspection', intake: INTAKE })
    expect(done.status, done.text).toBe(200)
    expect(done.body).toMatchObject({ odometerKm: 41_250, fuelEighths: 2, vehicleId: null })

    expect(await mileageOf(car)).toBe(45_000)
    expect(await readingsOf(car)).toEqual([])
  })

  it('refuses an intake on any edge that is not a check-in, rather than dropping it', async () => {
    const owner = await harness.token('owner')
    const job = await unlinkedJob(owner)
    const jobId = job._id as string
    const exception = { reason: 'Towed in with no power' }
    expect((await post(`/jobs/${jobId}/transition`, owner, { to: 'inspection', exception })).status).toBe(200)

    /* inspection → estimate is a legal move; carrying an intake on it is not. */
    const refused = await post(`/jobs/${jobId}/transition`, owner, { to: 'estimate', intake: { fuelLevel: 'full' } })
    expect(refused.status, refused.text).toBe(400)
    expect(refused.body.error.field).toBe('intake')

    const after = await get(`/jobs/${jobId}`, owner)
    expect(after.body).toMatchObject({ stage: 'inspection', fuelEighths: null })
  })

  it('lets the front desk complete the intake, and refuses a role that may not', async () => {
    const frontdesk = await harness.token('frontdesk')
    const car = await vehicle(8_000, SAMENAME)
    const job = await freshJob(frontdesk, { customerName: SAMENAME.owner, vehicleLabel: SAMENAME.label, vehicleId: car })

    const done = await post(`/jobs/${job._id}/transition`, frontdesk, { to: 'inspection', intake: INTAKE })
    expect(done.status, done.text).toBe(200)
    expect(await mileageOf(car)).toBe(41_250)

    /* A customer holds no grant over job cards at all. */
    const customer = await harness.token('customer', { customerId: '01JCUSTOMERXXXXXXXXXXXXXXX' })
    const refused = await post(`/jobs/${job._id}/transition`, customer, { to: 'estimate', intake: { fuelLevel: 'full' } })
    expect(refused.status, refused.text).toBe(403)
  })
})

describe('the intake across tenants', () => {
  it('cannot be read or changed by another organization', async () => {
    const owner = await harness.token('owner')
    const car = await vehicle(22_000, SAMENAME)
    const job = await freshJob(owner, { customerName: SAMENAME.owner, vehicleLabel: SAMENAME.label, vehicleId: car })
    const jobId = job._id as string
    expect((await post(`/jobs/${jobId}/transition`, owner, { to: 'inspection', intake: INTAKE })).status).toBe(200)

    const neighbour = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })

    /* Read: the card and its intake, the vehicle and its mileage, the reading
     * history — none of it exists for the neighbour. */
    const card = await get(`/jobs/${jobId}`, neighbour)
    expect(card.status, card.text).toBe(404)
    expect(card.text).not.toContain('Grinding')
    expect(card.text).not.toContain('belongings')
    expect((await get(`/vehicles/${car}`, neighbour)).status).toBe(404)
    const history = await get(`/odometer-readings?filter[vehicleId]=${car}`, neighbour)
    expect(history.body?.rows ?? []).toEqual([])

    /* Change: a transition, and a PATCH carrying the intake's fields — which
     * the generic writer does not model, so they are refused their own way. */
    const change = await post(`/jobs/${jobId}/transition`, neighbour, {
      to: 'estimate',
      intake: { ...INTAKE, odometerKm: 1 },
    })
    expect(change.status, change.text).toBe(404)
    const patched = await call('PATCH', `/jobs/${jobId}`, neighbour, {
      fuelEighths: 8,
      reportedIssues: 'rewritten by a neighbour',
    })
    expect(patched.status, patched.text).toBe(404)

    /* Nothing moved. */
    expect(await mileageOf(car)).toBe(41_250)
    const after = await get(`/jobs/${jobId}`, owner)
    expect(after.body).toMatchObject({ stage: 'inspection', fuelEighths: 2, reportedIssues: INTAKE.reportedIssues })
    expect(await readingsOf(car)).toHaveLength(1)
  })
})
