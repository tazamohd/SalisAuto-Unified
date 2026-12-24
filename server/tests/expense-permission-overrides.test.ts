/** `drizzle/0194` — a tenant's limits on `accounting` follow the expenses into
 *  their own permission module (task 1.8.2).
 *
 *  Expenses were gated on `accounting` until FI11 split them out. A tenant's
 *  overrides are rows named by module, so the split left every one of them
 *  behind: a workshop that had taken approval away from its accountant got the
 *  default back on expenses. 0194 derives the `expenses` row from the live
 *  `accounting` one, and this file runs that migration against real rows and
 *  then asks the routes.
 *
 *  The harness's database already has 0194 applied (to a tenant with no
 *  overrides), so the rows are written first and the file is run again. It is
 *  run as the application role, which is no superuser and does not bypass row
 *  security — the condition the migrator meets in CI — so a file that forgot
 *  the platform scope would copy nothing and fail here. */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { PERMS, type RoleId } from '@salis/contract'
import { clearPermissionMatrixCacheForTests } from '../src/security/permission-matrix'
import { SEED, startHarness, type Harness } from './harness'

const MIGRATION = fileURLToPath(new URL('../drizzle/0194_expense_permission_overrides.sql', import.meta.url))

let h: Harness
let admin: postgres.Sql
let app: postgres.Sql

beforeAll(async () => {
  h = await startHarness()
  admin = postgres(h.env.DATABASE_ADMIN_URL ?? h.env.DATABASE_URL, { max: 1 })
  app = postgres(h.env.DATABASE_URL, { max: 1 })
}, 120_000)

afterAll(async () => {
  await app?.end({ timeout: 5 })
  await admin?.end({ timeout: 5 })
  await h?.close()
})

beforeEach(async () => {
  await admin`delete from rbac_matrix`
  clearPermissionMatrixCacheForTests()
})

/** The migration file, statement by statement in one transaction, as the
 *  migrator runs it. */
async function migrate(): Promise<void> {
  const statements = readFileSync(MIGRATION, 'utf8').split('--> statement-breakpoint')
  await app.begin(async (tx) => {
    for (const statement of statements) await tx.unsafe(statement)
    const [scope] = await tx<{ scope: string }[]>`select current_setting('app.scope', true) as scope`
    expect(scope!.scope, 'the platform scope is given back').toBe('')
  })
  clearPermissionMatrixCacheForTests()
}

const EDITOR = '01JOVERRIDEEDITORXXXXXXXXX'
const CREATOR = '01JOVERRIDECREATORXXXXXXXX'

async function override(
  module: string,
  role: string,
  actions: string,
  { orgId = SEED.orgId, branchId = null, deleted = false }: { orgId?: string; branchId?: string | null; deleted?: boolean } = {},
): Promise<string> {
  const id = ulid()
  await admin`insert into rbac_matrix (id, org_id, branch_id, created_by, updated_by, module, role, actions, deleted_at)
    values (${id}, ${orgId}, ${branchId}, ${CREATOR}, ${EDITOR}, ${module}, ${role}, ${actions}, ${deleted ? new Date() : null})`
  return id
}

interface Cell {
  id: string
  org_id: string
  branch_id: string | null
  created_by: string | null
  updated_by: string
  role: string
  actions: string
  version: number
  live: boolean
}

const cells = async (module: string): Promise<Cell[]> =>
  [...(await admin<Cell[]>`
    select id, org_id, branch_id, created_by, updated_by, role, actions, version, deleted_at is null as live
      from rbac_matrix where module = ${module} order by org_id, role, id`)]

const lettersOf = async (role: string, orgId: string = SEED.orgId): Promise<string[]> =>
  (await cells('expenses')).filter((c) => c.role === role && c.org_id === orgId).map((c) => c.actions)

type Org = { orgId: string; branchId: string }
const HOME: Org = { orgId: SEED.orgId, branchId: SEED.mainBranchId }
const NEIGHBOUR: Org = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

async function call(method: 'GET' | 'POST', path: string, role: RoleId, who: string, org: Org = HOME, payload: unknown = {}) {
  const bearer = await h.token(role, { sub: `01JOVERRIDE${who}`.padEnd(26, 'X').slice(0, 26), ...org })
  return h.app.inject({
    method,
    url: `/api/v1/accounting/expenses${path}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    ...(method === 'POST' ? { payload: payload as Record<string, unknown> } : {}),
  })
}

/** Records an expense as one accountant and approves it as another. */
async function approveAsAccountant(org: Org) {
  const created = await call('POST', '', 'accountant', 'RECORDER', org, {
    expenseDate: '2026-12-01',
    category: 'Rent',
    amountHalalas: 45_000,
  })
  expect(created.statusCode, created.body).toBe(201)
  return call('POST', `/${(created.json() as { _id: string })._id}/approve`, 'accountant', 'APPROVER', org)
}

describe('0194 · every role but the owner keeps its letters exactly', () => {
  it('approval taken from the accountant on accounting stays taken on the expense route, and the neighbour keeps its own', async () => {
    await override('accounting', 'accountant', 'vcedx')
    await migrate()

    const refused = await approveAsAccountant(HOME)
    expect(refused.statusCode, refused.body).toBe(403)

    /* The neighbouring organization overrode nothing, so it holds no row and
     * its accountant approves by the default. */
    const allowed = await approveAsAccountant(NEIGHBOUR)
    expect(allowed.statusCode, allowed.body).toBe(200)
    expect((await cells('expenses')).map((c) => c.org_id)).toEqual([SEED.orgId])
  })

  it('a role shut out of accounting is shut out of expenses', async () => {
    await override('accounting', 'manager', '')
    await migrate()
    expect(await lettersOf('manager')).toEqual([''])
    expect((await call('GET', '/summary', 'manager', 'MANAGER')).statusCode).toBe(403)
  })

  it('copies the letters as written, grants as well as limits, for each organization its own', async () => {
    await override('accounting', 'accountant', 'xv')
    await override('accounting', 'advisor', 'v')
    await override('accounting', 'accountant', 'vce', { orgId: SEED.otherOrgId })
    await migrate()
    expect(await lettersOf('accountant')).toEqual(['xv'])
    expect(await lettersOf('advisor')).toEqual(['v'])
    expect(await lettersOf('accountant', SEED.otherOrgId)).toEqual(['vce'])
  })
})

describe('0194 · the owner', () => {
  it('starts from the defaults the arithmetic is written against', () => {
    expect(PERMS.accounting.owner).toBe('vax')
    expect(PERMS.expenses.owner).toBe('vcax')
  })

  it.each([
    ['vax', 'vcax', 'the default restated'],
    ['vx', 'vcx', 'approval removed'],
    ['v', 'vc', 'approval and export removed'],
    ['vcedax', 'vcedax', 'everything added'],
    ['vaxe', 'vceax', 'edit added'],
    ['', '', 'shut out'],
    ['ax', '', 'no view, so nothing'],
  ])('%s on accounting becomes "%s" on expenses (%s)', async (accounting, expenses) => {
    await override('accounting', 'owner', accounting)
    await migrate()
    expect(await lettersOf('owner')).toEqual([expenses])
  })

  it('without approval still records an expense, and approves none', async () => {
    await override('accounting', 'owner', 'vx')
    await migrate()
    const created = await call('POST', '', 'owner', 'OWNER', HOME, { expenseDate: '2026-12-01', category: 'Rent', amountHalalas: 45_000 })
    expect(created.statusCode, created.body).toBe(201)
    const approved = await call('POST', `/${(created.json() as { _id: string })._id}/approve`, 'owner', 'OWNERTWO')
    expect(approved.statusCode, approved.body).toBe(403)
  })
})

describe('0194 · what it leaves alone', () => {
  it('an expenses row the organization already holds, live or soft-deleted', async () => {
    await override('accounting', 'accountant', 'v')
    await override('accounting', 'manager', '')
    const live = await override('expenses', 'accountant', 'vce')
    const deleted = await override('expenses', 'manager', 'vx', { deleted: true })
    const before = await cells('expenses')
    await migrate()
    expect(await cells('expenses')).toEqual(before)
    expect(before.map((c) => c.id).sort()).toEqual([live, deleted].sort())
  })

  it('a soft-deleted accounting row: it is no longer an override, so nothing is derived from it', async () => {
    await override('accounting', 'accountant', '', { deleted: true })
    await migrate()
    expect(await cells('expenses')).toEqual([])
  })

  it('the accounting rows, and every other module', async () => {
    await override('accounting', 'accountant', 'vx')
    await override('insurance', 'accountant', 'v')
    const before = [await cells('accounting'), await cells('insurance')]
    await migrate()
    expect([await cells('accounting'), await cells('insurance')]).toEqual(before)
  })
})

describe('0194 · the row, and running it again', () => {
  it('carries the branch and the people of the row it comes from, under an id of its own', async () => {
    /* 0195 refuses a branch on the table, so the row 0194 met in its day can
     * only be stored with that constraint lifted. */
    await admin`alter table rbac_matrix drop constraint rbac_matrix_org_level_check`
    try {
      const source = await override('accounting', 'accountant', 'vx', { branchId: SEED.mainBranchId })
      await migrate()
      const [row, ...rest] = await cells('expenses')
      expect(rest).toEqual([])
      expect(row).toMatchObject({
        org_id: SEED.orgId,
        branch_id: SEED.mainBranchId,
        created_by: CREATOR,
        updated_by: EDITOR,
        role: 'accountant',
        actions: 'vx',
        version: 1,
        live: true,
      })
      expect(row!.id).not.toBe(source)
      expect(row!.id).toHaveLength(26)
    } finally {
      await admin`delete from rbac_matrix`
      await admin`alter table rbac_matrix add constraint rbac_matrix_org_level_check check (branch_id is null)`
    }
  })

  it('a second run changes nothing, even after the tenant has edited or removed the derived row', async () => {
    await override('accounting', 'accountant', 'vx')
    await override('accounting', 'owner', 'vx')
    await migrate()
    const once = await cells('expenses')
    expect(once).toHaveLength(2)
    await migrate()
    expect(await cells('expenses')).toEqual(once)

    await admin`update rbac_matrix set actions = 'v' where module = 'expenses' and role = 'accountant'`
    await admin`update rbac_matrix set deleted_at = now() where module = 'expenses' and role = 'owner'`
    const edited = await cells('expenses')
    await migrate()
    expect(await cells('expenses')).toEqual(edited)
  })
})
