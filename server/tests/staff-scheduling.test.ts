/** Staff scheduling (BLK-013, pack U) — `staff_schedules` through the generic
 *  collection router, the writer in `src/writers/staff-writers.ts`, and the database
 *  rules behind it (`drizzle/0040_staff_scheduling_reviews.sql`).
 *
 *  What is worth proving is the one rule with teeth — one employee's shifts
 *  never overlap — at both of its layers: the writer, which refuses with a
 *  sentence naming the clash, and the exclusion constraint, which holds the rule
 *  across branches the writer cannot see. And the scoping the brief asks for:
 *  a branch manager schedules their own branch only, and a technician reads the
 *  published roster only.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { createDb, type DbHandle } from '../src/db/client'
import type { Tx } from '../src/db/tenant'
import { startHarness, SEED, type Harness, type TokenOverrides } from './harness'

let harness: Harness
let admin: DbHandle

type Shift = {
  _id: string
  _version: number
  employeeId: string
  employeeName: string
  workDate: string
  startMinute: number
  endMinute: number
  startTime: string
  endTime: string
  overnight: boolean
  roleLabel: string | null
  bay: string | null
  published: boolean
  publishedAt: string | null
  notes: string | null
}

function req(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const token = (role: RoleId, overrides: Partial<TokenOverrides> = {}) => harness.token(role, overrides)

/** Direct database access for arranging what the API deliberately cannot do —
 *  an employee in the second branch, an org-wide employee — and for reading a
 *  column the presenter does not serve. Platform scope, in a transaction. */
async function asPlatform<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    return fn(tx as unknown as Tx)
  })
}

async function insertEmployee(name: string, branchId: string | null, status = 'active'): Promise<string> {
  const id = ulid()
  await asPlatform((tx) =>
    tx.execute(sql`
      insert into employees (id, org_id, branch_id, employee_number, name, status, salary_halalas)
      values (${id}, ${SEED.orgId}, ${branchId}, ${`EMP-T-${id.slice(-6)}`}, ${name}, ${status}, 0)
    `),
  )
  return id
}

async function branchOf(shiftId: string): Promise<string | null> {
  const rows = (await asPlatform((tx) =>
    tx.execute(sql`select branch_id from staff_schedules where id = ${shiftId}`),
  )) as unknown as { branch_id: string | null }[]
  return rows[0]?.branch_id ?? null
}

let mainEmployee: string
let secondEmployee: string
let floatingEmployee: string

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  mainEmployee = await insertEmployee('Test Main Employee', SEED.mainBranchId)
  secondEmployee = await insertEmployee('Test Second Employee', SEED.secondBranchId)
  floatingEmployee = await insertEmployee('Test Floating Employee', null)
}, 120_000)

afterAll(async () => {
  await harness?.close()
  await admin?.close()
})

async function create(bearer: string, body: Record<string, unknown>) {
  return req('POST', '/staff-schedules', bearer, body)
}

describe('the seeded roster', () => {
  it('serves the demo shifts, formatted at the boundary', async () => {
    const owner = await token('owner')
    const response = await req('GET', '/staff-schedules?filter[workDate]=2026-07-26&sort=startMinute:asc', owner)
    expect(response.statusCode, response.body).toBe(200)
    const { rows } = response.json() as { rows: Shift[] }
    expect(rows).toHaveLength(4)
    const first = rows[0]!
    expect(first.employeeName).toBe('Ahmed Al-Rashid')
    expect(first.startTime).toBe('07:00')
    expect(first.endTime).toBe('11:00')
    expect(first.overnight).toBe(false)
    expect(first.published).toBe(true)
    /* Saeed is on approved leave and has no shift. */
    expect(rows.some((row) => row.employeeName === 'Saeed Al-Zahrani')).toBe(false)
  })
})

describe('creating, editing and deleting a shift', () => {
  it('round-trips as the owner, and the branch comes from the employee', async () => {
    const owner = await token('owner')
    const created = await create(owner, {
      employeeId: mainEmployee,
      workDate: '2026-10-01',
      startMinute: 8 * 60,
      endMinute: 16 * 60,
      roleLabel: 'Technician',
      bay: 'Bay 3',
    })
    expect(created.statusCode, created.body).toBe(201)
    const shift = created.json() as Shift
    expect(shift.employeeName).toBe('Test Main Employee')
    expect(shift.startTime).toBe('08:00')
    expect(shift.endTime).toBe('16:00')
    expect(shift.published).toBe(false)
    expect(shift.publishedAt).toBeNull()
    expect(await branchOf(shift._id)).toBe(SEED.mainBranchId)

    const patched = await req('PATCH', `/staff-schedules/${shift._id}`, owner, { notes: 'Covering the MOT bay' })
    expect(patched.statusCode, patched.body).toBe(200)
    expect((patched.json() as Shift).notes).toBe('Covering the MOT bay')

    const listed = await req('GET', '/staff-schedules?filter[workDate]=2026-10-01', owner)
    expect((listed.json() as { rows: Shift[] }).rows.map((row) => row._id)).toContain(shift._id)

    const deleted = await req('DELETE', `/staff-schedules/${shift._id}`, owner)
    expect(deleted.statusCode).toBe(204)
    const gone = await req('GET', `/staff-schedules/${shift._id}`, owner)
    expect(gone.statusCode).toBe(404)
  })

  it('lets HR schedule too', async () => {
    const hr = await token('hr')
    const created = await create(hr, {
      employeeId: mainEmployee,
      workDate: '2026-10-02',
      startMinute: 9 * 60,
      endMinute: 13 * 60,
    })
    expect(created.statusCode, created.body).toBe(201)
  })
})

describe('branch scoping', () => {
  it('lets a manager schedule their own branch, with the branch taken from the employee', async () => {
    const manager = await token('manager', { sub: '01JMANAGERMAINBRANCH00001' })
    const created = await create(manager, {
      employeeId: mainEmployee,
      workDate: '2026-10-05',
      startMinute: 8 * 60,
      endMinute: 12 * 60,
    })
    expect(created.statusCode, created.body).toBe(201)
    expect(await branchOf((created.json() as Shift)._id)).toBe(SEED.mainBranchId)
  })

  it("refuses another branch's employee as though they did not exist", async () => {
    const manager = await token('manager')
    const created = await create(manager, {
      employeeId: secondEmployee,
      workDate: '2026-10-05',
      startMinute: 8 * 60,
      endMinute: 12 * 60,
    })
    expect(created.statusCode, created.body).toBe(400)
    expect(created.json().error.field).toBe('employeeId')
  })

  it("answers 404 to a manager editing another branch's shift", async () => {
    const secondManager = await token('manager', { branchId: SEED.secondBranchId, sub: '01JMANAGERSECONDBRANCH001' })
    const created = await create(secondManager, {
      employeeId: secondEmployee,
      workDate: '2026-10-06',
      startMinute: 8 * 60,
      endMinute: 12 * 60,
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = (created.json() as Shift)._id
    expect(await branchOf(id)).toBe(SEED.secondBranchId)

    const mainManager = await token('manager')
    const patched = await req('PATCH', `/staff-schedules/${id}`, mainManager, { notes: 'mine now' })
    expect(patched.statusCode).toBe(404)
    const read = await req('GET', `/staff-schedules/${id}`, mainManager)
    expect(read.statusCode).toBe(404)
  })
})

describe('overlap — checkShiftFree', () => {
  it('refuses an overlapping shift for the same employee on the same day, naming the clash', async () => {
    const owner = await token('owner')
    const first = await create(owner, { employeeId: mainEmployee, workDate: '2026-10-10', startMinute: 8 * 60, endMinute: 16 * 60 })
    expect(first.statusCode, first.body).toBe(201)
    const clash = await create(owner, { employeeId: mainEmployee, workDate: '2026-10-10', startMinute: 15 * 60, endMinute: 18 * 60 })
    expect(clash.statusCode, clash.body).toBe(422)
    const error = clash.json().error as { code: string; field: string; message: string }
    expect(error.code).toBe('rule_violated')
    expect(error.field).toBe('startMinute')
    expect(error.message).toContain('08:00 to 16:00 on 2026-10-10')
  })

  it('accepts shifts that only touch', async () => {
    const owner = await token('owner')
    const touching = await create(owner, { employeeId: mainEmployee, workDate: '2026-10-10', startMinute: 16 * 60, endMinute: 20 * 60 })
    expect(touching.statusCode, touching.body).toBe(201)
  })

  it('catches an overnight shift running into the next morning', async () => {
    const owner = await token('owner')
    const night = await create(owner, { employeeId: mainEmployee, workDate: '2026-10-11', startMinute: 22 * 60, endMinute: 26 * 60 })
    expect(night.statusCode, night.body).toBe(201)
    const shift = night.json() as Shift
    expect(shift.overnight).toBe(true)
    expect(shift.endTime).toBe('02:00')

    const morning = await create(owner, { employeeId: mainEmployee, workDate: '2026-10-12', startMinute: 60, endMinute: 9 * 60 })
    expect(morning.statusCode, morning.body).toBe(422)
    expect(morning.json().error.field).toBe('startMinute')

    const later = await create(owner, { employeeId: mainEmployee, workDate: '2026-10-12', startMinute: 2 * 60, endMinute: 9 * 60 })
    expect(later.statusCode, later.body).toBe(201)
  })

  it('refuses moving a shift into an overlap', async () => {
    const owner = await token('owner')
    const a = await create(owner, { employeeId: mainEmployee, workDate: '2026-10-14', startMinute: 8 * 60, endMinute: 12 * 60 })
    const b = await create(owner, { employeeId: mainEmployee, workDate: '2026-10-14', startMinute: 13 * 60, endMinute: 17 * 60 })
    expect(a.statusCode).toBe(201)
    expect(b.statusCode).toBe(201)
    const moved = await req('PATCH', `/staff-schedules/${(b.json() as Shift)._id}`, owner, { startMinute: 11 * 60 })
    expect(moved.statusCode, moved.body).toBe(422)
    /* Moving only one end is checked against the stored other end. */
    const inverted = await req('PATCH', `/staff-schedules/${(b.json() as Shift)._id}`, owner, { endMinute: 12 * 60 })
    expect(inverted.statusCode, inverted.body).toBe(400)
    expect(inverted.json().error.field).toBe('endMinute')
  })

  it('holds the rule across branches the writer cannot see: 409 from the exclusion constraint', async () => {
    const mainManager = await token('manager', { sub: '01JMANAGERMAINBRANCH00002' })
    const secondManager = await token('manager', { branchId: SEED.secondBranchId, sub: '01JMANAGERSECONDBRANCH002' })
    const first = await create(mainManager, { employeeId: floatingEmployee, workDate: '2026-10-20', startMinute: 8 * 60, endMinute: 16 * 60 })
    expect(first.statusCode, first.body).toBe(201)
    expect(await branchOf((first.json() as Shift)._id)).toBe(SEED.mainBranchId)

    /* The second-branch manager's RLS hides the main-branch shift, so the
     * writer's check passes — and the database refuses. */
    const second = await create(secondManager, { employeeId: floatingEmployee, workDate: '2026-10-20', startMinute: 10 * 60, endMinute: 12 * 60 })
    expect(second.statusCode, second.body).toBe(409)
    expect(second.json().error.code).toBe('conflict')
    expect(second.json().error.message).toBe('That shift overlaps another shift for the same employee.')

    /* A soft-deleted shift frees its slot (the exclusion is partial). */
    const deleted = await req('DELETE', `/staff-schedules/${(first.json() as Shift)._id}`, mainManager)
    expect(deleted.statusCode).toBe(204)
    const retry = await create(secondManager, { employeeId: floatingEmployee, workDate: '2026-10-20', startMinute: 10 * 60, endMinute: 12 * 60 })
    expect(retry.statusCode, retry.body).toBe(201)
  })
})

describe('validation', () => {
  it('refuses a shift that ends before it starts, or runs past 24 hours', async () => {
    const owner = await token('owner')
    const backwards = await create(owner, { employeeId: mainEmployee, workDate: '2026-10-25', startMinute: 600, endMinute: 540 })
    expect(backwards.statusCode).toBe(400)
    expect(backwards.json().error.field).toBe('endMinute')
    const tooLong = await create(owner, { employeeId: mainEmployee, workDate: '2026-10-25', startMinute: 60, endMinute: 60 + 1441 })
    expect(tooLong.statusCode).toBe(400)
  })

  it('refuses a branch in the body — the server owns it', async () => {
    const owner = await token('owner')
    const response = await create(owner, {
      employeeId: mainEmployee,
      workDate: '2026-10-25',
      startMinute: 480,
      endMinute: 960,
      branchId: SEED.secondBranchId,
    })
    expect(response.statusCode).toBe(400)
    expect(response.json().error.field).toBe('branchId')
  })

  it('refuses to schedule a terminated employee', async () => {
    const terminated = await insertEmployee('Test Terminated Employee', SEED.mainBranchId, 'terminated')
    const owner = await token('owner')
    const response = await create(owner, { employeeId: terminated, workDate: '2026-10-25', startMinute: 480, endMinute: 960 })
    expect(response.statusCode).toBe(422)
    expect(response.json().error.field).toBe('employeeId')
  })
})

describe('publishing', () => {
  it('derives publishedAt from the flag, ignores a posted one, and clears it on unpublish', async () => {
    const owner = await token('owner')
    const created = await create(owner, {
      employeeId: mainEmployee,
      workDate: '2026-10-27',
      startMinute: 480,
      endMinute: 960,
      published: true,
      publishedAt: '1999-01-01T00:00:00.000Z',
    })
    expect(created.statusCode, created.body).toBe(201)
    const shift = created.json() as Shift
    expect(shift.published).toBe(true)
    expect(shift.publishedAt).not.toBeNull()
    expect(shift.publishedAt!.startsWith('1999')).toBe(false)

    const again = await req('PATCH', `/staff-schedules/${shift._id}`, owner, { published: true })
    expect((again.json() as Shift).publishedAt).toBe(shift.publishedAt)

    const unpublished = await req('PATCH', `/staff-schedules/${shift._id}`, owner, { published: false })
    expect(unpublished.statusCode, unpublished.body).toBe(200)
    expect((unpublished.json() as Shift).published).toBe(false)
    expect((unpublished.json() as Shift).publishedAt).toBeNull()
  })
})

describe('who may read and write', () => {
  it('refuses the roles the technicians module does not grant', async () => {
    for (const role of ['accountant', 'parts', 'customer'] as const) {
      const response = await req('GET', '/staff-schedules', await token(role))
      expect(response.statusCode, role).toBe(403)
    }
  })

  it('lets a technician read the published roster only, and write nothing', async () => {
    const tech = await token('technician', { sub: SEED.techUserId })
    const created = await create(tech, { employeeId: mainEmployee, workDate: '2026-10-28', startMinute: 480, endMinute: 960 })
    expect(created.statusCode).toBe(403)

    const owner = await token('owner')
    const everything = (await req('GET', '/staff-schedules?filter[workDate]=2026-07-27', owner)).json() as { rows: Shift[] }
    expect(everything.rows.length).toBeGreaterThan(0)
    expect(everything.rows.some((row) => !row.published)).toBe(true)

    const response = await req('GET', '/staff-schedules?pageSize=200', tech)
    expect(response.statusCode, response.body).toBe(200)
    const { rows } = response.json() as { rows: Shift[] }
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((row) => row.published)).toBe(true)
  })
})

describe('tenant isolation', () => {
  it("never shows or lets another organization touch this org's shifts", async () => {
    const owner = await token('owner')
    const mine = (await req('GET', '/staff-schedules?pageSize=200', owner)).json() as { rows: Shift[] }
    const someId = mine.rows[0]!._id

    const neighbour = await token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: '01JNEIGHBOUROWNER00000001' })
    const list = await req('GET', '/staff-schedules?pageSize=200', neighbour)
    expect(list.statusCode).toBe(200)
    expect((list.json() as { rows: Shift[] }).rows).toHaveLength(0)
    expect((await req('GET', `/staff-schedules/${someId}`, neighbour)).statusCode).toBe(404)
    expect((await req('PATCH', `/staff-schedules/${someId}`, neighbour, { notes: 'x' })).statusCode).toBe(404)
    expect((await req('DELETE', `/staff-schedules/${someId}`, neighbour)).statusCode).toBe(404)
  })
})
