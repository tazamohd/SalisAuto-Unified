/** `GET /support/reports/queue-summary` and the `supportTickets` collection
 *  (BLK-013).
 *
 *  `Support-Chat-Dashboard` showed an honest gap naming a collection that does
 *  not exist. `support_tickets` does: tenant-owned, under the same FORCE'd RLS
 *  policy as every other tenant table, and read by nothing until now.
 *
 *  Nothing writes a ticket yet — there is no support flow, and the collection is
 *  deliberately read-only — so these cases insert rows directly, the same way
 *  `audit-log-read.test.ts` does for its append-only table. That is the honest
 *  way to test a read: inventing a write path just to exercise it would be
 *  testing a fixture.
 *
 *  Every assertion is a **delta** against the summary read first, so nothing
 *  here depends on the seed holding no tickets — it holds none today, and a
 *  test that hardcoded zero would start failing the day one is seeded.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SignJWT } from 'jose'
import type { FastifyInstance } from 'fastify'
import type { RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'

let handle: DbHandle
let env: Env
let app: FastifyInstance

interface Summary {
  tickets: number
  unassigned: number
  withThread: number
  messages: number
  byStatus: { status: string; tickets: number }[]
  byPriority: { priority: string; tickets: number }[]
  assignees: { id: string; name: string | null; tickets: number }[]
  firstResponseTracked: boolean
  resolutionTimeTracked: boolean
  satisfactionTracked: boolean
}

async function tokenFor(role: RoleId, sub: string, orgId: string = SEED.orgId): Promise<string> {
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  /* A token's branch must belong to its own organization, or a cross-tenant
   * request is refused for the wrong reason and the isolation case below proves
   * nothing. */
  const branchId = orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId
  return new SignJWT({ role, org_id: orgId, branch_id: branchId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

function get(url: string, bearer: string) {
  return app.inject({ method: 'GET', url: `/api/v1${url}`, headers: { authorization: `Bearer ${bearer}` } })
}

async function summary(bearer: string): Promise<Summary> {
  const response = await get('/support/reports/queue-summary', bearer)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as Summary
}

async function insertTicket(ticket: {
  subject: string
  status?: string
  priority?: string
  assignedTo?: string | null
  thread?: unknown[]
  orgId?: string
}): Promise<string> {
  const id = ulid()
  const orgId = ticket.orgId ?? SEED.orgId
  await handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    await tx.execute(sql`
      insert into support_tickets (id, org_id, subject, body, priority, status, assigned_to, thread)
      values (
        ${id}, ${orgId}, ${ticket.subject}, ${'raised by a test'},
        ${ticket.priority ?? 'low'}, ${ticket.status ?? 'open'},
        ${ticket.assignedTo ?? null}, ${JSON.stringify(ticket.thread ?? [])}::jsonb
      )
    `)
  })
  return id
}

const OWNER = '01JSUPPORTOWNER000000000001'
const AGENT = '01JSUPPORTAGENT000000000001'
const TECH = '01JSUPPORTTECH0000000000001'

const groupOf = (rows: { tickets: number }[], key: string, field: 'status' | 'priority'): number =>
  rows.find((row) => (row as unknown as Record<string, string>)[field] === key)?.tickets ?? 0

beforeAll(async () => {
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env })
  await app.ready()
})

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

describe('support queue summary', () => {
  it('counts a new ticket into the total and into its own status and priority', async () => {
    const owner = await tokenFor('owner', OWNER)
    const before = await summary(owner)

    await insertTicket({ subject: `queue ${ulid()}`, status: 'open', priority: 'high' })

    const after = await summary(owner)
    expect(after.tickets).toBe(before.tickets + 1)
    expect(groupOf(after.byStatus, 'open', 'status')).toBe(groupOf(before.byStatus, 'open', 'status') + 1)
    expect(groupOf(after.byPriority, 'high', 'priority')).toBe(
      groupOf(before.byPriority, 'high', 'priority') + 1,
    )
    /* Each split accounts for every ticket, so neither can quietly drop one. */
    expect(after.byStatus.reduce((sum, row) => sum + row.tickets, 0)).toBe(after.tickets)
    expect(after.byPriority.reduce((sum, row) => sum + row.tickets, 0)).toBe(after.tickets)
  })

  it('counts an unheld ticket as unassigned, and a held one as not', async () => {
    const owner = await tokenFor('owner', OWNER)
    const before = await summary(owner)

    await insertTicket({ subject: `unheld ${ulid()}`, assignedTo: null })
    await insertTicket({ subject: `held ${ulid()}`, assignedTo: SEED.systemUserId })

    const after = await summary(owner)
    expect(after.tickets).toBe(before.tickets + 2)
    /* Only the unheld one moves the unassigned count: "open" and "waiting for
     * someone" are different backlogs, which is why this is counted on the
     * assignee column rather than derived from a status. */
    expect(after.unassigned).toBe(before.unassigned + 1)
  })

  it('names the people holding tickets, so a row need not show a raw id', async () => {
    const owner = await tokenFor('owner', OWNER)
    const before = await summary(owner)
    const held = before.assignees.find((a) => a.id === SEED.systemUserId)

    await insertTicket({ subject: `named ${ulid()}`, assignedTo: SEED.systemUserId })

    const after = await summary(owner)
    const own = after.assignees.find((a) => a.id === SEED.systemUserId)
    expect(own, 'the seeded user should hold at least the ticket just filed').toBeTruthy()
    expect(own!.tickets).toBe((held?.tickets ?? 0) + 1)
    /* The point of the join: a name, not the id echoed back. */
    expect(typeof own!.name).toBe('string')
    expect(own!.name!.length).toBeGreaterThan(0)
    expect(own!.name).not.toBe(own!.id)
  })

  it('leaves the name null when the assignee id matches no user, rather than inventing one', async () => {
    const owner = await tokenFor('owner', OWNER)
    const stranger = ulid()
    await insertTicket({ subject: `orphan ${ulid()}`, assignedTo: stranger })

    const body = await summary(owner)
    const row = body.assignees.find((a) => a.id === stranger)
    expect(row, 'an unmatched assignee is still reported, by id').toBeTruthy()
    /* Null rather than the id: a caller that cannot name someone must say so,
     * not hand back an id dressed up as a name. */
    expect(row!.name).toBeNull()
    expect(row!.tickets).toBe(1)
  })

  it('reports only held tickets as assignees, and accounts for every one of them', async () => {
    const owner = await tokenFor('owner', OWNER)
    await insertTicket({ subject: `unheld ${ulid()}`, assignedTo: null })

    const body = await summary(owner)
    /* An unheld ticket has nobody to name and is already counted by
     * `unassigned`, so it must not appear here as a null id. */
    for (const row of body.assignees) expect(row.id).toBeTruthy()
    expect(new Set(body.assignees.map((a) => a.id)).size).toBe(body.assignees.length)
    /* Held plus unheld is the whole queue — neither half may be lost. */
    const held = body.assignees.reduce((sum, a) => sum + a.tickets, 0)
    expect(held + body.unassigned).toBe(body.tickets)
  })

  it('counts thread entries without reading them, and only for tickets that have any', async () => {
    const owner = await tokenFor('owner', OWNER)
    const before = await summary(owner)

    await insertTicket({ subject: `silent ${ulid()}`, thread: [] })
    await insertTicket({ subject: `talkative ${ulid()}`, thread: [{ any: 'shape' }, 42, 'a string'] })

    const after = await summary(owner)
    /* One of the two has a thread; three entries were recorded in total. The
     * entries are deliberately of unrelated shapes — nothing validates them, so
     * the count must not depend on what they are. */
    expect(after.withThread).toBe(before.withThread + 1)
    expect(after.messages).toBe(before.messages + 3)
  })

  it('reports what it cannot measure as untracked rather than as zero', async () => {
    const body = await summary(await tokenFor('owner', OWNER))

    /* A ticket carries createdAt and updatedAt and nothing else with a clock in
     * it, nothing rates one, and a thread entry has no validated timestamp — so
     * no first response, resolution time or satisfaction figure exists. */
    expect(body.firstResponseTracked).toBe(false)
    expect(body.resolutionTimeTracked).toBe(false)
    expect(body.satisfactionTracked).toBe(false)
  })

  it('is gated on the callcenter module, and refuses a role without it', async () => {
    /* `callcenter` holds `vcedx` and `technician` holds nothing (rbac.ts), so
     * this asserts the existing matrix rather than a new grant. */
    const agent = await summary(await tokenFor('callcenter', AGENT))
    expect(agent.firstResponseTracked).toBe(false)

    const refused = await get('/support/reports/queue-summary', await tokenFor('technician', TECH))
    expect(refused.statusCode).toBe(403)
  })

  it('never counts, or lists, another tenant\'s tickets', async () => {
    const owner = await tokenFor('owner', OWNER)
    const marker = `foreign ${ulid()}`
    const before = await summary(owner)
    await insertTicket({ subject: marker, orgId: SEED.otherOrgId })

    const after = await summary(owner)
    expect(after.tickets).toBe(before.tickets)

    /* And the collection read is scoped the same way — the aggregate and the
     * list are the same RLS boundary, not two separate promises. */
    const list = await get('/support-tickets?pageSize=200', owner)
    expect(list.statusCode, list.body).toBe(200)
    expect(list.body).not.toContain(marker)
  })

  it('serves a ticket\'s thread as a count, never as its contents', async () => {
    const owner = await tokenFor('owner', OWNER)
    const secret = 'a message body that must not be served'
    const subject = `threaded ${ulid()}`
    await insertTicket({ subject, thread: [{ text: secret }] })

    const list = await get(`/support-tickets?search=${encodeURIComponent(subject)}`, owner)
    expect(list.statusCode, list.body).toBe(200)
    const rows = (list.json() as { rows: { subject: string; messages: number }[] }).rows
    const own = rows.find((row) => row.subject === subject)
    expect(own, list.body).toBeTruthy()
    expect(own!.messages).toBe(1)
    /* The wire carries the count and not the entry: nothing validates a thread
     * entry's shape, so serving it would assert a shape the platform never
     * checked. */
    expect(list.body).not.toContain(secret)
  })
})
