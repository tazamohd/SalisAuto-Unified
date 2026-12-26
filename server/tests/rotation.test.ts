/** Shift templates and staff rotation (`drizzle/0209`,
 *  `modules/rotation`), against the app role with RLS on.
 *
 *  Every case works in its own window of future days, so one case's
 *  assignments never reach another's generation.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { createDb, type DbHandle } from '../src/db/client'
import { withTenant, type Principal, type Tx } from '../src/db/tenant'
import { generate } from '../src/modules/rotation/rotation.service'
import { translateDbError } from '../src/platform/http/db-errors'
import { lockBranchRotation } from '../src/modules/rotation/rotation.repository'
import { principalId, startHarness, SEED, type Harness } from './harness'

let harness: Harness
let admin: DbHandle
let owner: string
let manager: string

const MAIN = SEED.mainBranchId
const SECOND = SEED.secondBranchId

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

async function ok<T>(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown): Promise<T> {
  const response = await req(method, url, bearer, body)
  expect(response.statusCode, response.body).toBeLessThan(300)
  return response.json() as T
}

async function asPlatform<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    return fn(tx as unknown as Tx)
  })
}

const query = async <T>(statement: ReturnType<typeof sql>) =>
  (await asPlatform((tx) => tx.execute(statement))) as unknown as T[]

/** `YYYY-MM-DD`, `days` after today in the seeded organisation's zone. */
function day(days: number): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date())
  return new Date(Date.parse(`${today}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
}

async function employee(name: string, branchId = MAIN): Promise<string> {
  const id = ulid()
  await query(sql`
    insert into employees (id, org_id, branch_id, employee_number, name, status, salary_halalas)
    values (${id}, ${SEED.orgId}, ${branchId}, ${`EMP-R-${id.slice(-6)}`}, ${name}, 'active', 0)`)
  return id
}

type Id = { id: string }
type Result = {
  created: number
  replaced: number
  skippedClash: number
  skippedLeave: number
  kept: number
  skippedPeople: number
  shifts: { workDate: string }[]
}

let codes = 0
const template = (bearer: string, extra: Record<string, unknown> = {}) =>
  ok<Id & { branchId: string | null }>('POST', '/shift-templates', bearer, {
    code: `T${++codes}`,
    name: 'Morning',
    startMinute: 480,
    endMinute: 960,
    breakMinutes: 60,
    ...extra,
  })

/** A two-days-on, one-off cycle anchored on the window's first day, with one
 *  person on it for that window. */
async function rota(start: number, length = 6) {
  const shift = await template(manager)
  const pattern = await ok<Id>('POST', '/rotation-patterns', manager, {
    branchId: MAIN,
    name: `Two on one off ${start}`,
    anchorDate: day(start),
    days: [shift.id, shift.id, null],
  })
  const person = await employee(`Rota ${start}`)
  const assignment = await ok<Id>('POST', '/rotation-assignments', manager, {
    patternId: pattern.id,
    employeeId: person,
    effectiveFrom: day(start),
    effectiveTo: day(start + length - 1),
  })
  const range = { branchId: MAIN, from: day(start), to: day(start + length - 1) }
  return { shift, pattern, person, assignment, range }
}

const liveShifts = (employeeId: string) =>
  query<{ id: string; work_date: string; start_minute: number; source: string; published: boolean; version: number }>(sql`
    select id, work_date::text as work_date, start_minute, source, published, version from staff_schedules
     where employee_id = ${employeeId} and deleted_at is null order by work_date, start_minute`)

const manualShift = (employeeId: string, branchId: string, date: string) =>
  query(sql`
    insert into staff_schedules (id, org_id, branch_id, employee_id, employee_name, work_date, start_minute, end_minute)
    values (${ulid()}, ${SEED.orgId}, ${branchId}, ${employeeId}, 'x', ${date}::date, 600, 900)`)

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  owner = await harness.token('owner')
  manager = await harness.token('manager')
}, 120_000)

afterAll(async () => {
  await harness?.close()
  await admin?.close()
})

describe('who reaches the rotation', () => {
  it('shows a technician no template, pattern or assignment, and lets them generate nothing', async () => {
    const { range } = await rota(10)
    const technician = await harness.token('technician')

    const seen = await ok('GET', `/rotation?branchId=${MAIN}`, technician)
    expect(seen).toEqual({ templates: [], patterns: [], assignments: [] })
    expect((await req('POST', '/rotation/generate', technician, range)).statusCode).toBe(403)
  })

  it('answers another organisation with 404 on read, write and generation', async () => {
    const { shift, range } = await rota(20)
    const stranger = await harness.token('owner', { orgId: ulid(), branchId: null })

    expect((await req('GET', `/rotation?branchId=${MAIN}`, stranger)).statusCode).toBe(404)
    expect((await req('PATCH', `/shift-templates/${shift.id}`, stranger, { name: 'Mine' })).statusCode).toBe(404)
    expect((await req('POST', '/rotation/generate', stranger, range)).statusCode).toBe(404)
  })

  it('keeps a branch manager to their branch and off organisation-wide templates', async () => {
    const shared = await template(owner, { branchId: null })

    const create = await req('POST', '/shift-templates', manager, {
      code: 'ALL',
      name: 'Everyone',
      startMinute: 0,
      endMinute: 60,
      branchId: null,
    })
    expect(create.statusCode, create.body).toBe(403)
    expect((await req('PATCH', `/shift-templates/${shared.id}`, manager, { name: 'Renamed' })).statusCode).toBe(403)
    expect((await req('DELETE', `/shift-templates/${shared.id}`, manager)).statusCode).toBe(403)
    const other = { branchId: SECOND, from: day(1), to: day(2) }
    expect((await req('POST', '/rotation/generate', manager, other)).statusCode).toBe(404)
  })

  it("refuses another branch's template in a pattern", async () => {
    const theirs = await template(owner, { branchId: SECOND })
    const body = { branchId: MAIN, name: 'Borrowed', anchorDate: day(1), days: [theirs.id] }

    expect((await req('POST', '/rotation-patterns', owner, body)).statusCode).toBe(422)
    /* The manager cannot see it at all. */
    expect((await req('POST', '/rotation-patterns', manager, body)).statusCode).toBe(400)
  })
})

describe('generating', () => {
  it('drafts the cycle, previews without writing, and repeats to the same roster', async () => {
    const { person, range } = await rota(30)

    const planned = await ok<Result>('POST', '/rotation/preview', manager, range)
    expect(planned.created).toBe(4)
    expect(await liveShifts(person)).toHaveLength(0)

    const first = await ok<Result>('POST', '/rotation/generate', manager, range)
    const again = await ok<Result>('POST', '/rotation/generate', manager, range)

    expect(first).toMatchObject({ created: 4, replaced: 0, skippedClash: 0 })
    expect(again).toMatchObject({ created: 4, replaced: 4, skippedClash: 0 })
    const rows = await liveShifts(person)
    expect(rows.map((r) => r.work_date)).toEqual([day(30), day(31), day(33), day(34)])
    expect(rows.every((r) => r.source === 'rotation' && !r.published)).toBe(true)
  })

  it('leaves published and hand-edited shifts exactly as they were', async () => {
    const { person, range } = await rota(40)
    await ok('POST', '/rotation/generate', manager, range)
    const [first, second] = await liveShifts(person)
    await ok('PATCH', `/staff-schedules/${first!.id}`, manager, { published: true })
    await ok('PATCH', `/staff-schedules/${second!.id}`, manager, { startMinute: 540 })
    const before = (await liveShifts(person)).slice(0, 2)
    expect(before.map((r) => r.source)).toEqual(['rotation', 'manual'])

    const again = await ok<Result>('POST', '/rotation/generate', manager, range)

    expect(again).toMatchObject({ created: 2, replaced: 2, kept: 2, skippedClash: 0 })
    expect((await liveShifts(person)).slice(0, 2)).toEqual(before)
  })

  it('counts a clash in a branch the caller cannot see and says nothing else about it', async () => {
    const { person, range } = await rota(50)
    await manualShift(person, SECOND, day(50))

    const response = await req('POST', '/rotation/generate', manager, range)

    expect(response.statusCode, response.body).toBe(200)
    expect(response.json()).toMatchObject({ created: 3, skippedClash: 1 })
    expect(response.body).not.toContain(SECOND)
    expect((response.json() as Result).shifts.map((s) => s.workDate)).not.toContain(day(50))
    expect(await liveShifts(person)).toHaveLength(4)
  })

  it('skips days of approved leave', async () => {
    const { person, range } = await rota(60)
    await query(sql`
      insert into leave_requests (id, org_id, branch_id, employee_id, employee_name, start_date, end_date, status)
      values (${ulid()}, ${SEED.orgId}, ${MAIN}, ${person}, 'x', ${day(60)}::date, ${day(61)}::date, 'approved')`)

    const result = await ok<Result>('POST', '/rotation/generate', manager, range)

    expect(result).toMatchObject({ created: 2, skippedLeave: 2 })
  })

  it.each([
    ['more than 62 days', () => ({ from: day(1), to: day(63) })],
    ['a day already past', () => ({ from: day(-1), to: day(1) })],
  ])('refuses %s', async (_label, range) => {
    const response = await req('POST', '/rotation/generate', manager, { branchId: MAIN, ...range() })

    expect(response.statusCode, response.body).toBe(400)
  })
})

describe('changing assignments and patterns', () => {
  it('refuses a second rotation over the same days in words a manager can act on', async () => {
    const { pattern, person } = await rota(80)

    const response = await req('POST', '/rotation-assignments', manager, {
      patternId: pattern.id,
      employeeId: person,
      effectiveFrom: day(83),
    })

    expect(response.statusCode, response.body).toBe(409)
    expect(response.json()).toMatchObject({
      error: { message: 'This employee is already on a rotation for some of those days.' },
    })
  })

  it('refuses a cycle shorter than where someone on it starts', async () => {
    const { pattern, assignment, shift } = await rota(90)
    await ok('PATCH', `/rotation-assignments/${assignment.id}`, manager, { offsetDays: 2 })

    const response = await req('PATCH', `/rotation-patterns/${pattern.id}`, manager, { days: [shift.id] })

    expect(response.statusCode, response.body).toBe(422)
  })

  it('takes the drafts with a removed assignment and keeps the published shift', async () => {
    const { person, assignment, range } = await rota(100)
    await ok('POST', '/rotation/generate', manager, range)
    const [first] = await liveShifts(person)
    await ok('PATCH', `/staff-schedules/${first!.id}`, manager, { published: true })

    expect((await req('DELETE', `/rotation-assignments/${assignment.id}`, manager)).statusCode).toBe(204)

    expect((await liveShifts(person)).map((r) => r.id)).toEqual([first!.id])
  })
})

const managerPrincipal = (): Principal => ({
  userId: principalId('manager'),
  orgId: SEED.orgId,
  branchId: MAIN,
  role: 'manager',
  scope: 'branch',
  name: 'Manager',
})

const approvedLeaveFor = (employeeId: string, branchId: string, from: string, to: string) =>
  query(sql`
    insert into leave_requests (id, org_id, branch_id, employee_id, employee_name, start_date, end_date, status)
    values (${ulid()}, ${SEED.orgId}, ${branchId}, ${employeeId}, 'x', ${from}::date, ${to}::date, 'approved')`)

const dates = async (employeeId: string) => (await liveShifts(employeeId)).map((r) => r.work_date)
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

describe('what a person did to a generated shift survives the next run', () => {
  it('does not roster a moved shift again, and keeps the draft of the day it moved to', async () => {
    const { person, range } = await rota(130)
    await ok('POST', '/rotation/generate', manager, range)
    const [first] = await liveShifts(person)
    await ok('PATCH', `/staff-schedules/${first!.id}`, manager, {
      workDate: day(131),
      startMinute: 1000,
      endMinute: 1200,
    })

    await ok('POST', '/rotation/generate', manager, range)

    expect(await dates(person)).toEqual([day(131), day(131), day(133), day(134)])
  })

  it.each([
    ['the delete button', 140, (id: string) => req('DELETE', `/staff-schedules/${id}`, owner)],
    ['a bulk delete', 150, (id: string) => req('POST', '/staff-schedules/bulk-delete', owner, { ids: [id] })],
  ])('does not bring back a shift removed with %s', async (_label, start, remove) => {
    const { person, range } = await rota(start)
    await ok('POST', '/rotation/generate', manager, range)
    const [first] = await liveShifts(person)
    expect((await remove(first!.id)).statusCode).toBeLessThan(300)

    const again = await ok<Result>('POST', '/rotation/generate', manager, range)

    expect(again).toMatchObject({ created: 3, kept: 1 })
    expect(await dates(person)).not.toContain(day(start))
  })
})

describe('changing an assignment tidies the drafts it made', () => {
  it('removes the drafts outside a shortened period and can roster them again', async () => {
    const { person, assignment, range } = await rota(160)
    await ok('POST', '/rotation/generate', manager, range)
    const [, , third] = await liveShifts(person)
    await ok('PATCH', `/staff-schedules/${third!.id}`, manager, { published: true })

    await ok('PATCH', `/rotation-assignments/${assignment.id}`, manager, { effectiveTo: day(160) })
    expect(await dates(person)).toEqual([day(160), day(163)])

    await ok('PATCH', `/rotation-assignments/${assignment.id}`, manager, { effectiveTo: day(165) })
    await ok('POST', '/rotation/generate', manager, range)
    expect(await dates(person)).toEqual([day(160), day(161), day(163), day(164)])
  })

  it('removes every future draft when the start day in the cycle moves', async () => {
    const { person, assignment, range } = await rota(170)
    await ok('POST', '/rotation/generate', manager, range)
    const [first, second] = await liveShifts(person)
    await ok('PATCH', `/staff-schedules/${first!.id}`, manager, { published: true })
    await ok('PATCH', `/staff-schedules/${second!.id}`, manager, { startMinute: 540 })

    await ok('PATCH', `/rotation-assignments/${assignment.id}`, manager, { offsetDays: 1 })

    expect((await liveShifts(person)).map((r) => r.id)).toEqual([first!.id, second!.id])
  })
})

describe('leave', () => {
  it('is honoured when it was filed under a branch the caller cannot see', async () => {
    const { person, range } = await rota(180)
    await approvedLeaveFor(person, SECOND, day(180), day(181))

    const response = await req('POST', '/rotation/generate', manager, range)

    expect(response.json()).toMatchObject({ created: 2, skippedLeave: 2 })
    expect(response.body).not.toContain(SECOND)
  })

  it('leaves the caller in their own scope after the lookup, in the same transaction', async () => {
    const { person, range } = await rota(185)
    await approvedLeaveFor(person, SECOND, day(185), day(186))
    const caller = managerPrincipal()

    const after = await withTenant(harness.handle.db, caller, async (tx) => {
      const result = await generate(tx, caller, range, {})
      const scope = await tx.execute(sql`select current_setting('app.scope') as scope`)
      const seen = await tx.execute(sql`select id from leave_requests where employee_id = ${person}`)
      return { result, scope: (scope as unknown as { scope: string }[])[0]!.scope, seen: seen.length }
    })

    expect(after.result).toMatchObject({ skippedLeave: 2 })
    expect(after).toMatchObject({ scope: 'branch', seen: 0 })
  })

  it('is not run into by an overnight shift that starts the day before', async () => {
    const { person, range, shift } = await rota(190)
    await ok('PATCH', `/shift-templates/${shift.id}`, manager, { startMinute: 1320, endMinute: 1800 })
    await approvedLeaveFor(person, MAIN, day(191), day(191))

    const result = await ok<Result>('POST', '/rotation/generate', manager, range)

    expect(result).toMatchObject({ created: 2, skippedLeave: 2 })
    expect(await dates(person)).toEqual([day(193), day(194)])
  })
})

describe('writes beside each other', () => {
  it('holds every assignment and pattern write while the branch is generating', async () => {
    const { pattern, assignment, shift } = await rota(200)
    const spare = await ok<Id>('POST', '/rotation-patterns', manager, {
      branchId: MAIN,
      name: 'Spare',
      anchorDate: day(200),
      days: [shift.id],
    })
    const person = await employee('Rota waiting')
    let release!: () => void
    const released = new Promise<void>((resolve) => (release = resolve))
    let held!: () => void
    const isHeld = new Promise<void>((resolve) => (held = resolve))
    const generation = asPlatform(async (tx) => {
      await lockBranchRotation(tx, SEED.orgId, MAIN)
      held()
      await released
    })
    await isHeld

    let finished = 0
    const writes = [
      req('POST', '/rotation-patterns', manager, { branchId: MAIN, name: 'New', anchorDate: day(200), days: [shift.id] }),
      req('PATCH', `/rotation-patterns/${pattern.id}`, manager, { name: 'Renamed' }),
      req('DELETE', `/rotation-patterns/${spare.id}`, manager),
      req('POST', '/rotation-assignments', manager, {
        patternId: pattern.id,
        employeeId: person,
        effectiveFrom: day(200),
        effectiveTo: day(201),
      }),
      req('PATCH', `/rotation-assignments/${assignment.id}`, manager, { offsetDays: 1 }),
    ].map((write) => write.then((response) => ((finished += 1), response)))
    await pause(800)
    const early = finished
    release()
    await generation

    expect(early).toBe(0)
    for (const response of await Promise.all(writes)) expect(response.statusCode, response.body).toBeLessThan(300)
    expect((await req('DELETE', `/rotation-assignments/${assignment.id}`, manager)).statusCode).toBe(204)
  })

  it('holds the removal of an assignment too', async () => {
    const { assignment } = await rota(210)
    let finished = false
    let removal!: ReturnType<typeof req>
    let early = true
    await asPlatform(async (tx) => {
      await lockBranchRotation(tx, SEED.orgId, MAIN)
      removal = req('DELETE', `/rotation-assignments/${assignment.id}`, manager)
      void removal.then(() => (finished = true))
      await pause(800)
      early = finished
    })

    expect(early).toBe(false)
    expect((await removal).statusCode).toBe(204)
  })

  it('does not deadlock with a shift being added by hand', async () => {
    const { person, range } = await rota(220)
    let generation!: ReturnType<typeof req>

    /* The manual writer's order: the employee row, then the shift. */
    await asPlatform(async (tx) => {
      await tx.execute(sql`select id from employees where id = ${person} for update`)
      generation = req('POST', '/rotation/generate', manager, range)
      void generation.then(() => {})
      await pause(1500)
      await tx.execute(sql`
        insert into staff_schedules (id, org_id, branch_id, employee_id, employee_name, work_date, start_minute, end_minute)
        values (${ulid()}, ${SEED.orgId}, ${MAIN}, ${person}, 'x', ${day(220)}::date, 600, 900)`)
    })

    const response = await generation
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json()).toMatchObject({ created: 3, skippedClash: 1 })
  })
})

describe('refusals', () => {
  it.each([
    ['a pattern anchored on 30 February', '/rotation-patterns', async () => ({ branchId: MAIN, name: 'x', anchorDate: '2027-02-30', days: [(await template(manager)).id] })],
    ['a range in month 13', '/rotation/generate', () => ({ branchId: MAIN, from: '2027-13-01', to: '2027-13-05' })],
    ['a range ending on 30 February', '/rotation/generate', () => ({ branchId: MAIN, from: '2027-02-27', to: '2027-02-30' })],
    ['an assignment from 31 April', '/rotation-assignments', () => ({ patternId: ulid(), employeeId: ulid(), effectiveFrom: '2027-04-31' })],
  ])('answers %s with 400', async (_label, url, body) => {
    const response = await req('POST', url, manager, await body())

    expect(response.statusCode, response.body).toBe(400)
  })

  it('names the code when a template code is taken', async () => {
    const taken = await ok<{ code: string }>('POST', '/shift-templates', manager, {
      code: 'TAKEN',
      name: 'a',
      startMinute: 0,
      endMinute: 60,
    })

    const response = await req('POST', '/shift-templates', manager, {
      code: taken.code,
      name: 'b',
      startMinute: 0,
      endMinute: 60,
    })

    expect(response.statusCode, response.body).toBe(409)
    expect(response.json()).toMatchObject({ error: { field: 'code' } })
  })
})

/** Starts a request without awaiting it. */
const begin = (request: ReturnType<typeof req>) => {
  const response = Promise.resolve(request)
  void response.then(() => {})
  return response
}

/** Three people on one one-day pattern, already generated, in employee id order. */
async function trio(start: number) {
  const shift = await template(manager)
  const pattern = await ok<Id>('POST', '/rotation-patterns', manager, {
    branchId: MAIN,
    name: `Trio ${start}`,
    anchorDate: day(start),
    days: [shift.id],
  })
  const people: string[] = []
  for (const index of [0, 1, 2]) people.push(await employee(`Trio ${start}-${index}`))
  people.sort()
  for (const employeeId of people) {
    await ok('POST', '/rotation-assignments', manager, {
      patternId: pattern.id,
      employeeId,
      effectiveFrom: day(start),
      effectiveTo: day(start),
    })
  }
  const range = { branchId: MAIN, from: day(start), to: day(start) }
  await ok('POST', '/rotation/generate', manager, range)
  const shifts: string[] = []
  for (const employeeId of people) shifts.push((await liveShifts(employeeId))[0]!.id)
  return { people, shifts, range }
}

/** Runs `other` while a generation is held up half way through, then lets both
 *  finish. A deadlock between them would fail one of the two. */
async function besideGeneration(
  hold: ReturnType<typeof sql>,
  range: { branchId: string; from: string; to: string },
  other: () => ReturnType<typeof req>,
) {
  let generation!: ReturnType<typeof begin>
  let second!: ReturnType<typeof begin>
  await asPlatform(async (tx) => {
    await tx.execute(hold)
    generation = begin(req('POST', '/rotation/generate', manager, range))
    await pause(1200)
    second = begin(other())
    await pause(1200)
  })
  const [first, last] = [await generation, await second]
  expect(first.statusCode, first.body).toBe(200)
  expect(last.statusCode, last.body).toBeLessThan(500)
  expect(last.body).not.toContain('at the same time')
  return last
}

describe('generating beside other writers', () => {
  it('does not deadlock with a payroll run being drafted', async () => {
    const { people, range } = await trio(230)
    /* Payroll inserts its lines in employee-number order: against id order. */
    for (const [index, number] of ['0-C', '0-D', '0-A'].entries()) {
      await query(sql`update employees set employee_number = ${number} where id = ${people[index]!}`)
    }
    const run = await ok<{ _id: string }>('POST', '/payroll/runs', owner, { period: '2031-01' })

    const drafted = await besideGeneration(
      sql`select id from employees where id = ${people[1]!} for update`,
      range,
      () => req('POST', `/payroll/runs/${run._id}/draft`, owner, {}),
    )

    expect(drafted.statusCode, drafted.body).toBe(200)
  })

  it.each([
    ['publish', 240, 'bulk-update', { patch: { published: true } }],
    ['delete', 250, 'bulk-delete', {}],
  ])('does not deadlock with a bulk %s', async (_label, start, action, body) => {
    const { range, person } = await rota(start)
    await ok('POST', '/rotation/generate', manager, range)
    const rows = await liveShifts(person)

    await besideGeneration(sql`select id from staff_schedules where id = ${rows[1]!.id} for update`, range, () =>
      req('POST', `/staff-schedules/${action}`, owner, { ids: [rows[3]!.id, rows[0]!.id], ...body }),
    )
  })

  it('does not deadlock with a bulk move', async () => {
    const { people, shifts, range } = await trio(260)

    await besideGeneration(sql`select id from employees where id = ${people[1]!} for update`, range, () =>
      req('POST', '/staff-schedules/bulk-update', owner, { ids: [shifts[2], shifts[0]], patch: { startMinute: 500 } }),
    )
  })

  it('answers a deadlock that still happens as a conflict to try again, in both languages', () => {
    const reply = translateDbError({ code: '40P01' })

    expect(reply).toMatchObject({ status: 409, error: { code: 'conflict' } })
    expect(reply!.error.messages!.ar).toMatch(/[\u0600-\u06FF]/)
  })
})

describe('dates outside any roster', () => {
  it.each([
    ['a pattern anchored in year 0', async () => {
      const shift = await template(manager)
      const body = { branchId: MAIN, name: 'z', anchorDate: '0000-01-01', days: [shift.id] }
      return req('POST', '/rotation-patterns', manager, body)
    }],
    ['an assignment from year 0', async () =>
      req('POST', '/rotation-assignments', manager, { patternId: ulid(), employeeId: ulid(), effectiveFrom: '0000-01-01' })],
    ['a generation up to year 9999', async () =>
      req('POST', '/rotation/generate', manager, { branchId: MAIN, from: '9999-12-30', to: '9999-12-31' })],
  ])('answers %s with 400', async (_label, send) => {
    const response = await send()

    expect(response.statusCode, response.body).toBe(400)
  })

  it.each(['2027-02-30', '2027-13-01', '0000-01-01', '9999-12-31'])(
    'refuses to move a shift to %s',
    async (workDate) => {
      const person = await employee(`Dated ${workDate}`)
      const created = await ok<{ _id: string }>('POST', '/staff-schedules', manager, {
        employeeId: person,
        workDate: day(1),
        startMinute: 480,
        endMinute: 960,
      })

      const response = await req('PATCH', `/staff-schedules/${created._id}`, manager, { workDate })

      expect(response.statusCode, response.body).toBe(400)
    },
  )
})

describe('days a person has already decided', () => {
  it('stay decided when the assignment is removed and made again', async () => {
    const { range, person, assignment, pattern } = await rota(270)
    await ok('POST', '/rotation/generate', manager, range)
    const [first, second] = await liveShifts(person)
    await ok('PATCH', `/staff-schedules/${first!.id}`, manager, { workDate: day(272) })
    expect((await req('DELETE', `/staff-schedules/${second!.id}`, owner)).statusCode).toBe(204)
    expect((await req('DELETE', `/rotation-assignments/${assignment.id}`, manager)).statusCode).toBe(204)
    await ok('POST', '/rotation-assignments', manager, {
      patternId: pattern.id,
      employeeId: person,
      effectiveFrom: day(270),
      effectiveTo: day(275),
    })

    const result = await ok<Result>('POST', '/rotation/generate', manager, range)

    expect(result).toMatchObject({ created: 2, kept: 2 })
    expect(await dates(person)).toEqual([day(272), day(273), day(274)])
  })
})

describe('changing a pattern', () => {
  it.each([
    ['its first day', 280, (shiftId: string, start: number) => ({ anchorDate: day(start + 1), days: [shiftId, shiftId, null] })],
    ['its days', 290, (shiftId: string) => ({ days: [shiftId] })],
    ['it being in use', 300, () => ({ active: false })],
  ])('removes the drafts it made when %s changes, keeping published and edited shifts', async (_label, start, change) => {
    const { range, person, pattern, shift } = await rota(start)
    await ok('POST', '/rotation/generate', manager, range)
    const [first, second] = await liveShifts(person)
    await ok('PATCH', `/staff-schedules/${first!.id}`, manager, { published: true })
    await ok('PATCH', `/staff-schedules/${second!.id}`, manager, { startMinute: 540 })

    await ok('PATCH', `/rotation-patterns/${pattern.id}`, manager, change(shift.id, start))

    expect((await liveShifts(person)).map((r) => r.id)).toEqual([first!.id, second!.id])
  })

  it('keeps the drafts when only the name changes', async () => {
    const { range, person, pattern, shift } = await rota(310)
    await ok('POST', '/rotation/generate', manager, range)

    await ok('PATCH', `/rotation-patterns/${pattern.id}`, manager, {
      name: 'Renamed',
      anchorDate: day(310),
      days: [shift.id, shift.id, null],
      active: true,
    })

    expect(await liveShifts(person)).toHaveLength(4)
  })
})
