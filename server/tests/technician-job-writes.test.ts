/** What a technician may write on a job card they hold.
 *
 *  `jobcards:e` is how a technician moves their work along — the transition
 *  route, the timer, the work lines, the answer to an offer. It is not the
 *  desk's edit: who the card is for, what the customer was promised and who
 *  does the work are not theirs to change. No technician screen sends the
 *  general `PATCH /jobs/:id`, so for a caller who sees only their own work it
 *  accepts no field at all, on the single and the bulk path alike, and
 *  `/assign` refuses them. A card they cannot see is still 404. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { DbHandle } from '../src/db/client'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let ownTech: string
let colleague: string
let technician: string
let manager: string

type Tx = Parameters<Parameters<DbHandle['db']['transaction']>[0]>[0]

async function asOrg<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}

function call(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown) {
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

async function insertJob(techId: string | null, stage = 'repair'): Promise<string> {
  const id = ulid()
  await asOrg((tx) =>
    tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage, assigned_tech_id)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`TJW-${id.slice(-8)}`}, 'Held Card', 'Toyota Camry', 'general',
              ${stage === 'checkin' ? 'pending' : 'in_progress'}, ${stage}, ${techId})
    `),
  )
  return id
}

async function stored(id: string) {
  const rows = (await asOrg((tx) =>
    tx.execute(sql`
      select customer_name, complaint, priority, promised_at, assigned_tech_id, stage from job_cards where id = ${id}
    `),
  )) as unknown as Array<Record<string, unknown>>
  return rows[0]!
}

const tomorrow = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()

function expectLocalizedRefusal(response: { statusCode: number; body: string; json: () => unknown }) {
  expect(response.statusCode, response.body).toBe(403)
  const { error } = response.json() as { error: { messages?: { en?: string; ar?: string } } }
  expect(error.messages?.en).toBeTruthy()
  expect(error.messages?.ar).toMatch(/[\u0600-\u06FF]/)
}

beforeAll(async () => {
  harness = await startHarness()
  const rows = (await asOrg((tx) =>
    tx.execute(sql`
      select id from technicians
      where org_id = ${SEED.orgId} and user_id = ${SEED.techUserId} and deleted_at is null limit 1
    `),
  )) as unknown as Array<{ id: string }>
  ownTech = rows[0]!.id
  colleague = ulid()
  await asOrg((tx) =>
    tx.execute(sql`
      insert into technicians (id, org_id, branch_id, name)
      values (${colleague}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Held Card Colleague')
    `),
  )
  technician = await harness.token('technician', { sub: SEED.techUserId })
  manager = await harness.token('manager')
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('PATCH /jobs/:id · a technician on their own card', () => {
  const refused: ReadonlyArray<[string, () => Record<string, unknown>]> = [
    ['the promised time', () => ({ promisedAt: tomorrow() })],
    ['withdrawing the promised time', () => ({ promisedAt: null })],
    ['the customer', () => ({ customerName: 'Somebody Else' })],
    ['the technician', () => ({ assignedTechId: colleague })],
    ['the priority', () => ({ priority: 'urgent' })],
    ['the complaint', () => ({ complaint: 'Rewritten by the technician' })],
    ['the vehicle label', () => ({ vehicleLabel: 'Another car' })],
  ]

  it.each(refused)('refuses %s and leaves the card as it was', async (_name, body) => {
    const id = await insertJob(ownTech)
    const before = await stored(id)
    expectLocalizedRefusal(await call('PATCH', `/jobs/${id}`, technician, body()))
    expect(await stored(id)).toEqual(before)
  })

  it('refuses the same fields on the bulk path', async () => {
    const id = await insertJob(ownTech)
    const before = await stored(id)
    const response = await call('POST', '/jobs/bulk-update', technician, {
      ids: [id],
      patch: { assignedTechId: colleague },
    })
    expectLocalizedRefusal(response)
    expect(await stored(id)).toEqual(before)
  })

  it('answers 404, not 403, for a card held by a colleague', async () => {
    const id = await insertJob(colleague)
    expect((await call('PATCH', `/jobs/${id}`, technician, { priority: 'urgent' })).statusCode).toBe(404)
  })

  it('leaves the desk’s edit alone', async () => {
    const id = await insertJob(ownTech)
    const response = await call('PATCH', `/jobs/${id}`, manager, { promisedAt: tomorrow(), assignedTechId: colleague })
    expect(response.statusCode, response.body).toBe(200)
    expect((await stored(id)).assigned_tech_id).toBe(colleague)
  })
})

describe('POST /jobs/:id/assign · a technician', () => {
  it('may not hand a card they hold to a colleague', async () => {
    const id = await insertJob(ownTech)
    expectLocalizedRefusal(await call('POST', `/jobs/${id}/assign`, technician, { techId: colleague }))
    expect((await stored(id)).assigned_tech_id).toBe(ownTech)
  })

  it('may not reassign it to themselves either', async () => {
    const id = await insertJob(ownTech)
    expectLocalizedRefusal(await call('POST', `/jobs/${id}/assign`, technician, { techId: ownTech }))
  })

  it('still gets 404 for a card they cannot see', async () => {
    const id = await insertJob(colleague)
    expect((await call('POST', `/jobs/${id}/assign`, technician, { techId: ownTech })).statusCode).toBe(404)
  })

  it('is told by the assignment advice that it may not assign', async () => {
    const id = await insertJob(ownTech)
    const read = async (bearer: string) =>
      (await call('GET', `/jobs/${id}/expected-duration`, bearer)).json() as { mayAssign: boolean }
    expect((await read(technician)).mayAssign).toBe(false)
    expect((await read(manager)).mayAssign).toBe(true)
  })
})

describe('the technician’s own workflow still works', () => {
  it('accepts an offered job', async () => {
    const id = await insertJob(null)
    expect((await call('POST', `/jobs/${id}/assign`, manager, { techId: ownTech })).statusCode).toBe(200)
    const response = await call('POST', `/jobs/${id}/assignment/respond`, technician, { action: 'accept' })
    expect(response.statusCode, response.body).toBe(200)
    expect((await stored(id)).assigned_tech_id).toBe(ownTech)
  })

  it('declines an offered job, which returns it to the pool', async () => {
    const id = await insertJob(null)
    expect((await call('POST', `/jobs/${id}/assign`, manager, { techId: ownTech })).statusCode).toBe(200)
    const response = await call('POST', `/jobs/${id}/assignment/respond`, technician, {
      action: 'reject',
      reason: 'No lift free today',
    })
    expect(response.statusCode, response.body).toBe(200)
    expect((await stored(id)).assigned_tech_id).toBeNull()
  })

  it('may not promise the customer a time through the check-in either', async () => {
    const id = await insertJob(ownTech, 'checkin')
    expectLocalizedRefusal(
      await call('POST', `/jobs/${id}/transition`, technician, {
        to: 'inspection',
        intake: { promisedAt: tomorrow() },
      }),
    )
    const after = await stored(id)
    expect(after.stage).toBe('checkin')
    expect(after.promised_at).toBeNull()
  })
})
