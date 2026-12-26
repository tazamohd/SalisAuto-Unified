/** Training sessions (0211): seats, attendance, one's own training, and the
 *  narrowing of `training_enrolments` to a technician's own rows. */
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { MyTrainingRow, RoleId, TrainingSessionRow } from '@salis/contract'
import { createDb, type DbHandle } from '../src/db/client'
import { employees, trainingEnrolments, trainingSessions } from '../src/db/schema'
import { withTenant, type Principal, type Tx } from '../src/db/tenant'
import { letManagersRecord, newEmployee } from './certification-support'
import { SEED, insertUser, startHarness, type Harness, type TokenOverrides } from './harness'

let harness: Harness
let admin: DbHandle
let saeed: string
let omar: string
let ahmed: string

const req = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) =>
  harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })

const token = (role: RoleId, overrides: Partial<TokenOverrides> = {}) => harness.token(role, overrides)
const asHr = () => token('hr')
const asTech = () => token('technician', { sub: SEED.techUserId })

const technician: Principal = {
  userId: SEED.techUserId,
  orgId: SEED.orgId,
  branchId: SEED.mainBranchId,
  role: 'technician',
  scope: 'own',
  name: 'technician',
}

async function asPlatform<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    return fn(tx as unknown as Tx)
  })
}

async function employeeId(name: string): Promise<string> {
  const [row] = await asPlatform((tx) =>
    tx.select({ id: employees.id }).from(employees).where(and(eq(employees.orgId, SEED.orgId), eq(employees.name, name))),
  )
  if (!row) throw new Error(`the seed carries no employee ${name}`)
  return row.id
}

/** A session a given number of hours from now; negative has already started. */
async function newSession(hoursFromNow: number, extra: Record<string, unknown> = {}): Promise<TrainingSessionRow> {
  const startsAt = new Date(Date.now() + hoursFromNow * 3_600_000)
  const response = await req('POST', '/training/sessions', await asHr(), {
    courseCode: 'TRN-0007',
    startsAt: startsAt.toISOString(),
    endsAt: new Date(startsAt.getTime() + 3_600_000).toISOString(),
    location: 'Main workshop',
    trainerName: 'Trainer',
    ...extra,
  })
  expect(response.statusCode, response.body).toBe(201)
  return response.json() as TrainingSessionRow
}

const book = async (session: TrainingSessionRow, employee: string) =>
  req('POST', `/training/sessions/${session._id}/enrolments`, await asHr(), { employeeId: employee })

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  saeed = await employeeId('Saeed Al-Zahrani')
  omar = await employeeId('Omar Al-Ghamdi')
  ahmed = await employeeId('Ahmed Al-Rashid')
  /* TRN-0007 is published for these cases, whatever the seed gave it. */
  const course = (await req('GET', '/training/courses/TRN-0007', await asHr())).json()
  if (course.status !== 'active') {
    const published = await req('PATCH', `/training/courses/${course._id}`, await asHr(), { status: 'active' })
    expect(published.statusCode, published.body).toBe(200)
  }
}, 120_000)

afterAll(async () => {
  await harness?.close()
  await admin?.close()
})

describe('booking and attendance', () => {
  it('holds no more people than there are seats, and frees a seat on removal', async () => {
    const session = await newSession(24, { capacity: 1 })
    const first = await book(session, omar)
    expect(first.statusCode, first.body).toBe(201)
    const full = await book(session, ahmed)
    expect(full.statusCode, full.body).toBe(422)

    const [attendee] = (first.json() as TrainingSessionRow).attendees
    const hr = await asHr()
    const removed = await req('DELETE', `/training/sessions/${session._id}/enrolments/${attendee.enrolmentId}`, hr)
    expect(removed.json().attendees).toEqual([])
    expect((await book(session, ahmed)).statusCode).toBe(201)
  })

  it('records attendance only once the session is held, and never before it starts', async () => {
    const hr = await asHr()
    const future = await newSession(48)
    expect((await req('PATCH', `/training/sessions/${future._id}`, hr, { status: 'held' })).statusCode).toBe(422)

    const started = await newSession(-2)
    const booked = (await book(started, omar)).json() as TrainingSessionRow
    const url = `/training/sessions/${started._id}/enrolments/${booked.attendees[0].enrolmentId}`
    expect((await req('PATCH', url, hr, { attendance: 'attended' })).statusCode).toBe(409)

    expect((await req('PATCH', `/training/sessions/${started._id}`, hr, { status: 'held' })).statusCode).toBe(200)
    const marked = await req('PATCH', url, hr, { attendance: 'attended' })
    expect(marked.json().attendees[0]).toMatchObject({ attendance: 'attended', status: 'enrolled' })
    expect((await book(started, ahmed)).statusCode).toBe(409)
    expect((await book(await newSession(72), omar)).statusCode).toBe(409)
  })
})

describe('a member of staff and their training', () => {
  it('reads their own, session included, even when another branch enrolled them', async () => {
    const session = await newSession(96, { location: 'Hall B' })
    expect((await book(session, saeed)).statusCode).toBe(201)
    await asPlatform((tx) =>
      tx
        .update(trainingEnrolments)
        .set({ branchId: SEED.secondBranchId })
        .where(and(eq(trainingEnrolments.employeeId, saeed), eq(trainingEnrolments.courseCode, 'TRN-0007'))),
    )

    const response = await req('GET', '/training/mine', await asTech())
    expect(response.statusCode, response.body).toBe(200)
    const rows = response.json().rows as MyTrainingRow[]
    expect(rows.find((row) => row.courseCode === 'TRN-0007')?.session).toMatchObject({ location: 'Hall B' })

    /* The isolation of the narrowed table: every enrolment a technician can
     * select is their own, although the branch holds many. */
    const underRls = await withTenant(harness.handle.db, technician, (tx) =>
      tx.select({ employeeId: trainingEnrolments.employeeId }).from(trainingEnrolments),
    )
    expect(underRls.length).toBe(rows.length)
    expect(new Set(underRls.map((row) => row.employeeId))).toEqual(new Set([saeed]))
  })

  it('writes nothing, by the route or past it', async () => {
    const tech = await asTech()
    const session = await newSession(120)
    const attempts = [
      req('GET', '/training/sessions', tech),
      req('POST', `/training/sessions/${session._id}/enrolments`, tech, { employeeId: saeed }),
      req('PATCH', `/training/sessions/${session._id}`, tech, { status: 'cancelled' }),
    ]
    for (const response of await Promise.all(attempts)) expect(response.statusCode, response.body).toBe(403)

    const refused = { cause: { code: '42501' } }
    await expect(
      withTenant(harness.handle.db, technician, (tx) =>
        tx
          .update(trainingEnrolments)
          .set({ status: 'completed' })
          .where(eq(trainingEnrolments.employeeId, saeed)),
      ),
    ).rejects.toMatchObject(refused)
    await expect(
      withTenant(harness.handle.db, technician, (tx) =>
        tx.insert(trainingSessions).values({
          id: ulid(),
          orgId: SEED.orgId,
          courseCode: 'TRN-0007',
          startsAt: new Date(),
          endsAt: new Date(Date.now() + 1000),
          location: 'x',
          trainerName: 'x',
        }),
      ),
    ).rejects.toMatchObject(refused)
  })
})

describe('another organization', () => {
  it('gets 404 for our sessions and bookings', async () => {
    const session = await newSession(144)
    const booked = (await book(session, await employeeId('Nasser Al-Dosari'))).json() as TrainingSessionRow
    const other = await token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      sub: '01JSESSNEIGHBOUROWNER0001',
    })
    const base = `/training/sessions/${session._id}`
    expect((await req('PATCH', base, other, { status: 'cancelled' })).statusCode).toBe(404)
    expect((await req('POST', `${base}/enrolments`, other, { employeeId: omar })).statusCode).toBe(404)
    const gone = await req('DELETE', `${base}/enrolments/${booked.attendees[0].enrolmentId}`, other)
    expect(gone.statusCode).toBe(404)
    expect((await req('GET', '/training/sessions', other)).json().rows).toEqual([])
  })
})

describe('a branch manager who may book, beside another branch’s people', () => {
  const list = async (bearer: string, id: string) =>
    ((await req('GET', '/training/sessions', bearer)).json().rows as TrainingSessionRow[]).find((r) => r._id === id)!

  beforeAll(async () => {
    await letManagersRecord(asPlatform)
  })

  it('is held to the seats they cannot see, and told how many those are', async () => {
    const theirs = await newEmployee(asPlatform, SEED.secondBranchId, 'Away Attendee')
    const ours = await newEmployee(asPlatform, SEED.mainBranchId, 'Home Attendee')
    const session = await newSession(168, { capacity: 1 })
    expect((await book(session, theirs)).statusCode).toBe(201)

    const manager = await token('manager')
    const url = `/training/sessions/${session._id}`
    const full = await req('POST', `${url}/enrolments`, manager, { employeeId: ours })
    expect(full.statusCode, full.body).toBe(422)
    expect(await list(manager, session._id)).toMatchObject({ attendees: [], hiddenAttendees: 1 })
    expect((await list(await asHr(), session._id)).hiddenAttendees).toBe(0)

    await req('PATCH', url, await asHr(), { capacity: 2 })
    expect((await req('POST', `${url}/enrolments`, manager, { employeeId: ours })).statusCode).toBe(201)
    expect((await req('PATCH', url, manager, { capacity: 1 })).statusCode).toBe(422)
  })

  it.each([
    ['a session booking', async (employee: string) => book(await newSession(192), employee)],
    [
      'the enrolments collection',
      async (employee: string) =>
        req('POST', '/training/enrolments', await asHr(), { courseCode: 'TRN-0007', employeeId: employee }),
    ],
  ])('does not see an enrolment HR filed for another branch through %s', async (_, enrol) => {
    const theirs = await newEmployee(asPlatform, SEED.secondBranchId, 'Filed Elsewhere')
    expect((await enrol(theirs)).statusCode).toBe(201)
    const seen = await req('GET', `/training/enrolments?filter[employeeId]=${theirs}`, await token('manager'))
    expect(seen.json().rows).toEqual([])
  })

  it('books again after an attendance without waiting on the old session’s lock', async () => {
    const past = await newSession(-3)
    const person = await newEmployee(asPlatform, SEED.mainBranchId, 'Absent Then Back')
    const booked = (await book(past, person)).json() as TrainingSessionRow
    const hr = await asHr()
    await req('PATCH', `/training/sessions/${past._id}`, hr, { status: 'held' })
    await req('PATCH', `/training/sessions/${past._id}/enrolments/${booked.attendees[0].enrolmentId}`, hr, {
      attendance: 'attended',
    })
    const next = await newSession(216)

    await admin.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      await tx.execute(sql`select id from training_sessions where id = ${past._id} for update`)
      const answered = await Promise.race([
        book(next, person).then((r) => r.statusCode),
        new Promise((resolve) => setTimeout(() => resolve('blocked'), 3000)),
      ])
      expect(answered).toBe(409)
    })
  })

  it('sees a branch course’s session only in that branch, and a booked outsider still reads theirs', async () => {
    const hr = await asHr()
    await asPlatform((tx) =>
      tx.execute(sql`update training_courses set branch_id = ${SEED.secondBranchId}, status = 'active'
        where org_id = ${SEED.orgId} and code = 'TRN-0003'`),
    )
    const session = await newSession(240, { courseCode: 'TRN-0003', location: 'Second branch hall' })
    expect(await list(await token('manager'), session._id)).toBeUndefined()

    expect((await req('POST', `/training/sessions/${session._id}/enrolments`, hr, { employeeId: saeed })).statusCode).toBe(201)
    const mine = (await req('GET', '/training/mine', await asTech())).json().rows as MyTrainingRow[]
    expect(mine.find((row) => row.courseCode === 'TRN-0003')?.session).toMatchObject({ location: 'Second branch hall' })
  })
})

describe('a seat for a leaver', () => {
  it('is refused', async () => {
    const person = await newEmployee(asPlatform, SEED.mainBranchId, 'Left Already')
    await asPlatform((tx) => tx.execute(sql`update employees set status = 'terminated' where id = ${person}`))
    const refused = await book(await newSession(264), person)
    expect(refused.statusCode, refused.body).toBe(422)
  })
})

describe('another branch’s session, read because one is booked on it', () => {
  it('cannot be written by that reader: 404, by the route and past it', async () => {
    await letManagersRecord(asPlatform)
    const manager = '01JSESSMANAGERBOOKED00001'
    const own = await newEmployee(asPlatform, SEED.mainBranchId, 'Booked Manager')
    await asPlatform(async (tx) => {
      await insertUser(tx, { id: manager, role: 'manager' })
      await tx.execute(sql`update employees set user_id = ${manager} where id = ${own}`)
      await tx.execute(sql`update training_courses set branch_id = ${SEED.secondBranchId}, status = 'active'
        where org_id = ${SEED.orgId} and code = 'TRN-0004'`)
    })
    const session = await newSession(288, { courseCode: 'TRN-0004' })
    expect((await book(session, own)).statusCode).toBe(201)

    const bearer = await token('manager', { sub: manager })
    const url = `/training/sessions/${session._id}`
    const colleague = await newEmployee(asPlatform, SEED.mainBranchId, 'Colleague Of Manager')
    for (const response of [
      await req('PATCH', url, bearer, { status: 'cancelled' }),
      await req('POST', `${url}/enrolments`, bearer, { employeeId: colleague }),
    ]) {
      expect(response.statusCode, response.body).toBe(404)
    }

    const principal: Principal = { ...technician, userId: manager, role: 'manager', scope: 'branch' }
    const touched = await withTenant(harness.handle.db, principal, async (tx) => ({
      updated: await tx
        .update(trainingSessions)
        .set({ branchId: SEED.mainBranchId })
        .where(eq(trainingSessions.id, session._id))
        .returning({ id: trainingSessions.id }),
      deleted: await tx
        .delete(trainingSessions)
        .where(eq(trainingSessions.id, session._id))
        .returning({ id: trainingSessions.id }),
    }))
    expect(touched).toEqual({ updated: [], deleted: [] })
  })
})

describe('enrolments filed before the branch followed the employee', () => {
  it('are moved to the employee’s branch by 0211', async () => {
    const person = await newEmployee(asPlatform, SEED.secondBranchId, 'Filed In The Wrong Branch')
    const id = ulid()
    await asPlatform((tx) =>
      tx.insert(trainingEnrolments).values({
        id,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        courseCode: 'TRN-0007',
        employeeId: person,
        employeeName: 'Filed In The Wrong Branch',
      }),
    )
    const migration = readFileSync(new URL('../drizzle/0211_training_sessions.sql', import.meta.url), 'utf8')
    const backfill = migration.split('--> statement-breakpoint').filter((s) => s.includes('backfill:branch'))
    expect(backfill).toHaveLength(3)
    await admin.db.transaction(async (tx) => {
      for (const statement of backfill) await tx.execute(sql.raw(statement))
    })
    const [row] = await asPlatform((tx) =>
      tx.select({ branchId: trainingEnrolments.branchId }).from(trainingEnrolments).where(eq(trainingEnrolments.id, id)),
    )
    expect(row.branchId).toBe(SEED.secondBranchId)
  })
})
