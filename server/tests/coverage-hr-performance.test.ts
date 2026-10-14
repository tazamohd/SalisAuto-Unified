/** Endpoint coverage — payroll runs (list), review criteria and performance
 *  reviews through the generic collection router.
 *
 *  - `payroll/runs` and `performance/criteria` are gated on `hr`: `owner` and
 *    `hr` vcedax, `manager` and `accountant` vx, `superadmin` v, the rest
 *    nothing.
 *  - `performance-reviews` is gated on `performance`: `owner`/`hr` vcedax,
 *    `manager` vce, nobody else (superadmin included).
 *
 *  `performance-reviews.test.ts` proves the review lifecycle and the
 *  self-review rules; this file pins the uniform record surface that had no
 *  test: the list read, the criteria CRUD + bulk + export, and the reviews'
 *  delete / bulk routes — each with its happy path, a 403 for a role without
 *  the grant, the other tenant's 404, and a 400 for a refused body.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED, startHarness, type Harness } from './harness'
import { auditFor, client, expectStatus } from './route-client'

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
})

/* ============================================================ payroll runs */

describe('GET /payroll/runs', () => {
  it('lists the tenant’s runs with pay in halalas for hr and manager; technician 403; another tenant sees none of them', async () => {
    const created = expectStatus(await api('hr').post('/api/v1/payroll/runs', undefined, { period: '2026-08' }), 201) as Row
    expect(created.status).toBe('draft')

    const asHr = expectStatus(await api('hr').get('/api/v1/payroll/runs', undefined, { query: { pageSize: 50 } }), 200) as {
      rows: Row[]
      page: { total: number }
    }
    const run = asHr.rows.find((row) => row._id === created._id)
    expect(run, 'the new run is listed').toBeTruthy()
    expect(run!.period).toBe('2026-08')
    expect(run!.status).toBe('draft')
    expect(Number.isInteger(run!.netPayHalalas)).toBe(true)
    expect(typeof run!.netPay).toBe('string')
    expect(run!.postedAt).toBeNull()
    expect(asHr.page.total).toBeGreaterThanOrEqual(1)

    /* manager holds hr:vx and is not hidden from pay. */
    const asManager = expectStatus(await api('manager').get('/api/v1/payroll/runs'), 200) as { rows: Row[] }
    expect(asManager.rows.map((row) => row._id)).toContain(created._id)

    /* Filtered by status. */
    const posted = expectStatus(
      await api('hr').get('/api/v1/payroll/runs', undefined, { query: { 'filter[status]': 'posted' } }),
      200,
    ) as { rows: Row[] }
    expect(posted.rows.map((row) => row._id)).not.toContain(created._id)

    expectStatus(await api('technician').get('/api/v1/payroll/runs'), 403)
    expectStatus(await api('advisor').get('/api/v1/payroll/runs'), 403)
    const foreign = expectStatus(await api('owner', OTHER).get('/api/v1/payroll/runs', undefined, { query: { pageSize: 200 } }), 200) as {
      rows: Row[]
    }
    expect(foreign.rows.map((row) => row._id)).not.toContain(created._id)
  })
})

/* ====================================================== review criteria */

describe('performance criteria — the full record surface', () => {
  async function newCriterion(code: string, label: string): Promise<Row> {
    return expectStatus(
      await api('hr').post('/api/v1/performance/criteria', undefined, { code, label, labelAr: 'معيار', sort: 50 }),
      201,
    ) as Row
  }

  it('POST /performance/criteria creates an org-wide criterion; manager (vx) 403; 400 on a bad code or an empty label', async () => {
    const created = await newCriterion('SAFETY', 'Workshop safety')
    expect(created.code).toBe('SAFETY')
    expect(created.label).toBe('Workshop safety')
    expect(created.labelAr).toBe('معيار')
    expect(created.active).toBe(true)
    expect(created.sort).toBe(50)
    /* Org-wide: a second-branch manager reads it too. */
    const read = expectStatus(
      await api('manager', { branchId: SEED.secondBranchId }).get('/api/v1/performance/criteria/:id', { id: created._id }),
      200,
    ) as Row
    expect(read.code).toBe('SAFETY')
    expect(await auditFor(api('owner'), created._id, 'create')).toHaveLength(1)

    expectStatus(await api('manager').post('/api/v1/performance/criteria', undefined, { code: 'NOPE', label: 'x' }), 403)
    expectStatus(await api('technician').post('/api/v1/performance/criteria', undefined, { code: 'NOPE', label: 'x' }), 403)
    expectStatus(await api('hr').post('/api/v1/performance/criteria', undefined, { code: 'lower_case', label: 'x' }), 400)
    expectStatus(await api('hr').post('/api/v1/performance/criteria', undefined, { code: 'EMPTY', label: '' }), 400)
    expectStatus(await api('hr').post('/api/v1/performance/criteria', undefined, { code: 'SORTED', label: 'x', sort: -1 }), 400)
    expectStatus(await api('hr').post('/api/v1/performance/criteria', undefined, { code: 'OWNED', label: 'x', orgId: SEED.otherOrgId }), 400)
  })

  it('GET /performance/criteria/:id serves by id and by code; technician 403; cross-tenant 404', async () => {
    const created = await newCriterion('CUSTOMER_CARE', 'Customer care')
    const byId = expectStatus(await api('accountant').get('/api/v1/performance/criteria/:id', { id: created._id }), 200) as Row
    expect(byId).toEqual(created)
    const byCode = expectStatus(await api('hr').get('/api/v1/performance/criteria/:id', { id: 'CUSTOMER_CARE' }), 200) as Row
    expect(byCode._id).toBe(created._id)
    const seeded = expectStatus(await api('hr').get('/api/v1/performance/criteria/:id', { id: 'QUALITY' }), 200) as Row
    expect(seeded.code).toBe('QUALITY')

    expectStatus(await api('technician').get('/api/v1/performance/criteria/:id', { id: created._id }), 403)
    expectStatus(await api('owner', OTHER).get('/api/v1/performance/criteria/:id', { id: created._id }), 404)
    expectStatus(await api('owner', OTHER).get('/api/v1/performance/criteria/:id', { id: 'QUALITY' }), 404)
  })

  it('PATCH /performance/criteria/:id edits the label, never the code; manager 403; cross-tenant 404; 400 on bad values', async () => {
    const created = await newCriterion('PUNCTUALITY', 'Punctuality')
    const updated = expectStatus(
      await api('hr').patch('/api/v1/performance/criteria/:id', { id: created._id }, { label: 'Punctuality & attendance', code: 'RENAMED' }),
      200,
    ) as Row
    expect(updated.label).toBe('Punctuality & attendance')
    /* `code` is the key stored ratings use; it is not an editable field. */
    expect(updated.code).toBe('PUNCTUALITY')
    expect(updated._version).toBeGreaterThan(created._version)
    const reread = expectStatus(await api('owner').get('/api/v1/performance/criteria/:id', { id: created._id }), 200) as Row
    expect(reread.label).toBe('Punctuality & attendance')
    expect(reread.code).toBe('PUNCTUALITY')
    expect(await auditFor(api('owner'), created._id, 'update')).toHaveLength(1)

    expectStatus(await api('manager').patch('/api/v1/performance/criteria/:id', { id: created._id }, { label: 'x' }), 403)
    expectStatus(await api('owner', OTHER).patch('/api/v1/performance/criteria/:id', { id: created._id }, { label: 'x' }), 404)
    expectStatus(await api('hr').patch('/api/v1/performance/criteria/:id', { id: created._id }, { active: 'no' }), 400)
    expectStatus(await api('hr').patch('/api/v1/performance/criteria/:id', { id: created._id }, { label: '' }), 400)
  })

  it('DELETE /performance/criteria/:id is soft and leaves the active list; manager 403; cross-tenant 404', async () => {
    const created = await newCriterion('TIDINESS', 'Tidiness')
    expectStatus(await api('manager').delete('/api/v1/performance/criteria/:id', { id: created._id }), 403)
    expectStatus(await api('owner', OTHER).delete('/api/v1/performance/criteria/:id', { id: created._id }), 404)
    const gone = await api('hr').delete('/api/v1/performance/criteria/:id', { id: created._id })
    expect(gone.status, gone.text).toBe(204)
    expectStatus(await api('hr').get('/api/v1/performance/criteria/:id', { id: created._id }), 404)
    const listed = expectStatus(await api('hr').get('/api/v1/performance/criteria'), 200) as { rows: Row[] }
    expect(listed.rows.map((row) => row.code)).not.toContain('TIDINESS')
    expect(await auditFor(api('owner'), created._id, 'delete')).toHaveLength(1)
  })

  it('POST /performance/criteria/bulk-update retires every row; manager 403; 404 cross-tenant; 400 on a bad patch', async () => {
    const a = await newCriterion('BULK_A', 'Bulk A')
    const b = await newCriterion('BULK_B', 'Bulk B')
    const ids = [a._id, b._id]
    expectStatus(await api('manager').post('/api/v1/performance/criteria/bulk-update', undefined, { ids, patch: { active: false } }), 403)
    expectStatus(
      await api('owner', OTHER).post('/api/v1/performance/criteria/bulk-update', undefined, { ids, patch: { active: false } }),
      404,
    )
    expectStatus(await api('hr').post('/api/v1/performance/criteria/bulk-update', undefined, { ids, patch: { sort: 'first' } }), 400)

    const updated = expectStatus(
      await api('hr').post('/api/v1/performance/criteria/bulk-update', undefined, { ids, patch: { active: false } }),
      200,
    ) as { rows: Row[] }
    expect(updated.rows.map((row) => row._id)).toEqual(ids)
    for (const [index, row] of updated.rows.entries()) {
      expect(row.active).toBe(false)
      expect(row.label).toBe(index === 0 ? 'Bulk A' : 'Bulk B')
      expect(row.sort).toBe(50)
      expect(await auditFor(api('owner'), row._id, 'bulk_update')).toHaveLength(1)
    }
    /* A retired criterion is refused as a rating key on a new review. */
    const employees = expectStatus(await api('hr').get('/api/v1/employees'), 200) as { rows: Row[] }
    const ratedOnRetired = await api('hr').post('/api/v1/performance-reviews', undefined, {
      employeeId: employees.rows[0]!._id,
      periodStart: '2026-01-01',
      periodEnd: '2026-03-31',
      ratings: { BULK_A: 3 },
    })
    expect(ratedOnRetired.status, ratedOnRetired.text).toBe(400)
  })

  it('POST /performance/criteria/bulk-delete soft-deletes for hr; manager 403; 404 cross-tenant; 400 on a bad body', async () => {
    const a = await newCriterion('GONE_A', 'Gone A')
    expectStatus(await api('manager').post('/api/v1/performance/criteria/bulk-delete', undefined, { ids: [a._id] }), 403)
    expectStatus(await api('owner', OTHER).post('/api/v1/performance/criteria/bulk-delete', undefined, { ids: [a._id] }), 404)
    expectStatus(await api('hr').post('/api/v1/performance/criteria/bulk-delete', undefined, { ids: ['GONE_A'] }), 400)
    expect(expectStatus(await api('hr').post('/api/v1/performance/criteria/bulk-delete', undefined, { ids: [a._id] }), 200)).toEqual({
      deleted: 1,
    })
    expectStatus(await api('hr').get('/api/v1/performance/criteria/:id', { id: a._id }), 404)
    expect(await auditFor(api('owner'), a._id, 'bulk_delete')).toHaveLength(1)
  })

  it('GET /performance/criteria/export ships every criterion as CSV for hr; technician and superadmin (v only) 403', async () => {
    const total = (expectStatus(await api('hr').get('/api/v1/performance/criteria'), 200) as { page: { total: number } }).page.total
    expect(total).toBeGreaterThanOrEqual(4)
    const csv = await api('hr').get('/api/v1/performance/criteria/export')
    expect(csv.status, csv.text).toBe(200)
    expect(String(csv.headers['content-type'])).toContain('text/csv')
    expect(String(csv.headers['content-disposition'])).toContain('performance_criterion-')
    const lines = csv.text.split('\r\n').filter((line) => line.length > 0)
    expect(lines.length - 1).toBe(total)
    expect(lines[0]).toContain('labelAr')
    expect(csv.text).toContain('QUALITY')
    /* manager holds hr:x. */
    expect((await api('manager').get('/api/v1/performance/criteria/export')).status).toBe(200)
    expectStatus(await api('technician').get('/api/v1/performance/criteria/export'), 403)
    expectStatus(await api('superadmin').get('/api/v1/performance/criteria/export'), 403)
  })
})

/* ===================================================== performance reviews */

describe('performance reviews — delete and bulk routes', () => {
  let employeeIds: string[] = []

  async function newDraft(employeeIndex: number, periodStart: string, periodEnd: string): Promise<Row> {
    if (employeeIds.length === 0) {
      const employees = expectStatus(await api('hr').get('/api/v1/employees', undefined, { query: { pageSize: 50 } }), 200) as {
        rows: (Row & { status: string })[]
      }
      employeeIds = employees.rows.filter((row) => row.status !== 'terminated').map((row) => row._id)
    }
    return expectStatus(
      await api('hr').post('/api/v1/performance-reviews', undefined, {
        employeeId: employeeIds[employeeIndex % employeeIds.length],
        periodStart,
        periodEnd,
        ratings: { QUALITY: 3 },
      }),
      201,
    ) as Row
  }

  it('POST /performance-reviews/bulk-update edits every draft for hr; technician 403; 404 cross-tenant; 400 bad rating; 422 on a status move', async () => {
    const a = await newDraft(0, '2026-07-01', '2026-09-30')
    const b = await newDraft(1, '2026-07-01', '2026-09-30')
    const ids = [a._id, b._id]
    expect(a.status).toBe('draft')
    expectStatus(await api('technician').post('/api/v1/performance-reviews/bulk-update', undefined, { ids, patch: { comments: 'x' } }), 403)
    expectStatus(await api('superadmin').post('/api/v1/performance-reviews/bulk-update', undefined, { ids, patch: { comments: 'x' } }), 403)
    expectStatus(
      await api('owner', OTHER).post('/api/v1/performance-reviews/bulk-update', undefined, { ids, patch: { comments: 'x' } }),
      404,
    )
    expectStatus(
      await api('hr').post('/api/v1/performance-reviews/bulk-update', undefined, { ids, patch: { ratings: { QUALITY: 6 } } }),
      400,
    )
    /* Submission is an action, never a PATCH. */
    const moved = await api('hr').post('/api/v1/performance-reviews/bulk-update', undefined, { ids, patch: { status: 'submitted' } })
    expect(moved.status, moved.text).toBe(422)

    const updated = expectStatus(
      await api('hr').post('/api/v1/performance-reviews/bulk-update', undefined, {
        ids,
        patch: { comments: 'Strong quarter.', ratings: { QUALITY: 4, TEAMWORK: 5 } },
      }),
      200,
    ) as { rows: Row[] }
    expect(updated.rows.map((row) => row._id)).toEqual(ids)
    for (const row of updated.rows) {
      expect(row.comments).toBe('Strong quarter.')
      expect(row.ratings).toEqual({ QUALITY: 4, TEAMWORK: 5 })
      expect(row.averageRating).toBe(4.5)
      expect(row.status).toBe('draft')
      expect(await auditFor(api('owner'), row._id, 'bulk_update')).toHaveLength(1)
    }
  })

  it('a submitted review is frozen against bulk-update too (409)', async () => {
    const listed = expectStatus(await api('hr').get('/api/v1/performance-reviews', undefined, { query: { pageSize: 50 } }), 200) as {
      rows: Row[]
    }
    const acknowledged = listed.rows.find((row) => row.status === 'acknowledged')
    expect(acknowledged, 'the seed carries an acknowledged review').toBeTruthy()
    const frozen = await api('hr').post('/api/v1/performance-reviews/bulk-update', undefined, {
      ids: [acknowledged!._id],
      patch: { comments: 'Rewritten after the fact' },
    })
    expect(frozen.status, frozen.text).toBe(409)
  })

  it('DELETE /performance-reviews/:id is soft for hr; manager (vce) 403; cross-tenant 404', async () => {
    const draft = await newDraft(2, '2026-01-01', '2026-03-31')
    expectStatus(await api('manager').delete('/api/v1/performance-reviews/:id', { id: draft._id }), 403)
    expectStatus(await api('owner', OTHER).delete('/api/v1/performance-reviews/:id', { id: draft._id }), 404)
    const gone = await api('hr').delete('/api/v1/performance-reviews/:id', { id: draft._id })
    expect(gone.status, gone.text).toBe(204)
    expectStatus(await api('hr').get('/api/v1/performance-reviews/:id', { id: draft._id }), 404)
    expect(await auditFor(api('owner'), draft._id, 'delete')).toHaveLength(1)
  })

  it('POST /performance-reviews/bulk-delete soft-deletes for hr; manager 403; 404 cross-tenant; 400 on a bad body', async () => {
    const a = await newDraft(3, '2025-10-01', '2025-12-31')
    const b = await newDraft(4, '2025-10-01', '2025-12-31')
    expectStatus(await api('manager').post('/api/v1/performance-reviews/bulk-delete', undefined, { ids: [a._id, b._id] }), 403)
    expectStatus(await api('owner', OTHER).post('/api/v1/performance-reviews/bulk-delete', undefined, { ids: [a._id] }), 404)
    expectStatus(await api('hr').post('/api/v1/performance-reviews/bulk-delete', undefined, { ids: [] }), 400)
    expect(
      expectStatus(await api('hr').post('/api/v1/performance-reviews/bulk-delete', undefined, { ids: [a._id, b._id] }), 200),
    ).toEqual({ deleted: 2 })
    for (const id of [a._id, b._id]) {
      expectStatus(await api('hr').get('/api/v1/performance-reviews/:id', { id }), 404)
      expect(await auditFor(api('owner'), id, 'bulk_delete')).toHaveLength(1)
    }
  })
})
