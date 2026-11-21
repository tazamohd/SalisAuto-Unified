/** The access policy fails closed (M1).
 *
 *  A tenant's authority is two rows, not one: the permission matrix that says
 *  what a role may do *here*, and the policy that says whether its people are
 *  confined to their own branch. Both are read per request, and both used to
 *  answer a failed read with the shipped defaults — the static permission
 *  table, and `role`/`off` confinement.
 *
 *  Those defaults are the *baseline*, not the tenant's policy, and both are
 *  wider than a tenant's own setting: a permission the tenant revoked comes
 *  back, and a branch confinement is dropped. So a database blip handed a
 *  tenant back the access it had taken away, for exactly as long as the blip
 *  lasted — and the blip is the one moment nobody was watching.
 *
 *  What this file pins:
 *
 *  - a failed read refuses the request (`access_policy_unavailable`, 503)
 *    rather than answering with authority nobody granted;
 *  - the last matrix this process read keeps serving, so a tenant's own
 *    revocation survives the blip that follows it;
 *  - over HTTP, a policy that cannot be read answers 503 and no route runs;
 *  - a corrupt confinement value reads as confined, not as unconfined;
 *  - the grants loader keeps its own, narrower, behaviour: no grants rather
 *    than no access. The matrix is the one that carries revocations.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { PERMS } from '@salis/contract'
import { createDb, type Database } from '../src/db/client'
import { SEED, startHarness, type Harness } from './harness'
import {
  clearPermissionMatrixCacheForTests,
  loadPermissionMatrix,
} from '../src/security/permission-matrix'
import {
  clearAccessCachesForTests,
  loadAccessPolicy,
  loadUserGrants,
} from '../src/security/user-access'
import type { Principal } from '../src/db/tenant'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

function principal(over: Partial<Principal> = {}): Principal {
  return {
    userId: '01JUSERACCOUNTANTXXXXXXX01',
    orgId: SEED.orgId,
    branchId: SEED.mainBranchId,
    role: 'accountant',
    scope: 'org',
    ...over,
  }
}

/** A handle whose every transaction fails: the policy read cannot be
 *  completed, which is one of the ways it fails in production (the others are
 *  a missing table and an RLS surprise). */
function unreadableDb(reason = 'the policy read failed'): Database {
  return {
    transaction: async () => {
      throw new Error(reason)
    },
  } as unknown as Database
}

/** The admin connection: the role that owns the tables, so it may rename one
 *  for the duration of a test and put it back. */
function adminDb() {
  return createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
}

async function renameTable(from: string, to: string): Promise<void> {
  const admin = adminDb()
  try {
    await admin.db.execute(sql.raw(`alter table ${from} rename to ${to}`))
  } finally {
    await admin.close()
  }
}

async function authHeaders(role: 'owner' | 'accountant'): Promise<Record<string, string>> {
  const token = await harness.token(role)
  return { authorization: `Bearer ${token}` }
}

describe('a policy read that fails refuses the request', () => {
  it('refuses rather than serving the static permission table', async () => {
    clearPermissionMatrixCacheForTests()
    await expect(loadPermissionMatrix(unreadableDb(), principal())).rejects.toMatchObject({
      code: 'access_policy_unavailable',
      status: 503,
    })
  })

  it('refuses rather than dropping the branch confinement', async () => {
    clearAccessCachesForTests()
    await expect(loadAccessPolicy(unreadableDb(), principal())).rejects.toMatchObject({
      code: 'access_policy_unavailable',
      status: 503,
    })
  })

  it('carries the reason in both languages, because the reason is the message', async () => {
    clearPermissionMatrixCacheForTests()
    await expect(loadPermissionMatrix(unreadableDb(), principal())).rejects.toMatchObject({
      messages: { en: expect.any(String), ar: expect.any(String) },
    })
  })
})

describe('a revocation survives the read that follows it', () => {
  it('keeps the revoked cell revoked while the database cannot be read', async () => {
    /* The tenant takes `delete` on customers away from the accountant. */
    const admin = adminDb()
    try {
      await admin.db.execute(sql`
        insert into rbac_matrix (id, org_id, branch_id, module, role, actions, updated_by)
        values ('01JRBACMATRIXCELL0000001', ${SEED.orgId}, null, 'customers', 'accountant', 'v',
                '01JUSERRBACMATRIXWRITER01')
        on conflict do nothing
      `)
    } finally {
      await admin.close()
    }

    clearPermissionMatrixCacheForTests()
    clearAccessCachesForTests()

    /* Static: the accountant holds `vx` on customers — `x` is export. */
    expect((PERMS as Record<string, Record<string, string>>).customers.accountant).toContain('x')

    const read = await loadPermissionMatrix(harness.handle.db, principal())
    expect(read.customers?.accountant).toBe('v')

    /* Now the policy cannot be read. The tenant's own decision — the cell it
     * wrote — must still be the answer, not the shipped table. */
    const duringOutage = await loadPermissionMatrix(unreadableDb(), principal())
    expect(duringOutage.customers?.accountant).toBe('v')
    expect(duringOutage.customers?.accountant).not.toContain('x')
  })

  it('fails closed for an organization this process has never read', async () => {
    clearPermissionMatrixCacheForTests()
    await expect(
      loadPermissionMatrix(unreadableDb(), principal({ orgId: '01JORGNEVERREADXXXXXXXX01' })),
    ).rejects.toMatchObject({ code: 'access_policy_unavailable' })
  })
})

describe('over HTTP, a policy that cannot be read answers 503 and runs no route', () => {
  it('refuses the request while the matrix table is missing', async () => {
    clearPermissionMatrixCacheForTests()
    clearAccessCachesForTests()

    /* The table going missing is one of the ways this read fails in
     * production, and the only one a test can stage exactly. It is renamed
     * rather than dropped, so the data survives the test and the name is put
     * back whatever happens. */
    await renameTable('rbac_matrix', 'rbac_matrix_offline')
    try {
      const response = await harness.app.inject({
        method: 'GET',
        url: '/api/v1/customers?pageSize=1',
        headers: await authHeaders('accountant'),
      })
      expect(response.statusCode, response.body).toBe(503)
      expect(response.json().error.code).toBe('access_policy_unavailable')
    } finally {
      await renameTable('rbac_matrix_offline', 'rbac_matrix')
      clearPermissionMatrixCacheForTests()
      clearAccessCachesForTests()
    }
  })

  it('serves the request again once the policy can be read', async () => {
    clearPermissionMatrixCacheForTests()
    clearAccessCachesForTests()
    const response = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/customers?pageSize=1',
      headers: await authHeaders('accountant'),
    })
    expect(response.statusCode, response.body).toBe(200)
  })
})

describe('a corrupt confinement value reads as confined', () => {
  it('does not read a damaged setting as the unconfined default', async () => {
    const admin = adminDb()
    try {
      await admin.db.execute(sql`
        insert into org_access_policy (id, org_id, branch_id, access_model, branch_confinement, updated_by)
        values ('01JORGACCESSPOLICY000001', ${SEED.orgId}, null, 'role', 'staffish',
                '01JUSERORGACCESSPOLICYWR1')
        on conflict do nothing
      `)
    } finally {
      await admin.close()
    }

    clearAccessCachesForTests()
    const policy = await loadAccessPolicy(harness.handle.db, principal())
    /* `off` is the shipped default and it is *unconfined*: reading a damaged
     * setting as the default hands the whole organization back to staff the
     * tenant had confined to their branch. */
    expect(policy.branchConfinement).not.toBe('off')
    expect(policy.branchConfinement).toBe('staff')
  })
})

describe('the grants loader keeps its own behaviour', () => {
  it('reads no grants rather than no access, so a blip does not lock a user out', async () => {
    /* Under the `role` model the grants are not consulted at all, so the
     * loader's own fallback is a statement about the `assigned` model. It is
     * pinned here so the two loaders cannot be changed as one: the matrix
     * carries revocations and must fail closed, the grants are an addition and
     * must not take a product away from somebody entitled to it. */
    clearAccessCachesForTests()
    const grants = await loadUserGrants(unreadableDb(), principal())
    expect(grants).toEqual({})
  })
})
