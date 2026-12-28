/** The QR gate pass — issuing it, spending it, and the single-use guarantee
 * (MM-09).
 *
 *  Covers the loop the feature exists for: an advisor issues a pass at the
 *  delivery desk, the customer shows the code, the guard's scan marks the
 *  vehicle out of the yard — and that second scan of the same code is
 *  refused, which is the acceptance criterion the whole feature rests on.
 *
 *  Also pinned here: the pass cannot be created or edited through the
 *  generic collection router (there is no such route), a role that holds
 *  create but not edit on job cards cannot issue or spend one, a job card
 *  that is not ready for collection cannot have one, and RLS narrows both
 *  the issue and the scan to the caller's own work.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { withAuthPlane } from '../src/auth/context'
import { presetOrgDecisions, resetDatabase, SEED } from './harness'

let app: FastifyInstance
let handle: DbHandle
let admin: DbHandle
let env: Env

const ADVISOR = '01JSGATEPASSADVISOR000001'
const OTHER_ADVISOR = '01JSGATEPASSADVISOR000002'
const TECH = '01JSGATEPASS TECH00000001'
const FRONTDESK = '01JSGATEPASSDESK000000001'

async function token(role: string, sub: string, extra: Record<string, unknown> = {}): Promise<string> {
  const { SignJWT } = await import('jose')
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  return new SignJWT({ role, org_id: SEED.orgId, branch_id: SEED.mainBranchId, ...extra })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

function post(url: string, bearer: string, body: unknown) {
  return app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: JSON.stringify(body),
  })
}

function patch(url: string, bearer: string, body: unknown) {
  return app.inject({
    method: 'PATCH',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: JSON.stringify(body),
  })
}

function get(url: string, bearer: string) {
  return app.inject({
    method: 'GET',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
  })
}

async function asPlatform<T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> {
  return withAuthPlane(admin.db, fn)
}

/** A job card at a given stage, in the seeded branch. */
async function freshJob(code: string, stage = 'delivery'): Promise<string> {
  const jobId = ulid()
  await asPlatform(async (tx) => {
    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
      values (${jobId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${code}, 'Gate Pass Fixture', 'Toyota Camry', 'general', 'in_progress', ${stage})
    `)
  })
  return jobId
}

interface PassRow {
  _id: string
  jobCardId: string
  code: string
  status: 'issued' | 'used'
  expiresAt: string
  usedAt: string | null
  vehicleLabel: string | null
  customerName: string | null
  jobCardCode: string | null
}

beforeAll(async () => {
  env = await resetDatabase()
  /* This suite's subject is issuing and spending the pass (MM-09), not
   * payment: its cards owe nothing because they have no invoice. The rule
   * that the pass waits for payment (D-221) is proven in
   * gate-pass-payment.test.ts. */
  await presetOrgDecisions(env, { 'workshop.gatePassRequiresPayment': false })
  handle = createDb(env.DATABASE_URL, 5)
  admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 2)
  app = await buildApp({ db: handle.db, env })
  await app.ready()
}, 120_000)

afterAll(async () => {
  await app?.close()
  await handle?.close()
  await admin?.close()
})

describe('issuing a gate pass', () => {
  it('lets an advisor issue a pass for a vehicle ready for collection', async () => {
    const jobId = await freshJob('GATE-ISSUE-1')
    const advisor = await token('advisor', ADVISOR)

    const issued = await post(`/job-cards/${jobId}/gate-pass`, advisor, {})
    expect(issued.statusCode, issued.body).toBe(201)
    const row = issued.json() as PassRow
    expect(row.jobCardId).toBe(jobId)
    expect(row.status).toBe('issued')
    expect(row.code).toBeTruthy()
    expect(row.usedAt).toBeNull()
    expect(row.vehicleLabel).toBe('Toyota Camry')
    expect(row.customerName).toBe('Gate Pass Fixture')
    expect(row.jobCardCode).toBe('GATE-ISSUE-1')
    expect(new Date(row.expiresAt).getTime()).toBeGreaterThan(Date.now())
  })

  it('hands back the same pass when the desk asks again', async () => {
    const jobId = await freshJob('GATE-ISSUE-2')
    const advisor = await token('advisor', ADVISOR)

    const first = await post(`/job-cards/${jobId}/gate-pass`, advisor, {})
    expect(first.statusCode, first.body).toBe(201)
    const second = await post(`/job-cards/${jobId}/gate-pass`, advisor, {})
    expect(second.statusCode, second.body).toBe(200)
    expect((second.json() as PassRow).code).toBe((first.json() as PassRow).code)
  })

  it('refuses a pass for a job card that is not ready for collection', async () => {
    const jobId = await freshJob('GATE-ISSUE-3', 'repair')
    const advisor = await token('advisor', ADVISOR)

    const issued = await post(`/job-cards/${jobId}/gate-pass`, advisor, {})
    expect(issued.statusCode).toBe(409)
  })

  it('refuses a role that holds create but not edit on job cards', async () => {
    /* frontdesk is `vc` on jobcards — it opens a job card at check-in, it does
     * not edit one — so it must not be able to issue a pass either. */
    const jobId = await freshJob('GATE-ISSUE-4')
    const frontdesk = await token('frontdesk', FRONTDESK)

    const issued = await post(`/job-cards/${jobId}/gate-pass`, frontdesk, {})
    expect(issued.statusCode).toBe(403)
  })

  it('cannot be created or edited through the generic collection route', async () => {
    const advisor = await token('advisor', ADVISOR)
    const created = await post('/gate-passes', advisor, {
      jobCardId: '01JFAKE0000000000000000001',
      code: 'ABCDEFGHJK',
      status: 'issued',
    })
    expect(created.statusCode).toBe(404)

    const edited = await patch('/gate-passes/01JFAKE0000000000000000001', advisor, { status: 'used' })
    expect(edited.statusCode).toBe(404)
  })
})

describe('spending a gate pass at the barrier', () => {
  it('marks the vehicle out of the yard when the guard scans the code', async () => {
    const jobId = await freshJob('GATE-SCAN-1')
    const advisor = await token('advisor', ADVISOR)
    const issued = await post(`/job-cards/${jobId}/gate-pass`, advisor, {})
    expect(issued.statusCode, issued.body).toBe(201)
    const code = (issued.json() as PassRow).code

    const scanned = await post('/gate-passes/scan', advisor, { code })
    expect(scanned.statusCode, scanned.body).toBe(200)
    const row = scanned.json() as PassRow
    expect(row.status).toBe('used')
    expect(row.usedAt).toBeTruthy()
    expect(row.jobCardId).toBe(jobId)
  })

  it('refuses the same pass a second time — one pass releases one vehicle', async () => {
    const jobId = await freshJob('GATE-SCAN-2')
    const advisor = await token('advisor', ADVISOR)
    const issued = await post(`/job-cards/${jobId}/gate-pass`, advisor, {})
    const code = (issued.json() as PassRow).code

    const first = await post('/gate-passes/scan', advisor, { code })
    expect(first.statusCode, first.body).toBe(200)

    const second = await post('/gate-passes/scan', advisor, { code })
    expect(second.statusCode, second.body).toBe(409)
    expect((second.json() as { error: { code: string } }).error.code).toBe('conflict')
  })

  it('refuses a code that names no pass', async () => {
    const advisor = await token('advisor', ADVISOR)
    const scanned = await post('/gate-passes/scan', advisor, { code: 'NOSUCHPASS' })
    expect(scanned.statusCode).toBe(404)
  })

  it('refuses an empty code', async () => {
    const advisor = await token('advisor', ADVISOR)
    const scanned = await post('/gate-passes/scan', advisor, { code: '   ' })
    expect(scanned.statusCode).toBe(400)
  })

  it('refuses a role that holds create but not edit on job cards', async () => {
    const jobId = await freshJob('GATE-SCAN-3')
    const advisor = await token('advisor', ADVISOR)
    const issued = await post(`/job-cards/${jobId}/gate-pass`, advisor, {})
    const code = (issued.json() as PassRow).code

    const frontdesk = await token('frontdesk', FRONTDESK)
    const scanned = await post('/gate-passes/scan', frontdesk, { code })
    expect(scanned.statusCode).toBe(403)
  })
})

describe('reading a gate pass', () => {
  it('lists the pass on the job card it was issued for', async () => {
    const jobId = await freshJob('GATE-READ-1')
    const advisor = await token('advisor', ADVISOR)
    await post(`/job-cards/${jobId}/gate-pass`, advisor, {})

    const list = await get(`/gate-passes?filter[jobCardId]=${jobId}`, advisor)
    expect(list.statusCode, list.body).toBe(200)
    const body = list.json() as { rows: PassRow[] }
    expect(body.rows).toHaveLength(1)
    expect(body.rows[0].jobCardId).toBe(jobId)
  })

  it('refuses a technician the pass for a job that is not theirs', async () => {
    const jobId = await freshJob('GATE-READ-2')
    const advisor = await token('advisor', ADVISOR)
    const issued = await post(`/job-cards/${jobId}/gate-pass`, advisor, {})
    const code = (issued.json() as PassRow).code

    /* A technician's scope is `own`: their own job cards and nothing else, so
     * a pass on somebody else's car is invisible to them — 404, not 403. */
    const technician = await token('technician', TECH)
    const scanned = await post('/gate-passes/scan', technician, { code })
    expect(scanned.statusCode).toBe(404)
  })

  it('refuses a technician issuing a pass, on their own job card too', async () => {
    const jobId = await freshJob('GATE-TECH-1')
    await asPlatform((tx) => tx.execute(sql`
      update job_cards set assigned_tech_id = (select id from technicians where user_id = ${SEED.techUserId} and deleted_at is null limit 1)
       where id = ${jobId}`))
    const technician = await token('technician', SEED.techUserId)
    expect((await get(`/jobs/${jobId}`, technician)).statusCode).toBe(200)
    expect((await post(`/job-cards/${jobId}/gate-pass`, technician, {})).statusCode).toBe(403)
    /* 201, not 200: the refused request left no pass behind. */
    expect((await post(`/job-cards/${jobId}/gate-pass`, await token('advisor', ADVISOR), {})).statusCode).toBe(201)
  })

  it('refuses a pass issued for another advisor’s job card', async () => {
    const jobId = await freshJob('GATE-READ-3')
    const advisor = await token('advisor', ADVISOR)
    const issued = await post(`/job-cards/${jobId}/gate-pass`, advisor, {})
    const code = (issued.json() as PassRow).code

    const outsider = await token('advisor', OTHER_ADVISOR, { branch_id: '01JOTHERBRANCH0000000001' })
    const scanned = await post('/gate-passes/scan', outsider, { code })
    expect(scanned.statusCode).toBe(404)
  })
})
