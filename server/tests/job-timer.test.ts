/** Per-job timer with pause reasons (CC-01, checklist W12) — `routes/job-timer.ts`.
 *
 *  What each group proves:
 *
 *  - State machine: a timer starts only with an open shift when the per-garage
 *    setting demands it, a stopped timer cannot be paused/resumed/stopped again,
 *    and exactly one of two simultaneous starts wins (the partial unique index).
 *  - Pauses: automatic reasons count immediately, approval-needed reasons go to
 *    a pending queue, and a rejected pause counts as working time.
 *  - Net time: clocked minus approved/automatic pauses, made deterministic by
 *    backdating through SQL rather than sleeping.
 *  - RBAC: start/pause/resume/stop is `timeclock:c`, the approval queue and
 *    decisions are `timeclock:a`, and the per-garage setting is `settings:e`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import type { DbHandle } from '../src/db/client'
import { insertUser, SEED, startHarness, type Harness } from './harness'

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

interface Tech {
  id: string
  sub: string
  token: string
}

async function newTech(name: string, options: { role?: RoleId; orgId?: string; branchId?: string } = {}): Promise<Tech> {
  const id = ulid()
  const sub = ulid()
  const orgId = options.orgId ?? SEED.orgId
  const branchId = options.branchId ?? SEED.mainBranchId
  await asOrg(orgId, async (tx) => {
    /* `technicians_user_fk` (0142) is composite and tenant-scoped, so the
     * principal this technician is has to exist as a row first. */
    await insertUser(tx, { id: sub, orgId, branchId, role: options.role ?? 'technician', name })
    await tx.execute(sql`
      insert into technicians (id, org_id, branch_id, name, user_id)
      values (${id}, ${orgId}, ${branchId}, ${name}, ${sub})
    `)
  })
  const token = await harness.token(options.role ?? 'technician', { sub, orgId, branchId, name })
  return { id, sub, token }
}

async function newJob(techId: string, orgId: string = SEED.orgId, branchId: string = SEED.mainBranchId) {
  const id = ulid()
  const code = `JOB-${ulid().slice(-8)}`
  await asOrg(orgId, (tx) =>
    tx.execute(sql`
      insert into job_cards
        (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage, priority, assigned_tech_id)
      values
        (${id}, ${orgId}, ${branchId}, ${code}, 'Test Customer', 'Test Vehicle', 'oil_change', 'pending', 'checkin', 'medium', ${techId})
    `),
  )
  return { id, code }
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

async function backdateEntry(id: string, inMinutes: number) {
  await asOrg(SEED.orgId, (tx) =>
    tx.execute(sql`
      update job_time_entries set started_at = now() - make_interval(mins => ${inMinutes}::int) where id = ${id}
    `),
  )
}

async function backdatePause(id: string, inMinutes: number) {
  await asOrg(SEED.orgId, (tx) =>
    tx.execute(sql`
      update job_pauses set started_at = now() - make_interval(mins => ${inMinutes}::int) where id = ${id}
    `),
  )
}

type EntryBody = {
  _id: string
  _version: number
  status: string
  startedAt: string
  endedAt: string | null
  pausedMinutes: number
  netMinutes: number | null
  jobCode: string
}

type PauseBody = {
  _id: string
  status: string
  minutes: number | null
  jobTimeEntryId: string
}

let A: Tech
let AJob: { id: string; code: string }
let manager: string

beforeAll(async () => {
  harness = await startHarness()
  A = await newTech('Job Timer Tech A')
  AJob = await newJob(A.id)
  manager = await harness.token('manager', { sub: ulid() })
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('state machine', () => {
  it('refuses to start without an open shift under the default setting', async () => {
    const response = await call('POST', '/job-timer/start', A.token, { jobCardId: AJob.id })
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.message).toMatch(/time clock/i)
  })

  it('starts once an open shift exists, then refuses a second timer', async () => {
    expect((await call('POST', '/time-clock/clock-in', A.token)).statusCode).toBe(201)
    const start = await call('POST', '/job-timer/start', A.token, { jobCardId: AJob.id })
    expect(start.statusCode, start.body).toBe(201)
    expect(start.json()).toMatchObject({ status: 'running', jobCode: AJob.code, pausedMinutes: 0, netMinutes: null })

    const again = await call('POST', '/job-timer/start', A.token, { jobCardId: AJob.id })
    expect(again.statusCode, again.body).toBe(409)
  })

  it('lets exactly one of two simultaneous starts win', async () => {
    const B = await newTech('Job Timer Tech B')
    const job = await newJob(B.id)
    await asOrg(SEED.orgId, (tx) => tx.execute(sql`insert into time_clock_entries (id, org_id, branch_id, technician_id, technician_name, user_id, work_date, clock_in_at, status) values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${B.id}, 'Job Timer Tech B', ${B.sub}, (now() at time zone 'Asia/Riyadh')::date, now(), 'open')`))
    const results = await Promise.all([
      call('POST', '/job-timer/start', B.token, { jobCardId: job.id }),
      call('POST', '/job-timer/start', B.token, { jobCardId: job.id }),
    ])
    expect(results.map((r) => r.statusCode).sort()).toEqual([201, 409])
    const [count] = await rows<{ n: number }>(
      sql`select count(*)::int as n from job_time_entries where technician_id = ${B.id} and status in ('running','paused')`,
    )
    expect(Number(count!.n)).toBe(1)
  })

  it('refuses a technician not assigned to the job', async () => {
    const C = await newTech('Job Timer Tech C')
    await asOrg(SEED.orgId, (tx) => tx.execute(sql`insert into time_clock_entries (id, org_id, branch_id, technician_id, technician_name, user_id, work_date, clock_in_at, status) values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${C.id}, 'Job Timer Tech C', ${C.sub}, (now() at time zone 'Asia/Riyadh')::date, now(), 'open')`))

    /* A job the technician cannot even see (someone else's, `own` scope) is
     * not a row the tenant-scoped lookup returns, so the route answers 404
     * before the assignment check is ever reached. */
    const invisible = await call('POST', '/job-timer/start', C.token, { jobCardId: AJob.id })
    expect(invisible.statusCode, invisible.body).toBe(404)

    /* A job the technician CAN see but is not assigned to — they opened the
     * card themselves, the work went to someone else — is the explicit
     * refusal: the timer belongs to the assignee. */
    const visibleId = ulid()
    await asOrg(SEED.orgId, (tx) =>
      tx.execute(sql`
        insert into job_cards
          (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage, priority, assigned_tech_id, created_by)
        values
          (${visibleId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`JOB-${ulid().slice(-8)}`}, 'Test Customer', 'Test Vehicle', 'oil_change', 'pending', 'checkin', 'medium', ${A.id}, ${C.sub})
      `),
    )
    const response = await call('POST', '/job-timer/start', C.token, { jobCardId: visibleId })
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.field).toBe('jobCardId')
  })

  it('cannot pause, resume or stop a stopped job', async () => {
    const pause = await call('POST', '/job-timer/pause', A.token, { reasonCode: 'short_break' })
    expect(pause.statusCode, pause.body).toBe(200)
    const stop = await call('POST', '/job-timer/stop', A.token)
    expect(stop.statusCode, stop.body).toBe(200)
    expect(stop.json().entry.status).toBe('stopped')

    const paused = await call('POST', '/job-timer/pause', A.token, { reasonCode: 'short_break' })
    expect(paused.statusCode, paused.body).toBe(409)
    const resumed = await call('POST', '/job-timer/resume', A.token)
    expect(resumed.statusCode, resumed.body).toBe(409)
    const stopped = await call('POST', '/job-timer/stop', A.token)
    expect(stopped.statusCode, stopped.body).toBe(409)
  })
})

describe('pauses and net time', () => {
  it('automatic pause reduces net time, and reason notes are enforced', async () => {
    await asOrg(SEED.orgId, (tx) => tx.execute(sql`update job_timer_settings set require_open_shift = false where org_id = ${SEED.orgId}`))
    const start = await call('POST', '/job-timer/start', A.token, { jobCardId: AJob.id })
    expect(start.statusCode, start.body).toBe(201)
    const entry = start.json() as EntryBody
    await backdateEntry(entry._id, 100)

    const pause = await call('POST', '/job-timer/pause', A.token, { reasonCode: 'short_break' })
    expect(pause.statusCode, pause.body).toBe(200)
    expect(pause.json().pause.status).toBe('auto')
    await backdatePause((pause.json().pause as PauseBody)._id, 30)

    const resume = await call('POST', '/job-timer/resume', A.token)
    expect(resume.statusCode, resume.body).toBe(200)
    /* Counted from the resume, not only at the stop: the running timer a
     * screen draws would otherwise include the break until it is stopped. */
    expect(resume.json().entry).toMatchObject({ status: 'running', pausedMinutes: 30, netMinutes: null })
    const before = (await call('GET', `/jobs/${AJob.id}/work-lines`, A.token)).json().loggedMinutes as number
    const stop = await call('POST', '/job-timer/stop', A.token)
    expect(stop.statusCode, stop.body).toBe(200)
    expect(stop.json().entry).toMatchObject({ pausedMinutes: 30, netMinutes: 70 })
    /* The job's own read adds up the timers already stopped on it. */
    const card = await call('GET', `/jobs/${AJob.id}/work-lines`, A.token)
    expect(card.statusCode, card.body).toBe(200)
    expect(card.json().loggedMinutes).toBe(before + 70)

    /* A note-required reason without a note is refused. */
    const next = await call('POST', '/job-timer/start', A.token, { jobCardId: AJob.id })
    expect(next.statusCode, next.body).toBe(201)
    const missing = await call('POST', '/job-timer/pause', A.token, { reasonCode: 'waiting_parts' })
    expect(missing.statusCode, missing.body).toBe(422)
    expect(missing.json().error.field).toBe('note')
    await call('POST', '/job-timer/stop', A.token)
  })

  it('approved pause reduces net time; a rejected pause counts as working time', async () => {
    const owner = await harness.token('owner', { sub: ulid() })

    const start = await call('POST', '/job-timer/start', A.token, { jobCardId: AJob.id })
    const entry = start.json() as EntryBody
    await backdateEntry(entry._id, 60)

    const pause = await call('POST', '/job-timer/pause', A.token, { reasonCode: 'waiting_parts', note: 'parts on order' })
    expect(pause.statusCode, pause.body).toBe(200)
    expect(pause.json().pause.status).toBe('pending')
    const pauseBody = pause.json().pause as PauseBody
    await backdatePause(pauseBody._id, 20)

    const resume = await call('POST', '/job-timer/resume', A.token)
    expect(resume.statusCode, resume.body).toBe(200)
    const stop = await call('POST', '/job-timer/stop', A.token)
    expect(stop.statusCode, stop.body).toBe(200)
    /* Pending does not reduce the total yet. */
    expect(stop.json().entry).toMatchObject({ pausedMinutes: 0, netMinutes: 60 })

    const queue = await call('GET', '/job-timer/pauses/pending', owner)
    expect(queue.statusCode, queue.body).toBe(200)
    expect(queue.json().rows).toHaveLength(1)
    expect(queue.json().rows[0]).toMatchObject({ _id: pauseBody._id, status: 'pending' })

    const approve = await call('POST', `/job-timer/pauses/${pauseBody._id}/approve`, owner, {})
    expect(approve.statusCode, approve.body).toBe(200)
    expect(approve.json().status).toBe('approved')
    const [afterApprove] = await rows<{ net_minutes: number }>(
      sql`select net_minutes from job_time_entries where id = ${entry._id}`,
    )
    expect(Number(afterApprove!.net_minutes)).toBe(40)

    /* A second pause, this time rejected: its time stays working time. */
    const secondStart = await call('POST', '/job-timer/start', A.token, { jobCardId: AJob.id })
    const secondEntry = secondStart.json() as EntryBody
    await backdateEntry(secondEntry._id, 60)
    const secondPause = await call('POST', '/job-timer/pause', A.token, { reasonCode: 'waiting_customer', note: 'waiting' })
    const secondPauseBody = secondPause.json().pause as PauseBody
    await backdatePause(secondPauseBody._id, 15)
    await call('POST', '/job-timer/resume', A.token)
    await call('POST', '/job-timer/stop', A.token)
    const reject = await call('POST', `/job-timer/pauses/${secondPauseBody._id}/reject`, owner, { note: 'not a valid wait' })
    expect(reject.statusCode, reject.body).toBe(200)
    expect(reject.json().status).toBe('rejected')
    const [afterReject] = await rows<{ net_minutes: number }>(
      sql`select net_minutes from job_time_entries where id = ${secondEntry._id}`,
    )
    expect(Number(afterReject!.net_minutes)).toBe(60)
  })
})

describe('RBAC', () => {
  it('refuses a technician the approval queue and a manager the start action', async () => {
    expect((await call('GET', '/job-timer/pauses/pending', A.token)).statusCode).toBe(403)
    const mgr = await harness.token('manager', { sub: ulid() })
    const start = await call('POST', '/job-timer/start', mgr, { jobCardId: AJob.id })
    expect(start.statusCode, start.body).toBe(422)
  })

  it('gates the per-garage setting on settings:e, not timeclock', async () => {
    const hr = await harness.token('hr', { sub: ulid() })
    const refused = await call('PUT', '/job-timer/settings', hr, { requireOpenShift: true })
    expect(refused.statusCode, refused.body).toBe(403)
    const accepted = await call('PUT', '/job-timer/settings', manager, { requireOpenShift: true })
    expect(accepted.statusCode, accepted.body).toBe(200)
    expect(accepted.json()).toMatchObject({ requireOpenShift: true, configured: true })
  })

  it('shows a technician only their own timers, and another org nothing', async () => {
    const C = await newTech('Job Timer Tech D')
    const list = await call('GET', '/job-timer/current', C.token)
    expect(list.statusCode, list.body).toBe(200)
    expect(list.json().linked).toBe(true)
    expect(list.json().entry).toBeNull()

    const neighbour = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: ulid() })
    const queue = await call('GET', '/job-timer/pauses/pending', neighbour)
    expect(queue.statusCode, queue.body).toBe(200)
    expect(queue.json().rows).toEqual([])
  })
})
