/** BOARD-050: the technician board against real records.
 *
 *  The log is anchored on a shift opened ninety minutes ago, so it reads the
 *  same when the run crosses midnight: a shift still open carries its own
 *  day. The weeks are anchored on their first day. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { TechnicianOverview } from '@salis/contract'
import { addDays, weekStartOf } from '@salis/contract/rules'
import { insertUser, SEED, startHarness, type Harness } from './harness'

let harness: Harness

const dayOf = (instant: string | Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date(instant))
const TODAY = dayOf(new Date())
const MIDNIGHT = Date.parse(`${TODAY}T00:00:00+03:00`)
/* No policy row in the seed: the week starts on Sunday. */
const WEEK = weekStartOf(TODAY, 0)
const START = Date.now()
const ago = (minutes: number) => new Date(START - minutes * 60_000).toISOString()

type Tx = Parameters<Parameters<Harness['handle']['db']['transaction']>[0]>[0]

function asOrg<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}

const OWNED = sql`${SEED.orgId}, ${SEED.mainBranchId}`

interface Tech {
  id: string
  sub: string
  employeeId: string
}

async function technician(name: string): Promise<Tech> {
  const tech = { id: ulid(), sub: ulid(), employeeId: ulid() }
  await asOrg(async (tx) => {
    await insertUser(tx, { id: tech.sub, name })
    await tx.execute(sql`
      insert into technicians (id, org_id, branch_id, name, user_id)
      values (${tech.id}, ${OWNED}, ${name}, ${tech.sub})`)
    await tx.execute(sql`
      insert into employees (id, org_id, branch_id, employee_number, name, name_ar, title, user_id)
      values (${tech.employeeId}, ${OWNED}, ${'EMP-B-' + tech.id.slice(-6)}, ${name}, ${'فني'}, ${'Senior technician'}, ${tech.sub})`)
  })
  return tech
}

async function shift(tech: Tech, inAt: string, outAt: string | null, worked: number | null, status = outAt ? 'closed' : 'open') {
  await asOrg((tx) =>
    tx.execute(sql`
      insert into time_clock_entries
        (id, org_id, branch_id, technician_id, technician_name, user_id, work_date, clock_in_at, clock_out_at, worked_minutes, status)
      values (${ulid()}, ${OWNED}, ${tech.id}, 'x', ${tech.sub}, ${inAt.slice(0, 10)}, ${inAt}, ${outAt}, ${worked}, ${status})`),
  )
}

interface JobSpec {
  status?: string
  service?: string
  expected?: number
  redoes?: string
  bayId?: string
}

async function job(tech: Tech, spec: JobSpec = {}) {
  const id = ulid()
  const code = 'B-J-' + id.slice(-8)
  await asOrg((tx) =>
    tx.execute(sql`
      insert into job_cards
        (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage, assigned_tech_id,
         expected_minutes, expected_source, expected_set_by, expected_set_at, redoes_job_card_id, bay_id)
      values (${id}, ${OWNED}, ${code}, 'C', 'Camry', ${spec.service ?? 'maintenance'}, ${spec.status ?? 'in_progress'}, 'repair', ${tech.id},
              ${spec.expected ?? null}, ${spec.expected ? 'manual' : null}, ${spec.expected ? SEED.systemUserId : null},
              ${spec.expected ? new Date().toISOString() : null}, ${spec.redoes ?? null}, ${spec.bayId ?? null})`),
  )
  return { id, code }
}

async function timer(tech: Tech, card: { id: string; code: string }, startedAt: string, endedAt: string | null, net: number | null, status = endedAt ? 'stopped' : 'running') {
  const id = ulid()
  await asOrg((tx) =>
    tx.execute(sql`
      insert into job_time_entries
        (id, org_id, branch_id, technician_id, technician_name, user_id, job_card_id, job_code, started_at, ended_at, status, net_minutes)
      values (${id}, ${OWNED}, ${tech.id}, 'x', ${tech.sub}, ${card.id}, ${card.code}, ${startedAt}, ${endedAt},
              ${status}, ${net})`),
  )
  return id
}

async function pause(tech: Tech, entryId: string, status: string, startedAt: string, endedAt: string | null, minutes: number | null) {
  await asOrg((tx) =>
    tx.execute(sql`
      insert into job_pauses
        (id, org_id, branch_id, job_time_entry_id, technician_id, user_id, reason_code, reason_label_en, reason_label_ar,
         status, started_at, ended_at, minutes)
      values (${ulid()}, ${OWNED}, ${entryId}, ${tech.id}, ${tech.sub}, 'prayer', 'Prayer', ${'صلاة'},
              ${status}, ${startedAt}, ${endedAt}, ${minutes})`),
  )
}

/** Labour invoiced at noon of `day` on a completed job of theirs. */
async function invoice(tech: Tech, day: string, minutes: number) {
  const card = await job(tech, { status: 'completed' })
  const id = ulid()
  await asOrg(async (tx) => {
    await tx.execute(sql`
      insert into invoices (id, org_id, branch_id, code, customer_name, job_card_id, due_date, status, issued_at)
      values (${id}, ${OWNED}, ${'B-I-' + id.slice(-8)}, 'C', ${card.id}, ${day}, 'issued', ${`${day}T12:00:00+03:00`})`)
    await tx.execute(sql`
      insert into invoice_lines (id, org_id, branch_id, invoice_id, description, kind, qty, unit_price_halalas)
      values (${ulid()}, ${OWNED}, ${id}, 'Labour', 'labour', ${minutes / 60}, 100)`)
  })
}

const url = (id: string) => `/api/v1/reports/technician-kpis/${id}/board`

async function get(token: string, id: string) {
  return harness.app.inject({ method: 'GET', url: url(id), headers: { authorization: `Bearer ${token}` } })
}

async function board(id: string, role: 'manager' | 'hr' = 'manager'): Promise<TechnicianOverview> {
  const response = await get(await harness.token(role), id)
  expect(response.statusCode, response.body).toBe(200)
  return response.json()
}

let atWork: Tech
let away: Tech
let bayId: string
let first: { id: string; code: string }
let second: { id: string; code: string }

beforeAll(async () => {
  harness = await startHarness()
  atWork = await technician('Board Tech At Work')
  away = await technician('Board Tech Away')

  bayId = ulid()
  await asOrg((tx) =>
    tx.execute(sql`
      insert into service_bays (id, org_id, branch_id, code, name, name_ar)
      values (${bayId}, ${OWNED}, ${'B50' + bayId.slice(-4)}, 'Bay 50', ${'منصة 50'})`),
  )
  await shift(atWork, ago(90), null, null)
  /* Voided and long finished: neither belongs in today's log. */
  await shift(atWork, ago(4 * 1440), ago(4 * 1440 - 60), null, 'voided')
  await shift(atWork, ago(3 * 1440), ago(3 * 1440 - 60), 60)
  first = await job(atWork)
  second = await job(atWork, { bayId })
  await timer(atWork, first, ago(80), ago(60), 20)
  const running = await timer(atWork, second, ago(50), null, null)
  await pause(atWork, running, 'auto', ago(40), ago(30), 10)
  await pause(atWork, running, 'pending', ago(20), ago(15), 5)
  await asOrg((tx) =>
    tx.execute(sql`
      insert into staff_schedules
        (id, org_id, branch_id, employee_id, employee_name, work_date, start_minute, end_minute, bay, published, published_at)
      values (${ulid()}, ${OWNED}, ${atWork.employeeId}, 'x', ${TODAY}, 480, 1080, 'Bay 9', true, now())`),
  )

  await shift(away, `${WEEK}T00:01:00+03:00`, `${WEEK}T00:02:00+03:00`, 300)
  await shift(away, `${addDays(WEEK, -7)}T08:00:00+03:00`, `${addDays(WEEK, -7)}T16:00:00+03:00`, 480)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('GET /reports/technician-kpis/:technicianId/board', () => {
  it('says what they are doing now, in which bay, and who they are', async () => {
    const body = await board(atWork.id)
    expect(body).toMatchObject({
      presence: 'working',
      bay: { name: 'Bay 50', nameAr: 'منصة 50' },
      shifts: [{ startMinute: 480, endMinute: 1080 }],
      person: { nameAr: 'فني', title: 'Senior technician' },
    })
    expect(body.openShift!.day).toBe(dayOf(ago(90)))
    expect(body.openShift!.minutes).toBeGreaterThanOrEqual(90)
    expect(body.openShift!.minutes).toBeLessThan(120)
  })

  it('logs the shift, each job and each pause in order, and only takes a counted pause off the time', async () => {
    const { log } = await board(atWork.id)
    expect(log.map((line) => [line.kind, line.job?.code ?? null])).toEqual([
      ['clock_in', null],
      ['job_start', first.code],
      ['job_start', second.code],
      ['job_pause', second.code],
      ['job_resume', second.code],
      ['job_pause', second.code],
      ['job_resume', second.code],
    ])
    expect(log[1]).toMatchObject({ minutes: 20, endedAt: ago(60) })
    /* Fifty minutes gone, less the ten of the automatic pause: the pending
     * five still count as work. */
    expect(log[2]!.minutes).toBeGreaterThanOrEqual(40)
    expect(log[2]!.minutes).toBeLessThan(70)
    expect(log[2]!.endedAt).toBeNull()
    expect(log[3]!.pause).toEqual({ reasonEn: 'Prayer', reasonAr: 'صلاة', counts: 'yes' })
    expect(log[5]!.pause!.counts).toBe('pending')
  })

  it('keeps job codes and cars from a reader without job-card access', async () => {
    const { log } = await board(atWork.id, 'hr')
    expect(log).toHaveLength(7)
    expect(log.every((line) => line.job === null)).toBe(true)
    expect(JSON.stringify(log)).not.toContain(first.code)
  })

  it('gives this week and last week by day, in the hours the KPI series reports', async () => {
    const body = await board(away.id)
    expect([body.week.start, body.week.end]).toEqual([WEEK, addDays(WEEK, 6)])
    expect(body.week.days).toHaveLength(7)
    expect(body.week.days[0]!.clockedMinutes).toBe(300)
    expect(body.week.totals.clockedMinutes).toBe(300)
    expect(body.lastWeek.start).toBe(addDays(WEEK, -7))
    expect(body.lastWeek.totals.clockedMinutes).toBe(480)
    expect(body).toMatchObject({ presence: 'off_shift', openShift: null, bay: null, shifts: [] })
  })

  it('keeps a job and a pause carried over from an earlier day, with their real start', async () => {
    const carried = await technician('Board Tech Carried')
    const began = new Date(MIDNIGHT - 5 * 3_600_000).toISOString()
    const paused = new Date(MIDNIGHT - 4 * 3_600_000).toISOString()
    const open = await job(carried)
    const running = await timer(carried, open, began, null, null, 'paused')
    await pause(carried, running, 'auto', began, new Date(MIDNIGHT - 4.5 * 3_600_000).toISOString(), 30)
    await pause(carried, running, 'auto', paused, null, null)
    const body = await board(carried.id)
    expect(body.presence).toBe('paused')
    /* The pause that ended yesterday is yesterday's. */
    expect(body.log).toMatchObject([
      { kind: 'job_start', at: began, endedAt: null, carriedOver: true, paused: true, job: { code: open.code } },
      { kind: 'job_pause', at: paused, endedAt: null, carriedOver: true },
    ])
  })

  it('keeps work that ended today and drops work that ended before it', async () => {
    const ended = await technician('Board Tech Ended')
    const began = new Date(MIDNIGHT - 3_600_000).toISOString()
    const midnight = new Date(MIDNIGHT).toISOString()
    const kept = await job(ended)
    await timer(ended, kept, began, midnight, 60)
    await timer(ended, await job(ended), began, new Date(MIDNIGHT - 60_000).toISOString(), 59)
    await shift(ended, began, midnight, 60)
    const { log } = await board(ended.id)
    expect(log.map((line) => [line.kind, line.job?.code ?? null, line.carriedOver])).toEqual([
      ['clock_in', null, true],
      ['job_start', kept.code, true],
      ['clock_out', null, false],
    ])
  })

  it('reads a shift open past the time clock’s limit as needing correction, with no hours', async () => {
    const forgot = await technician('Board Tech Forgot')
    /* Three days: past the seed policy's sixteen hours. */
    await shift(forgot, ago(3 * 1440), null, null)
    await timer(forgot, await job(forgot), ago(3 * 1440 - 5), null, null)
    const body = await board(forgot.id)
    expect(body).toMatchObject({
      presence: 'needs_correction',
      openShift: { day: dayOf(ago(3 * 1440)), minutes: null },
    })
    expect(body.log[0]).toMatchObject({ kind: 'clock_in', at: ago(3 * 1440), carriedOver: true })
  })

  it('leaves the days an open shift reaches out of both sides of efficiency', async () => {
    const busy = await technician('Board Tech Busy')
    const lastWeek = addDays(WEEK, -7)
    await shift(busy, `${lastWeek}T08:00:00+03:00`, `${lastWeek}T16:00:00+03:00`, 480)
    await invoice(busy, lastWeek, 240)
    /* Forgotten since the third day of last week: from then on nothing is
     * clocked while invoices go on being issued. */
    await shift(busy, `${addDays(lastWeek, 2)}T08:00:00+03:00`, null, null)
    await invoice(busy, addDays(lastWeek, 2), 300)
    await invoice(busy, addDays(lastWeek, 4), 300)
    const body = await board(busy.id)
    expect(body.lastWeek.totals).toMatchObject({ clockedMinutes: 480, billedMinutes: 840 })
    expect(body.lastWeek).toMatchObject({ efficiencyBps: 5000, leftOutOpenShift: true })
    expect(body.week).toMatchObject({ efficiencyBps: null, leftOutOpenShift: true })

    const closed = await board(away.id)
    expect(closed.lastWeek).toMatchObject({ efficiencyBps: 0, leftOutOpenShift: false })
  })

  it('counts a comeback against the technician of the original job', async () => {
    const doer = await technician('Board Tech Doer')
    const original = await job(doer, { status: 'completed' })
    await job(doer, { status: 'delivered' })
    await job(away, { redoes: original.id })
    expect((await board(doer.id)).comebacks).toEqual({ completedJobs: 2, comebackJobs: 1, reworkBps: 5000 })
    expect((await board(away.id)).comebacks).toEqual({ completedJobs: 0, comebackJobs: 0, reworkBps: null })
  })

  it('suggests a service only from ten jobs nobody else timed', async () => {
    const fast = await technician('Board Tech Fast')
    const cards = []
    for (let n = 0; n < 10; n += 1) {
      const card = await job(fast, { status: 'completed', service: 'repair', expected: 100 })
      await timer(fast, card, ago(300), ago(218), 82)
      cards.push(card)
    }
    expect((await board(fast.id)).fasterService).toEqual({ service: 'repair', jobs: 10, fasterBps: 1800 })

    await timer(away, cards[0]!, ago(200), ago(190), 10)
    expect((await board(fast.id)).fasterService).toBeNull()
  })

  it('refuses the technician and the advisor, and answers 404 for another organization', async () => {
    for (const role of ['technician', 'advisor'] as const) {
      expect((await get(await harness.token(role), atWork.id)).statusCode).toBe(403)
    }
    const outsider = await harness.token('hr', { orgId: ulid(), branchId: null })
    expect((await get(outsider, atWork.id)).statusCode).toBe(404)
  })
})
