/** `GET /hr/reports/timesheet-summary` (BLK-013).
 *
 *  `Productivity-Tracker` showed an honest GAP state while nothing served it.
 *  `timesheets` is real, so the aggregate is the only thing missing: hours per
 *  employee across every entry is a cross-record sum, and the list caps
 *  `pageSize` at 200 (§A10).
 *
 *  Timesheets are filed through `POST /timesheets`, the real write path, and
 *  every assertion is a **delta** against the summary read first — the seed
 *  already holds three approved timesheets, and a test that hardcoded its
 *  numbers would be asserting the seed rather than the endpoint.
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

interface Person {
  employeeId: string
  name: string
  title: string | null
  daysRecorded: number
  minutes: number
  approvedDays: number
}

interface Summary {
  rankedBy: string
  approvedStatus: string
  staff: Person[]
  counted: {
    activeEmployees: number
    employeesWithRecordedTime: number
    daysRecorded: number
    minutes: number
    minutesNotShown: number
  }
  utilisationTracked: boolean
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

function req(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown) {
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

async function summary(bearer: string): Promise<Summary> {
  const response = await req('GET', '/hr/reports/timesheet-summary', bearer)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as Summary
}

async function fileTimesheet(
  bearer: string,
  sheet: {
    employeeId: string
    employeeName: string
    workDate: string
    minutes: number
    status?: string
    clockIn?: string
    clockOut?: string
  },
): Promise<void> {
  const response = await req('POST', '/timesheets', bearer, sheet)
  expect(response.statusCode, response.body).toBe(201)
}

const OWNER = '01JTIMESHEETOWNER000000001'
const HR = '01JTIMESHEETHR0000000000001'
const TECH = '01JTIMESHEETTECH00000000001'

const find = (s: Summary, employeeId: string): Person | undefined =>
  s.staff.find((p) => p.employeeId === employeeId)

beforeAll(async () => {
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env })
  await app.ready()
})

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

describe('staff timesheet summary', () => {
  it('lists every active employee, so one with no recorded time reads zero rather than vanishing', async () => {
    const owner = await tokenFor('owner', OWNER)
    const body = await summary(owner)

    expect(body.counted.activeEmployees).toBe(body.staff.length)
    expect(body.staff.length).toBeGreaterThan(body.counted.employeesWithRecordedTime)
    const idle = body.staff.filter((p) => p.daysRecorded === 0)
    expect(idle.length).toBeGreaterThan(0)
    for (const person of idle) expect(person.minutes).toBe(0)
  })

  it('adds a filed timesheet to that employee and to the totals', async () => {
    const owner = await tokenFor('owner', OWNER)
    const before = await summary(owner)
    const target = before.staff.find((p) => p.daysRecorded === 0)
    expect(target, 'need an employee with no recorded time').toBeTruthy()

    await fileTimesheet(owner, {
      employeeId: target!.employeeId,
      employeeName: target!.name,
      workDate: '2026-08-03',
      minutes: 420,
      clockIn: '08:00',
      clockOut: '15:00',
    })

    const after = await summary(owner)
    const mine = find(after, target!.employeeId)
    expect(mine?.daysRecorded).toBe(1)
    expect(mine?.minutes).toBe(420)
    expect(after.counted.minutes).toBe(before.counted.minutes + 420)
    expect(after.counted.daysRecorded).toBe(before.counted.daysRecorded + 1)
  })

  it('counts an approved day only when the status says so, never from the entry existing', async () => {
    const owner = await tokenFor('owner', OWNER)
    const before = await summary(owner)
    /* Any employee will do, and the assertions are deltas on that one: the
     * cases in this file share a database, so requiring a *fresh* employee with
     * no recorded time would make this pass or fail on test order. */
    const target = before.staff[0]
    const mineBefore = find(before, target.employeeId)!

    /* Filed without a status: the column defaults to `submitted`, so this must
     * add a recorded day and no approved day. */
    await fileTimesheet(owner, {
      employeeId: target.employeeId,
      employeeName: target.name,
      workDate: '2026-08-04',
      minutes: 300,
    })

    const after = await summary(owner)
    const mineAfter = find(after, target.employeeId)!
    expect(mineAfter.daysRecorded).toBe(mineBefore.daysRecorded + 1)
    expect(mineAfter.approvedDays).toBe(mineBefore.approvedDays)

    await fileTimesheet(owner, {
      employeeId: target.employeeId,
      employeeName: target.name,
      workDate: '2026-08-05',
      minutes: 300,
      status: 'approved',
    })

    const later = find(await summary(owner), target.employeeId)!
    expect(later.daysRecorded).toBe(mineBefore.daysRecorded + 2)
    expect(later.approvedDays).toBe(mineBefore.approvedDays + 1)
  })

  it('orders by recorded minutes, the figure it says it ranks by', async () => {
    const owner = await tokenFor('owner', OWNER)
    const body = await summary(owner)
    expect(body.rankedBy).toBe('minutes')
    for (let i = 1; i < body.staff.length; i += 1) {
      expect(body.staff[i - 1].minutes).toBeGreaterThanOrEqual(body.staff[i].minutes)
    }
  })

  it('returns minutes only — no float, and no hours figure for the server to round', async () => {
    const owner = await tokenFor('owner', OWNER)
    const body = await summary(owner)
    for (const person of body.staff) {
      expect(Number.isInteger(person.minutes)).toBe(true)
      expect(person).not.toHaveProperty('hours')
    }
    expect(Number.isInteger(body.counted.minutes)).toBe(true)
  })

  it('says utilisation is not tracked rather than reporting an efficiency of zero', async () => {
    const owner = await tokenFor('owner', OWNER)
    const body = await summary(owner)
    expect(body.utilisationTracked).toBe(false)
    expect(body).not.toHaveProperty('efficiency')
    expect(body).not.toHaveProperty('utilisation')
  })

  it('is readable by hr, who owns this data', async () => {
    const hr = await tokenFor('hr', HR)
    const response = await req('GET', '/hr/reports/timesheet-summary', hr)
    expect(response.statusCode, response.body).toBe(200)
  })

  it('is refused to a technician, who holds no hr grant at all', async () => {
    const tech = await tokenFor('technician', TECH)
    const response = await req('GET', '/hr/reports/timesheet-summary', tech)
    expect(response.statusCode).toBe(403)
  })
})
