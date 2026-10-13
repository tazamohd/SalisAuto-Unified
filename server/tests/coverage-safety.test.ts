/** Endpoint coverage — the safety incident log's generic record routes.
 *
 *  `safety/incidents` is a writable collection on the `safety` module:
 *  `owner` vcedax, `manager` vce, `hr` and `superadmin` v, everyone else
 *  nothing. The branch is the reporter's own (from the token) and `r_branch`
 *  narrows a branch-scoped role to it. `compliance-registers.test.ts` proves
 *  the lifecycle; this file pins the record surface: detail read, PATCH,
 *  DELETE, bulk-update, bulk-delete and export — each with its happy path, a
 *  403 for a role without the grant, the other tenant's 404 and a 400 where a
 *  body is validated.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED, startHarness, type Harness } from './harness'
import { auditFor, client, expectStatus } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>
const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

type Row = Record<string, unknown> & { _id: string; _version: number; code: string }

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const AN_HOUR_AGO = () => new Date(Date.now() - 3_600_000).toISOString()

async function newIncident(description: string): Promise<Row> {
  return expectStatus(
    await api('manager').post('/api/v1/safety/incidents', undefined, {
      occurredAt: AN_HOUR_AGO(),
      location: 'Bay 3',
      severity: 'minor',
      injury: false,
      description,
    }),
    201,
  ) as Row
}

describe('safety incidents — record routes', () => {
  it('GET /safety/incidents/:id serves the row (hr may read); technician 403; cross-tenant 404', async () => {
    const row = await newIncident('Slipped on spilled coolant')
    expect(row.code).toMatch(/^INC-/)
    const read = expectStatus(await api('hr').get('/api/v1/safety/incidents/:id', { id: row._id }), 200) as Row
    expect(read._id).toBe(row._id)
    expect(read.description).toBe('Slipped on spilled coolant')
    expect(read.status).toBe('reported')
    expect(read.branchId).toBe(SEED.mainBranchId)
    expect(read.reportedByName).toBe('manager tester')
    const byCode = expectStatus(await api('owner').get('/api/v1/safety/incidents/:id', { id: row.code }), 200) as Row
    expect(byCode._id).toBe(row._id)

    expectStatus(await api('technician').get('/api/v1/safety/incidents/:id', { id: row._id }), 403)
    expectStatus(await api('owner', OTHER).get('/api/v1/safety/incidents/:id', { id: row._id }), 404)
    /* Branch narrowing: a manager of the second branch cannot see the main branch's incident. */
    expectStatus(await api('manager', { branchId: SEED.secondBranchId }).get('/api/v1/safety/incidents/:id', { id: row._id }), 404)
  })

  it('PATCH /safety/incidents/:id walks the lifecycle with its evidence; refuses 403/404/400/422', async () => {
    const row = await newIncident('Jack stand gave way')
    const investigating = expectStatus(
      await api('manager').patch('/api/v1/safety/incidents/:id', { id: row._id }, {
        status: 'investigating',
        rootCause: 'Worn locking pin',
      }),
      200,
    ) as Row
    expect(investigating.status).toBe('investigating')
    expect(investigating.rootCause).toBe('Worn locking pin')
    expect(investigating._version).toBeGreaterThan(row._version)
    /* Entering `actions` needs the corrective actions recorded. */
    expectStatus(await api('manager').patch('/api/v1/safety/incidents/:id', { id: row._id }, { status: 'actions' }), 422)
    /* reported → closed style skips are refused by the table. */
    expectStatus(await api('manager').patch('/api/v1/safety/incidents/:id', { id: row._id }, { status: 'closed' }), 422)
    const reread = expectStatus(await api('owner').get('/api/v1/safety/incidents/:id', { id: row._id }), 200) as Row
    expect(reread.status).toBe('investigating')
    expect(reread.closedAt).toBeNull()
    expect(await auditFor(api('owner'), row._id, 'update')).toHaveLength(1)

    expectStatus(await api('hr').patch('/api/v1/safety/incidents/:id', { id: row._id }, { location: 'Bay 4' }), 403)
    expectStatus(await api('owner', OTHER).patch('/api/v1/safety/incidents/:id', { id: row._id }, { location: 'Bay 4' }), 404)
    expectStatus(await api('owner').patch('/api/v1/safety/incidents/:id', { id: row._id }, { severity: 'apocalyptic' }), 400)
    expectStatus(await api('owner').patch('/api/v1/safety/incidents/:id', { id: row._id }, { description: '' }), 400)
    /* An incident cannot have happened in the future. */
    expectStatus(
      await api('owner').patch('/api/v1/safety/incidents/:id', { id: row._id }, {
        occurredAt: new Date(Date.now() + 86_400_000).toISOString(),
      }),
      422,
    )
  })

  it('DELETE /safety/incidents/:id is soft and owner-only; manager (vce) 403; cross-tenant 404', async () => {
    const row = await newIncident('Paint booth fumes alarm')
    expectStatus(await api('manager').delete('/api/v1/safety/incidents/:id', { id: row._id }), 403)
    expectStatus(await api('owner', OTHER).delete('/api/v1/safety/incidents/:id', { id: row._id }), 404)
    const gone = await api('owner').delete('/api/v1/safety/incidents/:id', { id: row._id })
    expect(gone.status, gone.text).toBe(204)
    expectStatus(await api('owner').get('/api/v1/safety/incidents/:id', { id: row._id }), 404)
    expect(await auditFor(api('owner'), row._id, 'delete')).toHaveLength(1)
  })

  it('POST /safety/incidents/bulk-update patches every row; hr 403; 404 cross-tenant; 400 on a bad patch', async () => {
    const a = await newIncident('Bulk incident A')
    const b = await newIncident('Bulk incident B')
    const ids = [a._id, b._id]
    expectStatus(await api('hr').post('/api/v1/safety/incidents/bulk-update', undefined, { ids, patch: { location: 'Yard' } }), 403)
    expectStatus(
      await api('owner', OTHER).post('/api/v1/safety/incidents/bulk-update', undefined, { ids, patch: { location: 'Yard' } }),
      404,
    )
    expectStatus(await api('owner').post('/api/v1/safety/incidents/bulk-update', undefined, { ids, patch: { injury: 'maybe' } }), 400)
    expectStatus(await api('owner').post('/api/v1/safety/incidents/bulk-update', undefined, { patch: { location: 'Yard' } }), 400)

    const updated = expectStatus(
      await api('manager').post('/api/v1/safety/incidents/bulk-update', undefined, { ids, patch: { location: 'Wash bay' } }),
      200,
    ) as { rows: Row[] }
    expect(updated.rows.map((r) => r._id)).toEqual(ids)
    for (const [index, row] of updated.rows.entries()) {
      expect(row.location).toBe('Wash bay')
      expect(row.description).toBe(index === 0 ? 'Bulk incident A' : 'Bulk incident B')
      expect(row.severity).toBe('minor')
      const reread = expectStatus(await api('owner').get('/api/v1/safety/incidents/:id', { id: row._id }), 200) as Row
      expect(reread.location).toBe('Wash bay')
      expect(await auditFor(api('owner'), row._id, 'bulk_update')).toHaveLength(1)
    }
  })

  it('POST /safety/incidents/bulk-delete soft-deletes for owner; manager 403; 404 cross-tenant; 400 on a bad body', async () => {
    const a = await newIncident('Bulk delete A')
    const b = await newIncident('Bulk delete B')
    expectStatus(await api('manager').post('/api/v1/safety/incidents/bulk-delete', undefined, { ids: [a._id, b._id] }), 403)
    expectStatus(await api('owner', OTHER).post('/api/v1/safety/incidents/bulk-delete', undefined, { ids: [a._id] }), 404)
    expectStatus(await api('owner').post('/api/v1/safety/incidents/bulk-delete', undefined, { ids: [] }), 400)
    expect(
      expectStatus(await api('owner').post('/api/v1/safety/incidents/bulk-delete', undefined, { ids: [a._id, b._id] }), 200),
    ).toEqual({ deleted: 2 })
    for (const id of [a._id, b._id]) {
      expectStatus(await api('owner').get('/api/v1/safety/incidents/:id', { id }), 404)
      expect(await auditFor(api('owner'), id, 'bulk_delete')).toHaveLength(1)
    }
  })

  it('GET /safety/incidents/export ships every row as CSV for owner; manager and hr (no x) 403', async () => {
    await newIncident('Export incident, with a comma')
    const total = (expectStatus(await api('owner').get('/api/v1/safety/incidents'), 200) as { page: { total: number } }).page.total
    expect(total).toBeGreaterThan(0)
    const csv = await api('owner').get('/api/v1/safety/incidents/export')
    expect(csv.status, csv.text).toBe(200)
    expect(String(csv.headers['content-type'])).toContain('text/csv')
    expect(String(csv.headers['content-disposition'])).toContain('safety_incident-')
    const lines = csv.text.split('\r\n').filter((line) => line.length > 0)
    expect(lines.length - 1).toBe(total)
    expect(lines[0]).toContain('severity')
    /* A comma in a value is quoted, so the columns survive. */
    expect(csv.text).toContain('"Export incident, with a comma"')
    expectStatus(await api('manager').get('/api/v1/safety/incidents/export'), 403)
    expectStatus(await api('hr').get('/api/v1/safety/incidents/export'), 403)
  })
})
