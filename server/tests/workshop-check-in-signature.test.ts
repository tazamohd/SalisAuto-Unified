/** The promised time and the customer's signature on arrival (BOARD-005;
 *  drizzle 0198, 0199), both recorded by the check-in transition.
 *
 *    - the signature covers the condition the server holds, copied at signing,
 *      so a later correction to the card does not rewrite what was agreed.
 *    - a refused check-in leaves neither behind.
 *    - both are optional, and a card without them says so.
 *    - a promise is judged when it is given or changed, never afterwards.
 *    - another tenant can read neither; a signature cannot be edited at all.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth/context'
import { arrivalSignoffs, auditLog } from '../src/db/schema'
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

async function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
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

const hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString()
const PATH = 'M 10.0 20.0 L 14.5 22.0 L 30.0 18.2 M 40.0 20.0 L 44.0 21.0'
const SIGNATURE = { svgPath: PATH, signedByName: 'Fahad Al-Harbi' }

async function freshJob(bearer: string): Promise<string> {
  const res = await call('POST', '/jobs', bearer, {
    customerName: 'Nasser Al-Qahtani',
    vehiclePlate: testPlate(), vehicleLabel: 'Toyota Camry 2022',
    service: 'maintenance',
  })
  expect(res.status, res.text).toBe(201)
  return res.body._id as string
}

/** A complete check-in; each case states only what it is about. */
const COMPLETE = { odometerKm: 41_250, fuelLevel: 'half', reportedIssues: 'Grinding when braking' }
const checkIn = (jobId: string, bearer: string, intake: Json) =>
  call('POST', `/jobs/${jobId}/transition`, bearer, { to: 'inspection', intake: { ...COMPLETE, ...intake } })

const signoffsOf = async (jobId: string, bearer: string) => {
  const res = await call('GET', `/arrival-signoffs?filter[jobCardId]=${jobId}`, bearer)
  expect(res.status, res.text).toBe(200)
  return res.body.rows as Json[]
}

describe('the signature on arrival', () => {
  it('is stored with the condition the server holds, by the front desk', async () => {
    const desk = await harness.token('frontdesk')
    const jobId = await freshJob(desk)
    const walkaround = await call('POST', '/vehicle-walkarounds', desk, {
      jobCardId: jobId,
      kind: 'checkin',
      damage: [{ zone: 'front', kind: 'scratch', note: 'Left corner' }],
    })
    expect(walkaround.status, walkaround.text).toBe(201)

    const done = await checkIn(jobId, desk, {
      odometerKm: 41_250,
      fuelLevel: 'quarter',
      belongings: ['documents'],
      reportedIssues: 'Grinding when braking',
      /* A caller cannot say what was signed for: the contract strips it. */
      signature: { ...SIGNATURE, condition: { odometerKm: 1 } },
    })
    expect(done.status, done.text).toBe(200)

    const rows = await signoffsOf(jobId, desk)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      _version: 1,
      jobCardId: jobId,
      signedByName: 'Fahad Al-Harbi',
      svgPath: PATH,
      condition: {
        odometerKm: 41_250,
        fuelEighths: 2,
        belongings: ['documents'],
        reportedIssues: 'Grinding when braking',
        damage: [{ zone: 'front', kind: 'scratch', note: 'Left corner' }],
        photoCount: 0,
        photoMarks: 0,
      },
    })
    expect(typeof rows[0]!._id).toBe('string')
    expect(Math.abs(Date.parse(rows[0]!.agreedAt) - Date.now())).toBeLessThan(60_000)

    /* The trail records that it was signed, and not by whom or how it looks:
     * an erasure has to be able to reach both. */
    const trail = await withAuthPlane(harness.handle.db, (tx) =>
      tx
        .select({ after: auditLog.after })
        .from(auditLog)
        .where(and(eq(auditLog.entity, 'arrival_signoff'), eq(auditLog.entityId, rows[0]!._id))),
    )
    expect(trail).toHaveLength(1)
    expect(trail[0]!.after).toEqual({ jobCardId: jobId, agreedAt: rows[0]!.agreedAt })
    expect(JSON.stringify(trail)).not.toContain('Fahad')
    expect(JSON.stringify(trail)).not.toContain('M 10.0')
  })

  it('keeps what was signed for when the card is corrected later, and cannot be edited', async () => {
    const owner = await harness.token('owner')
    const jobId = await freshJob(owner)
    expect((await checkIn(jobId, owner, { odometerKm: 41_250, signature: SIGNATURE })).status).toBe(200)
    expect((await call('PATCH', `/jobs/${jobId}`, owner, { odometerKm: 41_300 })).status).toBe(200)
    const [row] = await signoffsOf(jobId, owner)
    expect(row!.condition.odometerKm).toBe(41_250)

    for (const [method, url] of [
      ['PATCH', `/arrival-signoffs/${row!._id}`],
      ['DELETE', `/arrival-signoffs/${row!._id}`],
      ['POST', '/arrival-signoffs'],
    ] as const) {
      const refused = await call(method, url, owner, method === 'DELETE' ? undefined : { signedByName: 'Someone Else' })
      expect(refused.status, `${method} ${refused.text}`).toBeGreaterThanOrEqual(400)
      expect(refused.status).toBeLessThan(500)
    }
    expect((await signoffsOf(jobId, owner))[0]).toMatchObject({ signedByName: 'Fahad Al-Harbi', _version: 1 })
  })

  it('is optional, and its absence is an empty list', async () => {
    const owner = await harness.token('owner')
    const jobId = await freshJob(owner)
    expect((await checkIn(jobId, owner, { fuelLevel: 'half' })).status).toBe(200)
    expect(await signoffsOf(jobId, owner)).toEqual([])
  })

  it.each([
    ['a stray tap', { ...SIGNATURE, svgPath: 'M 10.0 20.0' }],
    ['anything but the pad’s own strokes', { ...SIGNATURE, svgPath: 'M 1 1 L 2 2"/><script>' }],
    ['no name', { ...SIGNATURE, signedByName: '  ' }],
  ])('refuses %s and checks nothing in', async (_what, signature) => {
    const owner = await harness.token('owner')
    const jobId = await freshJob(owner)
    const refused = await checkIn(jobId, owner, { fuelLevel: 'half', signature })
    expect(refused.status, refused.text).toBe(400)
    expect(refused.body.error.field).toMatch(/^intake\.signature\./)
    expect((await call('GET', `/jobs/${jobId}`, owner)).body).toMatchObject({ stage: 'checkin', fuelEighths: null })
  })

  it('leaves no signature behind when the check-in itself is refused', async () => {
    const owner = await harness.token('owner')
    const jobId = await freshJob(owner)
    const refused = await checkIn(jobId, owner, { promisedAt: hours(-1), signature: SIGNATURE })
    expect(refused.status, refused.text).toBe(422)
    expect(await signoffsOf(jobId, owner)).toEqual([])
  })

  it('is invisible to another organization', async () => {
    const owner = await harness.token('owner')
    const jobId = await freshJob(owner)
    expect((await checkIn(jobId, owner, { signature: SIGNATURE })).status).toBe(200)
    const [row] = await signoffsOf(jobId, owner)

    const neighbour = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect(await signoffsOf(jobId, neighbour)).toEqual([])
    expect((await call('GET', `/arrival-signoffs/${row!._id}`, neighbour)).status).toBe(404)
  })

  it('exports without the drawing', async () => {
    const owner = await harness.token('owner')
    const jobId = await freshJob(owner)
    expect((await checkIn(jobId, owner, { signature: SIGNATURE })).status).toBe(200)
    const csv = await call('GET', `/arrival-signoffs/export?filter[jobCardId]=${jobId}`, owner)
    expect(csv.status).toBe(200)
    expect(csv.text).toContain('Fahad Al-Harbi')
    expect(csv.text).not.toContain('svgPath')
    expect(csv.text).not.toContain('M 10.0')
  })

  it('is held to one live row per card by the database', async () => {
    const owner = await harness.token('owner')
    const jobId = await freshJob(owner)
    expect((await checkIn(jobId, owner, { signature: SIGNATURE })).status).toBe(200)
    const again = withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`
        insert into ${arrivalSignoffs} (id, org_id, job_card_id, signed_by_name, agreed_at, condition)
        values ('01JSECONDSIGNATUREXXXXXXXX', ${SEED.orgId}, ${jobId}, 'Second', now(), '{}'::jsonb)`),
    )
    await expect(again).rejects.toMatchObject({ cause: { constraint_name: 'arrival_signoffs_job_idx' } })
  })
})

describe('the promised time', () => {
  it('is recorded at check-in, apart from the computed estimate', async () => {
    const owner = await harness.token('owner')
    const jobId = await freshJob(owner)
    const promisedAt = hours(5)
    const done = await checkIn(jobId, owner, { promisedAt })
    expect(done.status, done.text).toBe(200)
    expect(done.body).toMatchObject({ promisedAt, etaAt: null })
  })

  it('is null on a card nobody promised anything on', async () => {
    const owner = await harness.token('owner')
    const jobId = await freshJob(owner)
    expect((await call('GET', `/jobs/${jobId}`, owner)).body.promisedAt).toBeNull()
  })

  it.each([
    ['a time that has passed', () => hours(-1)],
    ['a mistyped year', () => hours(24 * 400)],
  ])('refuses %s, at check-in and on an edit', async (_what, when) => {
    const owner = await harness.token('owner')
    const jobId = await freshJob(owner)
    const refused = await checkIn(jobId, owner, { promisedAt: when() })
    expect(refused.status, refused.text).toBe(422)
    expect(refused.body.error.field).toBe('intake.promisedAt')
    expect((await call('GET', `/jobs/${jobId}`, owner)).body.stage).toBe('checkin')

    const edit = await call('PATCH', `/jobs/${jobId}`, owner, { promisedAt: when() })
    expect(edit.status, edit.text).toBe(422)
    expect(edit.body.error.field).toBe('promisedAt')
  })

  it('can be moved and withdrawn, and a promise already missed does not block other edits', async () => {
    const owner = await harness.token('owner')
    const jobId = await freshJob(owner)
    expect((await checkIn(jobId, owner, { promisedAt: hours(2) })).status).toBe(200)
    const later = hours(26)
    const moved = await call('PATCH', `/jobs/${jobId}`, owner, { promisedAt: later })
    expect(moved.status, moved.text).toBe(200)
    expect(moved.body.promisedAt).toBe(later)
    /* The trail says which promise moved, and to when. */
    const history = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select({ after: auditLog.after }).from(auditLog).where(and(eq(auditLog.entityId, jobId), eq(auditLog.action, 'update'))),
    )
    expect(JSON.stringify(history)).toContain(later)

    const missed = hours(-3)
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`update job_cards set promised_at = ${missed}::timestamptz where id = ${jobId}`),
    )
    const edit = await call('PATCH', `/jobs/${jobId}`, owner, { promisedAt: missed, priority: 'high' })
    expect(edit.status, edit.text).toBe(200)
    expect(edit.body).toMatchObject({ promisedAt: missed, pr: 'high' })

    const withdrawn = await call('PATCH', `/jobs/${jobId}`, owner, { promisedAt: null })
    expect(withdrawn.status, withdrawn.text).toBe(200)
    expect(withdrawn.body.promisedAt).toBeNull()
  })

  it('is not the front desk’s to change once the car is checked in', async () => {
    const desk = await harness.token('frontdesk')
    const jobId = await freshJob(desk)
    expect((await checkIn(jobId, desk, { promisedAt: hours(2) })).status).toBe(200)
    expect((await call('PATCH', `/jobs/${jobId}`, desk, { promisedAt: hours(4) })).status).toBe(403)
  })
})
