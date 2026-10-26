/** Technician time clock (BLK-013, pack T) — `routes/time-clock.ts` and the
 *  read-only `timeClockEntries` collection over `time_clock_entries`.
 *
 *  What each group proves:
 *
 *  - Punches: the server clock is the only clock (a client time is a 400, the
 *    stored time lies between two database `now()` reads), one open shift per
 *    technician — including under a genuine race, which only the partial
 *    unique index can win — and the break/clock-out arithmetic, made
 *    deterministic by backdating through SQL rather than by sleeping.
 *  - Scope: a technician sees only what they punched (another's entry is a
 *    404), a manager their branch, another organization nothing.
 *  - RBAC: the roles with no `timeclock` grant are refused; a technician may
 *    not export; the policy is `settings:e`, not `timeclock`.
 *  - Corrections: a reason is mandatory and audited, the first-recorded times
 *    survive later corrections, and impossible times (reversed, future,
 *    overlapping) are 422. Nobody corrects their own entry.
 *  - Transitions: voided is final, and a refused move leaves the row's version
 *    untouched.
 *  - Summary: computed on the server, on the clock-in's LOCAL date, with late
 *    and overtime null until the org configures them.
 *
 *  Technician rows are inserted under an org-scoped context with `user_id` set
 *  to the token's subject, the way `jobs-assign.test.ts` seeds its fixtures;
 *  every entry under test is written by the routes themselves except the
 *  summary fixtures, whose historical dates no punch could produce.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import type { DbHandle } from '../src/db/client'
import { auditLog } from '../src/db/schema'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

type Tx = Parameters<Parameters<DbHandle['db']['transaction']>[0]>[0]

async function asOrg<T>(orgId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}

async function rows<T>(query: ReturnType<typeof sql>, orgId: string = SEED.orgId): Promise<T[]> {
  return (await asOrg(orgId, (tx) => tx.execute(query))) as unknown as T[]
}

async function dbNow(): Promise<number> {
  const [row] = await rows<{ ms: number }>(sql`select (extract(epoch from now()) * 1000)::float8 as ms`)
  return Number(row!.ms)
}

interface Tech {
  id: string
  sub: string
  token: string
}

async function newTech(
  name: string,
  options: { role?: RoleId; orgId?: string; branchId?: string } = {},
): Promise<Tech> {
  const id = ulid()
  const sub = ulid()
  const orgId = options.orgId ?? SEED.orgId
  const branchId = options.branchId ?? SEED.mainBranchId
  await asOrg(orgId, async (tx) => {
    /* 0138 refuses a technician whose user is not on file — the `own` data
     * scope keys off that column — so the login row comes first. */
    await tx.execute(sql`
      insert into users (id, org_id, branch_id, email, name, role)
      values (${sub}, ${orgId}, ${branchId}, ${`${sub.toLowerCase()}@clock.test`}, ${name}, ${options.role ?? 'technician'})
    `)
    await tx.execute(sql`
      insert into technicians (id, org_id, branch_id, name, user_id)
      values (${id}, ${orgId}, ${branchId}, ${name}, ${sub})
    `)
  })
  const token = await harness.token(options.role ?? 'technician', { sub, orgId, branchId, name })
  return { id, sub, token }
}

function call(method: 'GET' | 'POST' | 'PUT', url: string, token: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function version(id: string): Promise<number> {
  const [row] = await rows<{ version: number }>(sql`select version from time_clock_entries where id = ${id}`)
  return Number(row!.version)
}

/** Moves an open shift's clock (and running break) into the past, so the
 *  arithmetic at clock-out is a known number of whole minutes. */
async function backdate(id: string, inMinutes: number, breakMinutes?: number) {
  await asOrg(SEED.orgId, (tx) =>
    tx.execute(sql`
      update time_clock_entries
         set clock_in_at = now() - make_interval(mins => ${inMinutes}::int),
             break_started_at = case when ${breakMinutes ?? null}::int is null then break_started_at
                                     else now() - make_interval(mins => ${breakMinutes ?? 0}::int) end
       where id = ${id}
    `),
  )
}

type EntryBody = {
  _id: string
  _version: number
  technicianId: string
  status: string
  clockInAt: string
  clockOutAt: string | null
  onBreakSince: string | null
  breakMinutes: number
  workedMinutes: number | null
  corrected: boolean
  correctionReason: string | null
  originalClockInAt: string | null
  originalClockOutAt: string | null
}

let A: Tech
let B: Tech
let C: Tech
let manager: string
let A1: EntryBody

beforeAll(async () => {
  harness = await startHarness()
  A = await newTech('Clock Tech A')
  B = await newTech('Clock Tech B')
  C = await newTech('Clock Tech C')
  manager = await harness.token('manager', { sub: ulid() })
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('punches · the server clock is the only clock', () => {
  it('refuses a client-supplied time outright', async () => {
    const response = await call('POST', '/time-clock/clock-in', A.token, { clockInAt: '2020-01-01T08:00:00Z' })
    expect(response.statusCode, response.body).toBe(400)
  })

  it('clocks in at the database now()', async () => {
    const before = await dbNow()
    const response = await call('POST', '/time-clock/clock-in', A.token, { note: 'morning' })
    const after = await dbNow()
    expect(response.statusCode, response.body).toBe(201)
    A1 = response.json() as EntryBody
    expect(A1.status).toBe('open')
    expect(A1.technicianId).toBe(A.id)
    expect(A1.clockOutAt).toBeNull()
    expect(A1.workedMinutes).toBeNull()
    const stamped = Date.parse(A1.clockInAt)
    expect(stamped).toBeGreaterThanOrEqual(Math.floor(before) - 1)
    expect(stamped).toBeLessThanOrEqual(Math.ceil(after) + 1)
    expect(response.json()).not.toHaveProperty('userId')
  })

  it('refuses a second clock-in while a shift is open', async () => {
    const response = await call('POST', '/time-clock/clock-in', A.token)
    expect(response.statusCode, response.body).toBe(409)
    expect(response.json().error.message).toMatch(/already clocked in/)
  })

  it('lets exactly one of two simultaneous clock-ins win', async () => {
    const results = await Promise.all([
      call('POST', '/time-clock/clock-in', B.token),
      call('POST', '/time-clock/clock-in', B.token),
    ])
    expect(results.map((r) => r.statusCode).sort()).toEqual([201, 409])
    const [count] = await rows<{ n: number }>(
      sql`select count(*)::int as n from time_clock_entries where technician_id = ${B.id} and status = 'open'`,
    )
    expect(Number(count!.n)).toBe(1)
  })

  it('refuses a user with no technician record', async () => {
    const stranger = await harness.token('technician', { sub: ulid() })
    const response = await call('POST', '/time-clock/clock-in', stranger)
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.field).toBe('technician')
  })

  it('reports the live shift on /current', async () => {
    const response = await call('GET', '/time-clock/current', A.token)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json()
    expect(body.linked).toBe(true)
    expect(body.technician.id).toBe(A.id)
    expect(body.entry._id).toBe(A1._id)
    expect(body.needsCorrection).toBe(false)
    expect(body.policy).toMatchObject({ timeZone: 'Asia/Riyadh', configured: false, standardDayMinutes: null })
    expect(typeof body.serverNow).toBe('string')
  })
})

describe('punches · breaks and clock-out', () => {
  it('refuses to end a break that was never started', async () => {
    const response = await call('POST', '/time-clock/break/end', A.token)
    expect(response.statusCode, response.body).toBe(409)
  })

  it('starts a break once, then accrues it at clock-out', async () => {
    const start = await call('POST', '/time-clock/break/start', A.token)
    expect(start.statusCode, start.body).toBe(200)
    expect(start.json().status).toBe('on_break')
    expect(start.json().onBreakSince).not.toBeNull()
    const again = await call('POST', '/time-clock/break/start', A.token)
    expect(again.statusCode, again.body).toBe(409)

    /* 180 minutes on the clock, the last 30 of them on a break still running
     * at clock-out: the break is folded in, and 150 minutes were worked. */
    await backdate(A1._id, 180, 30)
    const out = await call('POST', '/time-clock/clock-out', A.token)
    expect(out.statusCode, out.body).toBe(200)
    A1 = out.json() as EntryBody
    expect(A1.status).toBe('closed')
    expect(A1.onBreakSince).toBeNull()
    expect(A1.breakMinutes).toBe(30)
    expect(A1.workedMinutes).toBe(150)
  })

  it('refuses a clock-out with no open shift', async () => {
    const response = await call('POST', '/time-clock/clock-out', A.token)
    expect(response.statusCode, response.body).toBe(409)
    expect(response.json().error.message).toMatch(/not clocked in/)
  })

  it('ends a break, accrues its minutes, then clocks out', async () => {
    const [open] = await rows<{ id: string }>(
      sql`select id from time_clock_entries where technician_id = ${B.id} and status = 'open'`,
    )
    expect((await call('POST', '/time-clock/break/start', B.token)).statusCode).toBe(200)
    await backdate(open!.id, 60, 20)
    const end = await call('POST', '/time-clock/break/end', B.token)
    expect(end.statusCode, end.body).toBe(200)
    expect(end.json()).toMatchObject({ status: 'open', breakMinutes: 20, onBreakSince: null })
    const out = await call('POST', '/time-clock/clock-out', B.token)
    expect(out.statusCode, out.body).toBe(200)
    expect(out.json()).toMatchObject({ status: 'closed', breakMinutes: 20, workedMinutes: 40 })
  })

  it('audits every punch', async () => {
    const audits = await asOrg(SEED.orgId, (tx) =>
      tx.select().from(auditLog).where(and(eq(auditLog.entity, 'time_clock_entry'), eq(auditLog.entityId, A1._id))),
    )
    expect(audits.map((a) => a.action).sort()).toEqual(['create', 'transition', 'transition'])
  })
})

describe('scope · own, branch and tenant', () => {
  it('shows a technician only their own entries', async () => {
    const response = await call('GET', '/time-clock/entries?pageSize=200', A.token)
    expect(response.statusCode, response.body).toBe(200)
    const list = response.json().rows as EntryBody[]
    expect(list.length).toBeGreaterThan(0)
    expect(new Set(list.map((r) => r.technicianId))).toEqual(new Set([A.id]))
  })

  it("answers 404 for another technician's entry, never 403", async () => {
    const [bEntry] = await rows<{ id: string }>(sql`select id from time_clock_entries where technician_id = ${B.id}`)
    const response = await call('GET', `/time-clock/entries/${bEntry!.id}`, A.token)
    expect(response.statusCode, response.body).toBe(404)
  })

  it('refuses a technician the correction grant', async () => {
    const [bEntry] = await rows<{ id: string }>(sql`select id from time_clock_entries where technician_id = ${B.id}`)
    const response = await call('POST', `/time-clock/entries/${bEntry!.id}/correct`, A.token, {
      breakMinutes: 0,
      reason: 'mine now',
    })
    expect(response.statusCode, response.body).toBe(403)
  })

  it("shows a manager their branch's entries, and another branch's manager none", async () => {
    const own = await call('GET', '/time-clock/entries?pageSize=200', manager)
    expect(own.statusCode, own.body).toBe(200)
    const ids = new Set((own.json().rows as EntryBody[]).map((r) => r.technicianId))
    expect(ids.has(A.id)).toBe(true)
    expect(ids.has(B.id)).toBe(true)

    const elsewhere = await harness.token('manager', { sub: ulid(), branchId: SEED.secondBranchId })
    const other = await call('GET', '/time-clock/entries', elsewhere)
    expect(other.statusCode, other.body).toBe(200)
    expect(other.json().page.total).toBe(0)
    const correct = await call('POST', `/time-clock/entries/${A1._id}/correct`, elsewhere, {
      breakMinutes: 0,
      reason: 'not my branch',
    })
    expect(correct.statusCode, correct.body).toBe(404)
  })

  it('shows another organization nothing, and 404s its writes', async () => {
    const neighbour = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      sub: ulid(),
    })
    const list = await call('GET', '/time-clock/entries', neighbour)
    expect(list.statusCode, list.body).toBe(200)
    expect(list.json().page.total).toBe(0)
    const correct = await call('POST', `/time-clock/entries/${A1._id}/correct`, neighbour, {
      breakMinutes: 0,
      reason: 'cross-tenant',
    })
    expect(correct.statusCode, correct.body).toBe(404)
    const voided = await call('POST', `/time-clock/entries/${A1._id}/void`, neighbour, { reason: 'cross-tenant' })
    expect(voided.statusCode, voided.body).toBe(404)
  })
})

describe('RBAC refusal', () => {
  for (const role of ['advisor', 'accountant', 'customer', 'supplier'] as RoleId[]) {
    it(`refuses ${role} the entries list`, async () => {
      const token = await harness.token(role)
      const response = await call('GET', '/time-clock/entries', token)
      expect(response.statusCode, response.body).toBe(403)
    })
  }

  it('refuses a technician the export', async () => {
    const response = await call('GET', '/time-clock/entries/export', A.token)
    expect(response.statusCode, response.body).toBe(403)
  })

  it('gates the policy on settings:e, not on timeclock', async () => {
    const hr = await harness.token('hr')
    const refused = await call('PUT', '/time-clock/policy', hr, { paidBreaks: false })
    expect(refused.statusCode, refused.body).toBe(403)
    const accepted = await call('PUT', '/time-clock/policy', manager, { paidBreaks: false })
    expect(accepted.statusCode, accepted.body).toBe(200)
    expect(accepted.json()).toMatchObject({ configured: true, paidBreaks: false, timeZone: 'Asia/Riyadh' })
  })

  it('refuses an unknown time zone', async () => {
    const response = await call('PUT', '/time-clock/policy', manager, { timeZone: 'Mars/Olympus_Mons' })
    expect(response.statusCode, response.body).toBe(400)
  })
})

describe('corrections · a manager, with a reason', () => {
  it('requires a reason', async () => {
    const response = await call('POST', `/time-clock/entries/${A1._id}/correct`, manager, { breakMinutes: 10 })
    expect(response.statusCode, response.body).toBe(400)
  })

  it('recomputes, stamps, keeps the original and audits', async () => {
    const originalIn = A1.clockInAt
    const earlier = new Date(Date.parse(originalIn) - 10 * 60_000).toISOString()
    const first = await call('POST', `/time-clock/entries/${A1._id}/correct`, manager, {
      clockInAt: earlier,
      reason: 'forgot to clock in at the gate',
    })
    expect(first.statusCode, first.body).toBe(200)
    const body = first.json() as EntryBody
    expect(body.corrected).toBe(true)
    expect(body.correctionReason).toBe('forgot to clock in at the gate')
    expect(body.originalClockInAt).toBe(originalIn)
    expect(body.originalClockOutAt).toBe(A1.clockOutAt)
    expect(body.workedMinutes).toBe(160)

    const second = await call('POST', `/time-clock/entries/${A1._id}/correct`, manager, {
      breakMinutes: 20,
      reason: 'break was shorter',
    })
    expect(second.statusCode, second.body).toBe(200)
    const again = second.json() as EntryBody
    expect(again.workedMinutes).toBe(170)
    expect(again.clockInAt).toBe(earlier)
    /* The first correction's capture wins. */
    expect(again.originalClockInAt).toBe(originalIn)
    const [stored] = await rows<{ correction_count: number }>(
      sql`select correction_count from time_clock_entries where id = ${A1._id}`,
    )
    expect(Number(stored!.correction_count)).toBe(2)

    const audits = await asOrg(SEED.orgId, (tx) =>
      tx
        .select()
        .from(auditLog)
        .where(
          and(eq(auditLog.entity, 'time_clock_entry'), eq(auditLog.entityId, A1._id), eq(auditLog.action, 'update')),
        ),
    )
    expect(audits).toHaveLength(2)
    const withReason = audits.find((a) => a.reason === 'forgot to clock in at the gate')
    expect(withReason).toBeDefined()
    expect(withReason!.before).toBeTruthy()
    expect(withReason!.after).toBeTruthy()
    A1 = again
  })

  it('refuses a clock-out at or before the clock-in', async () => {
    const response = await call('POST', `/time-clock/entries/${A1._id}/correct`, manager, {
      clockOutAt: A1.clockInAt,
      reason: 'typo',
    })
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.field).toBe('clockOutAt')
  })

  it('refuses times in the future', async () => {
    const future = new Date(Date.now() + 3 * 3_600_000).toISOString()
    const out = await call('POST', `/time-clock/entries/${A1._id}/correct`, manager, {
      clockOutAt: future,
      reason: 'future',
    })
    expect(out.statusCode, out.body).toBe(422)
    const inn = await call('POST', `/time-clock/entries/${A1._id}/correct`, manager, {
      clockInAt: future,
      reason: 'future',
    })
    expect(inn.statusCode, inn.body).toBe(422)
  })

  it('refuses a correction that overlaps another shift', async () => {
    const reopened = await call('POST', '/time-clock/clock-in', A.token)
    expect(reopened.statusCode, reopened.body).toBe(201)
    const second = reopened.json() as EntryBody
    const inside = new Date(Date.parse(A1.clockInAt) + 30 * 60_000).toISOString()
    const response = await call('POST', `/time-clock/entries/${second._id}/correct`, manager, {
      clockInAt: inside,
      reason: 'overlap',
    })
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.field).toBe('clockInAt')
    /* Close it through a correction instead: a clock-out on a live shift is
     * the one edit-shaped move, and it closes the shift. */
    /* One millisecond after the recorded clock-in: after it, not in the
     * future, and clear of the first shift. */
    const closed = await call('POST', `/time-clock/entries/${second._id}/correct`, manager, {
      clockOutAt: new Date(Date.parse(second.clockInAt) + 1).toISOString(),
      reason: 'forgot to clock out',
    })
    expect(closed.statusCode, closed.body).toBe(200)
    expect(closed.json()).toMatchObject({ status: 'closed', onBreakSince: null })
    expect(closed.json().workedMinutes).toBeGreaterThanOrEqual(0)
  })

  it('refuses anyone correcting or voiding their own entry', async () => {
    const owner = await newTech('Owner Who Also Wrenches', { role: 'owner' })
    expect((await call('POST', '/time-clock/clock-in', owner.token)).statusCode).toBe(201)
    const out = await call('POST', '/time-clock/clock-out', owner.token)
    expect(out.statusCode, out.body).toBe(200)
    const entry = out.json() as EntryBody
    const correct = await call('POST', `/time-clock/entries/${entry._id}/correct`, owner.token, {
      breakMinutes: 0,
      reason: 'self-serve',
    })
    expect(correct.statusCode, correct.body).toBe(403)
    const voided = await call('POST', `/time-clock/entries/${entry._id}/void`, owner.token, { reason: 'self-serve' })
    expect(voided.statusCode, voided.body).toBe(403)
  })
})

describe('transitions · voided is final', () => {
  it('voids a closed entry, then refuses to void or correct it again', async () => {
    const v0 = await version(A1._id)
    const voided = await call('POST', `/time-clock/entries/${A1._id}/void`, manager, { reason: 'duplicate punch' })
    expect(voided.statusCode, voided.body).toBe(200)
    expect(voided.json()).toMatchObject({ status: 'voided', correctionReason: 'duplicate punch' })
    const v1 = await version(A1._id)
    expect(v1).toBe(v0 + 1)

    const twice = await call('POST', `/time-clock/entries/${A1._id}/void`, manager, { reason: 'again' })
    expect(twice.statusCode, twice.body).toBe(409)
    expect(await version(A1._id)).toBe(v1)

    const revive = await call('POST', `/time-clock/entries/${A1._id}/correct`, manager, {
      breakMinutes: 0,
      reason: 'bring it back',
    })
    expect(revive.statusCode, revive.body).toBe(422)
    expect(revive.json().error.message).toMatch(/voided is final/)
    expect(await version(A1._id)).toBe(v1)
  })

  it('requires a reason to void', async () => {
    const response = await call('POST', `/time-clock/entries/${A1._id}/void`, manager, {})
    expect(response.statusCode, response.body).toBe(400)
  })
})

describe('summary · server-computed, local dates, rules only once configured', () => {
  let D: Tech

  beforeAll(async () => {
    D = await newTech('Summary Tech D')
    /* 22:30Z on 10 March is 01:30 on 11 March in Riyadh: the shift belongs to
     * the 11th. A second, shorter shift the same local day. Historical times no
     * punch could produce, so inserted directly. */
    await asOrg(SEED.orgId, (tx) =>
      tx.execute(sql`
        insert into time_clock_entries
          (id, org_id, branch_id, technician_id, technician_name, user_id, work_date,
           clock_in_at, clock_out_at, break_minutes, worked_minutes, status)
        values
          (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${D.id}, 'Summary Tech D', ${D.sub}, '2026-03-11',
           '2026-03-10T22:30:00Z', '2026-03-11T02:30:00Z', 0, 240, 'closed'),
          (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${D.id}, 'Summary Tech D', ${D.sub}, '2026-03-11',
           '2026-03-11T05:00:00Z', '2026-03-11T06:30:00Z', 30, 60, 'closed')
      `),
    )
    /* Reset what the RBAC group configured, so this group starts from "no
     * rules set". */
    const reset = await call('PUT', '/time-clock/policy', manager, {
      shiftStartMinute: null,
      standardDayMinutes: null,
      lateGraceMinutes: 0,
      timeZone: 'Asia/Riyadh',
    })
    expect(reset.statusCode, reset.body).toBe(200)
  })

  it('files a shift on its local clock-in date, with late and overtime not tracked', async () => {
    const onThe10th = await call('GET', '/time-clock/summary?from=2026-03-10&to=2026-03-10', D.token)
    expect(onThe10th.statusCode, onThe10th.body).toBe(200)
    expect(onThe10th.json().days).toEqual([])

    const response = await call('GET', '/time-clock/summary?from=2026-03-11&to=2026-03-11', D.token)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json()
    expect(body.lateTracked).toBe(false)
    expect(body.overtimeTracked).toBe(false)
    expect(body.days).toHaveLength(1)
    expect(body.days[0]).toMatchObject({
      date: '2026-03-11',
      technicianId: D.id,
      shifts: 2,
      workedMinutes: 300,
      breakMinutes: 30,
      openShift: false,
      late: null,
      overtimeMinutes: null,
      firstInAt: '2026-03-10T22:30:00.000Z',
      lastOutAt: '2026-03-11T06:30:00.000Z',
    })
    expect(body.totals).toEqual({
      presentDays: 1,
      workedMinutes: 300,
      breakMinutes: 30,
      lateDays: null,
      overtimeMinutes: null,
      openShifts: 0,
      needsCorrection: 0,
    })
    expect(body.weeks).toEqual([
      { weekStart: '2026-03-08', technicianId: D.id, workedMinutes: 300, overtimeMinutes: null },
    ])
    for (const value of [body.days[0].workedMinutes, body.totals.workedMinutes]) {
      expect(typeof value).toBe('number')
    }
  })

  it('computes late and overtime once the policy sets them', async () => {
    const configured = await call('PUT', '/time-clock/policy', manager, {
      shiftStartMinute: 60,
      lateGraceMinutes: 15,
      standardDayMinutes: 240,
    })
    expect(configured.statusCode, configured.body).toBe(200)
    const response = await call('GET', '/time-clock/summary?from=2026-03-11&to=2026-03-11', D.token)
    const body = response.json()
    expect(body.lateTracked).toBe(true)
    expect(body.overtimeTracked).toBe(true)
    /* First in at 01:30 local = minute 90 > 60 + 15. */
    expect(body.days[0]).toMatchObject({ late: true, overtimeMinutes: 60 })
    expect(body.totals).toMatchObject({ lateDays: 1, overtimeMinutes: 60 })
    expect(body.weeks[0].overtimeMinutes).toBe(60)
  })

  it('reports the org to a manager and only the caller to a technician', async () => {
    const asManager = await call('GET', '/time-clock/summary?from=2026-03-01&to=2026-03-31', manager)
    expect(asManager.statusCode, asManager.body).toBe(200)
    expect(asManager.json().days.some((d: { technicianId: string }) => d.technicianId === D.id)).toBe(true)
    const asOther = await call('GET', '/time-clock/summary?from=2026-03-01&to=2026-03-31', C.token)
    expect(asOther.json().days).toEqual([])
  })

  it('refuses a range longer than 62 days', async () => {
    const response = await call('GET', '/time-clock/summary?from=2026-01-01&to=2026-03-31', D.token)
    expect(response.statusCode, response.body).toBe(400)
  })

  it('defaults to the current policy week', async () => {
    const response = await call('GET', '/time-clock/summary', D.token)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json()
    expect(new Date(`${body.from}T00:00:00Z`).getUTCDay()).toBe(0)
    expect(body.to > body.from).toBe(true)
  })
})

/* Review fix: `p_tenant` admits every org to `app_scope() = 'platform'`, so
 * the policy singleton cannot be found by RLS alone. Before the explicit
 * `org_id` predicate, a superadmin's PUT rewrote whichever tenant's row the
 * planner read first. Earlier groups configured SEED.orgId's policy; it is
 * retired first so the NEIGHBOUR's row is the only live one — the arrangement
 * in which an unscoped `limit(1)` must return the foreign row (with both live,
 * the planner happened to return the caller's and the bug hid). */
describe('policy · a platform scope reads and writes only its own org', () => {
  const policyOf = async (orgId: string) =>
    rows<{ late_grace_minutes: number | string }>(
      sql`select late_grace_minutes from time_clock_policies where org_id = ${orgId} and deleted_at is null`,
      orgId,
    )

  it("never touches another tenant's policy", async () => {
    const neighbour = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      sub: ulid(),
    })
    const theirs = await call('PUT', '/time-clock/policy', neighbour, { lateGraceMinutes: 5 })
    expect(theirs.statusCode, theirs.body).toBe(200)

    await rows(
      sql`update time_clock_policies set deleted_at = now() where org_id = ${SEED.orgId} and deleted_at is null`,
    )

    const superadmin = await harness.token('superadmin', { sub: ulid() })
    const before = await call('GET', '/time-clock/policy', superadmin)
    expect(before.json()).toMatchObject({ configured: false })
    const ours = await call('PUT', '/time-clock/policy', superadmin, { lateGraceMinutes: 99 })
    expect(ours.statusCode, ours.body).toBe(200)
    expect(ours.json()).toMatchObject({ configured: true, lateGraceMinutes: 99 })

    /* The neighbour's row is untouched; the write landed on the caller's org. */
    const [other] = await policyOf(SEED.otherOrgId)
    expect(Number(other!.late_grace_minutes)).toBe(5)
    const own = await policyOf(SEED.orgId)
    expect(own).toHaveLength(1)
    expect(Number(own[0]!.late_grace_minutes)).toBe(99)

    /* And each reads back its own, never the other's. */
    const read = await call('GET', '/time-clock/policy', superadmin)
    expect(read.json()).toMatchObject({ lateGraceMinutes: 99 })
    const neighbourRead = await call('GET', '/time-clock/policy', neighbour)
    expect(neighbourRead.json()).toMatchObject({ lateGraceMinutes: 5 })
  })
})
