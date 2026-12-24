/** RBAC matrix enforcement (Sprint 1).
 *
 *  The matrix feature is only real if a tenant's `rbac_matrix` rows change
 *  what the API allows — and if they cannot. These tests pin both halves:
 *
 *  - a DB cell can deny or grant an action the static `PERMS` table would
 *    have answered the other way, over HTTP, through the auth hook;
 *  - that power is bounded: soft-deletes do not authorize, another org's
 *    cells never apply here, the matrix editor stays on static `PERMS` so an
 *    override cannot lock out or escalate into the editor, and every write
 *    invalidates the cache;
 *  - the static table remains the canonical fallback, aliased rather than
 *    hand-copied.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { DEFAULT_PERMS, PERMS } from '@salis/contract'
import { createDb } from '../src/db/client'
import { auditLog, rbacMatrix } from '../src/db/schema'
import { systemPrincipal, withTenant, type Principal } from '../src/db/tenant'
import {
  clearPermissionMatrixCacheForTests,
  invalidatePermissionMatrix,
  loadPermissionMatrix,
} from '../src/security/permission-matrix'
import {
  hasPermission,
  mayApprove,
  requireApproval,
  requirePermission,
  requireStaticPermission,
} from '../src/security/permissions'
import { granted } from '../src/security/actions'
import { entitlementsFor } from '../src/auth/routes'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

function principal(overrides: Partial<Principal> = {}): Principal {
  return {
    userId: '01JTESTUSER00000000000000',
    orgId: SEED.orgId,
    branchId: SEED.mainBranchId,
    role: 'owner',
    scope: 'all',
    ...overrides,
  }
}

async function insertCell(
  orgId: string,
  module: string,
  role: string,
  actions: string,
): Promise<void> {
  await withTenant(harness.handle.db, systemPrincipal(orgId, '01JTESTUSER00000000000000'), async (tx) => {
    await tx.insert(rbacMatrix).values({
      id: `01JRBAC${module.slice(0, 8).toUpperCase().padEnd(8, 'X').slice(0, 8)}${role.slice(0, 4).toUpperCase().padEnd(4, 'X').slice(0, 4)}0`,
      orgId,
      branchId: null,
      module,
      role,
      actions,
      updatedBy: '01JTESTUSER00000000000000',
    })
  })
  invalidatePermissionMatrix(orgId)
}

async function authHeaders(role: Parameters<Harness['token']>[0], overrides?: Parameters<Harness['token']>[1]) {
  const token = await harness.token(role, overrides)
  return { authorization: `Bearer ${token}` }
}

beforeAll(async () => {
  harness = await startHarness()
  clearPermissionMatrixCacheForTests()
}, 120_000)

afterEach(async () => {
  await withTenant(harness.handle.db, systemPrincipal(SEED.orgId, '01JTESTUSER00000000000000'), async (tx) => {
    await tx.delete(rbacMatrix).where(eq(rbacMatrix.orgId, SEED.orgId))
  })
  await withTenant(harness.handle.db, systemPrincipal(SEED.otherOrgId, '01JTESTUSER00000000000000'), async (tx) => {
    await tx.delete(rbacMatrix).where(eq(rbacMatrix.orgId, SEED.otherOrgId))
  })
  clearPermissionMatrixCacheForTests()
})

afterAll(async () => {
  await harness?.close()
})

describe('static PERMS remains the canonical fallback', () => {
  it('aliases DEFAULT_PERMS to PERMS rather than copying the table', () => {
    expect(DEFAULT_PERMS).toBe(PERMS)
  })

  it('falls back to static PERMS when the org has no matrix rows', async () => {
    clearPermissionMatrixCacheForTests()
    const matrix = await loadPermissionMatrix(harness.handle.db, principal())
    expect(matrix).toEqual(PERMS)
  })

  it('authorizes a principal with no resolved matrix exactly as static PERMS', () => {
    const bare = principal({ role: 'accountant' })
    expect(hasPermission(bare, 'customers', 'v')).toBe(true)
    expect(hasPermission(bare, 'customers', 'd')).toBe(false)
    expect(granted('customers', 'v', 'accountant')).toBe(true)
  })
})

describe('DB cells override static PERMS in both directions', () => {
  it('denies over HTTP an action static PERMS would have allowed', async () => {
    /* Static: accountant holds `vx` on customers — list is allowed. */
    const before = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/customers?pageSize=1',
      headers: await authHeaders('accountant'),
    })
    expect(before.statusCode, before.body).toBe(200)

    const write = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: await authHeaders('owner'),
      payload: { module: 'customers', role: 'accountant', actions: '' },
    })
    expect(write.statusCode, write.body).toBe(201)

    const after = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/customers?pageSize=1',
      headers: await authHeaders('accountant'),
    })
    expect(after.statusCode, after.body).toBe(403)
  })

  it('grants over HTTP an action static PERMS would have denied', async () => {
    /* Static: supplier holds `''` on customers — list is refused. */
    const before = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/customers?pageSize=1',
      headers: await authHeaders('supplier'),
    })
    expect(before.statusCode, before.body).toBe(403)

    const write = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: await authHeaders('owner'),
      payload: { module: 'customers', role: 'supplier', actions: 'v' },
    })
    expect(write.statusCode, write.body).toBe(201)

    const after = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/customers?pageSize=1',
      headers: await authHeaders('supplier'),
    })
    expect(after.statusCode, after.body).toBe(200)
  })

  it('applies a cell only to the module/role it names', async () => {
    await insertCell(SEED.orgId, 'customers', 'accountant', '')
    clearPermissionMatrixCacheForTests()

    const denied = principal({ role: 'accountant', permissionMatrix: await loadPermissionMatrix(harness.handle.db, principal({ role: 'accountant' })) })
    expect(hasPermission(denied, 'customers', 'v')).toBe(false)
    /* Untouched cells keep their static grant. */
    expect(hasPermission(denied, 'jobcards', 'v')).toBe(true)
    expect(hasPermission(denied, 'customers', 'v')).toBe(false)
  })
})

describe('which modules a cell may name', () => {
  /* Both were missing from `rbacModule` while `PERMS` enforced them, so the
   * editor drew the row and the server refused the save. */
  it.each([
    ['receiving', 'manager', 've'],
    ['signonbehalf', 'advisor', ''],
  ])('accepts and applies an override on %s', async (module, role, actions) => {
    const headers = await authHeaders('owner')
    expect(PERMS[module as keyof typeof PERMS][role as 'manager']).not.toBe(actions)

    /* The editor PATCHes first and creates on 404, so both must know the module. */
    const patch = await harness.app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/rbac-matrix/${module}/${role}`,
      headers,
      payload: { actions },
    })
    expect(patch.statusCode, patch.body).toBe(404)

    const create = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers,
      payload: { module, role, actions },
    })
    expect(create.statusCode, create.body).toBe(201)

    const matrix = await loadPermissionMatrix(harness.handle.db, principal())
    expect(matrix[module]?.[role]).toBe(actions)
  })

  it('refuses every write on impersonation, which is not a tenant\u2019s to grant', async () => {
    const headers = await authHeaders('owner')
    const patch = await harness.app.inject({
      method: 'PATCH',
      url: '/api/v1/admin/rbac-matrix/impersonation/owner',
      headers,
      payload: { actions: 'vcd' },
    })
    expect(patch.statusCode, patch.body).toBe(400)
    expect(patch.body).toContain('Unknown module')

    const create = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers,
      payload: { module: 'impersonation', role: 'owner', actions: 'vcd' },
    })
    expect(create.statusCode, create.body).toBe(400)

    const bulk = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix/bulk',
      headers,
      payload: { matrix: { impersonation: { owner: 'vcd' } } },
    })
    expect(bulk.statusCode, bulk.body).toBe(400)
    expect(bulk.body).toContain('Unknown module: impersonation')
  })
})

describe('cache invalidation and soft-delete', () => {
  it('applies a create on the next request (cache invalidated)', async () => {
    const token = await harness.token('owner')
    const list = async () =>
      harness.app.inject({
        method: 'GET',
        url: '/api/v1/customers?pageSize=1',
        headers: { authorization: `Bearer ${await harness.token('supplier')}` },
      })

    expect((await list()).statusCode).toBe(403)

    const create = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: { authorization: `Bearer ${token}` },
      payload: { module: 'customers', role: 'supplier', actions: 'v' },
    })
    expect(create.statusCode, create.body).toBe(201)
    expect((await list()).statusCode).toBe(200)
  })

  it('applies an update on the next request', async () => {
    const owner = await harness.token('owner')
    const supplier = await harness.token('supplier')

    await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: { authorization: `Bearer ${owner}` },
      payload: { module: 'customers', role: 'supplier', actions: 'v' },
    })
    expect(
      (
        await harness.app.inject({
          method: 'GET',
          url: '/api/v1/customers?pageSize=1',
          headers: { authorization: `Bearer ${supplier}` },
        })
      ).statusCode,
    ).toBe(200)

    const patch = await harness.app.inject({
      method: 'PATCH',
      url: '/api/v1/admin/rbac-matrix/customers/supplier',
      headers: { authorization: `Bearer ${owner}` },
      payload: { actions: '' },
    })
    expect(patch.statusCode, patch.body).toBe(200)
    expect(
      (
        await harness.app.inject({
          method: 'GET',
          url: '/api/v1/customers?pageSize=1',
          headers: { authorization: `Bearer ${supplier}` },
        })
      ).statusCode,
    ).toBe(403)
  })

  it('does not authorize a soft-deleted cell', async () => {
    const owner = await harness.token('owner')
    const accountant = await harness.token('accountant')

    await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: { authorization: `Bearer ${owner}` },
      payload: { module: 'customers', role: 'accountant', actions: '' },
    })
    expect(
      (
        await harness.app.inject({
          method: 'GET',
          url: '/api/v1/customers?pageSize=1',
          headers: { authorization: `Bearer ${accountant}` },
        })
      ).statusCode,
    ).toBe(403)

    const remove = await harness.app.inject({
      method: 'DELETE',
      url: '/api/v1/admin/rbac-matrix/customers/accountant',
      headers: { authorization: `Bearer ${owner}` },
    })
    expect(remove.statusCode, remove.body).toBe(204)

    /* Soft-deleted cell is gone from the effective matrix; static PERMS returns. */
    expect(
      (
        await harness.app.inject({
          method: 'GET',
          url: '/api/v1/customers?pageSize=1',
          headers: { authorization: `Bearer ${accountant}` },
        })
      ).statusCode,
    ).toBe(200)
  })

  it('ignores soft-deleted rows at the provider, not just in the UI', async () => {
    await insertCell(SEED.orgId, 'customers', 'accountant', 'vcedax')
    await withTenant(harness.handle.db, systemPrincipal(SEED.orgId, '01JTESTUSER00000000000000'), async (tx) => {
      await tx
        .update(rbacMatrix)
        .set({ deletedAt: new Date() })
        .where(and(eq(rbacMatrix.orgId, SEED.orgId), eq(rbacMatrix.module, 'customers'), eq(rbacMatrix.role, 'accountant')))
    })
    invalidatePermissionMatrix(SEED.orgId)

    const matrix = await loadPermissionMatrix(harness.handle.db, principal({ role: 'accountant' }))
    expect(matrix.customers?.accountant).toBe(PERMS.customers.accountant)
  })
})

describe('cross-branch consistency within one org', () => {
  /** The matrix is org-level policy: `0079`'s unique index is
   *  (org_id, module, role) with no branch_id, so only one cell per
   *  org/module/role can exist. But `0079`'s `r_branch` policy is RESTRICTIVE
   *  and hides a row whose `branch_id` is neither NULL nor `app_branch()`.
   *
   *  So if a write stamped the writer's branch, the same saved cell would be
   *  visible to principals in that branch and invisible to everyone else —
   *  and because the provider caches per org, whichever principal happened to
   *  load first after an invalidation would decide authorization for the whole
   *  org. These tests pin the invariant that makes that impossible: a cell
   *  written through the route is branch-agnostic, and every principal in the
   *  org reads the same answer regardless of load order.
   *
   *  The older suite missed this because its `insertCell` helper wrote
   *  `branchId: null` directly, bypassing the route that did the stamping. */

  it('writes org-level cells with no branch stamp', async () => {
    const res = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: await authHeaders('owner', { branchId: SEED.mainBranchId }),
      payload: { module: 'customers', role: 'accountant', actions: '' },
    })
    expect(res.statusCode, res.body).toBe(201)

    const rows = await withTenant(
      harness.handle.db,
      systemPrincipal(SEED.orgId, '01JTESTUSER00000000000000'),
      async (tx) =>
        tx
          .select()
          .from(rbacMatrix)
          .where(and(eq(rbacMatrix.orgId, SEED.orgId), eq(rbacMatrix.module, 'customers'))),
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]?.branchId).toBeNull()
  })

  it('applies a deny written in branch 1 to a principal in branch 2', async () => {
    /* `manager` is `scope: 'branch'` in ROLE_META, so `r_branch` actually
     * narrows its reads — an `accountant` (scope `all`) would satisfy the
     * policy's first disjunct and never exercise this. */
    const written = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: await authHeaders('owner', { branchId: SEED.mainBranchId }),
      payload: { module: 'customers', role: 'manager', actions: '' },
    })
    expect(written.statusCode, written.body).toBe(201)

    /* Branch 2 reads first after the write: the deny must still apply. A cell
     * stamped with branch 1 would be invisible here and this would be 200. */
    clearPermissionMatrixCacheForTests()
    const secondBranch = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/customers?pageSize=1',
      headers: await authHeaders('manager', { branchId: SEED.secondBranchId }),
    })
    expect(secondBranch.statusCode, secondBranch.body).toBe(403)

    /* And branch 1 agrees — the saved change is not branch-local. */
    const mainBranch = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/customers?pageSize=1',
      headers: await authHeaders('manager', { branchId: SEED.mainBranchId }),
    })
    expect(mainBranch.statusCode, mainBranch.body).toBe(403)
  })

  it('reads the same matrix whichever branch loads it first', async () => {
    /* Written through the route, so the row carries whatever the route stamps. */
    const written = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: await authHeaders('owner', { branchId: SEED.mainBranchId }),
      payload: { module: 'customers', role: 'manager', actions: '' },
    })
    expect(written.statusCode, written.body).toBe(201)

    for (const first of [SEED.secondBranchId, SEED.mainBranchId]) {
      const second = first === SEED.mainBranchId ? SEED.secondBranchId : SEED.mainBranchId
      clearPermissionMatrixCacheForTests()
      const a = await loadPermissionMatrix(
        harness.handle.db,
        principal({ role: 'manager', branchId: first, scope: 'branch' }),
      )
      const b = await loadPermissionMatrix(
        harness.handle.db,
        principal({ role: 'manager', branchId: second, scope: 'branch' }),
      )
      expect(a.customers?.manager, `loaded first from ${first}`).toBe('')
      expect(b.customers?.manager, `loaded second from ${second}`).toBe('')
    }
  })

  it("does not let one branch's cached matrix answer for another", async () => {
    const written = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: await authHeaders('owner', { branchId: SEED.mainBranchId }),
      payload: { module: 'customers', role: 'manager', actions: '' },
    })
    expect(written.statusCode, written.body).toBe(201)

    /* Branch 1 loads and caches. Under an org-only key its entry would then
     * answer for branch 2 as well, whatever RLS would have shown branch 2. */
    clearPermissionMatrixCacheForTests()
    const inBranch1 = await loadPermissionMatrix(
      harness.handle.db,
      principal({ role: 'manager', branchId: SEED.mainBranchId, scope: 'branch' }),
    )
    expect(inBranch1.customers?.manager).toBe('')

    const inBranch2 = await loadPermissionMatrix(
      harness.handle.db,
      principal({ role: 'manager', branchId: SEED.secondBranchId, scope: 'branch' }),
    )
    expect(inBranch2.customers?.manager).toBe('')
  })

  it('does not cache one branch\'s blind read for the branch that can see the row', async () => {
    /* A row only branch 1 can see cannot be stored any more (0195), so the
     * constraint is lifted to stage one. The cache must stay right even then:
     * a load that could not see an override never answers for one that can. */
    const admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
    try {
      await admin.db.execute(sql`alter table rbac_matrix drop constraint rbac_matrix_org_level_check`)
      await admin.db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
        await tx.execute(sql`
          insert into rbac_matrix (id, org_id, branch_id, module, role, actions, updated_by)
          values ('01JRBACBRANCHSTAMPED000001', ${SEED.orgId}, ${SEED.mainBranchId}, 'customers', 'manager', '',
                  '01JTESTUSER00000000000000')`)
      })
      clearPermissionMatrixCacheForTests()
      const load = (branchId: string) =>
        loadPermissionMatrix(harness.handle.db, principal({ role: 'manager', branchId, scope: 'branch' }))

      expect((await load(SEED.secondBranchId)).customers?.manager).toBe(PERMS.customers.manager)
      expect((await load(SEED.mainBranchId)).customers?.manager).toBe('')
    } finally {
      await admin.db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
        await tx.execute(sql`delete from rbac_matrix where branch_id is not null`)
      })
      await admin.db.execute(
        sql`alter table rbac_matrix add constraint rbac_matrix_org_level_check check (branch_id is null)`,
      )
      await admin.close()
    }
  })
})

/** `POST /admin/rbac-matrix/bulk` replaces the whole matrix. No row means "the
 *  shipped default applies", so an empty cell has to be stored to revoke. */
describe('bulk save', () => {
  const bulk = async (matrix: Record<string, Record<string, string>>) =>
    harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix/bulk',
      headers: await authHeaders('owner', { branchId: SEED.mainBranchId }),
      payload: { matrix },
    })

  const listCustomers = async (
    role: Parameters<Harness['token']>[0],
    overrides?: Parameters<Harness['token']>[1],
  ) =>
    (
      await harness.app.inject({
        method: 'GET',
        url: '/api/v1/customers?pageSize=1',
        headers: await authHeaders(role, overrides),
      })
    ).statusCode

  it('keeps a full revocation, in every branch and in no other organization', async () => {
    expect(await listCustomers('manager', { branchId: SEED.secondBranchId })).toBe(200)

    const saved = await bulk({ customers: { manager: '', accountant: 'v' } })
    expect(saved.statusCode, saved.body).toBe(200)
    expect(saved.json()).toEqual({ cellCount: 2 })

    /* The other branch loads first, straight after the write. */
    expect(await listCustomers('manager', { branchId: SEED.secondBranchId })).toBe(403)
    expect(await listCustomers('manager', { branchId: SEED.mainBranchId })).toBe(403)
    expect(await listCustomers('accountant')).toBe(200)

    const other = await loadPermissionMatrix(
      harness.handle.db,
      principal({ orgId: SEED.otherOrgId, branchId: null, role: 'manager', scope: 'branch' }),
    )
    expect(other).toEqual(PERMS)
  })

  it('does not undo a revocation saved earlier through the cell editor', async () => {
    const cell = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: await authHeaders('owner'),
      payload: { module: 'customers', role: 'manager', actions: '' },
    })
    expect(cell.statusCode, cell.body).toBe(201)

    expect((await bulk({ customers: { manager: '' } })).statusCode).toBe(200)
    expect(await listCustomers('manager')).toBe(403)
  })

  it('returns a cell the body leaves out to the default', async () => {
    expect((await bulk({ customers: { manager: '' } })).statusCode).toBe(200)
    expect(await listCustomers('manager')).toBe(403)

    expect((await bulk({ customers: { accountant: 'v' } })).statusCode).toBe(200)
    expect(await listCustomers('manager')).toBe(200)
  })

  it('stores no branch on any cell', async () => {
    expect((await bulk({ customers: { manager: '', accountant: 'v' } })).statusCode).toBe(200)
    const rows = await withTenant(
      harness.handle.db,
      systemPrincipal(SEED.orgId, '01JTESTUSER00000000000000'),
      (tx) => tx.select().from(rbacMatrix).where(eq(rbacMatrix.orgId, SEED.orgId)),
    )
    expect(rows.map((row) => row.branchId)).toEqual([null, null])
  })
})

describe('cross-tenant isolation', () => {
  it('does not apply another org\'s matrix cells', async () => {
    /* Deny accountant on the seed org only. */
    await insertCell(SEED.orgId, 'customers', 'accountant', '')

    const seedAcct = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/customers?pageSize=1',
      headers: await authHeaders('accountant', { orgId: SEED.orgId }),
    })
    expect(seedAcct.statusCode, seedAcct.body).toBe(403)

    /* The neighbouring org has no such row — static PERMS still grants `vx`. */
    const otherAcct = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/customers?pageSize=1',
      headers: await authHeaders('accountant', { orgId: SEED.otherOrgId }),
    })
    expect(otherAcct.statusCode, otherAcct.body).toBe(200)

    const otherMatrix = await loadPermissionMatrix(
      harness.handle.db,
      principal({ orgId: SEED.otherOrgId, role: 'accountant' }),
    )
    expect(otherMatrix.customers?.accountant).toBe(PERMS.customers.accountant)
  })

  it('keeps a grant written for org B out of org A', async () => {
    await insertCell(SEED.otherOrgId, 'customers', 'supplier', 'v')
    invalidatePermissionMatrix(SEED.orgId)
    clearPermissionMatrixCacheForTests()

    const seedSupplier = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/customers?pageSize=1',
      headers: await authHeaders('supplier', { orgId: SEED.orgId }),
    })
    expect(seedSupplier.statusCode, seedSupplier.body).toBe(403)

    const otherSupplier = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/customers?pageSize=1',
      headers: await authHeaders('supplier', { orgId: SEED.otherOrgId }),
    })
    expect(otherSupplier.statusCode, otherSupplier.body).toBe(200)
  })
})

describe('the matrix editor stays on static PERMS', () => {
  it('lets a read-only manager view the matrix but not write it', async () => {
    const manager = await harness.token('manager')

    const read = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/admin/rbac-matrix',
      headers: { authorization: `Bearer ${manager}` },
    })
    expect(read.statusCode, read.body).toBe(200)

    const write = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: { authorization: `Bearer ${manager}` },
      payload: { module: 'customers', role: 'manager', actions: 'vcedax' },
    })
    expect(write.statusCode, write.body).toBe(403)
  })

  it('refuses a role with no static admin grant', async () => {
    const technician = await harness.token('technician')
    const read = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/admin/rbac-matrix',
      headers: { authorization: `Bearer ${technician}` },
    })
    expect(read.statusCode, read.body).toBe(403)

    const write = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: { authorization: `Bearer ${technician}` },
      payload: { module: 'customers', role: 'technician', actions: 'vcedax' },
    })
    expect(write.statusCode, write.body).toBe(403)
  })

  it('cannot be widened into the editor by a matrix override', async () => {
    const owner = await harness.token('owner')
    const grant = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: { authorization: `Bearer ${owner}` },
      payload: { module: 'admin', role: 'manager', actions: 'vcedax' },
    })
    expect(grant.statusCode, grant.body).toBe(201)

    /* DB now says manager holds admin write. The editor ignores that. */
    const manager = await harness.token('manager')
    const write = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: { authorization: `Bearer ${manager}` },
      payload: { module: 'customers', role: 'manager', actions: 'vcedax' },
    })
    expect(write.statusCode, write.body).toBe(403)

    /* And the override does not leak into ordinary authorization either —
     * manager already had `v` on admin statically; the point is the editor
     * gate is not reading the matrix at all. */
    const effective = await loadPermissionMatrix(harness.handle.db, principal({ role: 'manager' }))
    expect(effective.admin?.manager).toBe('vcedax')
  })

  it('cannot lock the owner out of the editor by denying admin in the DB', async () => {
    const owner = await harness.token('owner')
    const lockout = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: { authorization: `Bearer ${owner}` },
      payload: { module: 'admin', role: 'owner', actions: '' },
    })
    expect(lockout.statusCode, lockout.body).toBe(201)

    /* Effective matrix now denies owner on admin — static gate still opens. */
    const effective = await loadPermissionMatrix(harness.handle.db, principal({ role: 'owner' }))
    expect(effective.admin?.owner).toBe('')

    const read = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/admin/rbac-matrix',
      headers: { authorization: `Bearer ${owner}` },
    })
    expect(read.statusCode, read.body).toBe(200)

    const restore = await harness.app.inject({
      method: 'PATCH',
      url: '/api/v1/admin/rbac-matrix/admin/owner',
      headers: { authorization: `Bearer ${owner}` },
      payload: { actions: 'vcedax' },
    })
    expect(restore.statusCode, restore.body).toBe(200)
  })

  it('requireStaticPermission ignores a principal.permissionMatrix override', () => {
    const locked = principal({
      role: 'owner',
      permissionMatrix: { admin: { owner: '' } },
    })
    expect(() => requireStaticPermission(locked, 'admin', 'c')).not.toThrow()
    expect(() => requirePermission(locked, 'admin', 'c')).toThrow(/may not create admin/)
  })
})

describe('matrix writes are validated and audited', () => {
  it('rejects an unknown module', async () => {
    const res = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: await authHeaders('owner'),
      payload: { module: 'not-a-module', role: 'owner', actions: 'v' },
    })
    expect(res.statusCode).toBe(400)
  })

  it('rejects an unknown role', async () => {
    const res = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: await authHeaders('owner'),
      payload: { module: 'customers', role: 'not-a-role', actions: 'v' },
    })
    expect(res.statusCode).toBe(400)
  })

  it('rejects actions outside the vcedax alphabet', async () => {
    const res = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: await authHeaders('owner'),
      payload: { module: 'customers', role: 'owner', actions: 'vz' },
    })
    expect(res.statusCode).toBe(400)
  })

  it('rejects a duplicate active cell', async () => {
    const owner = await harness.token('owner')
    const first = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: { authorization: `Bearer ${owner}` },
      payload: { module: 'customers', role: 'accountant', actions: '' },
    })
    expect(first.statusCode).toBe(201)

    const second = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: { authorization: `Bearer ${owner}` },
      payload: { module: 'customers', role: 'accountant', actions: 'v' },
    })
    expect(second.statusCode).toBe(409)
  })

  it('writes an audit row for every matrix mutation', async () => {
    const owner = await harness.token('owner')
    /* Unique cell so earlier cases in this file cannot pollute the assertion. */
    const create = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/rbac-matrix',
      headers: { authorization: `Bearer ${owner}` },
      payload: { module: 'vehicles', role: 'supplier', actions: 'v' },
    })
    expect(create.statusCode, create.body).toBe(201)

    const patch = await harness.app.inject({
      method: 'PATCH',
      url: '/api/v1/admin/rbac-matrix/vehicles/supplier',
      headers: { authorization: `Bearer ${owner}` },
      payload: { actions: '' },
    })
    expect(patch.statusCode, patch.body).toBe(200)

    const remove = await harness.app.inject({
      method: 'DELETE',
      url: '/api/v1/admin/rbac-matrix/vehicles/supplier',
      headers: { authorization: `Bearer ${owner}` },
    })
    expect(remove.statusCode, remove.body).toBe(204)

    await withTenant(harness.handle.db, systemPrincipal(SEED.orgId, '01JTESTUSER00000000000000'), async (tx) => {
      const rows = await tx
        .select()
        .from(auditLog)
        .where(
          and(
            eq(auditLog.entity, 'rbac_matrix'),
            eq(auditLog.orgId, SEED.orgId),
            eq(auditLog.entityId, 'vehicles:supplier'),
          ),
        )
      const actions = rows.map((r) => r.action).sort()
      expect(actions).toEqual(['create', 'delete', 'update'])
    })
  })
})

describe('requirePermission and approvals read the effective matrix', () => {
  it('denies via an overlay the static table would have allowed', () => {
    const accountant = principal({
      role: 'accountant',
      permissionMatrix: { ...PERMS, customers: { ...PERMS.customers, accountant: '' } },
    })
    expect(() => requirePermission(accountant, 'customers', 'v')).toThrow(/may not view customers/)
    expect(hasPermission(accountant, 'customers', 'v')).toBe(false)
    expect(granted('customers', 'v', 'accountant')).toBe(true)
  })

  it('allows via an overlay the static table would have denied', () => {
    const supplier = principal({
      role: 'supplier',
      permissionMatrix: { ...PERMS, customers: { ...PERMS.customers, supplier: 'v' } },
    })
    expect(() => requirePermission(supplier, 'customers', 'v')).not.toThrow()
    expect(hasPermission(supplier, 'customers', 'v')).toBe(true)
  })

  it('refuses approval when the overlay drops the `a` grant', () => {
    /* Static manager holds `vax` on approvals. An overlay of `v` removes
     * authority — and the decision must say so as authority, not ceiling. */
    const manager = principal({
      role: 'manager',
      permissionMatrix: { ...PERMS, approvals: { ...PERMS.approvals, manager: 'v' } },
    })
    expect(mayApprove(manager, 1_000, 'approvals')).toBe(false)
    expect(() => requireApproval(manager, 1_000, 'approvals')).toThrow(/may not approve|no approval authority/i)
  })
})

describe('entitlementsFor feeds the effective matrix to GET /auth/me', () => {
  /* `/auth/me` calls this with `principal.permissionMatrix`, so the row the SPA
   * hides and disables from (`entitlements.modules`) is the tenant's effective
   * table, not static PERMS. Driven directly here rather than over HTTP because
   * the route resolves a *seeded* user, and the overlay itself is what matters. */
  /* A module the accountant does not hold statically — discovered rather than
   * hard-coded, so the test survives a matrix reshuffle in the design bundle. */
  const unheld = Object.keys(PERMS).find(
    (m) => !((PERMS as Record<string, Record<string, string>>)[m]?.accountant ?? ''),
  ) as string
  const staticCustomers = (PERMS as Record<string, Record<string, string>>).customers.accountant

  it('defaults to static PERMS when no matrix is given', () => {
    const modules = entitlementsFor('accountant').modules
    expect(modules.customers).toBe(staticCustomers) // held statically
    expect(modules[unheld]).toBeUndefined() // not held statically
  })

  it('reflects a granted override on a module the role lacked', () => {
    const overlay = { ...PERMS, [unheld]: { ...(PERMS as Record<string, Record<string, string>>)[unheld], accountant: 'v' } }
    const modules = entitlementsFor('accountant', overlay as never).modules
    expect(modules[unheld]).toBe('v')
  })

  it('drops a module the overlay revokes to an empty grant', () => {
    const overlay = { ...PERMS, customers: { ...PERMS.customers, accountant: '' } }
    const modules = entitlementsFor('accountant', overlay as never).modules
    expect(modules.customers).toBeUndefined()
  })
})

describe('the self scope reads the matrix but never writes it (GAP-004, migration 0127)', () => {
  /* 0084 denied `self` outright, so a customer principal's loader read zero
   * rows and a cell written for a portal role fell back to static PERMS.
   * 0127 gives `r_self` the read-permitted / write-denied shape 0085 gave
   * `r_external`. */
  const selfPrincipal = (): Principal =>
    principal({ role: 'customer', scope: 'self', branchId: null, customerId: '01JCUSTOMER0000000000000A' })

  it('lets a self-scoped principal read its own organization’s cells', async () => {
    await insertCell(SEED.orgId, 'services', 'customer', 'v')
    const rows = await withTenant(harness.handle.db, selfPrincipal(), (tx) =>
      tx.select().from(rbacMatrix).where(eq(rbacMatrix.orgId, SEED.orgId)),
    )
    expect(rows.map((r) => `${r.module}:${r.role}:${r.actions}`)).toEqual(['services:customer:v'])
  })

  it('still keeps another organization’s cells out of a self-scoped read', async () => {
    await insertCell(SEED.otherOrgId, 'services', 'customer', 'vcedax')
    const rows = await withTenant(harness.handle.db, selfPrincipal(), (tx) =>
      tx.select().from(rbacMatrix).where(eq(rbacMatrix.orgId, SEED.otherOrgId)),
    )
    expect(rows).toHaveLength(0)
  })

  it('refuses a self-scoped insert', async () => {
    await expect(
      withTenant(harness.handle.db, selfPrincipal(), (tx) =>
        tx.insert(rbacMatrix).values({
          id: '01JRBACSELFINSERT000000000',
          orgId: SEED.orgId,
          branchId: null,
          module: 'services',
          role: 'customer',
          actions: 'vcedax',
          updatedBy: '01JTESTUSER00000000000000',
        }),
      ),
    ).rejects.toThrow()
  })

  it('refuses a self-scoped update and leaves the cell as it was', async () => {
    await insertCell(SEED.orgId, 'services', 'customer', 'v')
    /* Refusing by error or by zero rows is equally a refusal; the assertion
     * that matters is the stored value below. */
    await withTenant(harness.handle.db, selfPrincipal(), (tx) =>
      tx.update(rbacMatrix).set({ actions: 'vcedax' }).where(eq(rbacMatrix.orgId, SEED.orgId)),
    ).catch(() => undefined)
    const [cell] = await withTenant(harness.handle.db, systemPrincipal(SEED.orgId, '01JTESTUSER00000000000000'), (tx) =>
      tx.select().from(rbacMatrix).where(eq(rbacMatrix.orgId, SEED.orgId)),
    )
    expect(cell?.actions).toBe('v')
  })

  it('applies a cell written for the customer role when the customer principal loads the matrix', async () => {
    await insertCell(SEED.orgId, 'services', 'customer', 'vc')
    const effective = await loadPermissionMatrix(harness.handle.db, selfPrincipal())
    expect(effective.services?.customer).toBe('vc')
  })
})
