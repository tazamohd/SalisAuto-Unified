/** V15 coverage — fleets (`customers` module) and the sales playbook (`crm`)
 *  through the generic record, export and bulk routes.
 *
 *  Grants: `customers` — owner `vcedax`, manager `vcedx`, advisor/frontdesk
 *  `vce`, accountant `vx`, hr nothing. `crm` — owner `vcedax`, manager
 *  `vcedx`, callcenter `vced`, advisor `vce`, accountant nothing.
 *
 *  A fleet carries money (`contractValueHalalas`, integer halalas). Editing it
 *  records a contract term; it is not a ledger posting, and the bulk update
 *  below asserts the journal is untouched.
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

async function query<T>(text: ReturnType<typeof sql>): Promise<T[]> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return (await tx.execute(text)) as unknown as T[]
  })
}

async function journalCount(): Promise<number> {
  const [row] = await query<{ n: number }>(sql`select count(*)::int as n from journal_entries`)
  return Number(row!.n)
}

let fleetSeq = 0
async function newFleet(): Promise<Row> {
  fleetSeq += 1
  return expectStatus(
    await api('manager').post('/api/v1/fleets', undefined, {
      name: `Coverage Fleet ${fleetSeq}`,
      contractType: 'standard',
      contractValueHalalas: 3_000_050,
      contactName: 'Coverage Contact',
    }),
    201,
  ) as Row
}

/* -------------------------------------------------------------------- fleets */

describe('fleets', () => {
  it('GET /fleets/:id serves the listed row; hr 403; another tenant 404; unknown 404', async () => {
    const listed = expectStatus(await api('advisor').get('/api/v1/fleets'), 200) as { rows: Row[] }
    const first = listed.rows[0]!
    const one = expectStatus(await api('advisor').get('/api/v1/fleets/:id', { id: first._id }), 200) as Row
    expect(one).toEqual(first)
    expect(typeof one.contractValueHalalas).toBe('number')
    expect(Number.isInteger(one.contractValueHalalas)).toBe(true)
    expectStatus(await api('hr').get('/api/v1/fleets/:id', { id: first._id }), 403)
    expectStatus(await api('advisor', OTHER).get('/api/v1/fleets/:id', { id: first._id }), 404)
    expectStatus(await api('advisor').get('/api/v1/fleets/:id', { id: ulid() }), 404)
  })

  it('export is gated on x: accountant (vx) gets every fleet in scope, advisor (vce) 403', async () => {
    const total = (expectStatus(await api('accountant').get('/api/v1/fleets'), 200) as { page: { total: number } }).page.total
    const csv = await api('accountant').get('/api/v1/fleets/export')
    expect(csv.status, csv.text).toBe(200)
    expect(String(csv.headers['content-type'])).toContain('text/csv')
    expect(String(csv.headers['content-disposition'])).toMatch(/attachment; filename="fleet-\d{4}-\d{2}-\d{2}\.csv"/)
    const lines = csv.text.split('\r\n').filter((line) => line.length > 0)
    expect(lines[0]).toContain('contractValueHalalas')
    expect(lines.length - 1).toBe(total)
    expectStatus(await api('advisor').get('/api/v1/fleets/export'), 403)
    expectStatus(await api('hr').get('/api/v1/fleets/export'), 403)
  })

  it('bulk-update applies a patch to every named fleet; money in halalas persists; journal untouched', async () => {
    const a = await newFleet()
    const b = await newFleet()
    const ids = [a._id, b._id]
    const journals = await journalCount()

    expectStatus(
      await api('accountant').post('/api/v1/fleets/bulk-update', undefined, { ids, patch: { contactName: 'x' } }),
      403,
    )
    expectStatus(
      await api('advisor', OTHER).post('/api/v1/fleets/bulk-update', undefined, { ids, patch: { contactName: 'x' } }),
      404,
    )
    expectStatus(await api('advisor').post('/api/v1/fleets/bulk-update', undefined, { ids }), 400)
    expectStatus(
      await api('advisor').post('/api/v1/fleets/bulk-update', undefined, { ids, patch: { contractValueHalalas: 12.5 } }),
      400,
    )

    const updated = expectStatus(
      await api('advisor').post('/api/v1/fleets/bulk-update', undefined, {
        ids,
        patch: { contractValueHalalas: 4_500_075, contractStatus: 'renewal' },
      }),
      200,
    ) as { rows: Row[] }
    expect(updated.rows.map((r) => r._id)).toEqual(ids)
    for (const row of updated.rows) {
      expect(row.contractValueHalalas).toBe(4_500_075)
      expect(row.contractValue).toContain('45,000.75')
      expect(row.contract).toBe('renewal')
      expect(row.name).toMatch(/^Coverage Fleet/)
      const [db] = await query<{ contract_value_halalas: string }>(
        sql`select contract_value_halalas from fleets where id = ${row._id}`,
      )
      expect(Number(db!.contract_value_halalas)).toBe(4_500_075)
      expect(await auditFor(api('owner'), row._id, 'bulk_update')).toHaveLength(1)
    }
    expect(await journalCount()).toBe(journals)
  })

  it('bulk-update cannot set a contract back to active (only /renew may): 422, nothing moves', async () => {
    const fleet = await newFleet()
    expectStatus(
      await api('advisor').post('/api/v1/fleets/bulk-update', undefined, {
        ids: [fleet._id],
        patch: { contractStatus: 'suspended' },
      }),
      200,
    )
    const suspended = expectStatus(await api('advisor').get('/api/v1/fleets/:id', { id: fleet._id }), 200) as Row
    const refused = await api('advisor').post('/api/v1/fleets/bulk-update', undefined, {
      ids: [fleet._id],
      patch: { contractStatus: 'active' },
    })
    expect(refused.status, refused.text).toBe(422)
    const after = expectStatus(await api('advisor').get('/api/v1/fleets/:id', { id: fleet._id }), 200) as Row
    expect(after.contract).toBe('suspended')
    expect(after._version).toBe(suspended._version)
  })

  it('DELETE soft-deletes for the manager; advisor 403; another tenant 404', async () => {
    const fleet = await newFleet()
    expectStatus(await api('advisor').delete('/api/v1/fleets/:id', { id: fleet._id }), 403)
    expectStatus(await api('manager', OTHER).delete('/api/v1/fleets/:id', { id: fleet._id }), 404)
    const gone = await api('manager').delete('/api/v1/fleets/:id', { id: fleet._id })
    expect(gone.status, gone.text).toBe(204)
    expectStatus(await api('manager').get('/api/v1/fleets/:id', { id: fleet._id }), 404)
    const [row] = await query<{ deleted_at: string | null }>(sql`select deleted_at from fleets where id = ${fleet._id}`)
    expect(row!.deleted_at).not.toBeNull()
    expect(await auditFor(api('owner'), fleet._id, 'delete')).toHaveLength(1)
  })

  it('bulk-delete soft-deletes the named fleets; advisor 403; bad body 400; foreign 404', async () => {
    const ids = [(await newFleet())._id, (await newFleet())._id]
    expectStatus(await api('advisor').post('/api/v1/fleets/bulk-delete', undefined, { ids }), 403)
    expectStatus(await api('manager').post('/api/v1/fleets/bulk-delete', undefined, { ids: [] }), 400)
    expectStatus(await api('manager', OTHER).post('/api/v1/fleets/bulk-delete', undefined, { ids }), 404)
    expect(expectStatus(await api('manager').post('/api/v1/fleets/bulk-delete', undefined, { ids }), 200)).toEqual({
      deleted: 2,
    })
    const listed = expectStatus(await api('manager').get('/api/v1/fleets', undefined, { query: { pageSize: 200 } }), 200) as {
      rows: Row[]
    }
    for (const id of ids) {
      expect(listed.rows.map((r) => r._id)).not.toContain(id)
      expect(await auditFor(api('owner'), id, 'bulk_delete')).toHaveLength(1)
    }
  })
})

/* ------------------------------------------------------------ sales playbook */

let entrySeq = 0
async function newEntry(extra: Record<string, unknown> = {}): Promise<Row> {
  entrySeq += 1
  return expectStatus(
    await api('advisor').post('/api/v1/sales-playbook', undefined, {
      title: `Coverage objection ${entrySeq}`,
      body: 'Acknowledge the price, then show the inspection findings.',
      locale: 'en',
      category: 'objection',
      ...extra,
    }),
    201,
  ) as Row
}

describe('sales-playbook', () => {
  it('bulk-update publishes entries: publishedAt derived server-side, persisted, audited', async () => {
    const a = await newEntry()
    const b = await newEntry()
    const ids = [a._id, b._id]
    expect(a.published).toBe(false)
    expect(a.publishedAt).toBeNull()

    expectStatus(
      await api('accountant').post('/api/v1/sales-playbook/bulk-update', undefined, { ids, patch: { published: true } }),
      403,
    )
    expectStatus(
      await api('advisor', OTHER).post('/api/v1/sales-playbook/bulk-update', undefined, { ids, patch: { published: true } }),
      404,
    )
    /* The playbook schema is strict: an unknown key is refused, not stripped. */
    expectStatus(
      await api('advisor').post('/api/v1/sales-playbook/bulk-update', undefined, { ids, patch: { winRate: 0.9 } }),
      400,
    )
    expectStatus(
      await api('advisor').post('/api/v1/sales-playbook/bulk-update', undefined, { ids, patch: { locale: 'fr' } }),
      400,
    )

    const updated = expectStatus(
      await api('advisor').post('/api/v1/sales-playbook/bulk-update', undefined, {
        ids,
        patch: { published: true, position: 5 },
      }),
      200,
    ) as { rows: Row[] }
    expect(updated.rows.map((r) => r._id)).toEqual(ids)
    for (const [index, row] of updated.rows.entries()) {
      expect(row.published).toBe(true)
      expect(typeof row.publishedAt).toBe('string')
      expect(row.position).toBe(5)
      expect(row.title).toBe([a, b][index]!.title)
      const reread = expectStatus(await api('manager').get('/api/v1/sales-playbook/:id', { id: row._id }), 200) as Row
      expect(reread.published).toBe(true)
      expect(await auditFor(api('owner'), row._id, 'bulk_update')).toHaveLength(1)
    }

    /* Unpublishing clears the derived timestamp. */
    const unpublished = expectStatus(
      await api('advisor').post('/api/v1/sales-playbook/bulk-update', undefined, { ids: [a._id], patch: { published: false } }),
      200,
    ) as { rows: Row[] }
    expect(unpublished.rows[0]!.publishedAt).toBeNull()
  })

  it('DELETE soft-deletes for callcenter (vced); advisor (vce) 403; another tenant 404', async () => {
    const entry = await newEntry()
    expectStatus(await api('advisor').delete('/api/v1/sales-playbook/:id', { id: entry._id }), 403)
    expectStatus(await api('accountant').delete('/api/v1/sales-playbook/:id', { id: entry._id }), 403)
    expectStatus(await api('callcenter', OTHER).delete('/api/v1/sales-playbook/:id', { id: entry._id }), 404)
    const gone = await api('callcenter').delete('/api/v1/sales-playbook/:id', { id: entry._id })
    expect(gone.status, gone.text).toBe(204)
    expectStatus(await api('advisor').get('/api/v1/sales-playbook/:id', { id: entry._id }), 404)
    const [row] = await query<{ deleted_at: string | null }>(
      sql`select deleted_at from sales_playbook_entries where id = ${entry._id}`,
    )
    expect(row!.deleted_at).not.toBeNull()
    expect(await auditFor(api('owner'), entry._id, 'delete')).toHaveLength(1)
  })

  it('bulk-delete removes the named entries for the manager; advisor 403; bad body 400; foreign 404', async () => {
    const ids = [(await newEntry())._id, (await newEntry({ locale: 'ar', title: 'الرد على اعتراض السعر' }))._id]
    expectStatus(await api('advisor').post('/api/v1/sales-playbook/bulk-delete', undefined, { ids }), 403)
    expectStatus(await api('manager').post('/api/v1/sales-playbook/bulk-delete', undefined, { ids: ['short'] }), 400)
    expectStatus(await api('manager', OTHER).post('/api/v1/sales-playbook/bulk-delete', undefined, { ids }), 404)
    expect(expectStatus(await api('manager').post('/api/v1/sales-playbook/bulk-delete', undefined, { ids }), 200)).toEqual({
      deleted: 2,
    })
    const listed = expectStatus(await api('advisor').get('/api/v1/sales-playbook'), 200) as { rows: Row[] }
    for (const id of ids) {
      expect(listed.rows.map((r) => r._id)).not.toContain(id)
      expect(await auditFor(api('owner'), id, 'bulk_delete')).toHaveLength(1)
    }
  })
})
