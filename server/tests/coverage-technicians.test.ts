/** Endpoint coverage — staff schedules' bulk pair (module `technicians`).
 *
 *  `staff-scheduling.test.ts` pins the roster rules: overlap, overnight shifts,
 *  branch narrowing, published-only reads for a technician. This file pins the
 *  two generic bulk routes that nothing else exercised — and that they run
 *  every per-row rule the single-row PATCH does, so a bulk edit is not a way
 *  around the overlap check.
 *
 *  Grants (`packages/contract/src/rbac.ts`, module `technicians`): owner and
 *  manager `vcedax`, hr `vcedx`, advisor/technician/qc/frontdesk `v`, the rest
 *  nothing. Another organization's shift is a 404, never a 403.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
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

async function q<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(h.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

async function deletedAt(id: string): Promise<string | null> {
  const rows = await q<{ deleted_at: string | null }>(sql`select deleted_at from staff_schedules where id = ${id}`)
  expect(rows.length).toBe(1)
  return rows[0]!.deleted_at
}

let employeeId = ''

beforeAll(async () => {
  h = await startHarness()
  /* An employee the API deliberately cannot create from this suite's angle —
   * inserted on the platform plane, as staff-scheduling.test.ts does. */
  employeeId = ulid()
  await q(sql`
    insert into employees (id, org_id, branch_id, employee_number, name, status, salary_halalas)
    values (${employeeId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`EMP-COV-${employeeId.slice(-6)}`}, 'Coverage Rostered', 'active', 0)
  `)
}, 120_000)

afterAll(async () => {
  await h?.close()
})

async function shift(bearer: string, workDate: string, startMinute = 8 * 60, endMinute = 16 * 60): Promise<Json> {
  const res = await call('POST', '/staff-schedules', bearer, { employeeId, workDate, startMinute, endMinute })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as Json
}

describe('POST /staff-schedules/bulk-update', () => {
  it('publishes a set of shifts for hr, stamping publishedAt from the server', async () => {
    const hr = await tok('hr')
    const a = await shift(hr, '2031-05-01')
    const b = await shift(hr, '2031-05-02')
    expect(a.published).toBe(false)
    const res = await call('POST', '/staff-schedules/bulk-update', hr, {
      ids: [a._id, b._id],
      patch: { published: true, bay: 'Bay 7' },
    })
    expect(res.statusCode, res.body).toBe(200)
    for (const row of [a, b]) {
      const read = (await call('GET', `/staff-schedules/${String(row._id)}`, hr)).json() as Json
      expect(read).toMatchObject({ published: true, bay: 'Bay 7' })
      expect(typeof read.publishedAt).toBe('string')
    }
  })

  it('runs the overlap rule per row: moving one shift onto another is refused and rolls the set back', async () => {
    const owner = await tok('owner')
    const morning = await shift(owner, '2031-05-03', 8 * 60, 12 * 60)
    const afternoon = await shift(owner, '2031-05-03', 13 * 60, 17 * 60)
    const clash = await call('POST', '/staff-schedules/bulk-update', owner, {
      ids: [afternoon._id],
      patch: { startMinute: 11 * 60 },
    })
    expect(clash.statusCode, clash.body).toBe(422)
    const read = (await call('GET', `/staff-schedules/${String(afternoon._id)}`, owner)).json() as Json
    expect(read.startMinute).toBe(13 * 60)
    void morning
  })

  it('400s a malformed body and a shift that ends before it starts; 403 without e; 404 for another tenant', async () => {
    const owner = await tok('owner')
    const a = await shift(owner, '2031-05-04')
    expect((await call('POST', '/staff-schedules/bulk-update', owner, { ids: [a._id] })).statusCode).toBe(400)
    expect((await call('POST', '/staff-schedules/bulk-update', owner, { ids: [a._id], patch: { endMinute: 60 } })).statusCode).toBe(400)
    expect((await call('POST', '/staff-schedules/bulk-update', owner, { ids: [a._id], patch: { workDate: 'tomorrow' } })).statusCode).toBe(400)
    expect((await call('POST', '/staff-schedules/bulk-update', await tok('advisor'), { ids: [a._id], patch: { bay: 'X' } })).statusCode).toBe(403)
    expect((await call('POST', '/staff-schedules/bulk-update', await foreignOwner(), { ids: [a._id], patch: { bay: 'X' } })).statusCode).toBe(404)
    expect(((await call('GET', `/staff-schedules/${String(a._id)}`, owner)).json() as Json).bay).toBeNull()
  })
})

describe('POST /staff-schedules/bulk-delete', () => {
  it('soft-deletes the set for hr; technician (v only) 403; another tenant 404; 400 on a malformed body', async () => {
    const hr = await tok('hr')
    const a = await shift(hr, '2031-05-05')
    const b = await shift(hr, '2031-05-06')
    expect((await call('POST', '/staff-schedules/bulk-delete', hr, { ids: [] })).statusCode).toBe(400)
    expect((await call('POST', '/staff-schedules/bulk-delete', await tok('technician'), { ids: [a._id] })).statusCode).toBe(403)
    expect((await call('POST', '/staff-schedules/bulk-delete', await foreignOwner(), { ids: [a._id, b._id] })).statusCode).toBe(404)
    expect(await deletedAt(String(a._id))).toBeNull()

    const res = await call('POST', '/staff-schedules/bulk-delete', hr, { ids: [a._id, b._id] })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toEqual({ deleted: 2 })
    expect(await deletedAt(String(a._id))).not.toBeNull()
    expect(await deletedAt(String(b._id))).not.toBeNull()
    /* The freed slot can be rostered again — a deleted shift no longer clashes. */
    await shift(hr, '2031-05-05')
  })
})
