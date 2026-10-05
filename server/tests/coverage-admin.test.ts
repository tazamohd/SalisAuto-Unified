/** Endpoint coverage — the `admin` module's generic record routes for
 *  templates, documents and franchise units.
 *
 *  All three are writable collections in `routes/collections.ts`, gated on
 *  `admin`: `owner` and `superadmin` vcedax, `manager` v, every other role
 *  nothing. `admin-remainder.test.ts` proves each feature's own rules (the
 *  placeholder allowlist, file-signature checks, royalty arithmetic); this file
 *  pins the uniform delete / bulk surface those suites never reached: the happy
 *  path read back and audited, a 403 for a role without the grant, the other
 *  tenant's 404, and a 400 for a body the writer refuses.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ulid } from 'ulid'
import { SEED, startHarness, type Harness } from './harness'
import { auditFor, client, expectStatus } from './route-client'

/* Uploaded bytes go to a throwaway directory, never into the repo. */
const documentDir = mkdtempSync(join(tmpdir(), 'salis-cov-docs-'))
process.env.DOCUMENT_STORAGE_DIR = documentDir

let harness: Harness
let api: ReturnType<typeof client>
const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

type Row = Record<string, unknown> & { _id: string; _version: number }

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
  rmSync(documentDir, { recursive: true, force: true })
})

/* ============================================================== templates */

describe('document templates — delete and bulk routes', () => {
  async function newTemplate(label: string): Promise<Row> {
    return expectStatus(
      await api('owner').post('/api/v1/document-templates', undefined, {
        name: `${label} ${ulid()}`,
        kind: 'sms',
        locale: 'en',
        body: 'Hello {{customer.name}}, your {{vehicle.plate}} is ready.',
      }),
      201,
    ) as Row
  }

  it('DELETE /document-templates/:id is soft for owner; manager (v) 403; cross-tenant 404', async () => {
    const row = await newTemplate('Pickup')
    expectStatus(await api('manager').delete('/api/v1/document-templates/:id', { id: row._id }), 403)
    expectStatus(await api('owner', OTHER).delete('/api/v1/document-templates/:id', { id: row._id }), 404)
    expectStatus(await api('manager').get('/api/v1/document-templates/:id', { id: row._id }), 200)

    const gone = await api('owner').delete('/api/v1/document-templates/:id', { id: row._id })
    expect(gone.status, gone.text).toBe(204)
    expectStatus(await api('owner').get('/api/v1/document-templates/:id', { id: row._id }), 404)
    expect(await auditFor(api('owner'), row._id, 'delete')).toHaveLength(1)
  })

  it('POST /document-templates/bulk-update activates every row; manager 403; 404 cross-tenant; 400 for a subject on sms or an unknown key', async () => {
    const a = await newTemplate('Bulk A')
    const b = await newTemplate('Bulk B')
    const ids = [a._id, b._id]
    expect(a.status).toBe('draft')
    expectStatus(await api('manager').post('/api/v1/document-templates/bulk-update', undefined, { ids, patch: { status: 'active' } }), 403)
    expectStatus(
      await api('owner', OTHER).post('/api/v1/document-templates/bulk-update', undefined, { ids, patch: { status: 'active' } }),
      404,
    )
    /* The merged row is re-checked: an sms template cannot carry a subject. */
    expectStatus(await api('owner').post('/api/v1/document-templates/bulk-update', undefined, { ids, patch: { subject: 'Hi' } }), 400)
    expectStatus(await api('owner').post('/api/v1/document-templates/bulk-update', undefined, { ids, patch: { colour: 'blue' } }), 400)
    /* Nothing moved on the refused attempts. */
    expect((expectStatus(await api('owner').get('/api/v1/document-templates/:id', { id: a._id }), 200) as Row)._version).toBe(a._version)

    const updated = expectStatus(
      await api('owner').post('/api/v1/document-templates/bulk-update', undefined, { ids, patch: { status: 'active' } }),
      200,
    ) as { rows: Row[] }
    expect(updated.rows.map((r) => r._id)).toEqual(ids)
    for (const [index, row] of updated.rows.entries()) {
      expect(row.status).toBe('active')
      expect(row.body).toBe((index === 0 ? a : b).body)
      expect(row.placeholders).toEqual(['customer.name', 'vehicle.plate'])
      const reread = expectStatus(await api('manager').get('/api/v1/document-templates/:id', { id: row._id }), 200) as Row
      expect(reread.status).toBe('active')
      expect(await auditFor(api('owner'), row._id, 'bulk_update')).toHaveLength(1)
    }
  })

  it('POST /document-templates/bulk-delete soft-deletes for owner; manager 403; 404 cross-tenant; 400 on a bad body', async () => {
    const a = await newTemplate('Delete A')
    const b = await newTemplate('Delete B')
    expectStatus(await api('manager').post('/api/v1/document-templates/bulk-delete', undefined, { ids: [a._id] }), 403)
    expectStatus(await api('owner', OTHER).post('/api/v1/document-templates/bulk-delete', undefined, { ids: [a._id] }), 404)
    expectStatus(await api('owner').post('/api/v1/document-templates/bulk-delete', undefined, { ids: 'all' }), 400)
    expect(
      expectStatus(await api('owner').post('/api/v1/document-templates/bulk-delete', undefined, { ids: [a._id] }), 200),
    ).toEqual({ deleted: 1 })
    expectStatus(await api('owner').get('/api/v1/document-templates/:id', { id: a._id }), 404)
    expectStatus(await api('owner').get('/api/v1/document-templates/:id', { id: b._id }), 200)
    expect(await auditFor(api('owner'), a._id, 'bulk_delete')).toHaveLength(1)
  })
})

/* ============================================================== documents */

const PDF = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.from('1 0 obj << >> endobj\n%%EOF\n')])
const BOUNDARY = 'cov-admin-boundary'

async function uploadDocument(title: string): Promise<Row> {
  const token = await harness.token('owner')
  const head = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="scan.pdf"\r\nContent-Type: application/pdf\r\n\r\n`
  const tail = `\r\n--${BOUNDARY}--\r\n`
  const response = await harness.app.inject({
    method: 'POST',
    url: `/api/v1/documents/upload?title=${encodeURIComponent(title)}&category=other`,
    headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
    payload: Buffer.concat([Buffer.from(head), PDF, Buffer.from(tail)]),
  })
  expect(response.statusCode, response.body).toBe(201)
  return response.json() as Row
}

describe('documents — bulk routes', () => {
  it('POST /documents/bulk-update refiles every row, never the file; manager 403; 404 cross-tenant; 400 for a file field', async () => {
    const a = await uploadDocument('Insurance scan A')
    const b = await uploadDocument('Insurance scan B')
    const ids = [a._id, b._id]
    expectStatus(await api('manager').post('/api/v1/documents/bulk-update', undefined, { ids, patch: { category: 'insurance' } }), 403)
    expectStatus(
      await api('owner', OTHER).post('/api/v1/documents/bulk-update', undefined, { ids, patch: { category: 'insurance' } }),
      404,
    )
    /* The bytes, type and size are fixed at upload: the patch schema is strict. */
    expectStatus(await api('owner').post('/api/v1/documents/bulk-update', undefined, { ids, patch: { mimeType: 'image/png' } }), 400)
    expectStatus(await api('owner').post('/api/v1/documents/bulk-update', undefined, { ids, patch: { category: 'astrology' } }), 400)
    /* A link needs both its type and its id. */
    expectStatus(await api('owner').post('/api/v1/documents/bulk-update', undefined, { ids, patch: { entityType: 'vehicle' } }), 400)

    const updated = expectStatus(
      await api('owner').post('/api/v1/documents/bulk-update', undefined, { ids, patch: { category: 'insurance' } }),
      200,
    ) as { rows: Row[] }
    expect(updated.rows.map((r) => r._id)).toEqual(ids)
    for (const [index, row] of updated.rows.entries()) {
      const original = index === 0 ? a : b
      expect(row.category).toBe('insurance')
      expect(row.title).toBe(original.title)
      expect(row.sha256).toBe(original.sha256)
      expect(row.sizeBytes).toBe(PDF.byteLength)
      const reread = expectStatus(await api('manager').get('/api/v1/documents/:id', { id: row._id }), 200) as Row
      expect(reread.category).toBe('insurance')
      expect(await auditFor(api('owner'), row._id, 'bulk_update')).toHaveLength(1)
    }
  })

  it('POST /documents/bulk-delete soft-deletes for owner; manager 403; 404 cross-tenant; 400 on a bad body', async () => {
    const a = await uploadDocument('Disposable A')
    const b = await uploadDocument('Disposable B')
    expectStatus(await api('manager').post('/api/v1/documents/bulk-delete', undefined, { ids: [a._id, b._id] }), 403)
    expectStatus(await api('owner', OTHER).post('/api/v1/documents/bulk-delete', undefined, { ids: [a._id] }), 404)
    expectStatus(await api('owner').post('/api/v1/documents/bulk-delete', undefined, {}), 400)
    expect(expectStatus(await api('owner').post('/api/v1/documents/bulk-delete', undefined, { ids: [a._id, b._id] }), 200)).toEqual({
      deleted: 2,
    })
    for (const id of [a._id, b._id]) {
      expectStatus(await api('owner').get('/api/v1/documents/:id', { id }), 404)
      expect(await auditFor(api('owner'), id, 'bulk_delete')).toHaveLength(1)
    }
  })
})

/* ========================================================= franchise units */

describe('franchise units — delete and bulk routes', () => {
  async function newUnit(branchId: string, franchiseeName: string): Promise<Row> {
    return expectStatus(
      await api('owner').post('/api/v1/franchise/units', undefined, {
        unitBranchId: branchId,
        franchiseeName,
        agreementStart: '2026-01-01',
        agreementEnd: '2028-12-31',
        royaltyRateBps: 500,
        feeHalalas: 1_000_000,
        status: 'active',
      }),
      201,
    ) as Row
  }

  it('POST /franchise/units/bulk-update suspends every row, keeping the money terms; manager 403; 404 cross-tenant; 400/422 on bad terms', async () => {
    const unit = await newUnit(SEED.secondBranchId, 'Bulk Franchisee')
    const ids = [unit._id]
    expectStatus(await api('manager').post('/api/v1/franchise/units/bulk-update', undefined, { ids, patch: { status: 'suspended' } }), 403)
    expectStatus(
      await api('owner', OTHER).post('/api/v1/franchise/units/bulk-update', undefined, { ids, patch: { status: 'suspended' } }),
      404,
    )
    expectStatus(await api('owner').post('/api/v1/franchise/units/bulk-update', undefined, { ids, patch: { royaltyRateBps: 10_001 } }), 400)
    /* The branch is fixed once recorded. */
    expectStatus(
      await api('owner').post('/api/v1/franchise/units/bulk-update', undefined, { ids, patch: { unitBranchId: SEED.mainBranchId } }),
      400,
    )
    /* Checked against the merged row: the stored start is 2026-01-01. */
    expectStatus(
      await api('owner').post('/api/v1/franchise/units/bulk-update', undefined, { ids, patch: { agreementEnd: '2025-06-30' } }),
      422,
    )

    const updated = expectStatus(
      await api('owner').post('/api/v1/franchise/units/bulk-update', undefined, { ids, patch: { status: 'suspended' } }),
      200,
    ) as { rows: Row[] }
    expect(updated.rows).toHaveLength(1)
    const row = updated.rows[0]!
    expect(row.status).toBe('suspended')
    expect(row.royaltyRateBps).toBe(500)
    expect(row.feeHalalas).toBe(1_000_000)
    expect(row.branchId).toBe(SEED.secondBranchId)
    const reread = expectStatus(await api('owner').get('/api/v1/franchise/units/:id', { id: unit._id }), 200) as Row
    expect(reread.status).toBe('suspended')
    /* The unit is branch-owned: a main-branch manager is narrowed away from it (404, not 403). */
    expectStatus(await api('manager').get('/api/v1/franchise/units/:id', { id: unit._id }), 404)
    expect(await auditFor(api('owner'), unit._id, 'bulk_update')).toHaveLength(1)
  })

  it('DELETE /franchise/units/:id is soft and frees the branch; manager 403; cross-tenant 404', async () => {
    const [existing] = (expectStatus(await api('owner').get('/api/v1/franchise/units'), 200) as { rows: Row[] }).rows.filter(
      (r) => r.branchId === SEED.secondBranchId,
    )
    expect(existing, 'the bulk-update test leaves a unit on the second branch').toBeTruthy()
    expectStatus(await api('manager').delete('/api/v1/franchise/units/:id', { id: existing!._id }), 403)
    expectStatus(await api('owner', OTHER).delete('/api/v1/franchise/units/:id', { id: existing!._id }), 404)

    const gone = await api('owner').delete('/api/v1/franchise/units/:id', { id: existing!._id })
    expect(gone.status, gone.text).toBe(204)
    expectStatus(await api('owner').get('/api/v1/franchise/units/:id', { id: existing!._id }), 404)
    expect(await auditFor(api('owner'), existing!._id, 'delete')).toHaveLength(1)
    /* One live unit per branch: with the old one gone, the branch can be franchised again. */
    const again = await newUnit(SEED.secondBranchId, 'Successor Franchisee')
    expect(again.branchId).toBe(SEED.secondBranchId)
  })

  it('POST /franchise/units/bulk-delete soft-deletes for owner; manager 403; 404 cross-tenant; 400 on a bad body', async () => {
    const unit = await newUnit(SEED.mainBranchId, 'Main Branch Franchisee')
    expectStatus(await api('manager').post('/api/v1/franchise/units/bulk-delete', undefined, { ids: [unit._id] }), 403)
    expectStatus(await api('owner', OTHER).post('/api/v1/franchise/units/bulk-delete', undefined, { ids: [unit._id] }), 404)
    expectStatus(await api('owner').post('/api/v1/franchise/units/bulk-delete', undefined, { ids: ['FRN-0001'] }), 400)
    expect(expectStatus(await api('owner').post('/api/v1/franchise/units/bulk-delete', undefined, { ids: [unit._id] }), 200)).toEqual({
      deleted: 1,
    })
    expectStatus(await api('owner').get('/api/v1/franchise/units/:id', { id: unit._id }), 404)
    expect(await auditFor(api('owner'), unit._id, 'bulk_delete')).toHaveLength(1)
  })
})
