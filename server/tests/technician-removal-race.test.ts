/** Work handed to a technician at the moment they are removed: one of the two
 *  waits for the other, and whichever comes second is refused. Each case holds
 *  the first side open in its own transaction until the request is waiting. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { holdTechnician, lockTechnicianForRemoval } from '../src/db/technician-lock'
import type { Tx } from '../src/db/tenant'
import { SEED, insertUser, startHarness, type Harness } from './harness'

let h: Harness
let manager: string

const system = <T>(work: (tx: Tx) => Promise<T>) =>
  h.handle.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`)
    return work(tx)
  })
const rows = async <T>(query: ReturnType<typeof sql>) => (await system((tx) => tx.execute(query))) as unknown as T[]

async function call(method: 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
  const res = await h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  return { status: res.statusCode, raw: res.payload, body: res.payload ? JSON.parse(res.payload) : null }
}

async function technician(name: string) {
  const id = ulid()
  const sub = ulid()
  await system(async (tx) => {
    await insertUser(tx, { id: sub, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'technician', name })
    await tx.execute(sql`insert into technicians (id, org_id, branch_id, name, user_id) values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${name}, ${sub})`)
  })
  return { id, sub, token: await h.token('technician', { sub, orgId: SEED.orgId, branchId: SEED.mainBranchId, name }) }
}
async function job(techId: string | null = null) {
  const id = ulid()
  await rows(sql`insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage, assigned_tech_id)
    values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`JC-RACE-${id.slice(-8)}`}, 'C', 'V', 'Oil', 'in_progress', 'repair', ${techId})`)
  return id
}
async function booking(techId: string | null) {
  const id = ulid()
  await rows(sql`insert into appointments (id, org_id, branch_id, scheduled_date, time_label, start_minute, duration_mins, customer_name, vehicle_label, plate, service_label, bay, status, technician_id)
    values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, current_date - 1, '09:00', 540, 60, 'C', 'V', ${`RACE ${id.slice(-6)}`}, 'Oil', ${`Race ${id}`}, 'confirmed', ${techId})`)
  return id
}
const slot = (extra: object) => ({
  customerName: 'C', vehicleLabel: 'Toyota Camry 2021', plate: `RC ${ulid().slice(-6)}`, plateOther: true, serviceLabel: 'Oil Change',
  bay: `Race ${ulid()}`, scheduledDate: '2033-03-02', timeLabel: '9:00 AM', startMinute: 540, durationMins: 60, ...extra,
})

/** Runs `first`, starts `request` once it has its lock, waits until the
 *  request is queued behind it, and only then lets `first` commit. */
async function waitsBehind<T>(techId: string, first: (tx: Tx) => Promise<unknown>, request: () => Promise<T>): Promise<T> {
  let answer!: Promise<T>
  await system(async (tx) => {
    await first(tx)
    let answered = false
    answer = request().finally(() => {
      answered = true
    })
    const key = sql`hashtextextended(${`technician-work:${techId}`}, 0)`
    for (let tries = 0; ; tries += 1) {
      const [waiting] = (await tx.execute(sql`
        select count(*)::int as n from pg_locks
         where locktype = 'advisory' and not granted
           and ((classid::bigint << 32) | objid::bigint) = ${key}`)) as unknown as { n: number }[]
      if (waiting!.n > 0) return
      if (answered || tries > 200) throw new Error(`the request did not wait: ${JSON.stringify(await answer)}`)
      await new Promise((done) => setTimeout(done, 25))
    }
  })
  return answer
}
const removing = (id: string) => async (tx: Tx) => {
  await lockTechnicianForRemoval(tx, id)
  await tx.execute(sql`update technicians set deleted_at = now() where id = ${id}`)
}

beforeAll(async () => {
  h = await startHarness()
  manager = await h.token('manager')
}, 120_000)
afterAll(async () => h?.close())

describe('the removal comes first', () => {
  it('refuses the clock-in, and leaves no shift open', async () => {
    const tech = await technician('Race Clock')
    const answer = await waitsBehind(tech.id, removing(tech.id), () => call('POST', '/time-clock/clock-in', tech.token, {}))
    expect(answer.status, answer.raw).toBe(422)
    expect(await rows(sql`select id from time_clock_entries where technician_id = ${tech.id}`)).toEqual([])
  })

  it('refuses the job timer', async () => {
    const tech = await technician('Race Timer')
    const jobCardId = await job(tech.id)
    expect((await call('POST', '/time-clock/clock-in', tech.token, {})).status).toBe(201)
    const answer = await waitsBehind(tech.id, removing(tech.id), () => call('POST', '/job-timer/start', tech.token, { jobCardId }))
    expect(answer.status, answer.raw).toBe(422)
    expect(await rows(sql`select id from job_time_entries where technician_id = ${tech.id}`)).toEqual([])
  })

  it('refuses the assignment and its offer', async () => {
    const tech = await technician('Race Assign')
    const id = await job()
    const answer = await waitsBehind(tech.id, removing(tech.id), () => call('POST', `/jobs/${id}/assign`, manager, { techId: tech.id }))
    expect(answer.status, answer.raw).toBe(404)
    expect(await rows(sql`select id from job_assignment_offers where technician_id = ${tech.id}`)).toEqual([])
  })

  it('refuses an edit of the job card that names them', async () => {
    const tech = await technician('Race Edit')
    const id = await job()
    const answer = await waitsBehind(tech.id, removing(tech.id), () => call('PATCH', `/jobs/${id}`, manager, { assignedTechId: tech.id }))
    expect(answer.status, answer.raw).toBe(400)
  })

  it('refuses a booking, a changed booking and a series, in both languages', async () => {
    const requests = [
      (technicianId: string) => call('POST', '/appointments', manager, slot({ technicianId })),
      async (technicianId: string) => call('PATCH', `/appointments/${await booking(null)}`, manager, { technicianId }),
      (technicianId: string) => call('POST', '/appointment-series', manager, slot({ technicianId, endDate: '2033-03-16', frequency: 'weekly' })),
    ]
    for (const [index, request] of requests.entries()) {
      const tech = await technician(`Race Booking ${index}`)
      const answer = await waitsBehind(tech.id, removing(tech.id), () => request(tech.id))
      expect(answer.status, answer.raw).toBe(422)
      expect(answer.body.error).toMatchObject({ field: 'technicianId', messages: { ar: expect.stringMatching(/الفني/) } })
      expect(await rows(sql`select id from appointments where technician_id = ${tech.id}`)).toEqual([])
    }
  })
})

describe('the work comes first', () => {
  it('refuses the removal', async () => {
    const tech = await technician('Race Kept')
    const answer = await waitsBehind(
      tech.id,
      async (tx) => {
        expect(await holdTechnician(tx, tech.id)).toBe(true)
        await tx.execute(sql`insert into time_clock_entries (id, org_id, branch_id, technician_id, technician_name, user_id, work_date, clock_in_at)
          values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${tech.id}, 'Race Kept', ${tech.sub}, current_date, now())`)
      },
      () => call('DELETE', `/technicians/${tech.id}`, manager),
    )
    expect(answer.status, answer.raw).toBe(409)
    expect(answer.body.error.messages.en).toContain('shifts not clocked out: 1')
  })
})

describe('an old booking of someone who has left', () => {
  it('opens a job card that waits for a technician, and can still be edited', async () => {
    const tech = await technician('Race Left')
    const id = await booking(tech.id)
    expect((await call('DELETE', `/technicians/${tech.id}`, manager)).status).toBe(204)
    const edited = await call('PATCH', `/appointments/${id}`, manager, { technicianId: tech.id, notes: 'Late' })
    expect(edited.status, edited.raw).toBe(200)
    const opened = await call('POST', `/appointments/${id}/job-card`, manager, { service: 'maintenance' })
    expect(opened.status, opened.raw).toBe(201)
    expect(await rows(sql`select assigned_tech_id from job_cards where appointment_id = ${id}`)).toEqual([{ assigned_tech_id: null }])
  })
})
