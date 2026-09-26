/** Chat threads and messages (BLK-013 wave 2, pack AG): real authors, server
 *  timestamps, append-only messages, and a customer reading exactly their own
 *  threads through the `self` scope. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { customers, users } from '../src/db/schema'
import { withAuthPlane } from '../src/auth/context'
import { asPlatform, call, dbFailure, insertCustomer, SEED, startKit, type Kit } from './crm-loyalty-kit'

let kit: Kit
let agent: string

const AGENT_SUB = '01JCHATAGENT00000000000001'

beforeAll(async () => {
  kit = await startKit()
  agent = await kit.token('callcenter', { sub: AGENT_SUB, name: 'Noura Agent' })
}, 120_000)

afterAll(async () => {
  await kit?.close()
})

async function open(customerId: string, body = 'Your car is ready for pickup.', bearer = agent) {
  return call(kit.app, 'POST', '/support/chat/threads', bearer, { customerId, subject: 'Pickup', body })
}

describe('threads and messages', () => {
  it('opens a thread with a first message authored by the signed-in principal', async () => {
    const customerId = await insertCustomer(kit)
    const created = await open(customerId)
    expect(created.status, created.raw).toBe(201)
    expect(created.body.status).toBe('open')
    expect(created.body.messages).toHaveLength(1)
    const [first] = created.body.messages
    expect(first.authorUserId).toBe(AGENT_SUB)
    expect(first.authorName).toBe('Noura Agent')
    expect(first.authorRole).toBe('callcenter')
    expect(Date.parse(first.createdAt)).toBeGreaterThan(Date.now() - 60_000)
  })

  it('appends replies in order, and ignores any author or timestamp the client sends', async () => {
    const thread = (await open(await insertCustomer(kit))).body
    const reply = await call(kit.app, 'POST', `/support/chat/threads/${thread.id}/messages`, agent, {
      body: 'Following up.',
      authorName: 'Someone Else',
      createdAt: '2001-01-01T00:00:00Z',
    })
    expect(reply.status, reply.raw).toBe(201)
    expect(reply.body.authorName).toBe('Noura Agent')
    expect(reply.body.createdAt.startsWith('2001')).toBe(false)

    const detail = await call(kit.app, 'GET', `/support/chat/threads/${thread.id}`, agent)
    expect(detail.body.messages.map((m: { body: string }) => m.body)).toEqual(['Your car is ready for pickup.', 'Following up.'])
    expect(detail.body.lastMessageAt).toBe(reply.body.createdAt)
  })

  it('rejects an empty message with 400, and a reply to a closed thread with 409', async () => {
    const thread = (await open(await insertCustomer(kit))).body
    expect((await call(kit.app, 'POST', `/support/chat/threads/${thread.id}/messages`, agent, { body: '   ' })).status).toBe(400)
    const closed = await call(kit.app, 'POST', `/support/chat/threads/${thread.id}/status`, agent, { status: 'closed' })
    expect(closed.status).toBe(200)
    expect((await call(kit.app, 'POST', `/support/chat/threads/${thread.id}/messages`, agent, { body: 'hello' })).status).toBe(409)
    expect((await call(kit.app, 'POST', `/support/chat/threads/${thread.id}/status`, agent, { status: 'open' })).status).toBe(200)
    expect((await call(kit.app, 'POST', `/support/chat/threads/${thread.id}/messages`, agent, { body: 'hello' })).status).toBe(201)
  })

  it('counts open and closed threads server-side and says there is no real-time channel', async () => {
    const before = (await call(kit.app, 'GET', '/support/chat/threads', agent)).body
    await open(await insertCustomer(kit))
    const after = (await call(kit.app, 'GET', '/support/chat/threads', agent)).body
    expect(after.summary.open).toBe(before.summary.open + 1)
    expect(after.realtime).toBe(false)
    expect(after.customerCanPost).toBe(false)
  })

  it('keeps messages append-only in the database', async () => {
    expect(await dbFailure(asPlatform(kit, sql`update chat_messages set body = 'edited'`))).toMatch(/append-only/)
    expect(await dbFailure(asPlatform(kit, sql`delete from chat_messages`))).toMatch(/append-only/)
  })
})

describe('boundaries', () => {
  it('lets an owner read but not post — callcenter grants the owner vx only', async () => {
    const owner = await kit.token('owner')
    const thread = (await open(await insertCustomer(kit))).body
    expect((await call(kit.app, 'GET', `/support/chat/threads/${thread.id}`, owner)).status).toBe(200)
    expect((await call(kit.app, 'POST', `/support/chat/threads/${thread.id}/messages`, owner, { body: 'hi' })).status).toBe(403)
    const tech = await kit.token('technician', { sub: SEED.techUserId })
    expect((await call(kit.app, 'GET', '/support/chat/threads', tech)).status).toBe(403)
  })

  it('answers 404 across tenants, for a thread and for a customer', async () => {
    const thread = (await open(await insertCustomer(kit))).body
    const foreign = await kit.token('callcenter', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await call(kit.app, 'GET', `/support/chat/threads/${thread.id}`, foreign)).status).toBe(404)
    expect((await call(kit.app, 'POST', `/support/chat/threads/${thread.id}/messages`, foreign, { body: 'x' })).status).toBe(404)
    const theirCustomer = await insertCustomer(kit, { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await open(theirCustomer)).status).toBe(404)
  })
})

describe('a customer reads their own threads', () => {
  it('sees their own thread and its messages, and not another customer’s', async () => {
    const [ahmed] = await withAuthPlane(kit.admin.db, (tx) =>
      tx.select({ id: customers.id }).from(customers).where(eq(customers.name, 'Ahmed Al-Rashid')).limit(1),
    )
    const [login] = await withAuthPlane(kit.admin.db, (tx) =>
      tx.select({ id: users.id }).from(users).where(eq(users.email, 'ahmed@example.sa')).limit(1),
    )
    const mine = (await open(ahmed!.id, 'For Ahmed')).body
    const theirs = (await open(await insertCustomer(kit), 'For someone else')).body

    const bearer = await kit.token('customer', { customerId: ahmed!.id, sub: login!.id })
    const list = await call(kit.app, 'GET', '/portal/chat/threads', bearer)
    expect(list.status, list.raw).toBe(200)
    const ids = list.body.rows.map((r: { id: string }) => r.id)
    expect(ids).toContain(mine.id)
    expect(ids).not.toContain(theirs.id)

    const detail = await call(kit.app, 'GET', `/portal/chat/threads/${mine.id}`, bearer)
    expect(detail.status).toBe(200)
    expect(detail.body.messages[0].body).toBe('For Ahmed')
    expect((await call(kit.app, 'GET', `/portal/chat/threads/${theirs.id}`, bearer)).status).toBe(404)
  })

  it('cannot post: the customer role holds no create grant here', async () => {
    const customerId = await insertCustomer(kit)
    const thread = (await open(customerId)).body
    const bearer = await kit.token('customer', { customerId })
    expect((await call(kit.app, 'POST', `/support/chat/threads/${thread.id}/messages`, bearer, { body: 'hi' })).status).toBe(403)
    expect((await call(kit.app, 'GET', '/support/chat/threads', bearer)).status).toBe(403)
  })

  it('refuses staff on the portal endpoints', async () => {
    expect((await call(kit.app, 'GET', '/portal/chat/threads', await kit.token('owner'))).status).toBe(403)
  })
})
