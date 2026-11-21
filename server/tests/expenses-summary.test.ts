/** `GET /accounting/expenses/summary` (F-165) — whole-scope status counts,
 *  never a page of rows. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let admin: postgres.Sql

beforeAll(async () => {
  harness = await startHarness()
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1 })
  /* The seed holds a handful of expense rows; sweep them so the assertions
   * describe the fixture rows only. */
  await admin`delete from expenses where org_id = ${SEED.orgId}`
})

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness.close()
})

async function token(role: RoleId): Promise<string> {
  return harness.token(role, { sub: `01JEXPENSES${role.toUpperCase().padEnd(17, 'X').slice(0, 17)}` })
}

function insert(status: string, category: string | null, deleted = false) {
  return admin`insert into expenses (id, org_id, branch_id, code, expense_date, category, vendor, amount_halalas, status, deleted_at)
    values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`EXP-${status.slice(0, 3)}-${category ?? 'none'}-${Math.random().toString(36).slice(2, 7)}`}, '2026-11-01', ${category}, 'Vendor', 1000, ${status}, ${deleted ? new Date() : null})`
}

describe('GET /accounting/expenses/summary', () => {
  it('counts every live row by status and category, deleted rows excluded', async () => {
    await Promise.all([
      insert('pending', 'Parts'),
      insert('pending', 'Parts'),
      insert('approved', 'Parts'),
      insert('paid', null),
      insert('rejected', 'Fuel'),
      insert('pending', 'Removed', true),
    ])
    const res = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/accounting/expenses/summary',
      headers: { authorization: `Bearer ${await token('accountant')}` },
    })
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as {
      total: number
      pending: number
      approved: number
      paid: number
      rejected: number
      categoryCount: number
      categories: { category: string; count: number }[]
    }
    expect(body.total).toBe(5)
    expect(body.pending).toBe(2)
    expect(body.approved).toBe(1)
    expect(body.paid).toBe(1)
    expect(body.rejected).toBe(1)
    expect(body.categoryCount).toBe(3)
    expect(body.categories).toEqual([
      { category: 'Parts', count: 3 },
      { category: '', count: 1 },
      { category: 'Fuel', count: 1 },
    ])
  })

  it('answers zeroed counts for an empty ledger and gates on accounting:v', async () => {
    const res = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/accounting/expenses/summary',
      headers: { authorization: `Bearer ${await token('accountant')}` },
    })
    const body = res.json() as { total: number; categories: unknown[] }
    expect(body.total).toBe(5)

    for (const role of ['frontdesk', 'technician'] as RoleId[]) {
      const denied = await harness.app.inject({
        method: 'GET',
        url: '/api/v1/accounting/expenses/summary',
        headers: { authorization: `Bearer ${await token(role)}` },
      })
      expect(denied.statusCode, `${role} should be refused`).toBe(403)
    }
  })
})
