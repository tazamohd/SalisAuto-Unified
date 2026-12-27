/** Adding, editing and removing a technician (`/technicians`). Every write
 *  used to answer 404: the collection had no writer. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness
let owner: string
let manager: string
const otherBranch = ulid()

const admin = async <T>(query: ReturnType<typeof sql>, orgId: string = SEED.orgId) =>
  (await h.handle.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`)
    return tx.execute(query)
  })) as unknown as T[]

type Tech = {
  _id: string
  _version: number
  name: string
  specialty: string
  skills: unknown[]
  jobs: number | null
  rating: string
  error?: { code: string; field?: string; messages?: { en: string; ar: string } }
}
async function call<T = Tech>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
  const res = await h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  return { status: res.statusCode, raw: res.payload, body: (res.payload ? JSON.parse(res.payload) : null) as T }
}
const add = async (name: string, extra: object = {}, bearer = manager) => {
  const made = await call('POST', '/technicians', bearer, { name, ...extra })
  expect(made.status, made.raw).toBe(201)
  return made.body
}
/** A technician row somewhere the caller did not add it. */
const plant = async (name: string, branchId: string | null, orgId: string = SEED.orgId) => {
  const id = ulid()
  await admin(sql`insert into technicians (id, org_id, branch_id, name) values (${id}, ${orgId}, ${branchId}, ${name})`, orgId)
  return id
}

beforeAll(async () => {
  h = await startHarness()
  owner = await h.token('owner')
  manager = await h.token('manager')
  await admin(sql`insert into branches (id, org_id, name) values (${otherBranch}, ${SEED.orgId}, 'Technicians branch')`)
}, 120_000)

afterAll(async () => h?.close())

describe('adding and editing a technician', () => {
  it('saves the name and the specialty, in the caller’s branch, with no account', async () => {
    const made = await add('  Added Here ', { specialty: 'Brakes' })
    expect(made).toMatchObject({ name: 'Added Here', specialty: 'Brakes', skills: [], jobs: 0, rating: '' })
    expect((await call('GET', `/technicians/${made._id}`, manager)).body.name).toBe('Added Here')
    const [row] = await admin<{ branch_id: string; user_id: string | null }>(
      sql`select branch_id, user_id from technicians where id = ${made._id}`,
    )
    expect(row).toEqual({ branch_id: SEED.mainBranchId, user_id: null })
    const trail = await admin<{ action: string }>(sql`select action from audit_log where entity = 'technician' and entity_id = ${made._id}`)
    expect(trail.map(({ action }) => action)).toEqual(['create'])
  })

  it('changes one field, clears the specialty, and leaves the skills alone', async () => {
    const made = await add('Edited Here', { specialty: 'Engine' })
    await admin(sql`update technicians set skills = '[{"name":"Brakes","nameAr":null,"level":3}]' where id = ${made._id}`)
    const renamed = await call('PATCH', `/technicians/${made._id}`, manager, { name: 'Edited There' })
    expect(renamed.status, renamed.raw).toBe(200)
    expect(renamed.body).toMatchObject({ name: 'Edited There', specialty: 'Engine' })
    const cleared = await call('PATCH', `/technicians/${made._id}`, manager, { name: 'Edited There', specialty: '' })
    expect(cleared.body).toMatchObject({ specialty: '', skills: [{ name: 'Brakes', level: 3 }] })
  })

  it('refuses an empty name and everything the server decides', async () => {
    const made = await add('Strict Here')
    for (const body of [{ name: ' ' }, ...['rating', 'activeJobs', 'jobs', 'userId', 'skills', 'phone', 'email'].map((key) => ({ name: 'X', [key]: 1 })), { name: 'X', branchId: otherBranch }]) {
      expect((await call('POST', '/technicians', owner, body)).status, JSON.stringify(body)).toBe(400)
      expect((await call('PATCH', `/technicians/${made._id}`, owner, body)).status, JSON.stringify(body)).toBe(400)
    }
  })

  it('keeps one row for one name, in both languages, and one name at another branch apart', async () => {
    const made = await add('Only Once')
    const again = await call('POST', '/technicians', manager, { name: 'only  ONCE' })
    expect(again.status, again.raw).toBe(422)
    expect(again.body.error).toMatchObject({ field: 'name' })
    expect(again.body.error?.messages?.ar).toMatch(/قائمة الفنيين/)
    const other = await add('Someone Else')
    expect((await call('PATCH', `/technicians/${other._id}`, manager, { name: 'Only Once' })).status).toBe(422)
    /* Saving their own name again, in another case, is not a second person. */
    expect((await call('PATCH', `/technicians/${made._id}`, manager, { name: 'ONLY once' })).status).toBe(200)

    await plant('Across Town', otherBranch)
    await add('Across Town')

    const twice = await Promise.all([1, 2].map(() => call('POST', '/technicians', manager, { name: 'Both At Once' })))
    expect(twice.map(({ status }) => status).sort()).toEqual([201, 422])
  })
})

describe('who may', () => {
  it('is the roles the matrix gives it to; the rest are refused', async () => {
    const made = await add('Role Check')
    for (const role of ['advisor', 'technician', 'qc', 'frontdesk', 'parts', 'customer'] as const) {
      const bearer = await h.token(role)
      expect((await call('POST', '/technicians', bearer, { name: 'Nope' })).status, role).toBe(403)
      expect((await call('PATCH', `/technicians/${made._id}`, bearer, { name: 'Nope' })).status, role).toBe(403)
      expect((await call('DELETE', `/technicians/${made._id}`, bearer)).status, role).toBe(403)
    }
    expect((await call('PATCH', `/technicians/${made._id}`, await h.token('hr'), { specialty: 'Body' })).status).toBe(200)
  })

  it('finds no technician of another branch or another workshop', async () => {
    const away = await plant('Other Branch Tech', otherBranch)
    const foreign = await plant('Other Workshop Tech', SEED.otherBranchId, SEED.otherOrgId)
    for (const [bearer, id] of [[manager, away], [manager, foreign], [owner, foreign]] as const) {
      expect((await call('PATCH', `/technicians/${id}`, bearer, { name: 'Taken' })).status).toBe(404)
      expect((await call('DELETE', `/technicians/${id}`, bearer)).status).toBe(404)
    }
  })
})

describe('removing a technician', () => {
  it('takes them off the list and keeps the row', async () => {
    const made = await add('Leaving Soon')
    expect((await call('DELETE', `/technicians/${made._id}`, manager)).status).toBe(204)
    expect((await call('GET', `/technicians/${made._id}`, manager)).status).toBe(404)
    const [row] = await admin<{ gone: boolean }>(sql`select deleted_at is not null as gone from technicians where id = ${made._id}`)
    expect(row?.gone).toBe(true)
    /* The name is free again. */
    await add('Leaving Soon')
  })

  it('is refused in both languages while they have work in hand, at any branch', async () => {
    /* No branch: on every branch's list, so the job may be one this manager cannot see. */
    const id = await plant('Busy Everywhere', null)
    const job = ulid()
    const booking = ulid()
    const shift = ulid()
    const timer = ulid()
    await admin(sql`insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage, assigned_tech_id)
      values (${job}, ${SEED.orgId}, ${otherBranch}, 'JC-TW-1', 'C', 'V', 'Oil', 'in_progress', 'repair', ${id})`)
    await admin(sql`insert into appointments (id, org_id, branch_id, scheduled_date, time_label, start_minute, duration_mins, customer_name, vehicle_label, plate, service_label, bay, status, technician_id)
      values (${booking}, ${SEED.orgId}, ${otherBranch}, current_date + 5, '09:00', 540, 60, 'C', 'V', 'P', 'Oil', 'TW bay', 'confirmed', ${id}),
             (${ulid()}, ${SEED.orgId}, ${otherBranch}, current_date - 5, '09:00', 540, 60, 'C', 'V', 'P', 'Oil', 'TW bay', 'confirmed', ${id})`)
    await admin(sql`insert into time_clock_entries (id, org_id, branch_id, technician_id, technician_name, user_id, work_date, clock_in_at)
      values (${shift}, ${SEED.orgId}, ${otherBranch}, ${id}, 'Busy Everywhere', ${SEED.systemUserId}, current_date, now())`)
    await admin(sql`insert into job_time_entries (id, org_id, branch_id, technician_id, technician_name, user_id, job_card_id, job_code, started_at)
      values (${timer}, ${SEED.orgId}, ${otherBranch}, ${id}, 'Busy Everywhere', ${SEED.systemUserId}, ${job}, 'JC-TW-1', now())`)

    const refused = await call('DELETE', `/technicians/${id}`, manager)
    expect(refused.status, refused.raw).toBe(409)
    expect(refused.body.error?.messages?.en).toContain('open job cards: 1, bookings to come: 1, job timers running: 1, shifts not clocked out: 1')
    expect(refused.body.error?.messages?.ar).toContain('بطاقات عمل مفتوحة: 1')
    expect((await call('POST', '/technicians/bulk-delete', manager, { ids: [id] })).status).toBe(409)

    /* Each kind holds them on its own. */
    const finish = [
      sql`update job_time_entries set ended_at = now(), status = 'stopped', net_minutes = 0 where id = ${timer}`,
      sql`update time_clock_entries set clock_out_at = now(), status = 'closed', worked_minutes = 0 where id = ${shift}`,
      sql`update appointments set status = 'cancelled' where id = ${booking}`,
      sql`update job_cards set status = 'delivered' where id = ${job}`,
    ]
    for (const step of finish) {
      expect((await call('DELETE', `/technicians/${id}`, manager)).status).toBe(409)
      await admin(step)
    }
    expect((await call('DELETE', `/technicians/${id}`, manager)).status).toBe(204)
  })
})

describe('a technician who gets a login later', () => {
  const join = (name: string, email: string) =>
    call<{ user: { id: string } }>('POST', '/admin/staff', owner, { name, email, role: 'technician', mode: 'direct', branchId: SEED.mainBranchId })
  const rowsNamed = (name: string) =>
    admin<{ id: string; user_id: string | null }>(sql`select id, user_id from technicians where org_id = ${SEED.orgId} and lower(name) = ${name.toLowerCase()} and deleted_at is null order by created_at, id`)

  it('keeps the row they had, now with their account', async () => {
    const made = await add('Joins Later', { specialty: 'Tyres' })
    const joined = await join('joins later', 'joins-later@fixture.test')
    expect(joined.status, joined.raw).toBe(201)
    expect(await rowsNamed('Joins Later')).toEqual([{ id: made._id, user_id: joined.body.user.id }])
    /* The next person of that name is someone else, and does not take it over. */
    const second = await join('Joins Later', 'joins-later-2@fixture.test')
    expect(second.status, second.raw).toBe(201)
    expect((await rowsNamed('Joins Later')).map((row) => row.user_id).sort()).toEqual([joined.body.user.id, second.body.user.id].sort())
  })

  it('gets a row of their own when two on the list could be them, or they are at another branch', async () => {
    await plant('Two Of Them', SEED.mainBranchId)
    await plant('Two Of Them', SEED.mainBranchId)
    expect((await join('Two Of Them', 'two-of-them@fixture.test')).status).toBe(201)
    expect((await rowsNamed('Two Of Them')).filter((row) => row.user_id === null)).toHaveLength(2)
    const away = await plant('Works Away', otherBranch)
    expect((await join('Works Away', 'works-away@fixture.test')).status).toBe(201)
    expect((await rowsNamed('Works Away')).find((row) => row.id === away)?.user_id).toBeNull()
  })
})
