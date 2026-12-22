/** Endpoint coverage — the compliance registers' generic record routes.
 *
 *  `compliance/obligations` and `environment/waste-disposals` are writable
 *  collections served by `routes/collections.ts`, gated on the `compliance`
 *  module (`owner` vcedax, `manager` vce, `superadmin` v, everyone else
 *  nothing). The suites in `compliance-registers.test.ts` prove the lifecycle
 *  rules; this file pins the uniform record surface that had no test of its
 *  own: detail read, PATCH, DELETE, bulk-update, bulk-delete and export.
 *
 *  Every route gets its happy path (status, presented fields, writes read back
 *  and audited), a role-without-the-grant 403, the other tenant's 404 where
 *  the route takes an id, and a 400 where the route validates a body.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { addDays, todayIso } from '../src/modules/compliance-reports/compliance-reports.derive'
import { SEED, startHarness, type Harness } from './harness'
import { auditFor, client, expectStatus } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>
const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }
const TODAY = todayIso()

type Row = Record<string, unknown> & { _id: string; _version: number; code: string }

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/** The audit rows an export wrote for one entity (an export has no entityId). */
async function exportAudits(entity: string) {
  const reply = await api('owner').get('/api/v1/audit-log', undefined, { query: { limit: 200, q: 'export' } })
  expect(reply.status, reply.text).toBe(200)
  return (reply.body.entries as { action: string; entity: string; entityId: string | null }[]).filter(
    (entry) => entry.action === 'export' && entry.entity === entity,
  )
}

/* ============================================================ obligations */

describe('compliance obligations — record routes', () => {
  async function newObligation(title: string): Promise<Row> {
    return expectStatus(
      await api('owner').post('/api/v1/compliance/obligations', undefined, {
        title,
        regulator: 'Civil Defense',
        category: 'permit',
        dueDate: addDays(TODAY, 30),
      }),
      201,
    ) as Row
  }

  it('GET /compliance/obligations/:id serves the row by id and by code; 403 without the grant; 404 cross-tenant', async () => {
    const row = await newObligation('Civil Defense certificate')
    const byId = expectStatus(await api('manager').get('/api/v1/compliance/obligations/:id', { id: row._id }), 200) as Row
    expect(byId._id).toBe(row._id)
    expect(byId.title).toBe('Civil Defense certificate')
    expect(byId.regulator).toBe('Civil Defense')
    expect(byId.status).toBe('open')
    expect(byId.overdue).toBe(false)
    const byCode = expectStatus(await api('owner').get('/api/v1/compliance/obligations/:id', { id: row.code }), 200) as Row
    expect(byCode._id).toBe(row._id)

    expectStatus(await api('hr').get('/api/v1/compliance/obligations/:id', { id: row._id }), 403)
    expectStatus(await api('technician').get('/api/v1/compliance/obligations/:id', { id: row._id }), 403)
    expectStatus(await api('owner', OTHER).get('/api/v1/compliance/obligations/:id', { id: row._id }), 404)
  })

  it('PATCH /compliance/obligations/:id writes, bumps the version, derives metAt, audits; refuses 403/404/400/409', async () => {
    const row = await newObligation('ZATCA VAT filing')
    const moved = expectStatus(
      await api('manager').patch('/api/v1/compliance/obligations/:id', { id: row._id }, {
        status: 'met',
        evidenceNote: 'Filing receipt 2026-Q3',
      }),
      200,
    ) as Row
    expect(moved.status).toBe('met')
    expect(moved.evidenceNote).toBe('Filing receipt 2026-Q3')
    expect(moved.metAt).toEqual(expect.any(String))
    expect(moved._version).toBeGreaterThan(row._version)
    const reread = expectStatus(await api('owner').get('/api/v1/compliance/obligations/:id', { id: row._id }), 200) as Row
    expect(reread.status).toBe('met')
    expect(reread._version).toBe(moved._version)
    expect(await auditFor(api('owner'), row._id, 'update')).toHaveLength(1)

    /* met → waived skips the reopening the transition table demands. */
    const illegal = await api('owner').patch('/api/v1/compliance/obligations/:id', { id: row._id }, { status: 'waived' })
    expect(illegal.status, illegal.text).toBe(422)

    expectStatus(await api('hr').patch('/api/v1/compliance/obligations/:id', { id: row._id }, { notes: 'x' }), 403)
    expectStatus(await api('owner', OTHER).patch('/api/v1/compliance/obligations/:id', { id: row._id }, { notes: 'x' }), 404)
    expectStatus(await api('owner').patch('/api/v1/compliance/obligations/:id', { id: row._id }, { dueDate: 'not-a-date' }), 400)
    expectStatus(await api('owner').patch('/api/v1/compliance/obligations/:id', { id: row._id }, { orgId: SEED.otherOrgId }), 400)
    /* A stale If-Match-Version is a 409, not a silent overwrite. */
    expectStatus(
      await api('owner').patch('/api/v1/compliance/obligations/:id', { id: row._id }, { notes: 'stale' }, {
        headers: { 'if-match-version': String(row._version) },
      }),
      409,
    )
    const unchanged = expectStatus(await api('owner').get('/api/v1/compliance/obligations/:id', { id: row._id }), 200) as Row
    expect(unchanged.notes).toBeNull()
  })

  it('DELETE /compliance/obligations/:id is soft and owner-only; manager 403; cross-tenant 404', async () => {
    const row = await newObligation('Municipal licence renewal')
    expectStatus(await api('manager').delete('/api/v1/compliance/obligations/:id', { id: row._id }), 403)
    expectStatus(await api('owner', OTHER).delete('/api/v1/compliance/obligations/:id', { id: row._id }), 404)
    expectStatus(await api('owner').get('/api/v1/compliance/obligations/:id', { id: row._id }), 200)

    const gone = await api('owner').delete('/api/v1/compliance/obligations/:id', { id: row._id })
    expect(gone.status, gone.text).toBe(204)
    expectStatus(await api('owner').get('/api/v1/compliance/obligations/:id', { id: row._id }), 404)
    expect(await auditFor(api('owner'), row._id, 'delete')).toHaveLength(1)
    /* Deleting twice finds nothing to delete. */
    expectStatus(await api('owner').delete('/api/v1/compliance/obligations/:id', { id: row._id }), 404)
  })

  it('POST /compliance/obligations/bulk-update patches every row; 403 for hr; 404 cross-tenant poisons the batch; 400 on a bad body', async () => {
    const a = await newObligation('Bulk A')
    const b = await newObligation('Bulk B')
    const ids = [a._id, b._id]
    expectStatus(await api('hr').post('/api/v1/compliance/obligations/bulk-update', undefined, { ids, patch: { ownerName: 'X' } }), 403)
    expectStatus(
      await api('owner', OTHER).post('/api/v1/compliance/obligations/bulk-update', undefined, { ids, patch: { ownerName: 'X' } }),
      404,
    )
    expectStatus(await api('owner').post('/api/v1/compliance/obligations/bulk-update', undefined, { ids: 'nope', patch: {} }), 400)
    expectStatus(
      await api('owner').post('/api/v1/compliance/obligations/bulk-update', undefined, { ids, patch: { category: 'astrology' } }),
      400,
    )

    const updated = expectStatus(
      await api('manager').post('/api/v1/compliance/obligations/bulk-update', undefined, {
        ids,
        patch: { ownerName: 'Khalid Al-Harbi' },
      }),
      200,
    ) as { rows: Row[] }
    expect(updated.rows.map((r) => r._id)).toEqual(ids)
    for (const [index, row] of updated.rows.entries()) {
      expect(row.ownerName).toBe('Khalid Al-Harbi')
      expect(row.title).toBe(index === 0 ? 'Bulk A' : 'Bulk B')
      const reread = expectStatus(await api('owner').get('/api/v1/compliance/obligations/:id', { id: row._id }), 200) as Row
      expect(reread.ownerName).toBe('Khalid Al-Harbi')
      expect(await auditFor(api('owner'), row._id, 'bulk_update')).toHaveLength(1)
    }
  })

  it('POST /compliance/obligations/bulk-delete soft-deletes for owner; manager 403; 404 cross-tenant; 400 on a bad body', async () => {
    const a = await newObligation('Delete A')
    const b = await newObligation('Delete B')
    expectStatus(await api('manager').post('/api/v1/compliance/obligations/bulk-delete', undefined, { ids: [a._id] }), 403)
    expectStatus(await api('owner', OTHER).post('/api/v1/compliance/obligations/bulk-delete', undefined, { ids: [a._id] }), 404)
    expectStatus(await api('owner').post('/api/v1/compliance/obligations/bulk-delete', undefined, { ids: [] }), 400)

    expect(
      expectStatus(await api('owner').post('/api/v1/compliance/obligations/bulk-delete', undefined, { ids: [a._id] }), 200),
    ).toEqual({ deleted: 1 })
    expectStatus(await api('owner').get('/api/v1/compliance/obligations/:id', { id: a._id }), 404)
    expectStatus(await api('owner').get('/api/v1/compliance/obligations/:id', { id: b._id }), 200)
    const listed = expectStatus(await api('owner').get('/api/v1/compliance/obligations', undefined, { query: { pageSize: 200 } }), 200) as {
      rows: Row[]
    }
    expect(listed.rows.map((r) => r._id)).not.toContain(a._id)
    expect(await auditFor(api('owner'), a._id, 'bulk_delete')).toHaveLength(1)
  })

  it('GET /compliance/obligations/export ships every row as CSV for owner and audits it; manager (v, no x) 403', async () => {
    await newObligation('=HYPERLINK("x") export probe')
    const total = (expectStatus(await api('owner').get('/api/v1/compliance/obligations'), 200) as { page: { total: number } }).page
      .total
    const before = (await exportAudits('compliance_obligation')).length
    const csv = await api('owner').get('/api/v1/compliance/obligations/export')
    expect(csv.status, csv.text).toBe(200)
    expect(String(csv.headers['content-type'])).toContain('text/csv')
    expect(String(csv.headers['content-disposition'])).toContain('compliance_obligation-')
    const lines = csv.text.split('\r\n').filter((line) => line.length > 0)
    expect(lines.length - 1).toBe(total)
    expect(lines[0]).toContain('regulator')
    /* The formula lead is neutralised, not shipped live. */
    expect(csv.text).toContain(`'=HYPERLINK`)
    expect((await exportAudits('compliance_obligation')).length).toBe(before + 1)

    expectStatus(await api('manager').get('/api/v1/compliance/obligations/export'), 403)
    expectStatus(await api('hr').get('/api/v1/compliance/obligations/export'), 403)
  })
})

/* ======================================================== waste disposals */

describe('waste disposals — record routes', () => {
  async function newDisposal(carrierName: string): Promise<Row> {
    return expectStatus(
      await api('owner').post('/api/v1/environment/waste-disposals', undefined, {
        wasteType: 'used_oil',
        quantity: 200,
        unit: 'litre',
        method: 'recycled',
        carrierName,
        costHalalas: 15_000,
      }),
      201,
    ) as Row
  }

  it('GET /environment/waste-disposals/:id serves the row with money in halalas; 403 without the grant; 404 cross-tenant', async () => {
    const row = await newDisposal('Green Carrier Co')
    const read = expectStatus(await api('manager').get('/api/v1/environment/waste-disposals/:id', { id: row._id }), 200) as Row
    expect(read._id).toBe(row._id)
    expect(read.code).toMatch(/^WST-/)
    expect(read.carrierName).toBe('Green Carrier Co')
    expect(read.costHalalas).toBe(15_000)
    expect(read.status).toBe('pending_collection')
    expectStatus(await api('accountant').get('/api/v1/environment/waste-disposals/:id', { id: row._id }), 403)
    expectStatus(await api('owner', OTHER).get('/api/v1/environment/waste-disposals/:id', { id: row._id }), 404)
  })

  it('PATCH /environment/waste-disposals/:id moves along the table with its evidence; refuses 403/404/400/422', async () => {
    const row = await newDisposal('Manifest Movers')
    /* Entering `collected` needs the collection date. */
    expectStatus(await api('manager').patch('/api/v1/environment/waste-disposals/:id', { id: row._id }, { status: 'collected' }), 422)
    const collected = expectStatus(
      await api('manager').patch('/api/v1/environment/waste-disposals/:id', { id: row._id }, {
        status: 'collected',
        collectedOn: TODAY,
      }),
      200,
    ) as Row
    expect(collected.status).toBe('collected')
    expect(collected.collectedOn).toBe(TODAY)
    /* Entering `confirmed` needs the manifest. */
    expectStatus(await api('owner').patch('/api/v1/environment/waste-disposals/:id', { id: row._id }, { status: 'confirmed' }), 422)
    const confirmed = expectStatus(
      await api('owner').patch('/api/v1/environment/waste-disposals/:id', { id: row._id }, {
        status: 'confirmed',
        manifestRef: 'MAN-2026-0042',
      }),
      200,
    ) as Row
    expect(confirmed.confirmedAt).toEqual(expect.any(String))
    const reread = expectStatus(await api('owner').get('/api/v1/environment/waste-disposals/:id', { id: row._id }), 200) as Row
    expect(reread.status).toBe('confirmed')
    expect(reread.manifestRef).toBe('MAN-2026-0042')
    expect(await auditFor(api('owner'), row._id, 'update')).toHaveLength(2)

    expectStatus(await api('hr').patch('/api/v1/environment/waste-disposals/:id', { id: row._id }, { notes: 'x' }), 403)
    expectStatus(await api('owner', OTHER).patch('/api/v1/environment/waste-disposals/:id', { id: row._id }, { notes: 'x' }), 404)
    expectStatus(await api('owner').patch('/api/v1/environment/waste-disposals/:id', { id: row._id }, { quantity: 0 }), 400)
    expectStatus(await api('owner').patch('/api/v1/environment/waste-disposals/:id', { id: row._id }, { costHalalas: 1.5 }), 400)
  })

  it('DELETE /environment/waste-disposals/:id is soft and owner-only; manager 403; cross-tenant 404', async () => {
    const row = await newDisposal('Delete Carrier')
    expectStatus(await api('manager').delete('/api/v1/environment/waste-disposals/:id', { id: row._id }), 403)
    expectStatus(await api('owner', OTHER).delete('/api/v1/environment/waste-disposals/:id', { id: row._id }), 404)
    const gone = await api('owner').delete('/api/v1/environment/waste-disposals/:id', { id: row._id })
    expect(gone.status, gone.text).toBe(204)
    expectStatus(await api('owner').get('/api/v1/environment/waste-disposals/:id', { id: row._id }), 404)
    expect(await auditFor(api('owner'), row._id, 'delete')).toHaveLength(1)
  })

  it('POST /environment/waste-disposals/bulk-update patches every row; hr 403; 404 cross-tenant; 400 on a bad patch', async () => {
    const a = await newDisposal('Bulk Carrier A')
    const b = await newDisposal('Bulk Carrier B')
    const ids = [a._id, b._id]
    expectStatus(await api('hr').post('/api/v1/environment/waste-disposals/bulk-update', undefined, { ids, patch: { notes: 'x' } }), 403)
    expectStatus(
      await api('owner', OTHER).post('/api/v1/environment/waste-disposals/bulk-update', undefined, { ids, patch: { notes: 'x' } }),
      404,
    )
    expectStatus(
      await api('owner').post('/api/v1/environment/waste-disposals/bulk-update', undefined, { ids, patch: { unit: 'barrel' } }),
      400,
    )
    const updated = expectStatus(
      await api('manager').post('/api/v1/environment/waste-disposals/bulk-update', undefined, {
        ids,
        patch: { carrierLicence: 'NCEC-77801' },
      }),
      200,
    ) as { rows: Row[] }
    expect(updated.rows.map((r) => r._id)).toEqual(ids)
    for (const row of updated.rows) {
      expect(row.carrierLicence).toBe('NCEC-77801')
      /* A partial patch must not reset the money column. */
      expect(row.costHalalas).toBe(15_000)
      const reread = expectStatus(await api('owner').get('/api/v1/environment/waste-disposals/:id', { id: row._id }), 200) as Row
      expect(reread.carrierLicence).toBe('NCEC-77801')
      expect(await auditFor(api('owner'), row._id, 'bulk_update')).toHaveLength(1)
    }
  })

  it('POST /environment/waste-disposals/bulk-delete soft-deletes for owner; manager 403; 404 cross-tenant; 400 on a bad body', async () => {
    const a = await newDisposal('Bulk Delete A')
    expectStatus(await api('manager').post('/api/v1/environment/waste-disposals/bulk-delete', undefined, { ids: [a._id] }), 403)
    expectStatus(await api('owner', OTHER).post('/api/v1/environment/waste-disposals/bulk-delete', undefined, { ids: [a._id] }), 404)
    expectStatus(await api('owner').post('/api/v1/environment/waste-disposals/bulk-delete', undefined, { ids: ['not-a-ulid'] }), 400)
    expect(
      expectStatus(await api('owner').post('/api/v1/environment/waste-disposals/bulk-delete', undefined, { ids: [a._id] }), 200),
    ).toEqual({ deleted: 1 })
    expectStatus(await api('owner').get('/api/v1/environment/waste-disposals/:id', { id: a._id }), 404)
    expect(await auditFor(api('owner'), a._id, 'bulk_delete')).toHaveLength(1)
  })

  it('GET /environment/waste-disposals/export ships every row as CSV for owner and audits it; manager 403', async () => {
    await newDisposal('Export Carrier')
    const total = (expectStatus(await api('owner').get('/api/v1/environment/waste-disposals'), 200) as { page: { total: number } })
      .page.total
    const before = (await exportAudits('waste_disposal')).length
    const csv = await api('owner').get('/api/v1/environment/waste-disposals/export')
    expect(csv.status, csv.text).toBe(200)
    expect(String(csv.headers['content-type'])).toContain('text/csv')
    const lines = csv.text.split('\r\n').filter((line) => line.length > 0)
    expect(lines.length - 1).toBe(total)
    expect(lines[0]).toContain('costHalalas')
    expect(csv.text).toContain('Export Carrier')
    expect((await exportAudits('waste_disposal')).length).toBe(before + 1)
    expectStatus(await api('manager').get('/api/v1/environment/waste-disposals/export'), 403)
  })
})
