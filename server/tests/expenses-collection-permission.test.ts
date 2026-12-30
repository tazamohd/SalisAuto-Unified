/** The generic `expenses` collection asks for the `expenses` module, as the
 *  expense routes do (task 1.8.2).
 *
 *  The routes moved from `accounting` to `expenses` with FI11 and the list,
 *  the single row, its history and the CSV export did not, so one expense was
 *  read under one permission and approved under another. Pinned in both
 *  directions, over HTTP, with a tenant's own cells in force:
 *
 *   - `expenses:v` with no `accounting:v` reads expenses;
 *   - `accounting` in full with `expenses:v` taken away reads none. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { clearPermissionMatrixCacheForTests } from '../src/security/permission-matrix'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness
let admin: postgres.Sql
let expenseId = ''

beforeAll(async () => {
  h = await startHarness()
  admin = postgres(h.env.DATABASE_ADMIN_URL ?? h.env.DATABASE_URL, { max: 1 })
  const [row] = await admin<{ id: string }[]>`
    select id from expenses where org_id = ${SEED.orgId} and deleted_at is null order by code limit 1`
  expenseId = row!.id
}, 120_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await h?.close()
})

beforeEach(async () => {
  await admin`delete from rbac_matrix where org_id = ${SEED.orgId}`
  clearPermissionMatrixCacheForTests()
})

async function cell(module: string, actions: string): Promise<void> {
  await admin`insert into rbac_matrix (id, org_id, module, role, actions, updated_by)
    values (${ulid()}, ${SEED.orgId}, ${module}, 'accountant', ${actions}, '01JEXPREADEDITORXXXXXXXXXX')`
  clearPermissionMatrixCacheForTests()
}

async function read(path: string) {
  return h.app.inject({
    method: 'GET',
    url: `/api/v1${path}`,
    headers: { authorization: `Bearer ${await h.token('accountant')}` },
  })
}

const reads = (): [string, string][] => [
  ['list', '/accounting/expenses'],
  ['open', `/accounting/expenses/${expenseId}`],
  ['history', `/accounting/expenses/${expenseId}/history`],
  ['export', '/accounting/expenses/export'],
  ['summary', '/accounting/expenses/summary'],
]

describe('reading expenses is expenses:v', () => {
  it('a role with expenses and no accounting lists, opens and exports them', async () => {
    await cell('accounting', '')
    await cell('expenses', 'vx')
    for (const [what, path] of reads()) {
      const res = await read(path)
      expect(res.statusCode, `${what}: ${res.body}`).toBe(200)
    }
    expect((await read('/accounting/coa')).statusCode, 'the ledger stays closed').toBe(403)
  })

  it('a role with accounting in full and no expenses reads none of them', async () => {
    await cell('accounting', 'vcedax')
    await cell('expenses', '')
    for (const [what, path] of reads()) {
      const res = await read(path)
      expect(res.statusCode, `${what}: ${res.body}`).toBe(403)
    }
    expect((await read('/accounting/coa')).statusCode, 'the ledger stays open').toBe(200)
  })

  it('export needs expenses:x, whatever accounting:x says', async () => {
    await cell('accounting', 'vcedax')
    await cell('expenses', 'v')
    expect((await read('/accounting/expenses')).statusCode).toBe(200)
    expect((await read('/accounting/expenses/export')).statusCode).toBe(403)
  })
})
