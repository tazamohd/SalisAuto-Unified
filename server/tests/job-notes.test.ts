/** Notes on a job card (BOARD-007, drizzle 0195).
 *
 *    - anyone who may edit the card may add one, at any stage; every member of
 *      staff who may read the card reads them, newest first, with the author.
 *    - a customer holds `jobcards:v` on their own card and still reads none:
 *      refused by the route, and shown no row by the database beneath it.
 *    - another organization's card, and a technician's colleague's, is 404.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { DataScope, RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { withTenant, type Principal } from '../src/db/tenant'
import { auditLog, estimateLines, estimates, jobCardNotes, jobCards, jobLineProgress } from '../src/db/schema'
import { insertUser, principalId, startHarness, SEED, type Harness } from './harness'

let harness: Harness
const TECHNICIAN = ulid()

beforeAll(async () => {
  harness = await startHarness()
  await withAuthPlane(harness.handle.db, async (tx) => {
    for (const role of ['owner', 'manager', 'technician'] as const) {
      await insertUser(tx, { id: principalId(role), role, name: `Named ${role}` })
    }
    await tx.execute(sql`
      insert into technicians (id, org_id, branch_id, name, user_id)
      values (${TECHNICIAN}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Named technician', ${principalId('technician')})`)
  })
}, 120_000)
afterAll(async () => {
  await harness?.close()
})

type Json = Record<string, any>

async function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
  const response = await harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  let parsed: Json = {}
  try {
    parsed = response.json()
  } catch {
    parsed = {}
  }
  return { status: response.statusCode, body: parsed, text: response.body }
}

async function freshJob(over: Partial<typeof jobCards.$inferInsert> = {}): Promise<string> {
  const id = ulid()
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.insert(jobCards).values({
      id,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      code: `JN-${id.slice(-8)}`,
      customerName: 'Nasser Al-Qahtani',
      vehicleLabel: 'Toyota Camry 2022',
      service: 'repair',
      status: 'received',
      ...over,
    }),
  )
  return id
}

const add = (jobId: string, bearer: string, body: unknown) => call('POST', `/jobs/${jobId}/notes`, bearer, { body })
const read = (jobId: string, bearer: string) => call('GET', `/jobs/${jobId}/notes`, bearer)

/** What the database itself lets a principal do, with no route in front. */
const as = (scope: DataScope, role: RoleId, over: Partial<Principal> = {}): Principal =>
  ({ userId: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, role, scope, ...over }) as Principal
const rowsSeenBy = (principal: Principal, jobId: string) =>
  withTenant(harness.handle.db, principal, (tx) =>
    tx.select({ id: jobCardNotes.id }).from(jobCardNotes).where(eq(jobCardNotes.jobCardId, jobId)),
  )

describe('writing a note', () => {
  it('adds it at any stage, newest first, with its author and time', async () => {
    const [owner, manager] = [await harness.token('owner'), await harness.token('manager')]
    const jobId = await freshJob({ stage: 'closed', status: 'delivered' })
    expect((await read(jobId, owner)).body).toEqual({ jobCardId: jobId, total: 0, rows: [] })

    expect((await add(jobId, owner, '  Customer rang about the noise.\nCall back after 5.  ')).status).toBe(201)
    const second = await add(jobId, manager, 'تم الاتصال')
    expect(second.status, second.text).toBe(201)
    expect(second.body.total).toBe(2)
    expect(second.body.rows.map((row: Json) => row.body)).toEqual([
      'تم الاتصال',
      'Customer rang about the noise.\nCall back after 5.',
    ])

    expect(second.body.rows.map((row: Json) => row.authorName)).toEqual(['Named manager', 'Named owner'])
    for (const row of second.body.rows) {
      expect(Math.abs(Date.parse(row.createdAt) - Date.now())).toBeLessThan(60_000)
    }
    expect((await read(jobId, manager)).body).toEqual(second.body)
  })

  it('records in the trail that a note was added, not what it said', async () => {
    const owner = await harness.token('owner')
    const jobId = await freshJob()
    const { body } = await add(jobId, owner, 'Left front caliper seized')
    const trail = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(auditLog).where(eq(auditLog.entityId, body.rows[0].id)),
    )
    expect(trail).toHaveLength(1)
    expect(trail[0]).toMatchObject({ entity: 'job_card_note', action: 'create', after: { jobCardId: jobId } })
    expect(JSON.stringify(trail)).not.toContain('caliper')
  })

  it('refuses an empty note, one that is too long, and a field it does not know', async () => {
    const owner = await harness.token('owner')
    const jobId = await freshJob()
    for (const body of ['', '   \n ', 'x'.repeat(2001), 7, undefined]) {
      expect((await add(jobId, owner, body)).status, String(body).slice(0, 5)).toBe(400)
    }
    expect((await call('POST', `/jobs/${jobId}/notes`, owner, { body: 'ok', authorId: ulid() })).status).toBe(400)
    expect((await add(jobId, owner, 'x'.repeat(2000))).status).toBe(201)
    expect((await read(jobId, owner)).body.total).toBe(1)
  })

  it('cannot be changed or removed', async () => {
    const owner = await harness.token('owner')
    const jobId = await freshJob()
    const { body } = await add(jobId, owner, 'As written')
    for (const method of ['PATCH', 'DELETE'] as const) {
      const refused = await call(method, `/jobs/${jobId}/notes/${body.rows[0].id}`, owner, method === 'PATCH' ? { body: 'Other' } : undefined)
      expect(refused.status).toBe(404)
    }
    expect((await read(jobId, owner)).body.rows[0].body).toBe('As written')
  })

  it('returns the newest hundred and says how many there are', async () => {
    const owner = await harness.token('owner')
    const jobId = await freshJob()
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`
        insert into job_card_notes (id, org_id, branch_id, job_card_id, author_id, body, created_at)
        select lpad(n::text, 6, '0') || ${jobId.slice(6)}, ${SEED.orgId}, ${SEED.mainBranchId}, ${jobId}, ${ulid()},
               'note ' || n, now() - interval '1 day' + n * interval '1 second'
          from generate_series(1, 101) n`),
    )
    const { body } = await read(jobId, owner)
    expect(body.total).toBe(101)
    expect(body.rows).toHaveLength(100)
    expect(body.rows[0]).toMatchObject({ body: 'note 101', authorName: null })
    expect(body.rows.at(-1).body).toBe('note 2')
  })
})

describe('who may read and write', () => {
  it('lets staff who may only view the card read, and refuses them the writing', async () => {
    const owner = await harness.token('owner')
    const jobId = await freshJob()
    await add(jobId, owner, 'Waiting for parts')
    for (const role of ['frontdesk', 'qc', 'parts'] as const) {
      const bearer = await harness.token(role)
      expect((await read(jobId, bearer)).body.total, role).toBe(1)
      expect((await add(jobId, bearer, 'No')).status, role).toBe(403)
    }
    expect((await read(jobId, await harness.token('hr'))).status).toBe(403)
  })

  it('shows a customer none, in the route and in the database', async () => {
    const owner = await harness.token('owner')
    /* Their own car, so the card itself is theirs to read. */
    const customerId = ulid()
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`
        insert into customers (id, org_id, branch_id, name, phone)
        values (${customerId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Nasser Al-Qahtani', '+966500000194')`),
    )
    const jobId = await freshJob({ customerId })
    await add(jobId, owner, 'Customer disputes the bill')
    const customer = await harness.token('customer', { customerId })
    expect((await call('GET', `/jobs/${jobId}`, customer)).status).toBe(200)
    expect((await read(jobId, customer)).status).toBe(403)
    expect((await add(jobId, customer, 'Hello')).status).toBe(403)

    expect(await rowsSeenBy(as('org', 'owner'), jobId)).toHaveLength(1)
    expect(await rowsSeenBy(as('self', 'customer', { customerId }), jobId)).toHaveLength(0)
    expect(await rowsSeenBy(as('external', 'supplier'), jobId)).toHaveLength(0)
  })

  it('answers 404 for another organization’s card, both ways', async () => {
    const owner = await harness.token('owner')
    const foreign = await freshJob({ orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await read(foreign, owner)).status).toBe(404)
    expect((await add(foreign, owner, 'Mine?')).status).toBe(404)
    expect((await read(ulid(), owner)).status).toBe(404)

    const mine = await freshJob()
    await add(mine, owner, 'Ours')
    expect(await rowsSeenBy(as('org', 'owner', { orgId: SEED.otherOrgId }), mine)).toHaveLength(0)
    /* A row that names this organization's card under another organization is
     * refused by the database, whoever sends it. */
    await expect(
      withTenant(harness.handle.db, as('org', 'owner', { orgId: SEED.otherOrgId }), (tx) =>
        tx.insert(jobCardNotes).values({ id: ulid(), orgId: SEED.otherOrgId, jobCardId: mine, authorId: ulid(), body: 'x' }),
      ),
    ).rejects.toThrow()
  })

  it('gives a technician their own cards only', async () => {
    const bearer = await harness.token('technician')
    const own = await freshJob({ assignedTechId: TECHNICIAN })
    const other = await freshJob()
    const added = await add(own, bearer, 'Pads worn to 2 mm')
    expect(added.status, added.text).toBe(201)
    expect(added.body.rows[0].authorName).toBe('Named technician')
    await add(own, await harness.token('owner'), 'Order the discs')
    /* A colleague's name is readable in the technician's narrower scope too. */
    expect((await read(own, bearer)).body.rows[0].authorName).toBe('Named owner')
    expect((await read(other, bearer)).status).toBe(404)
    expect((await add(other, bearer, 'Not mine')).status).toBe(404)
  })
})

describe('a note left on a work line', () => {
  it('names the technician, not only their account id', async () => {
    const owner = await harness.token('owner')
    const jobId = await freshJob({ stage: 'repair', status: 'in_progress' })
    const technicianUser = principalId('technician')
    const [estimateId, lineId] = [ulid(), ulid()]
    const tenant = { orgId: SEED.orgId, branchId: SEED.mainBranchId }
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.insert(estimates).values({
        ...tenant, id: estimateId, code: `EST-${estimateId.slice(-8)}`, jobCardId: jobId, customerName: 'Nasser Al-Qahtani',
        vehicleLabel: 'Toyota Camry 2022', status: 'approved',
      } as typeof estimates.$inferInsert)
      await tx.insert(estimateLines).values({
        ...tenant, id: lineId, estimateId, description: 'Replace pads', kind: 'labour', qty: '1', unitPriceHalalas: 1_000, sort: 0,
      } as unknown as typeof estimateLines.$inferInsert)
      await tx.insert(jobLineProgress).values({
        ...tenant, id: ulid(), jobCardId: jobId, estimateLineId: lineId, doneBy: technicianUser, note: 'Discs still good',
      })
    })
    const { body, status, text } = await call('GET', `/jobs/${jobId}/work-lines`, owner)
    expect(status, text).toBe(200)
    expect(body.rows).toEqual([
      expect.objectContaining({ note: 'Discs still good', doneBy: technicianUser, doneByName: 'Named technician' }),
    ])
  })
})
