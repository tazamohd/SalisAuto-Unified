/** V15 coverage — call-log bulk delete and the support-ticket reads
 *  (`callcenter` module).
 *
 *  Grants (`callcenter`): callcenter `vcedx`, owner and manager `vx`, advisor
 *  and frontdesk `v`, technician and accountant nothing.
 *
 *  Support tickets have no write path — the collection is read-only and there
 *  is no support flow yet — so, like `support-queue-summary.test.ts`, the rows
 *  are inserted directly under the tenant's RLS context. Inventing a write
 *  route to exercise a read would be testing a fixture.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SEED, startHarness, type Harness } from './harness'
import { auditFor, client, expectStatus } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

type Row = Record<string, unknown> & { _id: string; _version: number }

async function asOrg<T>(orgId: string, text: ReturnType<typeof sql>): Promise<T[]> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return (await tx.execute(text)) as unknown as T[]
  })
}

async function insertTicket(subject: string, orgId: string = SEED.orgId, thread: unknown[] = []): Promise<string> {
  const id = ulid()
  await asOrg(
    orgId,
    sql`
      insert into support_tickets (id, org_id, subject, body, priority, status, thread)
      values (${id}, ${orgId}, ${subject}, ${'Customer reports a rattle after service.'}, ${'high'}, ${'open'},
              ${JSON.stringify(thread)}::jsonb)
    `,
  )
  return id
}

let callSeq = 0
async function newCall(): Promise<Row> {
  callSeq += 1
  return expectStatus(
    await api('callcenter').post('/api/v1/call-logs', undefined, {
      direction: 'inbound',
      phone: `+966 55 210 44${String(10 + callSeq)}`,
      startedAt: '2026-09-01T09:00:00.000Z',
      endedAt: '2026-09-01T09:04:30.000Z',
      notes: `Coverage call ${callSeq}`,
    }),
    201,
  ) as Row
}

/* ----------------------------------------------------------------- call logs */

describe('POST /call-logs/bulk-delete', () => {
  it('soft-deletes the named calls for the callcenter role, audited per record', async () => {
    const a = await newCall()
    const b = await newCall()
    expect(a.durationSeconds).toBe(270)
    const ids = [a._id, b._id]
    expect(expectStatus(await api('callcenter').post('/api/v1/call-logs/bulk-delete', undefined, { ids }), 200)).toEqual({
      deleted: 2,
    })
    for (const id of ids) {
      expectStatus(await api('callcenter').get('/api/v1/call-logs/:id', { id }), 404)
      const [row] = await asOrg<{ deleted_at: string | null }>(SEED.orgId, sql`select deleted_at from call_logs where id = ${id}`)
      expect(row!.deleted_at).not.toBeNull()
      expect(await auditFor(api('owner'), id, 'bulk_delete')).toHaveLength(1)
    }
    const listed = expectStatus(await api('callcenter').get('/api/v1/call-logs', undefined, { query: { pageSize: 200 } }), 200) as {
      rows: Row[]
    }
    for (const id of ids) expect(listed.rows.map((r) => r._id)).not.toContain(id)
  })

  it('refuses owner/manager (vx) and advisor (v) with 403, and nothing is deleted', async () => {
    const call = await newCall()
    for (const role of ['owner', 'manager', 'advisor', 'technician'] as const) {
      expectStatus(await api(role).post('/api/v1/call-logs/bulk-delete', undefined, { ids: [call._id] }), 403)
    }
    expectStatus(await api('callcenter').get('/api/v1/call-logs/:id', { id: call._id }), 200)
  })

  it('400s a malformed body; 404s another tenant and an unknown id, deleting nothing', async () => {
    const call = await newCall()
    expectStatus(await api('callcenter').post('/api/v1/call-logs/bulk-delete', undefined, {}), 400)
    expectStatus(await api('callcenter').post('/api/v1/call-logs/bulk-delete', undefined, { ids: [] }), 400)
    expectStatus(await api('callcenter').post('/api/v1/call-logs/bulk-delete', undefined, { ids: ['CALL-1'] }), 400)
    expectStatus(await api('callcenter', OTHER).post('/api/v1/call-logs/bulk-delete', undefined, { ids: [call._id] }), 404)
    expectStatus(
      await api('callcenter').post('/api/v1/call-logs/bulk-delete', undefined, { ids: [call._id, ulid()] }),
      404,
    )
    /* The batch is one transaction: the real id survived the poisoned batch. */
    expectStatus(await api('callcenter').get('/api/v1/call-logs/:id', { id: call._id }), 200)
  })
})

/* ----------------------------------------------------------- support tickets */

describe('GET /support-tickets/:id', () => {
  it('serves the ticket to a viewer, with the thread length counted', async () => {
    const id = await insertTicket('Rattle after brake service', SEED.orgId, [{ from: 'customer' }, { from: 'agent' }])
    const ticket = expectStatus(await api('advisor').get('/api/v1/support-tickets/:id', { id }), 200) as Row
    expect(ticket).toMatchObject({
      _id: id,
      subject: 'Rattle after brake service',
      priority: 'high',
      status: 'open',
      assignee: '',
      messages: 2,
    })
    const listed = expectStatus(await api('frontdesk').get('/api/v1/support-tickets'), 200) as { rows: Row[] }
    expect(listed.rows.find((r) => r._id === id)).toEqual(ticket)
  })

  it('403s a role without callcenter:v; 404s another tenant and an unknown id', async () => {
    const id = await insertTicket('Private to our org')
    expectStatus(await api('technician').get('/api/v1/support-tickets/:id', { id }), 403)
    expectStatus(await api('accountant').get('/api/v1/support-tickets/:id', { id }), 403)
    expectStatus(await api('callcenter', OTHER).get('/api/v1/support-tickets/:id', { id }), 404)
    expectStatus(await api('callcenter').get('/api/v1/support-tickets/:id', { id: ulid() }), 404)
    /* And the other way round: their ticket is not ours to read. */
    const theirs = await insertTicket('Neighbour ticket', SEED.otherOrgId)
    expectStatus(await api('callcenter').get('/api/v1/support-tickets/:id', { id: theirs }), 404)
    expectStatus(await api('callcenter', OTHER).get('/api/v1/support-tickets/:id', { id: theirs }), 200)
  })
})

describe('GET /support-tickets/export', () => {
  it('exports every ticket in scope for an exporter, and only ours', async () => {
    await insertTicket('Export me A')
    await insertTicket('Export me B')
    await insertTicket('Never in our export', SEED.otherOrgId)
    const total = (expectStatus(await api('owner').get('/api/v1/support-tickets'), 200) as { page: { total: number } }).page
      .total
    const csv = await api('owner').get('/api/v1/support-tickets/export')
    expect(csv.status, csv.text).toBe(200)
    expect(String(csv.headers['content-type'])).toContain('text/csv')
    expect(String(csv.headers['content-disposition'])).toContain('support_ticket-')
    const lines = csv.text.split('\r\n').filter((line) => line.length > 0)
    expect(lines.length - 1).toBe(total)
    expect(csv.text).toContain('Export me A')
    expect(csv.text).toContain('Export me B')
    expect(csv.text).not.toContain('Never in our export')
    const [audit] = await asOrg<{ n: number }>(
      SEED.orgId,
      sql`select count(*)::int as n from audit_log where action = 'export' and entity = 'support_ticket'`,
    )
    expect(audit!.n).toBeGreaterThanOrEqual(1)
  })

  it('is gated on export, not view: advisor and frontdesk (v) 403, technician 403', async () => {
    for (const role of ['advisor', 'frontdesk', 'technician'] as const) {
      expectStatus(await api(role).get('/api/v1/support-tickets/export'), 403)
    }
    /* callcenter holds x too. */
    expect((await api('callcenter').get('/api/v1/support-tickets/export')).status).toBe(200)
  })
})
