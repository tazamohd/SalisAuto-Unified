/** Endpoint coverage — the quality registers' generic-router surface.
 *
 *  `compliance-registers.test.ts` pins the CAPA and calibration *rules*
 *  (transitions, dates, derived status). This file pins the uniform routes
 *  those registers inherit from `routes/collections.ts` and that nothing else
 *  exercised: the detail read, PATCH, DELETE, the two bulk operations and the
 *  CSV export, for nonconformities, calibration equipment and calibration
 *  records.
 *
 *  The grants under test (`packages/contract/src/rbac.ts`, module `quality`):
 *  owner `vcedax`, manager and qc `vce`, everyone else nothing. So qc may read
 *  and edit but neither delete nor export, and manager may not delete — the
 *  `e`-but-not-`d` and `v`-but-not-`x` refusals are the interesting ones.
 *  Another organization's record is a 404, never a 403.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness
type Json = Record<string, unknown>

const tok = (role: RoleId) => h.token(role)
const foreignOwner = () => h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })

function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function created(res: Awaited<ReturnType<typeof call>>): Promise<Json> {
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as Json
}

/** Read straight from PostgreSQL on the auth plane — the claim is that the row
 *  moved, not that a handler returned a body saying so. */
async function deletedAt(table: string, id: string): Promise<string | null> {
  const rows = await withAuthPlane(h.handle.db, async (tx) =>
    (await tx.execute(sql`select deleted_at from ${sql.identifier(table)} where id = ${id}`)) as unknown as {
      deleted_at: string | null
    }[],
  )
  expect(rows.length).toBe(1)
  return rows[0]!.deleted_at
}

const today = () => new Date().toISOString().slice(0, 10)

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

/* ================================================================ nonconformities */

describe('quality nonconformities — detail, edit, delete, bulk, export', () => {
  async function raise(bearer: string, title: string): Promise<Json> {
    return created(await call('POST', '/quality/nonconformities', bearer, { title, severity: 'minor' }))
  }

  it('GET /quality/nonconformities/:id reads one by id or code; refuses no-quality roles; 404s another tenant', async () => {
    const qc = await tok('qc')
    const row = await raise(qc, 'Detail read NCR')
    const byId = await call('GET', `/quality/nonconformities/${String(row._id)}`, qc)
    expect(byId.statusCode, byId.body).toBe(200)
    expect(byId.json()).toMatchObject({ _id: row._id, code: row.code, title: 'Detail read NCR', status: 'raised' })
    /* The register's codeColumn makes the business code an address too. */
    const byCode = await call('GET', `/quality/nonconformities/${String(row.code)}`, qc)
    expect(byCode.statusCode).toBe(200)
    expect((byCode.json() as Json)._id).toBe(row._id)

    expect((await call('GET', `/quality/nonconformities/${String(row._id)}`, await tok('advisor'))).statusCode).toBe(403)
    expect((await call('GET', `/quality/nonconformities/${String(row._id)}`, await foreignOwner())).statusCode).toBe(404)
  })

  it('PATCH /quality/nonconformities/:id edits the row; 400 on a bad enum; 403 without e; 404 cross-tenant', async () => {
    const qc = await tok('qc')
    const row = await raise(qc, 'Patch NCR')
    const res = await call('PATCH', `/quality/nonconformities/${String(row._id)}`, qc, {
      description: 'Found on the second inspection',
      severity: 'major',
    })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ description: 'Found on the second inspection', severity: 'major' })
    const read = (await call('GET', `/quality/nonconformities/${String(row._id)}`, qc)).json() as Json
    expect(read.severity).toBe('major')
    expect(read._version).toBe(Number(row._version) + 1)

    const bad = await call('PATCH', `/quality/nonconformities/${String(row._id)}`, qc, { severity: 'catastrophic' })
    expect(bad.statusCode).toBe(400)
    expect((await call('PATCH', `/quality/nonconformities/${String(row._id)}`, await tok('technician'), { description: 'x' })).statusCode).toBe(403)
    expect((await call('PATCH', `/quality/nonconformities/${String(row._id)}`, await foreignOwner(), { description: 'x' })).statusCode).toBe(404)
    /* Nothing the refusals sent landed. */
    expect(((await call('GET', `/quality/nonconformities/${String(row._id)}`, qc)).json() as Json).description).toBe(
      'Found on the second inspection',
    )
  })

  it('DELETE /quality/nonconformities/:id soft-deletes for the owner only; qc and manager hold no d', async () => {
    const owner = await tok('owner')
    const row = await raise(await tok('qc'), 'Delete NCR')
    expect((await call('DELETE', `/quality/nonconformities/${String(row._id)}`, await tok('qc'))).statusCode).toBe(403)
    expect((await call('DELETE', `/quality/nonconformities/${String(row._id)}`, await tok('manager'))).statusCode).toBe(403)
    expect((await call('DELETE', `/quality/nonconformities/${String(row._id)}`, await foreignOwner())).statusCode).toBe(404)
    expect(await deletedAt('quality_nonconformities', String(row._id))).toBeNull()

    const res = await call('DELETE', `/quality/nonconformities/${String(row._id)}`, owner)
    expect(res.statusCode, res.body).toBe(204)
    expect(await deletedAt('quality_nonconformities', String(row._id))).not.toBeNull()
    expect((await call('GET', `/quality/nonconformities/${String(row._id)}`, owner)).statusCode).toBe(404)
  })

  it('POST /quality/nonconformities/bulk-update patches every id; 400 on a malformed body or patch; 403/404 refusals', async () => {
    const qc = await tok('qc')
    const a = await raise(qc, 'Bulk A')
    const b = await raise(qc, 'Bulk B')
    const res = await call('POST', '/quality/nonconformities/bulk-update', qc, {
      ids: [a._id, b._id],
      patch: { actionDueDate: '2031-01-31' },
    })
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as { rows: Json[] }).rows).toHaveLength(2)
    for (const row of [a, b]) {
      const read = (await call('GET', `/quality/nonconformities/${String(row._id)}`, qc)).json() as Json
      expect(read.actionDueDate).toBe('2031-01-31')
    }

    expect((await call('POST', '/quality/nonconformities/bulk-update', qc, { ids: [], patch: {} })).statusCode).toBe(400)
    expect(
      (await call('POST', '/quality/nonconformities/bulk-update', qc, { ids: [a._id], patch: { severity: 'catastrophic' } })).statusCode,
    ).toBe(400)
    expect(
      (await call('POST', '/quality/nonconformities/bulk-update', await tok('parts'), { ids: [a._id], patch: { description: 'x' } })).statusCode,
    ).toBe(403)
    expect(
      (await call('POST', '/quality/nonconformities/bulk-update', await foreignOwner(), { ids: [a._id], patch: { description: 'x' } })).statusCode,
    ).toBe(404)
  })

  it('POST /quality/nonconformities/bulk-delete soft-deletes the set for the owner; 400/403/404 refusals write nothing', async () => {
    const owner = await tok('owner')
    const a = await raise(owner, 'Bulk delete A')
    const b = await raise(owner, 'Bulk delete B')
    expect((await call('POST', '/quality/nonconformities/bulk-delete', owner, { ids: 'nope' })).statusCode).toBe(400)
    expect((await call('POST', '/quality/nonconformities/bulk-delete', await tok('qc'), { ids: [a._id] })).statusCode).toBe(403)
    expect((await call('POST', '/quality/nonconformities/bulk-delete', await foreignOwner(), { ids: [a._id] })).statusCode).toBe(404)
    expect(await deletedAt('quality_nonconformities', String(a._id))).toBeNull()

    const res = await call('POST', '/quality/nonconformities/bulk-delete', owner, { ids: [a._id, b._id] })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toEqual({ deleted: 2 })
    expect(await deletedAt('quality_nonconformities', String(a._id))).not.toBeNull()
    expect(await deletedAt('quality_nonconformities', String(b._id))).not.toBeNull()
  })

  it('GET /quality/nonconformities/export serves CSV to the owner; qc (v without x) is refused', async () => {
    const owner = await tok('owner')
    const row = await raise(owner, 'Exported NCR')
    const res = await call('GET', '/quality/nonconformities/export', owner)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.headers['content-type']).toMatch(/^text\/csv/)
    expect(res.body.split('\r\n')[0]).toContain('code')
    expect(res.body).toContain(String(row.code))
    expect((await call('GET', '/quality/nonconformities/export', await tok('qc'))).statusCode).toBe(403)
    /* Tenant scoping holds on the file: the neighbour's export lacks our row. */
    const foreign = await call('GET', '/quality/nonconformities/export', await foreignOwner())
    expect(foreign.statusCode).toBe(200)
    expect(foreign.body).not.toContain(String(row.code))
  })
})

/* ================================================================ calibration equipment */

describe('calibration equipment — detail, edit, delete, bulk, export', () => {
  async function equip(bearer: string, name: string): Promise<Json> {
    return created(await call('POST', '/quality/calibration/equipment', bearer, { name, intervalDays: 365 }))
  }

  it('GET /quality/calibration/equipment/:id reads one; 403 without quality; 404 cross-tenant', async () => {
    const qc = await tok('qc')
    const tool = await equip(qc, 'Detail torque wrench')
    const res = await call('GET', `/quality/calibration/equipment/${String(tool._id)}`, qc)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ _id: tool._id, code: tool.code, name: 'Detail torque wrench', status: 'active', intervalDays: 365 })
    expect((await call('GET', `/quality/calibration/equipment/${String(tool._id)}`, await tok('hr'))).statusCode).toBe(403)
    expect((await call('GET', `/quality/calibration/equipment/${String(tool._id)}`, await foreignOwner())).statusCode).toBe(404)
  })

  it('PATCH /quality/calibration/equipment/:id edits; 400 on a zero interval; 403/404 refusals', async () => {
    const qc = await tok('qc')
    const tool = await equip(qc, 'Patch multimeter')
    const res = await call('PATCH', `/quality/calibration/equipment/${String(tool._id)}`, qc, { location: 'Bay 4', intervalDays: 180 })
    expect(res.statusCode, res.body).toBe(200)
    const read = (await call('GET', `/quality/calibration/equipment/${String(tool._id)}`, qc)).json() as Json
    expect(read).toMatchObject({ location: 'Bay 4', intervalDays: 180 })

    expect((await call('PATCH', `/quality/calibration/equipment/${String(tool._id)}`, qc, { intervalDays: 0 })).statusCode).toBe(400)
    expect((await call('PATCH', `/quality/calibration/equipment/${String(tool._id)}`, await tok('advisor'), { location: 'X' })).statusCode).toBe(403)
    expect((await call('PATCH', `/quality/calibration/equipment/${String(tool._id)}`, await foreignOwner(), { location: 'X' })).statusCode).toBe(404)
  })

  it('DELETE /quality/calibration/equipment/:id is the owner’s alone', async () => {
    const owner = await tok('owner')
    const tool = await equip(owner, 'Delete gauge')
    expect((await call('DELETE', `/quality/calibration/equipment/${String(tool._id)}`, await tok('manager'))).statusCode).toBe(403)
    expect((await call('DELETE', `/quality/calibration/equipment/${String(tool._id)}`, await foreignOwner())).statusCode).toBe(404)
    expect(await deletedAt('calibration_equipment', String(tool._id))).toBeNull()
    expect((await call('DELETE', `/quality/calibration/equipment/${String(tool._id)}`, owner)).statusCode).toBe(204)
    expect(await deletedAt('calibration_equipment', String(tool._id))).not.toBeNull()
    expect((await call('GET', `/quality/calibration/equipment/${String(tool._id)}`, owner)).statusCode).toBe(404)
  })

  it('POST /quality/calibration/equipment/bulk-update patches the set; the lifecycle still applies per row', async () => {
    const qc = await tok('qc')
    const a = await equip(qc, 'Bulk caliper A')
    const b = await equip(qc, 'Bulk caliper B')
    const res = await call('POST', '/quality/calibration/equipment/bulk-update', qc, {
      ids: [a._id, b._id],
      patch: { status: 'out_of_service' },
    })
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as { rows: Json[] }).rows.map((r) => r.status)).toEqual(['out_of_service', 'out_of_service'])
    expect(((await call('GET', `/quality/calibration/equipment/${String(b._id)}`, qc)).json() as Json).status).toBe('out_of_service')

    expect((await call('POST', '/quality/calibration/equipment/bulk-update', qc, { ids: [a._id] })).statusCode).toBe(400)
    expect(
      (await call('POST', '/quality/calibration/equipment/bulk-update', qc, { ids: [a._id], patch: { status: 'broken' } })).statusCode,
    ).toBe(400)
    expect(
      (await call('POST', '/quality/calibration/equipment/bulk-update', await tok('technician'), { ids: [a._id], patch: { location: 'x' } })).statusCode,
    ).toBe(403)
    expect(
      (await call('POST', '/quality/calibration/equipment/bulk-update', await foreignOwner(), { ids: [a._id], patch: { location: 'x' } })).statusCode,
    ).toBe(404)
  })

  it('POST /quality/calibration/equipment/bulk-delete soft-deletes for the owner; refusals write nothing', async () => {
    const owner = await tok('owner')
    const a = await equip(owner, 'Bulk delete lift A')
    const b = await equip(owner, 'Bulk delete lift B')
    expect((await call('POST', '/quality/calibration/equipment/bulk-delete', owner, { ids: [] })).statusCode).toBe(400)
    expect((await call('POST', '/quality/calibration/equipment/bulk-delete', await tok('qc'), { ids: [a._id] })).statusCode).toBe(403)
    expect((await call('POST', '/quality/calibration/equipment/bulk-delete', await foreignOwner(), { ids: [a._id] })).statusCode).toBe(404)
    expect(await deletedAt('calibration_equipment', String(a._id))).toBeNull()
    const res = await call('POST', '/quality/calibration/equipment/bulk-delete', owner, { ids: [a._id, b._id] })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toEqual({ deleted: 2 })
    expect(await deletedAt('calibration_equipment', String(b._id))).not.toBeNull()
  })

  it('GET /quality/calibration/equipment/export serves CSV to the owner; manager (v without x) is refused', async () => {
    const owner = await tok('owner')
    const tool = await equip(owner, 'Exported brake tester')
    const res = await call('GET', '/quality/calibration/equipment/export', owner)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.headers['content-type']).toMatch(/^text\/csv/)
    expect(res.headers['content-disposition']).toMatch(/calibration_equipment-\d{4}-\d{2}-\d{2}\.csv/)
    expect(res.body).toContain(String(tool.code))
    expect((await call('GET', '/quality/calibration/equipment/export', await tok('manager'))).statusCode).toBe(403)
  })
})

/* ================================================================ calibration records */

describe('calibration records — detail, edit, delete, bulk, export', () => {
  let toolId = ''
  let toolCode = ''

  beforeAll(async () => {
    const tool = await created(
      await call('POST', '/quality/calibration/equipment', await tok('qc'), { name: 'Record host wrench', intervalDays: 365 }),
    )
    toolId = String(tool._id)
    toolCode = String(tool.code)
  })

  async function record(bearer: string, performedBy: string): Promise<Json> {
    return created(
      await call('POST', '/quality/calibration/records', bearer, {
        equipmentId: toolId,
        calibratedOn: today(),
        performedBy,
        result: 'pass',
      }),
    )
  }

  it('GET /quality/calibration/records/:id reads one with the tool code; 403/404 refusals', async () => {
    const qc = await tok('qc')
    const rec = await record(qc, 'Detail Lab')
    const res = await call('GET', `/quality/calibration/records/${String(rec._id)}`, qc)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ _id: rec._id, equipmentId: toolId, equipmentCode: toolCode, performedBy: 'Detail Lab', result: 'pass' })
    expect((await call('GET', `/quality/calibration/records/${String(rec._id)}`, await tok('accountant'))).statusCode).toBe(403)
    expect((await call('GET', `/quality/calibration/records/${String(rec._id)}`, await foreignOwner())).statusCode).toBe(404)
  })

  it('PATCH /quality/calibration/records/:id edits; 400 on an unknown result; 422 on a future date; 403/404 refusals', async () => {
    const qc = await tok('qc')
    const rec = await record(qc, 'Patch Lab')
    const res = await call('PATCH', `/quality/calibration/records/${String(rec._id)}`, qc, { certificateRef: 'CERT-7781', result: 'adjusted' })
    expect(res.statusCode, res.body).toBe(200)
    const read = (await call('GET', `/quality/calibration/records/${String(rec._id)}`, qc)).json() as Json
    expect(read).toMatchObject({ certificateRef: 'CERT-7781', result: 'adjusted' })

    expect((await call('PATCH', `/quality/calibration/records/${String(rec._id)}`, qc, { result: 'maybe' })).statusCode).toBe(400)
    expect((await call('PATCH', `/quality/calibration/records/${String(rec._id)}`, qc, { calibratedOn: '2999-01-01' })).statusCode).toBe(422)
    expect((await call('PATCH', `/quality/calibration/records/${String(rec._id)}`, await tok('frontdesk'), { notes: 'x' })).statusCode).toBe(403)
    expect((await call('PATCH', `/quality/calibration/records/${String(rec._id)}`, await foreignOwner(), { notes: 'x' })).statusCode).toBe(404)
  })

  it('DELETE /quality/calibration/records/:id is the owner’s alone', async () => {
    const owner = await tok('owner')
    const rec = await record(owner, 'Delete Lab')
    expect((await call('DELETE', `/quality/calibration/records/${String(rec._id)}`, await tok('qc'))).statusCode).toBe(403)
    expect((await call('DELETE', `/quality/calibration/records/${String(rec._id)}`, await foreignOwner())).statusCode).toBe(404)
    expect(await deletedAt('calibration_records', String(rec._id))).toBeNull()
    expect((await call('DELETE', `/quality/calibration/records/${String(rec._id)}`, owner)).statusCode).toBe(204)
    expect(await deletedAt('calibration_records', String(rec._id))).not.toBeNull()
  })

  it('POST /quality/calibration/records/bulk-update patches the set; 400/403/404 refusals', async () => {
    const qc = await tok('qc')
    const a = await record(qc, 'Bulk Lab A')
    const b = await record(qc, 'Bulk Lab B')
    const res = await call('POST', '/quality/calibration/records/bulk-update', qc, { ids: [a._id, b._id], patch: { notes: 'Reviewed' } })
    expect(res.statusCode, res.body).toBe(200)
    for (const row of [a, b]) {
      expect(((await call('GET', `/quality/calibration/records/${String(row._id)}`, qc)).json() as Json).notes).toBe('Reviewed')
    }
    expect((await call('POST', '/quality/calibration/records/bulk-update', qc, { ids: ['not-a-ulid'], patch: {} })).statusCode).toBe(400)
    expect((await call('POST', '/quality/calibration/records/bulk-update', qc, { ids: [a._id], patch: { result: 'maybe' } })).statusCode).toBe(400)
    expect((await call('POST', '/quality/calibration/records/bulk-update', await tok('parts'), { ids: [a._id], patch: { notes: 'x' } })).statusCode).toBe(403)
    expect((await call('POST', '/quality/calibration/records/bulk-update', await foreignOwner(), { ids: [a._id], patch: { notes: 'x' } })).statusCode).toBe(404)
  })

  it('POST /quality/calibration/records/bulk-delete soft-deletes for the owner; refusals write nothing', async () => {
    const owner = await tok('owner')
    const a = await record(owner, 'Bulk delete Lab A')
    expect((await call('POST', '/quality/calibration/records/bulk-delete', owner, {})).statusCode).toBe(400)
    expect((await call('POST', '/quality/calibration/records/bulk-delete', await tok('manager'), { ids: [a._id] })).statusCode).toBe(403)
    expect((await call('POST', '/quality/calibration/records/bulk-delete', await foreignOwner(), { ids: [a._id] })).statusCode).toBe(404)
    expect(await deletedAt('calibration_records', String(a._id))).toBeNull()
    const res = await call('POST', '/quality/calibration/records/bulk-delete', owner, { ids: [a._id] })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toEqual({ deleted: 1 })
    expect(await deletedAt('calibration_records', String(a._id))).not.toBeNull()
  })

  it('GET /quality/calibration/records/export serves CSV to the owner; qc is refused', async () => {
    const owner = await tok('owner')
    await record(owner, 'Exported Lab Riyadh')
    const res = await call('GET', '/quality/calibration/records/export', owner)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.headers['content-type']).toMatch(/^text\/csv/)
    expect(res.body).toContain('Exported Lab Riyadh')
    expect(res.body).toContain(toolCode)
    expect((await call('GET', '/quality/calibration/records/export', await tok('qc'))).statusCode).toBe(403)
  })
})
