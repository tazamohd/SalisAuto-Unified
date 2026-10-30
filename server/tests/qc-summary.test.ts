/** MVP-12 · `GET /workshop/qc/summary` — the Quality Control screen's read
 *  model (F-045), on the real database.
 *
 *  The numbers come from the QC decisions the stage machine records — the
 *  moves out of `qc` in the append-only audit trail — so the first case drives
 *  real transitions over HTTP and checks the summary moves with them, and that
 *  it agrees with `/workshop/qc/results`, which reads the same trail. The clock
 *  cases write audit rows at chosen instants instead (the trail cannot be
 *  back-dated through the API, by design), so turnaround and the month window
 *  are asserted to the minute in a year nothing else touches.
 *
 *  Counts in the current month are asserted as deltas against a read taken
 *  first, the way `workshop-ops.test.ts` does, so nothing depends on what the
 *  seed holds.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SignJWT } from 'jose'
import type { FastifyInstance } from 'fastify'
import { qcPercent, type JobStage, type RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { STATUS_FOR_STAGE } from '../src/routes/workshop'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { resetDatabase, SEED, presetOrgDecisions } from './harness'

let env: Env
let handle: DbHandle
let app: FastifyInstance

/* Users that exist as rows, so the summary's names resolve. */
const INSPECTOR = '01JQCSUMINSPECTOR00000001'
const MANAGER = '01JQCSUMMANAGER0000000001'
const TECH_USER = '01JQCSUMTECHUSER000000001'
/* Tokens only: no row, which is fine for a refusal or an empty read. */
const OTHER_TECH = '01JQCSUMOTHERTECH00000001'
const OWNER = '01JQCSUMOWNER000000000001'
const FOREIGN = '01JQCSUMFOREIGNOWNER00001'
const HR = '01JQCSUMHR000000000000001'
const CUSTOMER = '01JQCSUMCUSTOMER000000001'
const TECH_ROW = ulid()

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

async function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown) {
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

const get = (url: string, bearer: string) => call('GET', url, bearer)
const post = (url: string, bearer: string, body: unknown) => call('POST', url, bearer, body)

/** Writes fixture rows with an org-scoped context — RLS is forced, so even the
 *  test's own inserts must name a tenant. */
async function asOrg<T>(fn: (tx: any) => Promise<T>): Promise<T> {
  return handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}

async function freshJob(stage: JobStage, techId: string | null = TECH_ROW): Promise<{ id: string; code: string }> {
  const id = ulid()
  const code = `QS${id.slice(-8)}`
  const status = STATUS_FOR_STAGE[stage] ?? 'pending'
  await asOrg((tx) =>
    tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage, assigned_tech_id)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${code}, 'QC Summary Fixture', 'Lexus ES · RUH 4242', 'general', ${status}, ${stage}, ${techId})
    `),
  )
  return { id, code }
}

/** One stage transition as it would have been recorded at `ts`. */
async function recordTransition(jobId: string, from: JobStage, to: JobStage, actorId: string, actorRole: RoleId, ts: string) {
  await asOrg((tx) =>
    tx.execute(sql`
      insert into audit_log (id, org_id, branch_id, actor_id, actor_role, action, entity, entity_id, before, after, reason, ts)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${actorId}, ${actorRole}, 'transition', 'job_card', ${jobId},
              ${JSON.stringify({ stage: from })}::jsonb, ${JSON.stringify({ stage: to })}::jsonb, 'fixture', ${ts}::timestamptz)
    `),
  )
}

beforeAll(async () => {
  env = await resetDatabase()
  /* This suite's subject is not recording QC; cards leave quality check
   * without a recorded attempt (gate D-219, proven in stage-gates.test.ts). */
  await presetOrgDecisions(env, { 'workshop.gateQcRecorded': false })
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env })
  await app.ready()
  await asOrg(async (tx) => {
    for (const [id, role, name] of [
      [INSPECTOR, 'qc', 'Inspector Fixture'],
      [MANAGER, 'manager', 'Manager Fixture'],
      [TECH_USER, 'technician', 'Technician Fixture'],
    ] as const) {
      await tx.execute(sql`
        insert into users (id, org_id, branch_id, email, name, role)
        values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`${id.toLowerCase()}@qc-summary.test`}, ${name}, ${role})
      `)
    }
    await tx.execute(sql`
      insert into technicians (id, org_id, branch_id, name, user_id)
      values (${TECH_ROW}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Technician Fixture', ${TECH_USER})
    `)
  })
})

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

describe('GET /workshop/qc/summary — the Quality Control screen', () => {
  it('counts the month’s decisions from the real QC transitions, and agrees with /workshop/qc/results', async () => {
    const owner = await token('owner', OWNER)
    const tech = await token('technician', TECH_USER)
    const inspector = await token('qc', INSPECTOR)
    const manager = await token('manager', MANAGER)

    const before = (await get('/workshop/qc/summary', owner)).body
    const resultsBefore = (await get('/workshop/qc/results', owner)).body

    /* A: handed over by its technician, passed first time. */
    const a = await freshJob('repair')
    expect((await post(`/jobs/${a.id}/transition`, tech, { to: 'qc', reason: 'handed to quality control' })).status).toBe(200)
    const pass = await post(`/jobs/${a.id}/transition`, inspector, { to: 'delivery', reason: 'qc 6/6 passed' })
    expect(pass.status, JSON.stringify(pass.body)).toBe(200)

    /* B: returned once, reworked, then passed — two checks, not right first time. */
    const b = await freshJob('repair')
    expect((await post(`/jobs/${b.id}/transition`, tech, { to: 'qc' })).status).toBe(200)
    expect((await post(`/jobs/${b.id}/transition`, manager, { to: 'repair', reason: 'torque recheck' })).status).toBe(200)
    expect((await post(`/jobs/${b.id}/transition`, tech, { to: 'qc' })).status).toBe(200)
    expect((await post(`/jobs/${b.id}/transition`, inspector, { to: 'delivery' })).status).toBe(200)

    const after = await get('/workshop/qc/summary', owner)
    expect(after.status, JSON.stringify(after.body)).toBe(200)
    const s = after.body
    expect(s.checks).toBe(before.checks + 3)
    expect(s.passed).toBe(before.passed + 2)
    expect(s.returned).toBe(before.returned + 1)
    expect(s.firstDecisions).toBe(before.firstDecisions + 2)
    expect(s.passedFirstTime).toBe(before.passedFirstTime + 1)
    expect(s.turnaroundSampled).toBe(before.turnaroundSampled + 3)
    expect(s.firstTimePassPercent).toBe(qcPercent(s.passedFirstTime, s.firstDecisions))
    expect(s.avgTurnaroundMinutes).toBeGreaterThanOrEqual(0)

    /* One record, one answer: the decisions /workshop/qc/results reads moved
     * by exactly as much. */
    const resultsAfter = (await get('/workshop/qc/results', owner)).body
    expect(resultsAfter.decisions - resultsBefore.decisions).toBe(3)
    expect(resultsAfter.passes - resultsBefore.passes).toBe(2)
    expect(resultsAfter.returns - resultsBefore.returns).toBe(1)

    expect(s.period.timeZone).toBe('Asia/Riyadh')
    expect(s.period.month).toMatch(/^\d{4}-\d{2}$/)
    expect(Date.parse(s.period.from)).toBeLessThan(Date.now())
    expect(Date.parse(s.period.to)).toBeGreaterThan(Date.now())

    const aRow = s.recent.find((r: Json) => r.jobCode === a.code)
    expect(aRow).toMatchObject({
      jobId: a.id,
      vehicle: 'Lexus ES · RUH 4242',
      result: 'passed',
      firstDecision: true,
      reason: 'qc 6/6 passed',
      inspector: { id: INSPECTOR, name: 'Inspector Fixture', role: 'qc' },
      technician: { id: TECH_ROW, name: 'Technician Fixture' },
      handedOverBy: { id: TECH_USER, name: 'Technician Fixture' },
    })
    expect(Date.parse(aRow.handedOverAt)).toBeLessThanOrEqual(Date.parse(aRow.decidedAt))
    expect(aRow.turnaroundMinutes).toBeGreaterThanOrEqual(0)

    const bRows = s.recent.filter((r: Json) => r.jobCode === b.code)
    expect(bRows.map((r: Json) => [r.result, r.firstDecision])).toEqual([
      ['passed', false],
      ['returned', true],
    ])
    expect(bRows[1].inspector).toMatchObject({ id: MANAGER, name: 'Manager Fixture', role: 'manager' })
    expect(bRows[1].reason).toBe('torque recheck')
    /* Each decision is measured from its own hand-over, not the first one. */
    expect(Date.parse(bRows[0].handedOverAt)).toBeGreaterThan(Date.parse(bRows[1].decidedAt))
  })

  it('measures turnaround and the month window from the recorded clocks, on the org’s calendar', async () => {
    const owner = await token('owner', OWNER)
    /* 2019, so nothing else in the suite lands in these months. */
    const timed = await freshJob('delivery')
    await recordTransition(timed.id, 'repair', 'qc', TECH_USER, 'technician', '2019-03-15T09:00:00Z')
    await recordTransition(timed.id, 'qc', 'delivery', INSPECTOR, 'qc', '2019-03-15T10:30:00Z')
    /* 21:30 UTC on 31 March is 00:30 on 1 April in Riyadh (UTC+3): April's. */
    const lateNight = await freshJob('repair', null)
    await recordTransition(lateNight.id, 'qc', 'repair', MANAGER, 'manager', '2019-03-31T21:30:00Z')

    const march = await get('/workshop/qc/summary?month=2019-03', owner)
    expect(march.status, JSON.stringify(march.body)).toBe(200)
    expect(march.body).toMatchObject({
      period: { month: '2019-03', from: '2019-02-28T21:00:00.000Z', to: '2019-03-31T21:00:00.000Z', timeZone: 'Asia/Riyadh' },
      checks: 1,
      passed: 1,
      returned: 0,
      firstDecisions: 1,
      passedFirstTime: 1,
      firstTimePassPercent: 100,
      avgTurnaroundMinutes: 90,
      turnaroundSampled: 1,
    })
    expect(march.body.recent).toHaveLength(1)
    expect(march.body.recent[0]).toMatchObject({
      jobCode: timed.code,
      result: 'passed',
      handedOverAt: '2019-03-15T09:00:00.000Z',
      decidedAt: '2019-03-15T10:30:00.000Z',
      turnaroundMinutes: 90,
      technician: { id: TECH_ROW, name: 'Technician Fixture' },
    })

    const april = (await get('/workshop/qc/summary?month=2019-04', owner)).body
    expect(april).toMatchObject({ checks: 1, passed: 0, returned: 1, firstDecisions: 1, passedFirstTime: 0, firstTimePassPercent: 0 })
    /* No hand-over is recorded for it, so no turnaround is invented. */
    expect(april.avgTurnaroundMinutes).toBeNull()
    expect(april.turnaroundSampled).toBe(0)
    expect(april.recent[0]).toMatchObject({ jobCode: lateNight.code, handedOverBy: null, handedOverAt: null, turnaroundMinutes: null, technician: null })

    /* Nothing decided reads as nothing, not as a 0% pass rate. */
    const empty = (await get('/workshop/qc/summary?month=2019-05', owner)).body
    expect(empty).toMatchObject({ checks: 0, firstDecisions: 0, firstTimePassPercent: null, avgTurnaroundMinutes: null, recent: [] })
  })

  it('shows each caller only the decisions RLS lets them see: tenant, branch and own scope', async () => {
    /* The 2019-03 decision above is on a main-branch job assigned to TECH_ROW. */
    const count = async (bearer: string) => {
      const res = await get('/workshop/qc/summary?month=2019-03', bearer)
      expect(res.status, JSON.stringify(res.body)).toBe(200)
      return res.body.checks as number
    }
    expect(await count(await token('owner', OWNER))).toBe(1)
    expect(await count(await token('owner', FOREIGN, { orgId: SEED.otherOrgId }))).toBe(0)
    expect(await count(await token('qc', INSPECTOR))).toBe(1)
    expect(await count(await token('qc', INSPECTOR, { branchId: SEED.secondBranchId }))).toBe(0)
    expect(await count(await token('technician', TECH_USER))).toBe(1)
    expect(await count(await token('technician', OTHER_TECH))).toBe(0)
  })

  it('refuses a role without jobcards:v, a portal login, and a malformed query', async () => {
    expect((await get('/workshop/qc/summary', await token('hr', HR))).status).toBe(403)
    expect((await get('/workshop/qc/summary', await token('customer', CUSTOMER))).status).toBe(403)
    const owner = await token('owner', OWNER)
    expect((await get('/workshop/qc/summary?month=2019-13', owner)).status).toBe(400)
    expect((await get('/workshop/qc/summary?month=March', owner)).status).toBe(400)
    expect((await get('/workshop/qc/summary?limit=0', owner)).status).toBe(400)
    expect((await get('/workshop/qc/summary?limit=101', owner)).status).toBe(400)
    const capped = await get('/workshop/qc/summary?limit=1', owner)
    expect(capped.status).toBe(200)
    expect(capped.body.recent.length).toBeLessThanOrEqual(1)
  })
})

describe('qcPercent', () => {
  it('is a whole percent, and null with nothing to divide by', () => {
    expect(qcPercent(1, 3)).toBe(33)
    expect(qcPercent(2, 3)).toBe(67)
    expect(qcPercent(0, 4)).toBe(0)
    expect(qcPercent(0, 0)).toBeNull()
    expect(qcPercent(1, Number.NaN)).toBeNull()
  })
})
