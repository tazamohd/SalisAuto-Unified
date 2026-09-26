/** AI2 recommenders and AI3 damage drafts over HTTP: the seeded workshop's
 *  own data in, deterministic results out, the usual permission gates and
 *  the usual 404 for another organization's ids. No model is involved. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { count, eq } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { estimates, jobCards, vehicles } from '../src/db/schema'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let owner: string
let advisor: string
let technician: string
let jobId = ''
let vehicleId = ''
let otherVehicleId = ''

const get = (url: string, bearer: string) =>
  harness.app.inject({ method: 'GET', url: `/api/v1${url}`, headers: { authorization: `Bearer ${bearer}` } })
const post = (url: string, bearer: string, body: unknown) =>
  harness.app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: JSON.stringify(body),
  })

beforeAll(async () => {
  harness = await startHarness()
  owner = await harness.token('owner')
  advisor = await harness.token('advisor')
  technician = await harness.token('technician', { sub: SEED.techUserId })
  await withAuthPlane(harness.handle.db, async (tx) => {
    /* The seeded job cards carry a vehicle label, not a vehicle id, so the
     * job and the vehicle are picked independently. */
    const [job] = await tx.select({ id: jobCards.id }).from(jobCards).where(eq(jobCards.orgId, SEED.orgId)).limit(1)
    const [vehicle] = await tx.select({ id: vehicles.id }).from(vehicles).where(eq(vehicles.orgId, SEED.orgId)).limit(1)
    jobId = job?.id ?? ''
    vehicleId = vehicle?.id ?? ''
    otherVehicleId = ulid()
    await tx.insert(vehicles).values({
      id: otherVehicleId,
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      plate: 'NBR 0001',
      makeModel: 'Neighbour Car',
    } as never)
  })
  expect(jobId).not.toBe('')
})

afterAll(async () => {
  await harness?.close()
})

describe('recommenders', () => {
  it('recommends parts for a job card from estimate history', async () => {
    const response = await get(`/ai/recommend/parts?jobCardId=${jobId}`, advisor)
    expect(response.statusCode).toBe(200)
    const body = response.json()
    expect(body).toMatchObject({ service: expect.any(String), basis: { serviceEstimates: expect.any(Number) } })
    expect(['low', 'medium', 'high']).toContain(body.confidence)
    expect(Array.isArray(body.recommendations)).toBe(true)
  })

  it('ranks every technician for a job card, deterministically', async () => {
    const first = (await get(`/ai/recommend/assignment?jobCardId=${jobId}`, owner)).json()
    const second = (await get(`/ai/recommend/assignment?jobCardId=${jobId}`, owner)).json()
    expect(first.ranking.length).toBeGreaterThan(0)
    expect(second).toEqual(first)
  })

  it('finds free appointment slots on the design’s board date', async () => {
    const response = await get(`/ai/recommend/schedule?date=${SEED.appointmentDate}&durationMins=60`, owner)
    expect(response.statusCode).toBe(200)
    const body = response.json()
    expect(body.bays.length).toBeGreaterThan(0)
    for (const slot of body.slots) expect(slot.timeLabel).toMatch(/^\d{1,2}:\d{2} (AM|PM)$/)
  })

  it('predicts maintenance and diagnostics for a vehicle', async () => {
    const maintenance = await get(`/ai/predict/maintenance?vehicleId=${vehicleId}`, owner)
    expect(maintenance.statusCode).toBe(200)
    expect(['vehicle', 'fleet', 'none']).toContain(maintenance.json().basis)
    const diagnostics = await get(`/ai/predict/diagnostics?vehicleId=${vehicleId}`, owner)
    expect(diagnostics.statusCode).toBe(200)
    expect(diagnostics.json()).toMatchObject({ vehicleId, likely: expect.any(Array), recurring: expect.any(Array) })
  })

  it('forecasts stock for every part', async () => {
    const response = await get('/ai/predict/inventory?leadTimeDays=5', owner)
    expect(response.statusCode).toBe(200)
    const body = response.json()
    expect(body).toMatchObject({ leadTimeDays: 5, horizonDays: 30, windowDays: 90, serviceLevel: 0.95 })
    expect(body.rows.length).toBeGreaterThan(0)
  })

  it('answers 404 for another organization’s vehicle', async () => {
    expect((await get(`/ai/predict/maintenance?vehicleId=${otherVehicleId}`, owner)).statusCode).toBe(404)
    expect((await get(`/ai/predict/diagnostics?vehicleId=${otherVehicleId}`, owner)).statusCode).toBe(404)
  })

  it('keeps the existing module gates', async () => {
    expect((await get('/ai/predict/inventory', await harness.token('customer'))).statusCode).toBe(403)
    expect((await get(`/ai/recommend/parts`, owner)).statusCode).toBe(400)
  })
})

describe('damage assessment (advisory only)', () => {
  it('drafts operations and catalog parts, and creates no estimate', async () => {
    const [before] = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select({ n: count() }).from(estimates).where(eq(estimates.orgId, SEED.orgId)),
    )
    const response = await post('/ai/damage-assessments', advisor, {
      jobCardId: jobId,
      observations: [
        { zone: 'front_bumper', type: 'broken', severity: 'severe' },
        { zone: 'hood', type: 'scratch', severity: 'minor' },
      ],
    })
    expect(response.statusCode).toBe(201)
    const body = response.json()
    expect(body.status).toBe('advisory')
    expect(body.draft.advisory).toBe(true)
    /* replace bumper: part + labour 120 + refinish 90; hood refinish 45 */
    expect(body.labourMinutes).toBe(255)
    expect(body.draft.lines.map((l: { operation: string; kind: string }) => `${l.operation}/${l.kind}`)).toEqual([
      'replace/part',
      'replace/labour',
      'refinish/labour',
      'refinish/labour',
    ])
    const [after] = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select({ n: count() }).from(estimates).where(eq(estimates.orgId, SEED.orgId)),
    )
    expect(after?.n).toBe(before?.n)

    const list = (await get(`/ai/damage-assessments?jobCardId=${jobId}`, advisor)).json().data
    expect(list[0].id).toBe(body.id)
    const discarded = await post(`/ai/damage-assessments/${body.id}/discard`, advisor, {})
    expect(discarded.json().status).toBe('discarded')
    expect((await post(`/ai/damage-assessments/${body.id}/discard`, advisor, {})).statusCode).toBe(409)
  })

  it('refuses another organization’s vehicle and an unknown damage type', async () => {
    const foreign = await post('/ai/damage-assessments', owner, {
      vehicleId: otherVehicleId,
      observations: [{ zone: 'hood', type: 'dent', severity: 'minor' }],
    })
    expect(foreign.statusCode).toBe(404)
    const invalid = await post('/ai/damage-assessments', owner, {
      observations: [{ zone: 'hood', type: 'melted', severity: 'minor' }],
    })
    expect(invalid.statusCode).toBe(400)
    /* Permission is checked before the body: a technician holds no `jobcards:c`. */
    expect((await post('/ai/damage-assessments', technician, { observations: [] })).statusCode).toBe(403)
  })
})
