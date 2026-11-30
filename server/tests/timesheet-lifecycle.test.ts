/** The timesheet decision lifecycle (F-139, MVP_50 Task 46).
 *
 *  `TIMESHEET_STATUS_TRANSITIONS`: submitted → approved | rejected,
 *  rejected → submitted (resubmission), approved is final. Decisions are a
 *  plain `PATCH /timesheets/:id { status }`, so the lifecycle guard in the
 *  generic writer is the only thing standing between an approver and an
 *  illegal move — this file drives each edge through the real route.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SignJWT } from 'jose'
import type { FastifyInstance } from 'fastify'
import type { RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'

let handle: DbHandle
let env: Env
let app: FastifyInstance

interface Sheet {
  _id?: string
  id?: string
  status: string
  minutes: number
}

async function tokenFor(role: RoleId, sub: string): Promise<string> {
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  return new SignJWT({ role, org_id: SEED.orgId, branch_id: SEED.mainBranchId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

function req(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const OWNER = '01JTSLIFECYCLEOWNER0000001'
const HR = '01JTSLIFECYCLEHR000000001'
const TECH = '01JTSLIFECYCLETECH0000001'

let employeeId = ''
let day = 0

/** Files a fresh `submitted` timesheet on its own work date. */
async function submit(bearer: string): Promise<Sheet & { id: string }> {
  day += 1
  const response = await req('POST', '/timesheets', bearer, {
    employeeId,
    workDate: `2026-09-${String(day).padStart(2, '0')}`,
    minutes: 480,
  })
  expect(response.statusCode, response.body).toBe(201)
  const sheet = response.json() as Sheet
  expect(sheet.status).toBe('submitted')
  return { ...sheet, id: String(sheet._id ?? sheet.id) }
}

async function move(bearer: string, id: string, status: string) {
  return req('PATCH', `/timesheets/${id}`, bearer, { status })
}

async function statusOf(bearer: string, id: string): Promise<string> {
  const response = await req('GET', `/timesheets/${id}`, bearer)
  expect(response.statusCode, response.body).toBe(200)
  return (response.json() as Sheet).status
}

beforeAll(async () => {
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env })
  await app.ready()
  const owner = await tokenFor('owner', OWNER)
  const summary = await req('GET', '/hr/reports/timesheet-summary', owner)
  expect(summary.statusCode, summary.body).toBe(200)
  const staff = (summary.json() as { staff: { employeeId: string }[] }).staff
  expect(staff.length, 'the seed needs an active employee').toBeGreaterThan(0)
  employeeId = staff[0]!.employeeId
})

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

describe('timesheet decisions', () => {
  it('approves a submitted timesheet', async () => {
    const hr = await tokenFor('hr', HR)
    const sheet = await submit(hr)
    const approved = await move(hr, sheet.id, 'approved')
    expect(approved.statusCode, approved.body).toBe(200)
    expect(await statusOf(hr, sheet.id)).toBe('approved')
  })

  it('rejects a submitted timesheet, and the rejected one can be resubmitted and then approved', async () => {
    const hr = await tokenFor('hr', HR)
    const sheet = await submit(hr)
    expect((await move(hr, sheet.id, 'rejected')).statusCode).toBe(200)
    expect(await statusOf(hr, sheet.id)).toBe('rejected')

    const resubmitted = await move(hr, sheet.id, 'submitted')
    expect(resubmitted.statusCode, resubmitted.body).toBe(200)
    expect(await statusOf(hr, sheet.id)).toBe('submitted')

    expect((await move(hr, sheet.id, 'approved')).statusCode).toBe(200)
    expect(await statusOf(hr, sheet.id)).toBe('approved')
  })

  it('refuses a rejected timesheet going straight to approved — it must be resubmitted first', async () => {
    const hr = await tokenFor('hr', HR)
    const sheet = await submit(hr)
    expect((await move(hr, sheet.id, 'rejected')).statusCode).toBe(200)
    const skipped = await move(hr, sheet.id, 'approved')
    expect(skipped.statusCode, skipped.body).toBe(422)
    expect(await statusOf(hr, sheet.id)).toBe('rejected')
  })

  it('treats approved as final: no move out of it, and the refusal writes nothing', async () => {
    const hr = await tokenFor('hr', HR)
    const sheet = await submit(hr)
    expect((await move(hr, sheet.id, 'approved')).statusCode).toBe(200)
    for (const to of ['rejected', 'submitted']) {
      const refused = await move(hr, sheet.id, to)
      expect(refused.statusCode, `${to}: ${refused.body}`).toBe(422)
      expect(refused.body).toMatch(/final/i)
    }
    expect(await statusOf(hr, sheet.id)).toBe('approved')
  })

  it('refuses a technician the decision (403) and leaves the timesheet submitted', async () => {
    const hr = await tokenFor('hr', HR)
    const tech = await tokenFor('technician', TECH)
    const sheet = await submit(hr)
    const refused = await move(tech, sheet.id, 'approved')
    expect(refused.statusCode, refused.body).toBe(403)
    expect(await statusOf(hr, sheet.id)).toBe('submitted')
  })
})
