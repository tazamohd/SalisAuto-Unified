/** BLK-013 wave 2 · pack AC — workshop operations A, on the real database.
 *
 *  Bays, QC, checklists, walkarounds, service templates, tyres, storage and
 *  loaners. Every case runs through the HTTP surface a screen uses, under RLS,
 *  and the invariants 0029 adds are also attacked directly in SQL — a partial
 *  unique index or an append-only trigger that only the route respects is not
 *  an invariant.
 *
 *  Counts are asserted as deltas against a read taken first, so nothing here
 *  depends on the seed holding none of these rows (it holds none today).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SignJWT } from 'jose'
import type { FastifyInstance } from 'fastify'
import type { JobStage, RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { STATUS_FOR_STAGE } from '../src/routes/workshop'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { mockVisionScorer } from '../src/integrations/vision'
import { resetDatabase, SEED, presetOrgDecisions } from './harness'

let env: Env
let handle: DbHandle
let app: FastifyInstance
let mockApp: FastifyInstance

const U = {
  owner: '01JWOPSOWNER0000000000001',
  manager2: '01JWOPSMANAGER00000000002',
  advisor: '01JWOPSADVISOR00000000001',
  frontdesk: '01JWOPSFRONTDESK000000001',
  qc: '01JWOPSQCINSPECTOR0000001',
  accountant: '01JWOPSACCOUNTANT00000001',
  hr: '01JWOPSHR0000000000000001',
  foreign: '01JWOPSFOREIGNOWNER000001',
  customer: '01JWOPSCUSTOMER0000000001',
}

async function token(
  role: RoleId,
  sub: string,
  options: { orgId?: string; branchId?: string } = {},
): Promise<string> {
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  const orgId = options.orgId ?? SEED.orgId
  const branchId = options.branchId ?? (orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId)
  return new SignJWT({ role, org_id: orgId, branch_id: branchId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

type Json = Record<string, any>

async function call(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, bearer: string, body?: unknown, on = app) {
  const response = await on.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  return { status: response.statusCode, body: (response.body ? JSON.parse(response.body) : null) as Json, raw: response }
}

const get = (url: string, bearer: string, on = app) => call('GET', url, bearer, undefined, on)
const post = (url: string, bearer: string, body: unknown, on = app) => call('POST', url, bearer, body, on)

const BOUNDARY = '----workshopOpsTestBoundary'
function upload(url: string, bearer: string, bytes: Buffer, mimeType: string) {
  const pre = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="photo"\r\nContent-Type: ${mimeType}\r\n\r\n`
  const payload = Buffer.concat([Buffer.from(pre), bytes, Buffer.from(`\r\n--${BOUNDARY}--\r\n`)])
  return app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
    payload,
  })
}

/** Writes fixture rows with an org-scoped context — RLS is forced, so even the
 *  test's own inserts must name a tenant. */
async function asOrg<T>(orgId: string, fn: (tx: any) => Promise<T>): Promise<T> {
  return handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}

/** Runs `fn` and returns the database error it raised, or null. Each attempt is
 *  its own transaction, so a refused statement does not poison the next. */
async function refusedBy(orgId: string, fn: (tx: any) => Promise<unknown>): Promise<string | null> {
  try {
    await asOrg(orgId, fn)
    return null
  } catch (error) {
    const e = error as { cause?: { message?: string }; message?: string }
    return e.cause?.message ?? e.message ?? String(error)
  }
}

async function freshJob(stage = 'checkin', orgId: string = SEED.orgId): Promise<{ id: string; code: string }> {
  const id = ulid()
  const code = `WO${id.slice(-8)}`
  const branch = orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId
  /* The board status a job at this stage carries, so the fixture is a state
   * the lifecycle can actually reach (and leave). */
  const status = STATUS_FOR_STAGE[stage as JobStage] ?? 'pending'
  await asOrg(orgId, (tx) =>
    tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
      values (${id}, ${orgId}, ${branch}, ${code}, 'Ops Fixture', 'Nissan Patrol · RUH 1001', 'general', ${status}, ${stage})
    `),
  )
  return { id, code }
}

async function freshVehicle(orgId: string = SEED.orgId): Promise<string> {
  const id = ulid()
  const branch = orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId
  await asOrg(orgId, (tx) =>
    tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model, owner_name, mileage_km)
      values (${id}, ${orgId}, ${branch}, ${`T${id.slice(-7)}`}, 'Toyota Hilux 2023', 'Ops Owner', 12000)
    `),
  )
  return id
}

beforeAll(async () => {
  env = await resetDatabase()
  /* This suite's subject is not recording QC; cards leave quality check
   * without a recorded attempt (gate D-219, proven in stage-gates.test.ts). */
  await presetOrgDecisions(env, { 'workshop.gateQcRecorded': false })
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env })
  mockApp = await buildApp({ db: handle.db, env, visionScorer: mockVisionScorer })
  await app.ready()
  await mockApp.ready()
}, 120_000)

afterAll(async () => {
  await app?.close()
  await mockApp?.close()
  await handle?.close()
})

/* ─────────────────────────────────────────────────────────── service bays */

describe('service bays', () => {
  async function newBay(bearer: string, name = `Bay ${ulid().slice(-4)}`) {
    const res = await post('/service-bays', bearer, { name, code: `B${ulid().slice(-6)}`, kind: 'lift' })
    expect(res.status, JSON.stringify(res.body)).toBe(201)
    return res.body
  }

  it('creates a bay, validates it, and refuses a role without jobcards:c', async () => {
    const owner = await token('owner', U.owner)
    const bay = await newBay(owner)
    expect(bay.status).toBe('active')
    expect(bay.blockedSince).toBeNull()

    expect((await post('/service-bays', owner, { kind: 'lift' })).status).toBe(400)
    expect((await post('/service-bays', owner, { name: 'X', kind: 'rocket' })).status).toBe(400)
    /* technician holds `ve` on jobcards — edit, never create. */
    expect((await post('/service-bays', await token('technician', SEED.techUserId), { name: 'Nope' })).status).toBe(403)
  })

  it('derives occupancy from the live job in the bay, and frees it when the job leaves the floor', async () => {
    const owner = await token('owner', U.owner)
    const bay = await newBay(owner)
    const job = await freshJob('repair')

    const put = await call('PUT', `/jobs/${job.id}/bay`, owner, { bayId: bay._id })
    expect(put.status, JSON.stringify(put.body)).toBe(200)
    expect(put.body.bayId).toBe(bay._id)
    expect(put.body.bayName).toBe(bay.name)

    let board = (await get('/workshop/bays/board', owner)).body
    let row = board.bays.find((b: Json) => b.id === bay._id)
    expect(row.occupancy).toBe('occupied')
    expect(row.job.code).toBe(job.code)
    expect(board.occupancyComplete).toBe(true)
    expect(board.bayTimeTracked).toBe(false)
    /* The card names its own bay, so a reader of the card need not read the
     * whole floor to know where the car is. */
    expect((await get(`/jobs/${job.id}`, owner)).body.bayName).toBe(row.name)

    /* The stage machine moves the car past the floor; nothing clears bay_id,
     * and the bay is free anyway — occupancy is derived, not recorded. */
    await asOrg(SEED.orgId, (tx) => tx.execute(sql`update job_cards set stage = 'delivery' where id = ${job.id}`))
    board = (await get('/workshop/bays/board', owner)).body
    row = board.bays.find((b: Json) => b.id === bay._id)
    expect(row.occupancy).toBe('free')
    expect(row.job).toBeNull()
    expect((await get(`/jobs/${job.id}`, owner)).body.bayName).toBeNull()
  })

  it('refuses a second car into an occupied bay, in the route and in the database', async () => {
    const owner = await token('owner', U.owner)
    const bay = await newBay(owner)
    const first = await freshJob('inspection')
    const second = await freshJob('checkin')
    expect((await call('PUT', `/jobs/${first.id}/bay`, owner, { bayId: bay._id })).status).toBe(200)

    const clash = await call('PUT', `/jobs/${second.id}/bay`, owner, { bayId: bay._id })
    expect(clash.status).toBe(409)
    expect(clash.body.error.message).toContain(first.code)

    /* Beneath the route: the partial unique index refuses it outright. */
    const refused = await refusedBy(SEED.orgId, (tx) =>
      tx.execute(sql`update job_cards set bay_id = ${bay._id} where id = ${second.id}`),
    )
    expect(refused).toMatch(/job_cards_live_bay_idx/)
  })

  it('derives blockedSince from the status, and refuses a car into a blocked bay', async () => {
    const owner = await token('owner', U.owner)
    const bay = await newBay(owner)
    const blocked = await call('PATCH', `/service-bays/${bay._id}`, owner, { status: 'blocked', blockedReason: 'Lift hydraulics' })
    expect(blocked.status).toBe(200)
    expect(typeof blocked.body.blockedSince).toBe('string')

    const job = await freshJob('repair')
    const refused = await call('PUT', `/jobs/${job.id}/bay`, owner, { bayId: bay._id })
    expect(refused.status).toBe(422)
    expect(refused.body.error.message).toContain('Lift hydraulics')

    const board = (await get('/workshop/bays/board', owner)).body
    expect(board.bays.find((b: Json) => b.id === bay._id).occupancy).toBe('blocked')

    const back = await call('PATCH', `/service-bays/${bay._id}`, owner, { status: 'active' })
    expect(back.body.blockedSince).toBeNull()
  })

  it('will not put a job past the floor into a bay', async () => {
    const owner = await token('owner', U.owner)
    const bay = await newBay(owner)
    const job = await freshJob('invoiced')
    expect((await call('PUT', `/jobs/${job.id}/bay`, owner, { bayId: bay._id })).status).toBe(422)
    expect((await call('PUT', `/jobs/${job.id}/bay`, owner, { bayId: 'not-a-ulid' })).status).toBe(400)
  })

  it('reports an own-scope reader’s empty bays as unknown, not free', async () => {
    const owner = await token('owner', U.owner)
    const bay = await newBay(owner)
    const board = (await get('/workshop/bays/board', await token('technician', SEED.techUserId))).body
    expect(board.occupancyComplete).toBe(false)
    expect(board.bays.find((b: Json) => b.id === bay._id).occupancy).toBe('unknown')
  })

  it('refuses a technician moving their own car into or out of a bay', async () => {
    const owner = await token('owner', U.owner)
    const technician = await token('technician', SEED.techUserId)
    const bay = await newBay(owner)
    const job = await freshJob('repair')
    await asOrg(SEED.orgId, (tx) => tx.execute(sql`
      update job_cards set assigned_tech_id = (select id from technicians where user_id = ${SEED.techUserId} and deleted_at is null limit 1)
       where id = ${job.id}`))
    expect((await get(`/jobs/${job.id}`, technician)).status).toBe(200)

    expect((await call('PUT', `/jobs/${job.id}/bay`, technician, { bayId: bay._id })).status).toBe(403)
    expect((await call('PUT', `/jobs/${job.id}/bay`, owner, { bayId: bay._id })).status).toBe(200)
    expect((await call('PUT', `/jobs/${job.id}/bay`, technician, { bayId: null })).status).toBe(403)
    const board = (await get('/workshop/bays/board', owner)).body
    expect(board.bays.find((b: Json) => b.id === bay._id).job.id).toBe(job.id)
  })

  it('isolates tenants (404, never 403) and narrows by branch', async () => {
    const owner = await token('owner', U.owner)
    const bay = await newBay(owner)
    const foreign = await token('owner', U.foreign, { orgId: SEED.otherOrgId })

    expect((await get(`/service-bays/${bay._id}`, foreign)).status).toBe(404)
    const foreignJob = await freshJob('repair', SEED.otherOrgId)
    expect((await call('PUT', `/jobs/${foreignJob.id}/bay`, foreign, { bayId: bay._id })).status).toBe(404)
    expect((await get('/workshop/bays/board', foreign)).body.bays.some((b: Json) => b.id === bay._id)).toBe(false)

    /* A manager of the second branch does not see the main branch's bay. */
    const manager2 = await token('manager', U.manager2, { branchId: SEED.secondBranchId })
    expect((await get(`/service-bays/${bay._id}`, manager2)).status).toBe(404)
  })
})

/* ─────────────────────────────────────────────────────────────── QC */

describe('QC results, photos and vision scoring', () => {
  const PNG = Buffer.from('89504e470d0a1a0a0000000d4948445200000001', 'hex')

  it('reads pass and return decisions from the real QC transitions', async () => {
    const owner = await token('owner', U.owner)
    const before = (await get('/workshop/qc/results', owner)).body

    const passing = await freshJob('qc')
    const returning = await freshJob('qc')
    const pass = await post(`/jobs/${passing.id}/transition`, await token('qc', U.qc), { to: 'delivery', reason: 'qc 6/6 passed' })
    expect(pass.status, JSON.stringify(pass.body)).toBe(200)
    const back = await post(`/jobs/${returning.id}/transition`, await token('manager', U.manager2), { to: 'repair', reason: 'torque recheck' })
    expect(back.status, JSON.stringify(back.body)).toBe(200)

    const after = (await get('/workshop/qc/results', owner)).body
    expect(after.decisions).toBe(before.decisions + 2)
    expect(after.passes).toBe(before.passes + 1)
    expect(after.returns).toBe(before.returns + 1)
    expect(after.passedFirstTime).toBe(before.passedFirstTime + 1)
    const passed = after.recent.find((r: Json) => r.jobCode === passing.code)
    expect(passed.outcome).toBe('passed')
    expect(passed.reason).toBe('qc 6/6 passed')
    expect(after.recent.find((r: Json) => r.jobCode === returning.code).outcome).toBe('returned')
    /* No score is invented, and the missing model is stated. */
    expect(after.defectScoreTracked).toBe(false)
    expect(after.vision.configured).toBe(false)
    expect(after.vision.transport).toBe('unconfigured')
  })

  it('stores a QC photo in the A1 store, streams it back, and never serves the storage key', async () => {
    const job = await freshJob('qc')
    /* The QC inspector holds jobcards `va` — no `e` — and may still upload. */
    const qc = await token('qc', U.qc)
    const res = await upload(`/workshop/qc/${job.id}/photos?caption=Paint%20match`, qc, PNG, 'image/png')
    expect(res.statusCode, res.body).toBe(201)
    const photo = res.json() as Json
    expect(photo.purpose).toBe('qc')
    expect(photo.caption).toBe('Paint match')
    expect(res.body).not.toContain('storageKey')

    const file = await app.inject({ method: 'GET', url: `/api/v1/${photo.url}`, headers: { authorization: `Bearer ${qc}` } })
    expect(file.statusCode).toBe(200)
    expect(file.headers['content-type']).toBe('image/png')
    expect(Buffer.from(file.rawPayload).equals(PNG)).toBe(true)

    const list = await get(`/workshop-photos?filter[jobCardId]=${job.id}`, qc)
    expect(list.body.rows).toHaveLength(1)
    expect(JSON.stringify(list.body)).not.toContain('storageKey')

    const foreign = await token('owner', U.foreign, { orgId: SEED.otherOrgId })
    const stolen = await app.inject({ method: 'GET', url: `/api/v1/${photo.url}`, headers: { authorization: `Bearer ${foreign}` } })
    expect(stolen.statusCode).toBe(404)
  })

  it('refuses a non-photo, an empty file, and a role that may neither edit nor approve jobs', async () => {
    const job = await freshJob('qc')
    const owner = await token('owner', U.owner)
    expect((await upload(`/workshop/qc/${job.id}/photos`, owner, PNG, 'video/mp4')).statusCode).toBe(400)
    expect((await upload(`/workshop/qc/${job.id}/photos`, owner, Buffer.alloc(0), 'image/png')).statusCode).toBe(400)
    /* accountant holds jobcards `vx`. */
    expect((await upload(`/workshop/qc/${job.id}/photos`, await token('accountant', U.accountant), PNG, 'image/png')).statusCode).toBe(403)
    const foreign = await token('owner', U.foreign, { orgId: SEED.otherOrgId })
    expect((await upload(`/workshop/qc/${job.id}/photos`, foreign, PNG, 'image/png')).statusCode).toBe(404)
  })

  it('refuses vision scoring with 503 naming the missing settings, and the mock scores nothing', async () => {
    const job = await freshJob('qc')
    const owner = await token('owner', U.owner)
    const photo = (await upload(`/workshop/qc/${job.id}/photos`, owner, PNG, 'image/png')).json() as Json

    const refused = await post(`/workshop/qc/photos/${photo._id}/vision-score`, owner, {})
    expect(refused.status).toBe(503)
    expect(refused.body.error.code).toBe('external_dependency_unavailable')
    expect(refused.body.error.message).toContain('VISION_QC_MODEL_URL')

    const mocked = await post(`/workshop/qc/photos/${photo._id}/vision-score`, owner, {}, mockApp)
    expect(mocked.status).toBe(200)
    expect(mocked.body.mock).toBe(true)
    expect(mocked.body.score).toBeNull()
    expect(mocked.body.defects).toEqual([])

    const foreign = await token('owner', U.foreign, { orgId: SEED.otherOrgId })
    expect((await post(`/workshop/qc/photos/${photo._id}/vision-score`, foreign, {}, mockApp)).status).toBe(404)
  })
})

/* ─────────────────────────────────────────────────────────── checklists */

describe('vehicle checklists', () => {
  const ITEMS = [
    { key: 'lights', label: 'Lights' },
    { key: 'wipers', label: 'Wipers' },
    { key: 'horn', label: 'Horn', labelAr: 'البوق' },
  ]

  async function template() {
    const res = await post('/checklist-templates', await token('owner', U.owner), { name: `Intake ${ulid().slice(-4)}`, items: ITEMS })
    expect(res.status, JSON.stringify(res.body)).toBe(201)
    return res.body
  }

  it('creates templates with a computed item count and validates their points', async () => {
    const t = await template()
    expect(t.itemCount).toBe(3)
    const owner = await token('owner', U.owner)
    expect((await post('/checklist-templates', owner, { name: 'Dup', items: [ITEMS[0], ITEMS[0]] })).status).toBe(400)
    expect((await post('/checklist-templates', owner, { name: 'Empty', items: [] })).status).toBe(400)
    expect((await post('/checklist-templates', owner, { name: 'Bad', items: [{ key: 'Has Space', label: 'x' }] })).status).toBe(400)
    expect((await post('/checklist-templates', await token('technician', SEED.techUserId), { name: 'T', items: ITEMS })).status).toBe(403)
  })

  it('walks a checklist from the counter to completion, and closes it', async () => {
    const t = await template()
    const vehicleId = await freshVehicle()
    const owner = await token('owner', U.owner)
    const before = (await get('/workshop/checklists/summary', owner)).body

    /* Front desk holds jobcards `vc` — it starts the checklist. */
    const desk = await token('frontdesk', U.frontdesk)
    const started = await post('/vehicle-checklists', desk, {
      templateId: t._id,
      vehicleId,
      answers: [{ key: 'lights', result: 'pass' }],
    })
    expect(started.status, JSON.stringify(started.body)).toBe(201)
    expect(started.body.status).toBe('in_progress')
    expect(started.body.vehicleLabel).toContain('Toyota Hilux')
    expect(started.body.passCount).toBe(1)

    const id = started.body._id
    expect((await post(`/vehicle-checklists/${id}/answers`, desk, { answers: [{ key: 'bogus', result: 'pass' }] })).status).toBe(400)
    const early = await post(`/vehicle-checklists/${id}/answers`, desk, { answers: [{ key: 'wipers', result: 'fail' }], complete: true })
    expect(early.status).toBe(422)

    /* The technician (jobcards `ve`) finishes it in the bay. */
    const done = await post(`/vehicle-checklists/${id}/answers`, await token('technician', SEED.techUserId), {
      answers: [
        { key: 'wipers', result: 'fail', note: 'Rubber split' },
        { key: 'horn', result: 'na' },
      ],
      complete: true,
    })
    expect(done.status, JSON.stringify(done.body)).toBe(200)
    expect(done.body.status).toBe('completed')
    expect([done.body.passCount, done.body.failCount, done.body.naCount]).toEqual([1, 1, 1])
    expect(typeof done.body.completedAt).toBe('string')

    expect((await post(`/vehicle-checklists/${id}/answers`, desk, { answers: [{ key: 'horn', result: 'pass' }] })).status).toBe(422)

    const after = (await get('/workshop/checklists/summary', owner)).body
    expect(after.checklists).toBe(before.checklists + 1)
    expect(after.completedWithFailures).toBe(before.completedWithFailures + 1)
    expect(after.failedItems).toBe(before.failedItems + 1)
  })

  it('needs a subject, refuses a role without jobcards c or e, and isolates tenants', async () => {
    const t = await template()
    const desk = await token('frontdesk', U.frontdesk)
    expect((await post('/vehicle-checklists', desk, { templateId: t._id })).status).toBe(400)
    const vehicleId = await freshVehicle()
    expect((await post('/vehicle-checklists', await token('accountant', U.accountant), { templateId: t._id, vehicleId })).status).toBe(403)

    const foreign = await token('owner', U.foreign, { orgId: SEED.otherOrgId })
    expect((await post('/vehicle-checklists', foreign, { templateId: t._id, vehicleId })).status).toBe(404)
    const mine = (await post('/vehicle-checklists', desk, { templateId: t._id, vehicleId })).body
    expect((await post(`/vehicle-checklists/${mine._id}/answers`, foreign, { answers: [{ key: 'horn', result: 'pass' }] })).status).toBe(404)
  })

  it('refuses in the database a completed checklist missing answers', async () => {
    const t = await template()
    const vehicleId = await freshVehicle()
    const mine = (await post('/vehicle-checklists', await token('frontdesk', U.frontdesk), { templateId: t._id, vehicleId })).body
    const refused = await refusedBy(SEED.orgId, (tx) =>
      tx.execute(sql`update vehicle_checklists set status = 'completed', completed_at = now() where id = ${mine._id}`),
    )
    expect(refused).toMatch(/vehicle_checklists_completed_check/)
  })
})

/* ─────────────────────────────────────────────────────────── walkarounds */

describe('vehicle walkarounds', () => {
  const JPEG = Buffer.from('ffd8ffe000104a464946000101', 'hex')

  it('records a walkaround with damage marks, attaches a photo, and counts it', async () => {
    const owner = await token('owner', U.owner)
    const before = (await get('/workshop/walkarounds/summary', owner)).body
    const vehicleId = await freshVehicle()
    const desk = await token('frontdesk', U.frontdesk)

    const created = await post('/vehicle-walkarounds', desk, {
      vehicleId,
      kind: 'checkin',
      odometerKm: 12040,
      fuelEighths: 3,
      damage: [
        { zone: 'front', kind: 'scratch', note: 'Bumper, driver side' },
        { zone: 'wheels', kind: 'scuff' },
      ],
    })
    expect(created.status, JSON.stringify(created.body)).toBe(201)
    expect(created.body.damageCount).toBe(2)
    expect(created.body.fuelEighths).toBe(3)

    const photo = await upload(`/vehicle-walkarounds/${created.body._id}/photos`, desk, JPEG, 'image/jpeg')
    expect(photo.statusCode, photo.body).toBe(201)
    const list = await get(`/workshop-photos?filter[walkaroundId]=${created.body._id}`, desk)
    expect(list.body.rows).toHaveLength(1)
    expect(list.body.rows[0].purpose).toBe('walkaround')

    const after = (await get('/workshop/walkarounds/summary', owner)).body
    expect(after.walkarounds).toBe(before.walkarounds + 1)
    expect(after.withDamage).toBe(before.withDamage + 1)
    expect(after.damageMarks).toBe(before.damageMarks + 2)
    expect(after.photos).toBe(before.photos + 1)
    expect(after.sharingTracked).toBe(false)
    expect(after.reviewTracked).toBe(false)
  })

  it('validates marks, fuel and the subject, and refuses a role without jobcards c or e', async () => {
    const desk = await token('frontdesk', U.frontdesk)
    const vehicleId = await freshVehicle()
    expect((await post('/vehicle-walkarounds', desk, { damage: [] })).status).toBe(400)
    expect((await post('/vehicle-walkarounds', desk, { vehicleId, damage: [{ zone: 'moon', kind: 'dent' }] })).status).toBe(400)
    expect((await post('/vehicle-walkarounds', desk, { vehicleId, fuelEighths: 9 })).status).toBe(400)
    expect((await post('/vehicle-walkarounds', await token('accountant', U.accountant), { vehicleId })).status).toBe(403)
  })

  it('takes a walkaround off a job card the caller can see, and 404s across tenants', async () => {
    const job = await freshJob('checkin')
    const desk = await token('frontdesk', U.frontdesk)
    const created = await post('/vehicle-walkarounds', desk, { jobCardId: job.id, kind: 'checkin' })
    expect(created.status).toBe(201)
    expect(created.body.vehicleLabel).toBe('Nissan Patrol · RUH 1001')

    const foreign = await token('owner', U.foreign, { orgId: SEED.otherOrgId })
    expect((await post('/vehicle-walkarounds', foreign, { jobCardId: job.id })).status).toBe(404)
    expect((await upload(`/vehicle-walkarounds/${created.body._id}/photos`, foreign, JPEG, 'image/jpeg')).statusCode).toBe(404)
    expect((await get(`/vehicle-walkarounds/${created.body._id}`, foreign)).status).toBe(404)
  })
})

/* ─────────────────────────────────────────────────── service templates */

describe('service templates (the canned-job catalogue)', () => {
  it('counts the catalogue on the server and gates on estimates', async () => {
    const owner = await token('owner', U.owner)
    const before = (await get('/workshop/service-templates/summary', owner)).body
    const created = await post('/canned-jobs', owner, {
      name: `Oil service ${ulid().slice(-4)}`,
      category: 'maintenance',
      lines: [{ description: 'Engine oil 5W-30', kind: 'part', qty: 5, unitPriceHalalas: 3500 }],
    })
    expect(created.status, JSON.stringify(created.body)).toBe(201)

    const after = (await get('/workshop/service-templates/summary', owner)).body
    expect(after.templates).toBe(before.templates + 1)
    expect(after.active).toBe(before.active + 1)
    const group = (s: Json) => s.byCategory.find((row: Json) => row.category === 'maintenance')?.templates ?? 0
    expect(group(after)).toBe(group(before) + 1)
    expect(after.usageTracked).toBe(false)

    /* hr holds nothing on estimates. */
    expect((await get('/workshop/service-templates/summary', await token('hr', U.hr))).status).toBe(403)
  })
})

/* ─────────────────────────────────────────────────────────────── tyres */

describe('tyres', () => {
  async function setWithTyre() {
    const advisor = await token('advisor', U.advisor)
    const vehicleId = await freshVehicle()
    const set = await post('/tyre-sets', advisor, { vehicleId, label: 'Summer set', season: 'summer' })
    expect(set.status, JSON.stringify(set.body)).toBe(201)
    const tyre = await post('/tyres', advisor, { tyreSetId: set.body._id, position: 'fl', brand: 'Michelin', size: '265/65 R17', dotCode: '2523' })
    expect(tyre.status, JSON.stringify(tyre.body)).toBe(201)
    return { set: set.body, tyre: tyre.body, advisor }
  }

  it('copies the vehicle onto the set and the set’s vehicle onto the tyre', async () => {
    const { set, tyre } = await setWithTyre()
    expect(set.vehicleLabel).toContain('Toyota Hilux')
    expect(tyre.vehicleId).toBe(set.vehicleId)
    expect(tyre.latestTreadTenthsMm).toBeNull()
  })

  it('validates DOT codes and positions, and refuses a second tyre in one position', async () => {
    const { set, advisor } = await setWithTyre()
    expect((await post('/tyres', advisor, { tyreSetId: set._id, position: 'fr', brand: 'X', size: 'Y', dotCode: '5523' })).status).toBe(400)
    expect((await post('/tyres', advisor, { tyreSetId: set._id, position: 'fr', brand: 'X', size: 'Y', dotCode: '23' })).status).toBe(400)
    expect((await post('/tyres', advisor, { tyreSetId: set._id, position: 'top', brand: 'X', size: 'Y' })).status).toBe(400)
    expect((await post('/tyres', advisor, { tyreSetId: set._id, position: 'fl', brand: 'X', size: 'Y' })).status).toBe(409)
  })

  it('lets the technician record tread in tenths of a mm, and keeps the tyre’s reading in step', async () => {
    const { tyre } = await setWithTyre()
    const owner = await token('owner', U.owner)
    const before = (await get('/vehicles/tyres/summary', owner)).body

    /* technician: vehicles `v`, jobcards `ve` — the gauge-holder may record. */
    const tech = await token('technician', SEED.techUserId)
    const m = await post(`/tyres/${tyre._id}/measurements`, tech, { treadTenthsMm: 12, pressureKpa: 230 })
    expect(m.status, JSON.stringify(m.body)).toBe(201)
    expect(m.body.treadTenthsMm).toBe(12)

    const read = (await get(`/tyres/${tyre._id}`, owner)).body
    expect(read.latestTreadTenthsMm).toBe(12)
    expect(typeof read.lastMeasuredAt).toBe('string')

    const after = (await get('/vehicles/tyres/summary', owner)).body
    expect(after.measurements).toBe(before.measurements + 1)
    expect(after.belowLegalMinimum).toBe(before.belowLegalMinimum + 1)
    expect(after.legalMinimumTenthsMm).toBe(16)

    expect((await post(`/tyres/${tyre._id}/measurements`, tech, { treadTenthsMm: 7.5 })).status).toBe(400)
    expect((await post(`/tyres/${tyre._id}/measurements`, tech, { treadTenthsMm: 301 })).status).toBe(400)
    /* qc: vehicles `v`, jobcards `va` — neither edit grant. */
    expect((await post(`/tyres/${tyre._id}/measurements`, await token('qc', U.qc), { treadTenthsMm: 50 })).status).toBe(403)
  })

  it('keeps the tread ledger append-only, beneath the API', async () => {
    const { tyre } = await setWithTyre()
    const m = (await post(`/tyres/${tyre._id}/measurements`, await token('owner', U.owner), { treadTenthsMm: 80 })).body
    expect(await refusedBy(SEED.orgId, (tx) => tx.execute(sql`update tyre_measurements set tread_tenths_mm = 99 where id = ${m._id}`))).toMatch(/append-only/)
    expect(await refusedBy(SEED.orgId, (tx) => tx.execute(sql`delete from tyre_measurements where id = ${m._id}`))).toMatch(/append-only/)
  })

  it('refuses another tenant’s vehicle, set and tyre with 404', async () => {
    const { set, tyre } = await setWithTyre()
    const foreign = await token('owner', U.foreign, { orgId: SEED.otherOrgId })
    expect((await post('/tyres', foreign, { tyreSetId: set._id, position: 'rr', brand: 'X', size: 'Y' })).status).toBe(404)
    expect((await post(`/tyres/${tyre._id}/measurements`, foreign, { treadTenthsMm: 50 })).status).toBe(404)
    const mine = await freshVehicle()
    expect((await post('/tyre-sets', foreign, { vehicleId: mine, label: 'Stolen' })).status).toBe(404)
  })
})

/* ─────────────────────────────────────────────────────────── storage */

describe('vehicle and tyre storage', () => {
  async function slot(kind = 'mixed', dailyRateHalalas = 2500) {
    const res = await post('/storage-slots', await token('owner', U.owner), {
      code: `S${ulid().slice(-6)}`,
      name: 'Yard slot',
      kind,
      dailyRateHalalas,
    })
    expect(res.status, JSON.stringify(res.body)).toBe(201)
    return res.body
  }

  it('checks a vehicle in at the slot’s rate and releases it with a fee in whole halalas', async () => {
    const owner = await token('owner', U.owner)
    const before = (await get('/vehicle-storage/summary', owner)).body
    const s = await slot('vehicle', 2500)
    const vehicleId = await freshVehicle()
    const desk = await token('frontdesk', U.frontdesk)

    const stay = await post('/vehicle-storage/items', desk, { slotId: s._id, kind: 'vehicle', vehicleId })
    expect(stay.status, JSON.stringify(stay.body)).toBe(201)
    expect(stay.body.dailyRateHalalas).toBe(2500)
    expect(stay.body.feeHalalas).toBeNull()

    const mid = (await get('/vehicle-storage/summary', owner)).body
    expect(mid.occupiedSlots).toBe(before.occupiedSlots + 1)
    expect(mid.accruedHalalas).toBe(before.accruedHalalas + 2500)
    expect(mid.invoiced).toBe(false)

    const released = await post(`/vehicle-storage/items/${stay.body._id}/release`, desk, {})
    expect(released.status).toBe(200)
    expect(released.body.status).toBe('released')
    /* Same minute in and out is still one started day. */
    expect(released.body.feeHalalas).toBe(2500)
    expect((await post(`/vehicle-storage/items/${stay.body._id}/release`, desk, {})).status).toBe(422)

    const after = (await get('/vehicle-storage/summary', owner)).body
    expect(after.recordedFeesHalalas).toBe(before.recordedFeesHalalas + 2500)
  })

  it('holds one item per slot and one slot per item, in the route and the database', async () => {
    const a = await slot()
    const b = await slot()
    const desk = await token('frontdesk', U.frontdesk)
    const car = await freshVehicle()
    const other = await freshVehicle()
    const first = await post('/vehicle-storage/items', desk, { slotId: a._id, kind: 'vehicle', vehicleId: car })
    expect(first.status).toBe(201)
    expect((await post('/vehicle-storage/items', desk, { slotId: a._id, kind: 'vehicle', vehicleId: other })).status).toBe(409)
    expect((await post('/vehicle-storage/items', desk, { slotId: b._id, kind: 'vehicle', vehicleId: car })).status).toBe(409)

    const refused = await refusedBy(SEED.orgId, (tx) =>
      tx.execute(sql`
        insert into stored_items (id, org_id, slot_id, kind, vehicle_id, label, status)
        values (${ulid()}, ${SEED.orgId}, ${a._id}, 'vehicle', ${other}, 'direct', 'stored')
      `),
    )
    expect(refused).toMatch(/stored_items_one_per_slot_idx/)
  })

  it('matches the item to the slot kind and refuses bad money and roles', async () => {
    const rack = await slot('tyre')
    const desk = await token('frontdesk', U.frontdesk)
    const car = await freshVehicle()
    expect((await post('/vehicle-storage/items', desk, { slotId: rack._id, kind: 'vehicle', vehicleId: car })).status).toBe(422)
    expect((await post('/vehicle-storage/items', desk, { slotId: rack._id, kind: 'tyre_set' })).status).toBe(400)
    expect((await post('/storage-slots', await token('owner', U.owner), { name: 'Frac', dailyRateHalalas: 12.5 })).status).toBe(400)
    expect((await post('/storage-slots', await token('owner', U.owner), { name: 'Neg', dailyRateHalalas: -1 })).status).toBe(400)
    /* technician holds vehicles `v` only. */
    expect((await post('/vehicle-storage/items', await token('technician', SEED.techUserId), { slotId: rack._id, kind: 'vehicle', vehicleId: car })).status).toBe(403)
  })

  it('stores a tyre set on a rack and isolates tenants', async () => {
    const rack = await slot('tyre', 500)
    const advisor = await token('advisor', U.advisor)
    const set = (await post('/tyre-sets', advisor, { vehicleId: await freshVehicle(), label: 'Winter set', season: 'winter' })).body
    const stay = await post('/vehicle-storage/items', advisor, { slotId: rack._id, kind: 'tyre_set', tyreSetId: set._id })
    expect(stay.status, JSON.stringify(stay.body)).toBe(201)
    expect(stay.body.label).toContain('Winter set')

    const foreign = await token('owner', U.foreign, { orgId: SEED.otherOrgId })
    expect((await post(`/vehicle-storage/items/${stay.body._id}/release`, foreign, {})).status).toBe(404)
    expect((await get(`/stored-items/${stay.body._id}`, foreign)).status).toBe(404)
  })
})

/* ─────────────────────────────────────────────────────────── loaners */

describe('loaner vehicles', () => {
  async function loaner(status?: string) {
    const res = await post('/loaner-vehicles', await token('owner', U.owner), {
      plate: `L${ulid().slice(-6)}`,
      makeModel: 'Hyundai Elantra 2024',
      mileageKm: 5000,
      fuelEighths: 8,
      ...(status ? { status } : {}),
    })
    expect(res.status, JSON.stringify(res.body)).toBe(201)
    return res.body
  }
  const due = () => new Date(Date.now() + 2 * 86_400_000).toISOString()

  it('issues a car at its recorded mileage and returns it forward only', async () => {
    const owner = await token('owner', U.owner)
    const before = (await get('/loaners/summary', owner)).body
    const car = await loaner()
    const desk = await token('advisor', U.advisor)

    const issued = await post('/loaners/agreements', desk, { loanerId: car._id, customerName: 'Fahad Al-Harbi', dueAt: due() })
    expect(issued.status, JSON.stringify(issued.body)).toBe(201)
    expect(issued.body.outMileageKm).toBe(5000)
    expect(issued.body.outFuelEighths).toBe(8)

    const mid = (await get('/loaners/summary', owner)).body
    expect(mid.onLoan).toBe(before.onLoan + 1)
    expect(mid.fleet).toBe(before.fleet + 1)
    expect(mid.available).toBe(before.available)

    expect((await post(`/loaners/agreements/${issued.body._id}/return`, desk, { inMileageKm: 4999, inFuelEighths: 6 })).status).toBe(422)
    const back = await post(`/loaners/agreements/${issued.body._id}/return`, desk, { inMileageKm: 5320, inFuelEighths: 6 })
    expect(back.status, JSON.stringify(back.body)).toBe(200)
    expect(back.body.status).toBe('returned')
    expect((await post(`/loaners/agreements/${issued.body._id}/return`, desk, { inMileageKm: 5400, inFuelEighths: 6 })).status).toBe(422)

    const recorded = (await get(`/loaner-vehicles/${car._id}`, owner)).body
    expect(recorded.mileageKm).toBe(5320)
    expect(recorded.fuelEighths).toBe(6)
    /* Mileage is not writable through the generic PATCH. */
    expect((await call('PATCH', `/loaner-vehicles/${car._id}`, owner, { mileageKm: 1 })).status).toBe(400)
  })

  it('never double-books a car: sequentially, concurrently, or in the database', async () => {
    const car = await loaner()
    const desk = await token('advisor', U.advisor)
    const first = await post('/loaners/agreements', desk, { loanerId: car._id, customerName: 'A', dueAt: due() })
    expect(first.status).toBe(201)
    const second = await post('/loaners/agreements', desk, { loanerId: car._id, customerName: 'B', dueAt: due() })
    expect(second.status).toBe(409)

    const racer = await loaner()
    const results = await Promise.all([
      post('/loaners/agreements', desk, { loanerId: racer._id, customerName: 'Race 1', dueAt: due() }),
      post('/loaners/agreements', desk, { loanerId: racer._id, customerName: 'Race 2', dueAt: due() }),
    ])
    expect(results.map((r) => r.status).sort()).toEqual([201, 409])

    const refused = await refusedBy(SEED.orgId, (tx) =>
      tx.execute(sql`
        insert into loaner_agreements (id, org_id, loaner_id, loaner_label, customer_name, status, due_at, out_mileage_km, out_fuel_eighths)
        values (${ulid()}, ${SEED.orgId}, ${car._id}, 'direct', 'C', 'out', now() + interval '1 day', 5000, 8)
      `),
    )
    expect(refused).toMatch(/loaner_agreements_one_out_idx/)
  })

  it('refuses a car in maintenance, a due date in the past, and a role without vehicles:c', async () => {
    const desk = await token('advisor', U.advisor)
    const shop = await loaner('maintenance')
    expect((await post('/loaners/agreements', desk, { loanerId: shop._id, customerName: 'A', dueAt: due() })).status).toBe(422)
    const car = await loaner()
    expect((await post('/loaners/agreements', desk, { loanerId: car._id, customerName: 'A', dueAt: new Date(Date.now() - 60_000).toISOString() })).status).toBe(422)
    expect((await post('/loaners/agreements', desk, { loanerId: car._id, dueAt: due() })).status).toBe(400)
    expect((await post('/loaners/agreements', await token('technician', SEED.techUserId), { loanerId: car._id, customerName: 'A', dueAt: due() })).status).toBe(403)
  })

  it('counts an overdue loan from its due date', async () => {
    const owner = await token('owner', U.owner)
    const before = (await get('/loaners/summary', owner)).body
    const car = await loaner()
    await asOrg(SEED.orgId, (tx) =>
      tx.execute(sql`
        insert into loaner_agreements (id, org_id, loaner_id, loaner_label, customer_name, status, out_at, due_at, out_mileage_km, out_fuel_eighths)
        values (${ulid()}, ${SEED.orgId}, ${car._id}, 'late', 'Late Customer', 'out', now() - interval '3 days', now() - interval '1 day', 5000, 8)
      `),
    )
    const after = (await get('/loaners/summary', owner)).body
    expect(after.overdue).toBe(before.overdue + 1)
    expect(after.reservationsTracked).toBe(false)
  })

  it('isolates tenants with 404 and shows a customer nothing', async () => {
    const car = await loaner()
    const foreign = await token('owner', U.foreign, { orgId: SEED.otherOrgId })
    expect((await get(`/loaner-vehicles/${car._id}`, foreign)).status).toBe(404)
    expect((await post('/loaners/agreements', foreign, { loanerId: car._id, customerName: 'X', dueAt: due() })).status).toBe(404)

    /* customer holds vehicles `v`, and r_self denies every row. */
    const customer = await get('/loaner-vehicles', await token('customer', U.customer))
    expect(customer.status).toBe(200)
    expect(customer.body.rows).toEqual([])
  })
})
