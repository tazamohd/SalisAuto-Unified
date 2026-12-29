/** Notes about a customer (BOARD-012, drizzle 0220).
 *
 *    - staff who may open the customer read them, newest first, with the
 *      author; adding one needs `customers:e`.
 *    - a customer may read their own record and still reads none: refused by
 *      the route, and shown no row by the database beneath it.
 *    - another organization's customer, and another branch's, is 404.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { CustomerNotes, DataScope, RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { withTenant, type Principal } from '../src/db/tenant'
import { auditLog, customerNotes } from '../src/db/schema'
import { insertUser, principalId, startHarness, SEED, type Harness } from './harness'

let harness: Harness
let seq = 0
const SECOND_BRANCH = ulid()

beforeAll(async () => {
  harness = await startHarness()
  await withAuthPlane(harness.handle.db, async (tx) => {
    for (const role of ['owner', 'manager'] as const) {
      await insertUser(tx, { id: principalId(role), role, name: `Named ${role}` })
    }
    await tx.execute(sql`
      insert into branches (id, org_id, name) values (${SECOND_BRANCH}, ${SEED.orgId}, 'Second branch')`)
  })
}, 120_000)
afterAll(async () => {
  await harness?.close()
})

async function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
  const response = await harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  return { status: response.statusCode, text: response.body, notes: response.json() as CustomerNotes }
}

async function customer(over: { orgId?: string; branchId?: string | null } = {}): Promise<string> {
  const id = ulid()
  seq += 1
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`
      insert into customers (id, org_id, branch_id, name, phone)
      values (${id}, ${over.orgId ?? SEED.orgId}, ${over.branchId === undefined ? SEED.mainBranchId : over.branchId},
              'Nasser Al-Qahtani', ${`+96650220${String(1000 + seq)}`})`),
  )
  return id
}

const path = (id: string) => `/customer-register/${id}/notes`
const add = (id: string, bearer: string, body: unknown) => call('POST', path(id), bearer, { body })
const read = (id: string, bearer: string) => call('GET', path(id), bearer)

/** What the database itself lets a principal do, with no route in front. */
const as = (scope: DataScope, role: RoleId, over: Partial<Principal> = {}): Principal =>
  ({ userId: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, role, scope, ...over }) as Principal
const seenBy = async (principal: Principal, id: string) =>
  (
    await withTenant(harness.handle.db, principal, (tx) =>
      tx.select({ id: customerNotes.id }).from(customerNotes).where(eq(customerNotes.customerId, id)),
    )
  ).length

describe('writing a note', () => {
  it('adds it newest first, with its author and time', async () => {
    const [owner, manager] = [await harness.token('owner'), await harness.token('manager')]
    const id = await customer()
    expect((await read(id, owner)).notes).toEqual({ customerId: id, total: 0, rows: [] })

    expect((await add(id, owner, '  Prefers a call after 4.\nGenuine oil only.  ')).status).toBe(201)
    const second = await add(id, manager, 'يفضّل واتساب بعد العصر')
    expect(second.status, second.text).toBe(201)
    expect(second.notes.total).toBe(2)
    expect(second.notes.rows.map((row) => [row.authorName, row.body])).toEqual([
      ['Named manager', 'يفضّل واتساب بعد العصر'],
      ['Named owner', 'Prefers a call after 4.\nGenuine oil only.'],
    ])
    for (const row of second.notes.rows) expect(Math.abs(Date.parse(row.createdAt) - Date.now())).toBeLessThan(60_000)
    expect((await read(id, manager)).notes).toEqual(second.notes)
  })

  it('records in the trail that a note was added, not what it said', async () => {
    const id = await customer()
    const { notes } = await add(id, await harness.token('owner'), 'Disputed the last bill')
    const trail = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(auditLog).where(eq(auditLog.entityId, notes.rows[0]!.id)),
    )
    expect(trail).toHaveLength(1)
    expect(trail[0]).toMatchObject({ entity: 'customer_note', action: 'create', after: { customerId: id } })
    expect(JSON.stringify(trail)).not.toContain('Disputed')
  })

  it('refuses an empty note, one that is too long, and a field it does not know', async () => {
    const owner = await harness.token('owner')
    const id = await customer()
    for (const body of ['', '   \n ', 'x'.repeat(2001), 7, undefined]) {
      expect((await add(id, owner, body)).status, String(body).slice(0, 5)).toBe(400)
    }
    expect((await call('POST', path(id), owner, { body: 'ok', authorId: ulid() })).status).toBe(400)
    expect((await add(id, owner, 'x'.repeat(2000))).status).toBe(201)
    expect((await read(id, owner)).notes.total).toBe(1)
  })

  it('cannot be changed or removed', async () => {
    const owner = await harness.token('owner')
    const id = await customer()
    const { notes } = await add(id, owner, 'As written')
    const one = `${path(id)}/${notes.rows[0]!.id}`
    expect((await call('PATCH', one, owner, { body: 'Other' })).status).toBe(404)
    expect((await call('DELETE', one, owner)).status).toBe(404)
    expect((await read(id, owner)).notes.rows[0]!.body).toBe('As written')
  })

  it('returns the newest hundred and says how many there are', async () => {
    const id = await customer()
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`
        insert into customer_notes (id, org_id, customer_id, author_id, body, created_at)
        select lpad(n::text, 6, '0') || ${id.slice(6)}, ${SEED.orgId}, ${id}, ${ulid()},
               'note ' || n, now() - interval '1 day' + n * interval '1 second'
          from generate_series(1, 101) n`),
    )
    const { notes } = await read(id, await harness.token('owner'))
    expect(notes.total).toBe(101)
    expect(notes.rows).toHaveLength(100)
    expect(notes.rows[0]).toMatchObject({ body: 'note 101', authorName: null })
    expect(notes.rows.at(-1)!.body).toBe('note 2')
  })
})

describe('who may read and write', () => {
  it('lets staff who may only view the customer read, and refuses them the writing', async () => {
    const id = await customer()
    await add(id, await harness.token('owner'), 'Pays by transfer')
    const accountant = await harness.token('accountant')
    expect((await read(id, accountant)).notes.total).toBe(1)
    expect((await add(id, accountant, 'No')).status).toBe(403)
    expect((await read(id, await harness.token('hr'))).status).toBe(403)
  })

  it('shows a customer none, in the route and in the database', async () => {
    const id = await customer()
    await add(id, await harness.token('owner'), 'Disputes the bill')
    const own = await harness.token('customer', { customerId: id })
    expect((await read(id, own)).status).toBe(403)
    expect((await add(id, own, 'Hello')).status).toBe(403)

    expect(await seenBy(as('org', 'owner'), id)).toBe(1)
    expect(await seenBy(as('self', 'customer', { customerId: id }), id)).toBe(0)
    expect(await seenBy(as('external', 'supplier'), id)).toBe(0)
  })

  it('follows the customer from branch to branch', async () => {
    const id = await customer()
    const [here, there] = [as('branch', 'manager'), as('branch', 'manager', { branchId: SECOND_BRANCH })]
    await add(id, await harness.token('owner'), 'Bring the spare key')
    expect([await seenBy(here, id), await seenBy(there, id)]).toEqual([1, 0])
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`update customers set branch_id = ${SECOND_BRANCH} where id = ${id}`),
    )
    expect([await seenBy(here, id), await seenBy(there, id)]).toEqual([0, 1])
  })

  it('answers 404 for another organization’s customer, both ways', async () => {
    const owner = await harness.token('owner')
    const foreign = await customer({ orgId: SEED.otherOrgId, branchId: null })
    expect((await read(foreign, owner)).status).toBe(404)
    expect((await add(foreign, owner, 'Mine?')).status).toBe(404)
    expect((await read(ulid(), owner)).status).toBe(404)

    const mine = await customer()
    await add(mine, owner, 'Ours')
    const other = as('org', 'owner', { orgId: SEED.otherOrgId })
    expect(await seenBy(other, mine)).toBe(0)
    /* A row that names this organization's customer under another one is
     * refused by the database, whoever sends it. */
    await expect(
      withTenant(harness.handle.db, other, (tx) =>
        tx.insert(customerNotes).values({ id: ulid(), orgId: SEED.otherOrgId, customerId: mine, authorId: ulid(), body: 'x' }),
      ),
    ).rejects.toThrow()
  })
})
