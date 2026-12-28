/** Technicians and bays board (BOARD-049) — `GET /workshop/technicians/board`,
 *  `GET /workshop/unassigned-jobs` and what the bay board says about a job.
 *
 *  Records are written straight to the database with fixed offsets from its
 *  clock, so every figure below is a number worked out by hand. The garage is
 *  the seed's second organization, whose policy is set to a zone where it is
 *  about midday now: no shift here can fall across midnight, whenever the
 *  suite runs. Its week starts the day before, so "this week" is two days.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId, TechnicianBoard, TechnicianBoardRow, UnassignedJobs } from '@salis/contract'
import { insertUser, SEED, startHarness, type Harness } from './harness'

let harness: Harness
const ORG = SEED.otherOrgId
const BRANCH = SEED.otherBranchId

type Tx = Parameters<Parameters<Harness['handle']['db']['transaction']>[0]>[0]
type Json = Record<string, any>

async function asOrg<T>(orgId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}
const run = (query: ReturnType<typeof sql>, orgId = ORG) => asOrg(orgId, (tx) => tx.execute(query))
const ago = (minutes: number) => sql`now() - make_interval(mins => ${minutes}::int)`

interface Person { id: string; userId: string }

async function person(name: string, orgId = ORG, branchId: string = BRANCH): Promise<Person> {
  const id = ulid()
  const userId = ulid()
  await asOrg(orgId, async (tx) => {
    await insertUser(tx, { id: userId, orgId, branchId, role: 'technician', name })
    await tx.execute(sql`insert into technicians (id, org_id, branch_id, name, specialty, user_id)
      values (${id}, ${orgId}, ${branchId}, ${name}, 'Brakes', ${userId})`)
  })
  return { id, userId }
}

async function job(values: {
  tech?: Person | null
  stage?: string
  status?: string
  expected?: number | null
  bayId?: string | null
  bookedAgo?: number
  promisedAgo?: number
}): Promise<{ id: string; code: string }> {
  const id = ulid()
  const code = `TB${id.slice(-8)}`
  await run(sql`
    insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage,
                           assigned_tech_id, expected_minutes, expected_source, expected_set_by, expected_set_at, bay_id, booked_start_at, promised_at)
    values (${id}, ${ORG}, ${BRANCH}, ${code}, 'Board Customer', 'Toyota RAV4 · RUH 1188', 'Brake check',
            ${values.status ?? 'in_progress'}, ${values.stage ?? 'repair'}, ${values.tech?.id ?? null},
            ${values.expected ?? null}, ${values.expected ? 'manual' : null}, ${values.expected ? SEED.systemUserId : null},
            ${values.expected ? ago(0) : null}, ${values.bayId ?? null},
            ${values.bookedAgo === undefined ? null : ago(values.bookedAgo)},
            ${values.promisedAgo === undefined ? null : ago(values.promisedAgo)})`)
  return { id, code }
}

/** A live shift started `inAgo` minutes ago, or a closed one of `worked`. */
async function shift(
  who: Person,
  inAgo: number,
  options: { status?: 'open' | 'on_break' | 'closed' | 'voided'; worked?: number; breakMinutes?: number; breakAgo?: number } = {},
) {
  const status = options.status ?? 'open'
  const closed = status === 'closed' || status === 'voided'
  await run(sql`
    insert into time_clock_entries (id, org_id, branch_id, technician_id, technician_name, user_id, work_date,
                                    clock_in_at, clock_out_at, break_started_at, break_minutes, worked_minutes, status)
    values (${ulid()}, ${ORG}, ${BRANCH}, ${who.id}, 'x', ${who.userId}, (${ago(inAgo)})::date, ${ago(inAgo)},
            ${closed ? ago(inAgo - (options.worked ?? 0)) : null},
            ${status === 'on_break' ? ago(options.breakAgo ?? 0) : null}, ${options.breakMinutes ?? 0},
            ${closed ? (options.worked ?? 0) : null}, ${status})`)
}

/** A job timer: live, or stopped after `ran` minutes with its net recorded. */
async function timer(who: Person, card: { id: string; code: string }, startedAgo: number, stopped?: { ran: number; net: number }) {
  const id = ulid()
  await run(sql`
    insert into job_time_entries (id, org_id, branch_id, technician_id, technician_name, user_id, job_card_id, job_code,
                                  started_at, ended_at, status, paused_minutes, net_minutes)
    values (${id}, ${ORG}, ${BRANCH}, ${who.id}, 'x', ${who.userId}, ${card.id}, ${card.code}, ${ago(startedAgo)},
            ${stopped ? ago(startedAgo - stopped.ran) : null}, ${stopped ? 'stopped' : 'running'},
            ${stopped ? stopped.ran - stopped.net : 0}, ${stopped?.net ?? null})`)
  return id
}

async function pause(entryId: string, who: Person, status: string, startedAgo: number, minutes: number | null) {
  await run(sql`
    insert into job_pauses (id, org_id, branch_id, job_time_entry_id, technician_id, user_id, reason_code,
                            reason_label_en, reason_label_ar, status, started_at, ended_at, minutes,
                            approved_by, approved_at, rejected_by, rejected_at)
    values (${ulid()}, ${ORG}, ${BRANCH}, ${entryId}, ${who.id}, ${who.userId}, 'prayer', 'Prayer', 'صلاة', ${status},
            ${ago(startedAgo)}, ${minutes === null ? null : ago(startedAgo - minutes)}, ${minutes},
            ${status === 'approved' ? SEED.systemUserId : null}, ${status === 'approved' ? ago(0) : null},
            ${status === 'rejected' ? SEED.systemUserId : null}, ${status === 'rejected' ? ago(0) : null})`)
}

async function get<T = Json>(url: string, role: RoleId, claims: { sub?: string; orgId?: string; branchId?: string } = {}) {
  const token = await harness.token(role, { sub: claims.sub ?? ulid(), orgId: claims.orgId ?? ORG, branchId: claims.branchId ?? BRANCH })
  const res = await harness.app.inject({ method: 'GET', url: `/api/v1${url}`, headers: { authorization: `Bearer ${token}` } })
  return { status: res.statusCode, body: res.json() as T }
}
const board = async (role: RoleId, claims = {}) => {
  const res = await get<TechnicianBoard>('/workshop/technicians/board', role, claims)
  expect(res.status, JSON.stringify(res.body)).toBe(200)
  return res.body
}

let worker: Person
let resting: Person
let idle: Person
let away: Person
let forgot: Person
let gone: Person
let workerJob: { id: string; code: string }
let heldBay: string
let freeBay: string

beforeAll(async () => {
  harness = await startHarness()
  /* The whole-hour zone where it is 11:00–13:00 now. `Etc/GMT-3` is UTC+3. */
  const [clock] = (await harness.handle.db.execute(
    sql`select extract(hour from now() at time zone 'UTC')::int as h`,
  )) as unknown as { h: number }[]
  const offset = 12 - Number(clock!.h)
  const tz = offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`
  await run(sql`delete from time_clock_policies where org_id = ${ORG}`)
  await run(sql`
    insert into time_clock_policies (id, org_id, time_zone, week_starts_on, max_shift_minutes)
    values (${ulid()}, ${ORG}, ${tz}, (extract(dow from now() at time zone ${tz})::int + 6) % 7, 600)`)

  worker = await person('Board Worker')
  resting = await person('Board Resting')
  idle = await person('Board Idle')
  away = await person('Board Away')
  forgot = await person('Board Forgot')
  gone = await person('Board Gone')

  heldBay = ulid()
  freeBay = ulid()
  await run(sql`insert into service_bays (id, org_id, branch_id, code, name) values
    (${heldBay}, ${ORG}, ${BRANCH}, 'TB1', 'Board Bay 1'), (${freeBay}, ${ORG}, ${BRANCH}, 'TB2', 'Board Bay 2')`)

  /* Worker: in 200 minutes ago, 20 on break; on the job 100 minutes, less an
   * approved 10 and an automatic pause still open for 5. The rejected and the
   * pending pause are working time. */
  workerJob = await job({ tech: worker, expected: 120, bayId: heldBay })
  await shift(worker, 200, { breakMinutes: 20 })
  const live = await timer(worker, workerJob, 100)
  await pause(live, worker, 'approved', 90, 10)
  await pause(live, worker, 'rejected', 70, 30)
  await pause(live, worker, 'auto', 5, null)
  await run(sql`insert into job_holds (id, org_id, branch_id, job_card_id, reason, note)
    values (${ulid()}, ${ORG}, ${BRANCH}, ${workerJob.id}, 'parts', 'Private note')`)

  /* Resting: in 60 minutes ago, on a break for the last 15. */
  await shift(resting, 60, { status: 'on_break', breakAgo: 15 })
  /* Idle: in 30 minutes ago, a voided shift beside it that must not count. */
  await shift(idle, 30)
  await shift(idle, 120, { status: 'voided', worked: 60 })
  /* Forgot: clocked in 11 hours ago against a 10-hour limit. */
  await shift(forgot, 660)
  const oldJob = await job({ tech: forgot })
  await timer(forgot, oldJob, 650)

  /* Away: approved leave today, through the login both records share. */
  const employeeId = ulid()
  await run(sql`insert into employees (id, org_id, branch_id, employee_number, name, user_id)
    values (${employeeId}, ${ORG}, ${BRANCH}, ${`TB-${employeeId.slice(-6)}`}, 'Board Away', ${away.userId})`)
  await run(sql`insert into leave_requests (id, org_id, branch_id, employee_id, employee_name, start_date, end_date, status)
    values (${ulid()}, ${ORG}, ${BRANCH}, ${employeeId}, 'Board Away', (now() at time zone ${tz})::date, (now() at time zone ${tz})::date, 'approved')`)

  /* Gone worked yesterday: 300 clocked minutes in this week, not today, and a
   * finished job of 90 expected minutes that took 60. */
  await shift(gone, 1440, { status: 'closed', worked: 300 })
  const done = await job({ tech: gone, status: 'completed', stage: 'invoiced', expected: 90 })
  await timer(gone, done, 1400, { ran: 70, net: 60 })
  const unsized = await job({ tech: gone, status: 'completed', stage: 'invoiced' })
  const before = await job({ tech: gone, status: 'delivered', stage: 'invoiced', expected: 500 })
  const invoice = (jobId: string, issuedAgo: number, status: string) =>
    run(sql`insert into invoices (id, org_id, branch_id, code, customer_name, job_card_id, due_date, status, issued_at)
      values (${ulid()}, ${ORG}, ${BRANCH}, ${`TB-${ulid().slice(-10)}`}, 'Board Customer', ${jobId}, now()::date, ${status}, ${ago(issuedAgo)})`)
  await invoice(done.id, 60, 'unpaid')
  await invoice(unsized.id, 50, 'paid')
  /* Billed ten days ago: not this week's sale. */
  await invoice(before.id, 14_400, 'paid')
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const rowOf = (body: TechnicianBoard, who: Person) =>
  body.technicians.find((row) => row.id === who.id) as TechnicianBoardRow

describe('technicians board · what each person is doing', () => {
  it('states working, on break, available, on leave and off from the records', async () => {
    const body = await board('manager')
    expect(rowOf(body, worker).state).toBe('working')
    expect(rowOf(body, resting).state).toBe('on_break')
    expect(rowOf(body, idle).state).toBe('available')
    expect(rowOf(body, away).state).toBe('on_leave')
    expect(rowOf(body, gone).state).toBe('off')
  })

  it('counts each person’s open job cards, not the number stored on the technician', async () => {
    await run(sql`update technicians set active_jobs = 9 where id in (${worker.id}, ${idle.id})`)
    const body = await board('manager')
    for (const who of [worker, idle]) {
      const [found] = (await run(sql`select count(*)::int as n from job_cards where assigned_tech_id = ${who.id}
        and deleted_at is null and status not in ('completed', 'delivered', 'cancelled')`)) as unknown as { n: number }[]
      expect(rowOf(body, who).activeJobs).toBe(found!.n)
    }
    expect(rowOf(body, worker).activeJobs).toBeGreaterThan(0)
  })

  it('reads a forgotten clock-out as off and in need of correction, and ignores its timer', async () => {
    const body = await board('manager')
    expect(rowOf(body, forgot)).toMatchObject({ state: 'off', needsCorrection: true, currentJob: null })
    expect(body.totals!.needsCorrection).toBe(1)
  })

  it('counts net minutes on the current job by the job timer’s pause rule', async () => {
    const row = rowOf(await board('manager'), worker)
    expect(row.currentJob).toMatchObject({ id: workerJob.id, code: workerJob.code, workedMinutes: 85 })
    expect(row.bay).toMatchObject({ code: 'TB1', jobCode: workerJob.code })
  })

  it('gives efficiency over the week’s finished jobs, and none where nothing was finished', async () => {
    const body = await board('manager')
    expect(rowOf(body, gone).efficiencyBps).toBe(15_000)
    expect(rowOf(body, worker).efficiencyBps).toBeNull()
  })
})

describe('technicians board · the garage’s figures', () => {
  it('works out shift counts, utilisation and billed against clocked', async () => {
    const { totals, technicians } = await board('manager')
    expect(totals).toMatchObject({ technicians: technicians.length, onShift: 3, onBreak: 1, onLeave: 1 })
    /* 180 (200 − 20) + 45 (60 − 15) + 30; the voided and stale shifts are out. */
    expect(totals!.today).toEqual({ jobMinutes: 85, clockedMinutes: 255, utilisationBps: 3333 })
    /* Yesterday's 300 joins the week. 90 of the 90 + unknown is billed. */
    expect(totals!.week).toEqual({
      billedMinutes: 90,
      clockedMinutes: 555,
      billedJobs: 2,
      billedJobsWithoutDuration: 1,
      billedToClockedBps: 1622,
    })
  })
})

describe('technicians board · who sees what', () => {
  it('hides attendance and efficiency from a reader of the roster only', async () => {
    const body = await board('advisor')
    expect(body.totals).toBeNull()
    expect(body.technicians.length).toBeGreaterThan(0)
    expect(body.technicians.every((row) => row.state === null && row.efficiencyBps === null && row.currentJob === null && !row.needsCorrection)).toBe(true)
    expect(rowOf(body, worker).bay?.code).toBe('TB1')
  })

  it('gives a technician no figure about the garage or a colleague', async () => {
    const body = await board('technician', { sub: idle.userId })
    expect(body.totals).toBeNull()
    expect(body.technicians.every((row) => row.state === null && row.efficiencyBps === null)).toBe(true)
    expect(rowOf(body, idle).activeJobs).not.toBeNull()
    expect(body.technicians.filter((row) => row.id !== idle.id).every((row) => row.activeJobs === null)).toBe(true)
  })

  it('refuses a role without the roster, and shows another organization nothing', async () => {
    expect((await get('/workshop/technicians/board', 'accountant')).status).toBe(403)
    expect((await get('/workshop/technicians/board', 'customer')).status).toBe(403)
    const other = await board('owner', { orgId: SEED.orgId, branchId: SEED.mainBranchId })
    expect(other.technicians.some((row) => row.id === worker.id)).toBe(false)
  })
})

describe('jobs waiting for a technician', () => {
  it('lists the most overdue first and counts the late ones', async () => {
    const before = (await get<UnassignedJobs>('/workshop/unassigned-jobs', 'advisor')).body
    const late = await job({ stage: 'checkin', status: 'pending', bookedAgo: 12, promisedAgo: -60 })
    const later = await job({ stage: 'checkin', status: 'pending', promisedAgo: 90 })
    const open = await job({ stage: 'checkin', status: 'pending' })
    await job({ stage: 'delivery', status: 'completed' })
    await job({ stage: 'checkin', status: 'cancelled' })

    const { status, body } = await get<UnassignedJobs>('/workshop/unassigned-jobs', 'advisor')
    expect(status).toBe(200)
    expect(body.total - before.total).toBe(3)
    expect(body.late - before.late).toBe(2)
    expect(body.complete).toBe(true)
    expect(body.jobs.slice(0, 2).map((row) => [row.id, row.lateMinutes])).toEqual([[later.id, 90], [late.id, 12]])
    expect(body.jobs.find((row) => row.id === open.id)).toMatchObject({ lateMinutes: null, customer: 'Board Customer' })
  })

  it('tells an own-scope reader that its list proves nothing', async () => {
    const { body } = await get<UnassignedJobs>('/workshop/unassigned-jobs', 'technician', { sub: idle.userId })
    expect(body).toMatchObject({ total: 0, complete: false })
  })

  it('refuses a customer and keeps organizations apart', async () => {
    expect((await get('/workshop/unassigned-jobs', 'customer')).status).toBe(403)
    const mine = (await get<UnassignedJobs>('/workshop/unassigned-jobs', 'owner')).body
    const theirs = (await get<UnassignedJobs>('/workshop/unassigned-jobs', 'owner', { orgId: SEED.orgId, branchId: SEED.mainBranchId })).body
    expect(theirs.jobs.some((row) => mine.jobs.some((other) => other.id === row.id))).toBe(false)
  })
})

describe('the bay board · what it says about the job', () => {
  it('gives timed work against the expected duration, and the hold without its note', async () => {
    const { body } = await get('/workshop/bays/board', 'advisor')
    const bay = body.bays.find((row: Json) => row.id === heldBay)
    expect(bay.job).toMatchObject({ service: 'Brake check', expectedMinutes: 120, workedMinutes: 85, timerRunning: true, holds: ['parts'] })
    expect(JSON.stringify(bay)).not.toContain('Private note')
  })

  it('names the next booking still to start today, for a reader of appointments', async () => {
    const book = (startMinute: number, label: string, status: string) =>
      run(sql`insert into appointments (id, org_id, branch_id, scheduled_date, time_label, start_minute, duration_mins,
                                        customer_name, vehicle_label, plate, service_label, bay, bay_id, status)
        select ${ulid()}, ${ORG}, ${BRANCH}, (now() at time zone p.time_zone)::date, 'x', ${startMinute}, 30, ${label},
               'GMC Yukon', 'RUH 1', 'Oil', 'Board Bay 2', ${freeBay}, ${status}
          from time_clock_policies p where p.org_id = ${ORG}`)
    await book(60, 'Earlier today', 'confirmed')
    await book(1380, 'Last today', 'confirmed')
    await book(1300, 'Next today', 'awaiting')
    await book(1200, 'Cancelled', 'cancelled')

    const seen = async (role: RoleId) =>
      (await get('/workshop/bays/board', role)).body.bays.find((row: Json) => row.id === freeBay).nextBooking
    expect(await seen('advisor')).toEqual({ startMinute: 1300, vehicle: 'GMC Yukon', customer: 'Next today' })
    /* Quality control reads job cards but not appointments. */
    expect(await seen('qc')).toBeNull()
  })
})
