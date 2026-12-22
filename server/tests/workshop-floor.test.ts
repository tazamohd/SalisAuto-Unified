/** CC-10 — blocked work, the reception queue and the waiting-room board, on
 *  the real database.
 *
 *  The two promises the task turns on are tested at the HTTP surface the
 *  screens use, and then again underneath it:
 *
 *  - **A display link can be revoked**, and a revoked link answers exactly
 *    what an unknown one does (404) on the very next request.
 *  - **The board carries no personal data.** Every customer name, phone,
 *    plate and vehicle label in the branch is looked up and none may appear
 *    anywhere in the response body; the response's keys are pinned; and the
 *    strict contract schema the route parses through is shown to refuse a
 *    name.
 *
 *  The board's principal is also attacked directly in SQL: it may read job
 *  cards in its branch and may write none, which is a policy, not a habit of
 *  the route.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { waitingRoomBoard } from '@salis/contract'
import type { DbHandle } from '../src/db/client'
import { applyTenantContext, type Tx as TenantTx } from '../src/db/tenant'
import { boardPrincipal } from '../src/modules/public-waiting-room/public-waiting-room.service'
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

async function rows<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

const tokens: Record<string, string> = {}
let managerId = ''

async function userIdOf(role: string): Promise<string> {
  const [row] = await asOrg(SEED.orgId, (tx) =>
    rows<{ id: string }>(tx, sql`select id from users where role = ${role} and org_id = ${SEED.orgId} order by id limit 1`),
  )
  if (!row) throw new Error(`seed carries no ${role}`)
  return row.id
}

function call(method: 'GET' | 'POST', url: string, bearer?: string, payload?: object) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
      ...(payload ? { 'content-type': 'application/json' } : {}),
    },
    ...(payload ? { payload } : {}),
  })
}

async function insertJob(input: { stage: string; branchId?: string; customerName?: string; vehicleLabel?: string }) {
  const id = ulid()
  const code = `CC10${id.slice(-6)}`
  await asOrg(SEED.orgId, (tx) =>
    tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
      values (${id}, ${SEED.orgId}, ${input.branchId ?? SEED.mainBranchId}, ${code},
              ${input.customerName ?? 'Floor Fixture'}, ${input.vehicleLabel ?? 'Nissan Patrol 2021'},
              'repair', 'in_progress', ${input.stage})
    `),
  )
  return { id, code }
}

async function insertTodayAppointment(input: { plate: string; customerName: string; status?: string }) {
  const id = ulid()
  await asOrg(SEED.orgId, (tx) =>
    tx.execute(sql`
      insert into appointments (id, org_id, branch_id, scheduled_date, time_label, start_minute, duration_mins,
                                customer_name, vehicle_label, plate, service_label, bay, status)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, (now() at time zone 'Asia/Riyadh')::date, '10:30', 630, 60,
              ${input.customerName}, 'Hyundai Tucson 2023', ${input.plate}, 'Oil change', 'Bay 2', ${input.status ?? 'confirmed'})
    `),
  )
  return id
}

beforeAll(async () => {
  harness = await startHarness()
  managerId = await userIdOf('manager')
  tokens.manager = await harness.token('manager', { sub: managerId, name: 'Branch Manager' })
  tokens.frontdesk = await harness.token('frontdesk', { sub: await userIdOf('frontdesk') })
  tokens.technician = await harness.token('technician', { sub: SEED.techUserId })
  tokens.customer = await harness.token('customer', { sub: await userIdOf('customer') })
  tokens.foreignOwner = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
}, 180_000)

afterAll(async () => {
  await harness?.close()
})

/* ─────────────────────────────────────────────────────────── blocked work */

describe('blocked work', () => {
  it('lists a recorded parts hold with its owner and age, and drops it once released', async () => {
    const job = await insertJob({ stage: 'repair' })
    const held = await call('POST', `/jobs/${job.id}/holds`, tokens.manager, { reason: 'parts', note: 'brake pads on PO' })
    expect(held.statusCode, held.body).toBe(201)
    const holdId = held.json().id as string

    const list = await call('GET', '/workshop/blocked-work', tokens.manager)
    expect(list.statusCode, list.body).toBe(200)
    const row = list.json().rows.find((r: { holdId: string | null }) => r.holdId === holdId)
    expect(row).toMatchObject({
      source: 'hold',
      jobCardId: job.id,
      jobCode: job.code,
      stage: 'repair',
      reason: 'parts',
      note: 'brake pads on PO',
      ownerUserId: managerId,
      ownerName: 'Branch Manager',
    })
    expect(row.ageMinutes).toBeGreaterThanOrEqual(0)

    const twice = await call('POST', `/jobs/${job.id}/holds`, tokens.manager, { reason: 'parts' })
    expect(twice.statusCode).toBe(409)

    const released = await call('POST', `/job-holds/${holdId}/release`, tokens.manager, { note: 'arrived' })
    expect(released.statusCode, released.body).toBe(200)
    const after = await call('GET', '/workshop/blocked-work', tokens.manager)
    expect(after.json().rows.some((r: { holdId: string | null }) => r.holdId === holdId)).toBe(false)

    const again = await call('POST', `/job-holds/${holdId}/release`, tokens.manager, {})
    expect(again.statusCode).toBe(409)
  })

  it('derives a waiting-on-approval row from a job whose estimate is sent', async () => {
    const list = await call('GET', '/workshop/blocked-work', tokens.manager)
    const [sent] = await asOrg(SEED.orgId, (tx) =>
      rows<{ estimate_id: string; job_code: string }>(
        tx,
        sql`select e.id as estimate_id, j.code as job_code from estimates e join job_cards j on j.id = e.job_card_id
            where e.status = 'sent' and j.stage in ('checkin','inspection','estimate','repair','qc','delivery') limit 1`,
      ),
    )
    expect(sent, 'the seed carries a sent estimate on a live job').toBeDefined()
    const row = list.json().rows.find((r: { estimateId: string | null }) => r.estimateId === sent!.estimate_id)
    expect(row).toMatchObject({ source: 'estimate', holdId: null, reason: 'approval', jobCode: sent!.job_code })
  })

  it('refuses a hold on a job that has left the floor', async () => {
    const job = await insertJob({ stage: 'closed' })
    const response = await call('POST', `/jobs/${job.id}/holds`, tokens.manager, { reason: 'approval' })
    expect(response.statusCode).toBe(422)
  })

  it('is a staff surface: a customer is refused, a technician sees only their own jobs', async () => {
    const job = await insertJob({ stage: 'qc' })
    const held = await call('POST', `/jobs/${job.id}/holds`, tokens.manager, { reason: 'approval', note: 'insurer' })
    expect(held.statusCode).toBe(201)

    const customer = await call('GET', '/workshop/blocked-work', tokens.customer)
    expect(customer.statusCode).toBe(403)

    const technician = await call('GET', '/workshop/blocked-work', tokens.technician)
    expect(technician.statusCode, technician.body).toBe(200)
    expect(technician.json().rows.some((r: { jobCardId: string }) => r.jobCardId === job.id)).toBe(false)
  })

  it('answers 404 for another tenant’s job, never 403', async () => {
    const job = await insertJob({ stage: 'repair' })
    const response = await call('POST', `/jobs/${job.id}/holds`, tokens.foreignOwner, { reason: 'parts' })
    expect(response.statusCode).toBe(404)
  })

  it('keeps another tenant out of a placed hold: not listed, and a release is 404 that changes nothing (API-003)', async () => {
    const job = await insertJob({ stage: 'repair' })
    const held = await call('POST', `/jobs/${job.id}/holds`, tokens.manager, { reason: 'parts', note: 'not theirs' })
    expect(held.statusCode, held.body).toBe(201)
    const holdId = held.json().id as string

    const theirs = await call('GET', '/workshop/blocked-work', tokens.foreignOwner)
    expect(theirs.statusCode, theirs.body).toBe(200)
    expect((theirs.json().rows as Array<{ holdId: string | null }>).some((r) => r.holdId === holdId)).toBe(false)

    const released = await call('POST', `/job-holds/${holdId}/release`, tokens.foreignOwner, { note: 'probe' })
    expect(released.statusCode).toBe(404)

    // The probe changed nothing: the owning tenant still sees the hold open.
    const ours = await call('GET', '/workshop/blocked-work', tokens.manager)
    expect((ours.json().rows as Array<{ holdId: string | null }>).some((r) => r.holdId === holdId)).toBe(true)
  })
})

/* ────────────────────────────────────────────────────────── reception queue */

describe('reception queue', () => {
  it('numbers walk-ins in arrival order and keeps the waiting order', async () => {
    const first = await call('POST', '/reception/queue', tokens.frontdesk, { customerName: 'Walk-in One', plate: 'ABC 1111' })
    const second = await call('POST', '/reception/queue', tokens.frontdesk, { customerName: 'Walk-in Two' })
    expect(first.statusCode, first.body).toBe(201)
    expect(second.statusCode).toBe(201)
    expect(second.json().ticketNumber).toBe(first.json().ticketNumber + 1)
    expect(first.json()).toMatchObject({ source: 'walk_in', status: 'waiting', appointmentId: null })

    const queue = await call('GET', '/reception/queue', tokens.frontdesk)
    expect(queue.statusCode, queue.body).toBe(200)
    const entries = queue.json().entries as Array<{ id: string; position: number | null }>
    const a = entries.find((e) => e.id === first.json().id)!
    const b = entries.find((e) => e.id === second.json().id)!
    expect(b.position).toBe((a.position ?? 0) + 1)
  })

  it('never hands two counters the same ticket', async () => {
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        call('POST', '/reception/queue', tokens.frontdesk, { customerName: `Concurrent ${i}` }),
      ),
    )
    for (const result of results) expect(result.statusCode, result.body).toBe(201)
    const numbers = results.map((r) => r.json().ticketNumber as number)
    expect(new Set(numbers).size).toBe(numbers.length)
  })

  it('takes an arrival from its appointment, once, and stops expecting it', async () => {
    const appointmentId = await insertTodayAppointment({ plate: 'KSA 4321', customerName: 'Booked Customer' })
    const before = await call('GET', '/reception/queue', tokens.frontdesk)
    expect(before.json().expected.some((e: { appointmentId: string }) => e.appointmentId === appointmentId)).toBe(true)

    const arrived = await call('POST', `/appointments/${appointmentId}/arrive`, tokens.frontdesk)
    expect(arrived.statusCode, arrived.body).toBe(201)
    expect(arrived.json()).toMatchObject({
      source: 'appointment',
      appointmentId,
      appointmentTime: '10:30',
      customerName: 'Booked Customer',
      plate: 'KSA 4321',
      reason: 'Oil change',
    })

    const twice = await call('POST', `/appointments/${appointmentId}/arrive`, tokens.frontdesk)
    expect(twice.statusCode).toBe(409)

    const after = await call('GET', '/reception/queue', tokens.frontdesk)
    expect(after.json().expected.some((e: { appointmentId: string }) => e.appointmentId === appointmentId)).toBe(false)
  })

  it('refuses an arrival for a cancelled booking', async () => {
    const appointmentId = await insertTodayAppointment({ plate: 'KSA 0001', customerName: 'Cancelled', status: 'cancelled' })
    const response = await call('POST', `/appointments/${appointmentId}/arrive`, tokens.frontdesk)
    expect(response.statusCode).toBe(422)
  })

  it('moves a ticket waiting → called → served, links the job card, and refuses to reopen it', async () => {
    const job = await insertJob({ stage: 'checkin' })
    const entry = (await call('POST', '/reception/queue', tokens.frontdesk, { customerName: 'To Serve' })).json()
    const called = await call('POST', `/reception/queue/${entry.id}/transition`, tokens.frontdesk, { to: 'called' })
    expect(called.statusCode, called.body).toBe(200)
    expect(called.json().calledAt).not.toBeNull()
    const served = await call('POST', `/reception/queue/${entry.id}/transition`, tokens.frontdesk, {
      to: 'served',
      jobCardId: job.id,
    })
    expect(served.statusCode, served.body).toBe(200)
    expect(served.json()).toMatchObject({ status: 'served', jobCardId: job.id })
    const reopened = await call('POST', `/reception/queue/${entry.id}/transition`, tokens.frontdesk, { to: 'waiting' })
    expect(reopened.statusCode).toBe(422)
  })

  it('is closed to a technician at the database, not only at the route', async () => {
    const response = await call('GET', '/reception/queue', tokens.technician)
    expect(response.statusCode).toBe(200)
    expect(response.json().entries).toEqual([])
  })

  it('keeps another tenant out: their queue omits the ticket and a move on it is 404, never 403 (API-002)', async () => {
    const entry = (await call('POST', '/reception/queue', tokens.frontdesk, { customerName: 'Not Theirs' })).json()

    const theirs = await call('GET', '/reception/queue', tokens.foreignOwner)
    expect(theirs.statusCode, theirs.body).toBe(200)
    expect((theirs.json().entries as Array<{ id: string }>).map((e) => e.id)).not.toContain(entry.id)

    const moved = await call('POST', `/reception/queue/${entry.id}/transition`, tokens.foreignOwner, { to: 'called' })
    expect(moved.statusCode).toBe(404)

    // And the probe changed nothing: the owning tenant still sees it waiting.
    const ours = (await call('GET', '/reception/queue', tokens.frontdesk)).json().entries as Array<{ id: string; status: string }>
    expect(ours.find((e) => e.id === entry.id)?.status).toBe('waiting')
  })
})

/* ─────────────────────────────────────────────────────── waiting-room board */

describe('waiting-room display', () => {
  async function mint(label = 'Lobby screen') {
    const response = await call('POST', '/waiting-room/displays', tokens.manager, { label })
    expect(response.statusCode, response.body).toBe(201)
    return response.json() as { display: { id: string }; token: string }
  }

  it('serves the board by token without a session', async () => {
    const job = await insertJob({ stage: 'inspection' })
    const { token } = await mint()
    const board = await call('GET', `/public/waiting-room/${token}`)
    expect(board.statusCode, board.body).toBe(200)
    expect(board.headers['cache-control']).toBe('no-store')
    expect(board.json().label).toBe('Lobby screen')
    expect(board.json().jobs).toContainEqual({ code: job.code, stage: 'inspection' })
  })

  it('stores only the hash of the token', async () => {
    const { display, token } = await mint()
    const [row] = await asOrg(SEED.orgId, (tx) =>
      rows<{ token_hash: string }>(tx, sql`select token_hash from waiting_room_displays where id = ${display.id}`),
    )
    expect(row!.token_hash).toMatch(/^[0-9a-f]{64}$/)
    expect(row!.token_hash).not.toContain(token)
  })

  it('can be revoked, and a revoked link answers exactly what an unknown one does', async () => {
    const { display, token } = await mint('Revocable')
    expect((await call('GET', `/public/waiting-room/${token}`)).statusCode).toBe(200)

    const revoked = await call('POST', `/waiting-room/displays/${display.id}/revoke`, tokens.manager, {
      reason: 'screen moved to the staff room',
    })
    expect(revoked.statusCode, revoked.body).toBe(200)
    expect(revoked.json().revokedAt).not.toBeNull()

    const afterRevoke = await call('GET', `/public/waiting-room/${token}`)
    const unknown = await call('GET', `/public/waiting-room/${'x'.repeat(43)}`)
    expect(afterRevoke.statusCode).toBe(404)
    expect(unknown.statusCode).toBe(404)
    expect(afterRevoke.json().error.code).toBe(unknown.json().error.code)
    expect(afterRevoke.json().error.message).toBe(unknown.json().error.message)

    const twice = await call('POST', `/waiting-room/displays/${display.id}/revoke`, tokens.manager, { reason: 'again' })
    expect(twice.statusCode).toBe(409)
  })

  it('cannot be revoked from another tenant (404, not 403)', async () => {
    const { display, token } = await mint('Not yours')
    const response = await call('POST', `/waiting-room/displays/${display.id}/revoke`, tokens.foreignOwner, { reason: 'probe' })
    expect(response.statusCode).toBe(404)
    expect((await call('GET', `/public/waiting-room/${token}`)).statusCode).toBe(200)
  })

  it('shows no personal data — no name, phone, plate or vehicle on the board', async () => {
    await insertJob({ stage: 'repair', customerName: 'Sentinel Customer Name', vehicleLabel: 'Sentinel Vehicle Label' })
    const walkIn = await call('POST', '/reception/queue', tokens.frontdesk, {
      customerName: 'Sentinel Walk-in Person',
      phone: '+966 55 000 7777',
      plate: 'SNT 7777',
      vehicleLabel: 'Sentinel Walk-in Vehicle',
    })
    expect(walkIn.statusCode).toBe(201)
    await insertTodayAppointment({ plate: 'SNT 8888', customerName: 'Sentinel Booked Person' })

    const { token } = await mint('PDPL board')
    const response = await call('GET', `/public/waiting-room/${token}`)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.body

    /* Every personal value in the branch, from the tables the board reads and
     * the ones beside them. None may appear anywhere in the body. */
    const personal = await asOrg(SEED.orgId, (tx) =>
      rows<{ value: string }>(
        tx,
        sql`select customer_name as value from job_cards where branch_id = ${SEED.mainBranchId}
            union select vehicle_label from job_cards where branch_id = ${SEED.mainBranchId}
            union select customer_name from reception_queue_entries where branch_id = ${SEED.mainBranchId}
            union select phone from reception_queue_entries where branch_id = ${SEED.mainBranchId} and phone is not null
            union select plate from reception_queue_entries where branch_id = ${SEED.mainBranchId} and plate is not null
            union select vehicle_label from reception_queue_entries where branch_id = ${SEED.mainBranchId} and vehicle_label is not null
            union select customer_name from appointments where branch_id = ${SEED.mainBranchId}
            union select plate from appointments where branch_id = ${SEED.mainBranchId}`,
      ),
    )
    expect(personal.length).toBeGreaterThan(5)
    const leaked = personal.map((row) => row.value).filter((value) => value && body.includes(value))
    expect(leaked).toEqual([])

    const json = response.json()
    expect(Object.keys(json).sort()).toEqual(['generatedAt', 'jobs', 'label', 'tickets'])
    for (const job of json.jobs) expect(Object.keys(job).sort()).toEqual(['code', 'stage'])
    for (const ticket of json.tickets) expect(Object.keys(ticket).sort()).toEqual(['status', 'ticketNumber'])
    expect(json.tickets).toContainEqual({ ticketNumber: walkIn.json().ticketNumber, status: 'waiting' })
  })

  it('refuses, by contract, a board that carries a name', () => {
    const leaky = {
      label: 'Lobby',
      generatedAt: new Date().toISOString(),
      jobs: [{ code: 'A1', stage: 'repair', customerName: 'Somebody' }],
      tickets: [],
    }
    expect(waitingRoomBoard.safeParse(leaky).success).toBe(false)
    expect(waitingRoomBoard.safeParse({ ...leaky, jobs: [], plate: 'ABC 1234' }).success).toBe(false)
  })

  it('shows only its own branch', async () => {
    const elsewhere = await insertJob({ stage: 'repair', branchId: SEED.secondBranchId })
    const { token } = await mint('Main lobby')
    const board = await call('GET', `/public/waiting-room/${token}`)
    expect(board.json().jobs.some((j: { code: string }) => j.code === elsewhere.code)).toBe(false)
  })

  it('runs under a principal that may read job cards and may write none', async () => {
    const job = await insertJob({ stage: 'repair' })
    const asBoard = <T>(fn: (tx: Tx) => Promise<T>) =>
      harness.handle.db.transaction(async (tx) => {
        await applyTenantContext(tx as unknown as TenantTx, boardPrincipal(SEED.orgId, SEED.mainBranchId))
        return fn(tx)
      })

    const visible = await asBoard((tx) => rows<{ id: string }>(tx, sql`select id from job_cards where id = ${job.id}`))
    expect(visible).toHaveLength(1)

    await expect(
      asBoard((tx) => tx.execute(sql`update job_cards set stage = 'qc' where id = ${job.id}`)),
    ).rejects.toThrow()
    const deleted = await asBoard((tx) =>
      rows<{ id: string }>(tx, sql`delete from job_cards where id = ${job.id} returning id`),
    )
    expect(deleted).toHaveLength(0)
    const customers = await asBoard((tx) => rows<{ id: string }>(tx, sql`select id from customers limit 1`))
    expect(customers).toHaveLength(0)
  })
})
