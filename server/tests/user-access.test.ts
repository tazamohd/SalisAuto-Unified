/** Per-user access and branch confinement — the three models, and the switch.
 *
 *  The matrix answers what a *role* may do. This suite is about the two things
 *  added on top: an axis for what *this person* may do, and a switch that makes
 *  branch confinement real at the database instead of app-layer only (the S4-3
 *  risk acceptance in the activation ledger).
 *
 *  **As of 2026-11-07 only role-based access is active** (`ACTIVE_ACCESS_MODELS`
 *  in the contract). The two grant-bearing models keep their resolver — it is
 *  pure and pinned below — but a tenant cannot choose them, and a policy row
 *  that still names one is read as `role`. The suites for those models
 *  therefore prove the *inverse* of what they once did: that a stored grant
 *  moves nothing, whatever the row says.
 *
 *  Everything here goes through HTTP and the auth hook, because the claim being
 *  tested is not "a function returns the right string" — it is that a request
 *  made by a real principal is allowed or refused. The two exceptions are the
 *  resolver's own unit behaviour (pure, worth pinning directly) and the audit
 *  rows, which are read from the table rather than inferred from a 200.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { and, desc, eq } from 'drizzle-orm'
import { auditLog, customers, orgAccessPolicy, userAccessGrants } from '../src/db/schema'
import { systemPrincipal, withTenant, type Principal } from '../src/db/tenant'
import {
  applyUserGrants,
  clearAccessCachesForTests,
  confineScope,
} from '../src/security/user-access'
import { clearPermissionMatrixCacheForTests } from '../src/security/permission-matrix'
import { ACTIVE_ACCESS_MODELS, INACTIVE_ACCESS_MODEL_MESSAGE, PERMS } from '@salis/contract'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

const ACTOR = '01JTESTUSER00000000000000'
/** A seeded staff account to hang grants on. `techUserId` is the one seeded
 *  user whose id is fixed, which is what makes it addressable from here. */
const TARGET_USER = SEED.techUserId
const SECOND_BRANCH_CUSTOMER = '01JTESTCUSTSECONDBRANCH01'

function sys(orgId: string = SEED.orgId): Principal {
  return systemPrincipal(orgId, ACTOR)
}

async function auth(role: Parameters<Harness['token']>[0], overrides?: Parameters<Harness['token']>[1]) {
  return { authorization: `Bearer ${await harness.token(role, overrides)}` }
}

function get(url: string, headers: Record<string, string>) {
  return harness.app.inject({ method: 'GET', url: `/api/v1${url}`, headers })
}

function send(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, headers: Record<string, string>, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { ...headers, 'content-type': 'application/json' },
    payload: JSON.stringify(body ?? {}),
  })
}

/** Writes the policy straight to the table, as a tenant that has chosen one.
 *  The API path is exercised separately; this keeps the model under test from
 *  depending on the admin route working. */
async function setPolicy(accessModel: string, branchConfinement: string, orgId: string = SEED.orgId): Promise<void> {
  await withTenant(harness.handle.db, sys(orgId), async (tx) => {
    await tx.delete(orgAccessPolicy).where(eq(orgAccessPolicy.orgId, orgId))
    await tx.insert(orgAccessPolicy).values({
      id: `01JPOLICY${orgId.slice(-6)}${accessModel.slice(0, 4).toUpperCase().padEnd(4, 'X')}`.slice(0, 26).padEnd(26, '0'),
      orgId,
      branchId: null,
      accessModel,
      branchConfinement,
      createdBy: ACTOR,
      updatedBy: ACTOR,
    })
  })
  clearAccessCachesForTests()
}

async function setGrant(userId: string, module: string, actions: string, orgId: string = SEED.orgId): Promise<void> {
  await withTenant(harness.handle.db, sys(orgId), async (tx) => {
    await tx
      .delete(userAccessGrants)
      .where(and(eq(userAccessGrants.orgId, orgId), eq(userAccessGrants.userId, userId), eq(userAccessGrants.module, module)))
    await tx.insert(userAccessGrants).values({
      id: `01JGRANT${module.slice(0, 10).toUpperCase().padEnd(10, 'X')}${userId.slice(-6)}`.slice(0, 26).padEnd(26, '0'),
      orgId,
      branchId: null,
      userId,
      module,
      actions,
      createdBy: ACTOR,
      updatedBy: ACTOR,
    })
  })
  clearAccessCachesForTests()
}

/** A token for the seeded technician, who is the user the grants name. */
async function targetAuth(role: Parameters<Harness['token']>[0] = 'technician', branchId: string | null = SEED.mainBranchId) {
  return auth(role, { sub: TARGET_USER, branchId })
}

beforeAll(async () => {
  harness = await startHarness()
  clearPermissionMatrixCacheForTests()
  clearAccessCachesForTests()

  /* One customer in the second branch, so "can this role see another branch's
   * rows" has something real to answer about. */
  await withTenant(harness.handle.db, sys(), async (tx) => {
    await tx.insert(customers).values({
      id: SECOND_BRANCH_CUSTOMER,
      orgId: SEED.orgId,
      branchId: SEED.secondBranchId,
      name: 'Second Branch Customer',
      phone: '+966 55 222 3333',
      type: 'individual',
      createdBy: ACTOR,
      updatedBy: ACTOR,
    })
  })
}, 120_000)

afterEach(async () => {
  await withTenant(harness.handle.db, sys(), async (tx) => {
    await tx.delete(userAccessGrants).where(eq(userAccessGrants.orgId, SEED.orgId))
    await tx.delete(orgAccessPolicy).where(eq(orgAccessPolicy.orgId, SEED.orgId))
  })
  clearAccessCachesForTests()
  clearPermissionMatrixCacheForTests()
})

afterAll(async () => {
  await harness?.close()
})

describe('the resolver, as a function', () => {
  const matrix = PERMS as unknown as Record<string, Record<string, string>>

  it('leaves the matrix untouched under the role model — same object, no copy', () => {
    expect(applyUserGrants(matrix, 'advisor', { customers: '' }, 'role')).toBe(matrix)
  })

  it('under role_user, a grant edits only the holder’s own column', () => {
    const out = applyUserGrants(matrix, 'advisor', { customers: 'v' }, 'role_user')
    expect(out.customers.advisor).toBe('v')
    // Everyone else's cell is the tenant's policy and must not move.
    expect(out.customers.owner).toBe(matrix.customers.owner)
    expect(out.jobcards.advisor).toBe(matrix.jobcards.advisor)
  })

  it('treats an empty grant as a revocation, not as silence', () => {
    const out = applyUserGrants(matrix, 'advisor', { customers: '' }, 'role_user')
    expect(out.customers.advisor).toBe('')
  })

  it('under assigned, every unassigned module collapses for that user', () => {
    const out = applyUserGrants(matrix, 'owner', { customers: 'v' }, 'assigned')
    expect(out.customers.owner).toBe('v')
    expect(out.jobcards.owner).toBe('')
    expect(out.invoices.owner).toBe('')
    // And still only for the owner column.
    expect(out.jobcards.manager).toBe(matrix.jobcards.manager)
  })
})

describe('confineScope', () => {
  it('does nothing while confinement is off', () => {
    expect(confineScope('all', 'accountant', 'off', SEED.mainBranchId)).toBe('all')
  })

  it('narrows an org-wide role to its branch', () => {
    expect(confineScope('all', 'accountant', 'all', SEED.mainBranchId)).toBe('branch')
    expect(confineScope('all', 'accountant', 'staff', SEED.mainBranchId)).toBe('branch')
  })

  it('spares the owner under staff, confines it under all', () => {
    expect(confineScope('all', 'owner', 'staff', SEED.mainBranchId)).toBe('all')
    expect(confineScope('all', 'owner', 'all', SEED.mainBranchId)).toBe('branch')
  })

  it('never confines the platform console', () => {
    expect(confineScope('platform', 'superadmin', 'all', SEED.mainBranchId)).toBe('platform')
  })

  it('never narrows a scope that is already narrower', () => {
    expect(confineScope('own', 'technician', 'all', SEED.mainBranchId)).toBe('own')
    expect(confineScope('self', 'customer', 'all', SEED.mainBranchId)).toBe('self')
  })

  it('leaves a branchless user alone rather than blinding them', () => {
    // `r_branch` would match a null against every row and deny the lot — a
    // lockout wearing the costume of a security control.
    expect(confineScope('all', 'accountant', 'all', null)).toBe('all')
  })
})

describe('access model: role (the default)', () => {
  it('stores grants and ignores them', async () => {
    await setGrant(TARGET_USER, 'customers', '')
    // No policy row at all: the tenant has never chosen, so it runs as before.
    const headers = await targetAuth('advisor')
    expect((await get('/customers', headers)).statusCode).toBe(200)
  })
})

describe('the switch: only role-based access is active', () => {
  it('names role as the one active model', () => {
    expect([...ACTIVE_ACCESS_MODELS]).toEqual(['role'])
  })
})

describe('access model: role_user (inactive — a stored row reads as role)', () => {
  it('a per-user revoke no longer refuses what the role grants', async () => {
    await setPolicy('role_user', 'off')
    await setGrant(TARGET_USER, 'customers', '')
    const headers = await targetAuth('advisor')
    expect((await get('/customers', headers)).statusCode).toBe(200)
  })

  it('a per-user grant no longer widens past the role', async () => {
    await setPolicy('role_user', 'off')
    await setGrant(TARGET_USER, 'accounting', 'v')
    const headers = await targetAuth('technician')
    expect((await get('/accounting/coa', headers)).statusCode).toBe(403)
  })

  it('reports the model in force, not the row, to the admin surface', async () => {
    await setPolicy('role_user', 'staff')
    const response = await get('/admin/access-policy', await auth('owner'))
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json()).toEqual({
      policy: { accessModel: 'role', branchConfinement: 'staff' },
      configured: true,
      activeAccessModels: ['role'],
    })
  })
})

describe('access model: assigned (inactive — a stored row reads as role)', () => {
  it('no longer denies a module nobody assigned', async () => {
    await setPolicy('assigned', 'off')
    const headers = await targetAuth('owner')
    expect((await get('/customers', headers)).statusCode).toBe(200)
    expect((await get('/invoices', headers)).statusCode).toBe(200)
  })

  it('an assignment neither narrows nor widens the role', async () => {
    await setPolicy('assigned', 'off')
    await setGrant(TARGET_USER, 'customers', 'v')
    const headers = await targetAuth('owner')
    const created = await send('POST', '/customers', headers, {
      name: 'Assigned But Role Decides',
      phone: '+966 55 888 0000',
      type: 'individual',
    })
    expect(created.statusCode, created.body).toBe(201)
  })
})

describe('branch confinement', () => {
  async function customerIds(headers: Record<string, string>): Promise<string[]> {
    const response = await get('/customers?limit=200', headers)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as { rows?: { _id?: string }[] }
    return (body.rows ?? []).map((row) => row._id ?? '')
  }

  it('is off by default: an org-wide role sees another branch’s rows', async () => {
    const headers = await auth('accountant', { branchId: SEED.mainBranchId })
    expect(await customerIds(headers)).toContain(SECOND_BRANCH_CUSTOMER)
  })

  it('hides another branch’s rows once confinement is on', async () => {
    await setPolicy('role', 'all')
    const headers = await auth('accountant', { branchId: SEED.mainBranchId })
    expect(await customerIds(headers)).not.toContain(SECOND_BRANCH_CUSTOMER)
  })

  it('confines the owner under all, and spares it under staff', async () => {
    await setPolicy('role', 'all')
    const confined = await auth('owner', { branchId: SEED.mainBranchId })
    expect(await customerIds(confined)).not.toContain(SECOND_BRANCH_CUSTOMER)

    await setPolicy('role', 'staff')
    const spared = await auth('owner', { branchId: SEED.mainBranchId })
    expect(await customerIds(spared)).toContain(SECOND_BRANCH_CUSTOMER)
  })

  it('refuses a single row from another branch, not just the list', async () => {
    await setPolicy('role', 'all')
    const headers = await auth('accountant', { branchId: SEED.mainBranchId })
    const response = await get(`/customers/${SECOND_BRANCH_CUSTOMER}`, headers)
    // 404, never 403: the row is not hidden behind a permission, it is not
    // visible at all, and saying "forbidden" would confirm it exists.
    expect(response.statusCode).toBe(404)
  })

  it('does not change what the role may *do*, only what it may see', async () => {
    await setPolicy('role', 'all')
    const headers = await auth('accountant', { branchId: SEED.mainBranchId })
    expect((await get('/customers', headers)).statusCode).toBe(200)
  })
})

describe('the admin surface', () => {
  it('reads the shipped defaults before a tenant has chosen', async () => {
    const headers = await auth('owner')
    const response = await get('/admin/access-policy', headers)
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json()).toEqual({
      policy: { accessModel: 'role', branchConfinement: 'off' },
      configured: false,
      activeAccessModels: ['role'],
    })
  })

  it('refuses an inactive model, in both languages, and changes nothing', async () => {
    const admin = await auth('owner')
    for (const accessModel of ['assigned', 'role_user']) {
      const patched = await send('PATCH', '/admin/access-policy', admin, { accessModel })
      expect(patched.statusCode, patched.body).toBe(422)
      const error = patched.json().error as { code: string; field?: string; messages?: { en: string; ar: string } }
      expect(error.code).toBe('rule_violated')
      expect(error.field).toBe('accessModel')
      expect(error.messages).toEqual(INACTIVE_ACCESS_MODEL_MESSAGE)
    }
    // Nothing was written: the tenant still runs the shipped defaults.
    expect((await get('/admin/access-policy', admin)).json().configured).toBe(false)
    const headers = await targetAuth('advisor')
    expect((await get('/customers', headers)).statusCode).toBe(200)
  })

  it('still accepts the active model, and a confinement change on its own', async () => {
    const admin = await auth('owner')
    const chosen = await send('PATCH', '/admin/access-policy', admin, { accessModel: 'role' })
    expect(chosen.statusCode, chosen.body).toBe(200)
    expect(chosen.json()).toEqual({
      policy: { accessModel: 'role', branchConfinement: 'off' },
      configured: true,
      activeAccessModels: ['role'],
    })
    const confined = await send('PATCH', '/admin/access-policy', admin, { branchConfinement: 'staff' })
    expect(confined.statusCode, confined.body).toBe(200)
    expect(confined.json().policy).toEqual({ accessModel: 'role', branchConfinement: 'staff' })
  })

  it('brings a row that still names an inactive model in line on the next write', async () => {
    await setPolicy('assigned', 'off')
    const admin = await auth('owner')
    const confined = await send('PATCH', '/admin/access-policy', admin, { branchConfinement: 'staff' })
    expect(confined.statusCode, confined.body).toBe(200)
    expect(confined.json().policy).toEqual({ accessModel: 'role', branchConfinement: 'staff' })
    const [row] = await withTenant(harness.handle.db, sys(), async (tx) =>
      tx.select().from(orgAccessPolicy).where(eq(orgAccessPolicy.orgId, SEED.orgId)).limit(1),
    )
    expect(row?.accessModel).toBe('role')
  })

  it('writes a grant over HTTP, stores it, and the next request ignores it', async () => {
    const admin = await auth('owner')
    const created = await send('PUT', '/admin/user-access-grants', admin, {
      userId: TARGET_USER,
      module: 'customers',
      actions: '',
      reason: 'under investigation',
    })
    expect(created.statusCode, created.body).toBe(201)

    // Stored — the record is real — but the role decides.
    const headers = await targetAuth('advisor')
    expect((await get('/customers', headers)).statusCode).toBe(200)
  })

  it('withdrawing a grant is a 204 and leaves the role’s own answer as it was', async () => {
    const admin = await auth('owner')
    const created = await send('PUT', '/admin/user-access-grants', admin, {
      userId: TARGET_USER,
      module: 'customers',
      actions: '',
    })
    const id = created.json().id as string
    const headers = await targetAuth('advisor')
    expect((await get('/customers', headers)).statusCode).toBe(200)

    expect((await send('DELETE', `/admin/user-access-grants/${id}`, admin)).statusCode).toBe(204)
    expect((await get('/customers', headers)).statusCode).toBe(200)
  })

  it('lists the org’s grants, with the target’s name and role joined in', async () => {
    const admin = await auth('owner')
    await send('PUT', '/admin/user-access-grants', admin, {
      userId: TARGET_USER,
      module: 'customers',
      actions: 'v',
      reason: 'temporary cover',
    })

    const all = await get('/admin/user-access-grants', admin)
    expect(all.statusCode, all.body).toBe(200)
    const rows = all.json().grants as Record<string, unknown>[]
    const row = rows.find((r) => r.module === 'customers')
    expect(row).toBeDefined()
    /* Denormalised on purpose: showing "who has overrides" should not need a
     * join the client has to assemble. */
    expect(row?.userId).toBe(TARGET_USER)
    expect(row?.userName).toBeTruthy()
    expect(row?.userRole).toBe('technician')
    expect(row?.reason).toBe('temporary cover')

    const mine = await get(`/admin/user-access-grants?userId=${TARGET_USER}`, admin)
    expect(mine.json().grants).toHaveLength(rows.length)
    const nobody = await get('/admin/user-access-grants?userId=01JNOSUCHUSER000000000000', admin)
    expect(nobody.json().grants).toEqual([])
  })

  it('refuses a grant for a user who is not in this organization', async () => {
    const admin = await auth('owner')
    const response = await send('PUT', '/admin/user-access-grants', admin, {
      userId: '01JNOSUCHUSER000000000000',
      module: 'customers',
      actions: 'v',
    })
    expect(response.statusCode).toBe(404)
  })

  it('is closed to a role the static matrix does not call an administrator', async () => {
    const advisor = await auth('advisor')
    expect((await get('/admin/access-policy', advisor)).statusCode).toBe(403)
    expect((await send('PATCH', '/admin/access-policy', advisor, { accessModel: 'role' })).statusCode).toBe(403)
    expect(
      (await send('PUT', '/admin/user-access-grants', advisor, {
        userId: TARGET_USER,
        module: 'customers',
        actions: 'v',
      })).statusCode,
    ).toBe(403)
  })

  it('cannot be entered by granting somebody admin — the escalation loop stays closed', async () => {
    // The sharpest case this feature has to survive: if the editor were gated
    // on the *effective* matrix, one grant of `admin` would buy the authority
    // to write grants, and the escalation would fund itself in a single
    // request. The gate reads static PERMS, so it does not — and while only
    // the role model is active the grant is inert besides, so this holds
    // twice over.
    await setPolicy('role_user', 'off')
    await setGrant(TARGET_USER, 'admin', 'vcedax')
    const headers = await targetAuth('advisor')
    expect((await get('/admin/access-policy', headers)).statusCode).toBe(403)
    expect(
      (await send('PUT', '/admin/user-access-grants', headers, {
        userId: TARGET_USER,
        module: 'customers',
        actions: 'vcedax',
      })).statusCode,
    ).toBe(403)
  })

  it('audits the policy change and the grant, naming actor and target', async () => {
    const admin = await auth('owner')
    await send('PATCH', '/admin/access-policy', admin, { branchConfinement: 'all' })
    await send('PUT', '/admin/user-access-grants', admin, {
      userId: TARGET_USER,
      module: 'customers',
      actions: 'v',
      reason: 'temporary cover',
    })

    const rows = await withTenant(harness.handle.db, sys(), async (tx) =>
      tx
        .select()
        .from(auditLog)
        .where(eq(auditLog.orgId, SEED.orgId))
        .orderBy(desc(auditLog.id))
        .limit(10),
    )
    const policyRow = rows.find((r) => r.entity === 'org_access_policy')
    const grantRow = rows.find((r) => r.entity === 'user_access_grant')
    expect(policyRow).toBeDefined()
    expect((policyRow?.after as Record<string, unknown>).branchConfinement).toBe('all')
    expect(grantRow).toBeDefined()
    expect((grantRow?.after as Record<string, unknown>).userId).toBe(TARGET_USER)
    expect((grantRow?.after as Record<string, unknown>).actions).toBe('v')
  })
})

describe('what a grant does not move', () => {
  it('moves neither approve authority nor the role’s money ceiling while grants are inert', async () => {
    /* Two different questions, and only one of them was ever in the matrix.
     * A grant writes action letters, so under an active grant-bearing model it
     * could give a technician `a` on a module; the ceiling comes from
     * ROLE_META by role and no grant has ever raised it. With only the role
     * model active, the letters move nothing either. Pinned because "I gave
     * them approve and they still cannot approve" is otherwise a bug report. */
    await setPolicy('role_user', 'off')
    await setGrant(TARGET_USER, 'approvals', 'va')
    const headers = await targetAuth('technician')
    const { entitlements } = (await get('/auth/me', headers)).json()
    expect(entitlements.modules.approvals ?? '').toBe(PERMS.approvals.technician ?? '')
    // The technician's ceiling is zero and a grant did not raise it.
    expect(entitlements.approvalCeilingSar).toBe(0)
  })
})

describe('what the client is told', () => {
  /* The SPA hides nav items and blocks routes from `entitlements.modules` on
   * `GET /auth/me` (PR #117). It reads the principal's matrix, which the
   * resolver would rewrite under a grant-bearing model — so the role-only
   * switch has to reach the UI the same way, with no client change: the
   * entitlements a user is told about are the role's, whatever grants say. */
  it('reports the role’s entitlements untouched by a stored revoke', async () => {
    await setPolicy('role_user', 'off')
    await setGrant(TARGET_USER, 'jobcards', '')
    const headers = await targetAuth('technician')
    const response = await get('/auth/me', headers)
    expect(response.statusCode, response.body).toBe(200)
    const modules = response.json().entitlements.modules as Record<string, string>
    expect(modules.jobcards).toBe(PERMS.jobcards.technician)
    expect(modules.dashboard).toBeTruthy()
  })

  it('reports the role’s entitlements untouched by a stored assignment', async () => {
    await setPolicy('assigned', 'off')
    await setGrant(TARGET_USER, 'customers', 'v')
    const headers = await targetAuth('technician')
    const modules = (await get('/auth/me', headers)).json().entitlements.modules as Record<string, string>
    expect(Object.keys(modules).length).toBeGreaterThan(1)
    expect(modules.customers ?? '').toBe(PERMS.customers.technician ?? '')
  })
})

describe('tenant isolation of the new tables', () => {
  it('keeps one org’s policy and grants out of another’s answer', async () => {
    await setPolicy('assigned', 'all', SEED.otherOrgId)
    // The neighbour chose the strictest model; this org has chosen nothing and
    // must still run under the shipped default.
    const headers = await auth('advisor')
    expect((await get('/customers', headers)).statusCode).toBe(200)

    await withTenant(harness.handle.db, sys(SEED.otherOrgId), async (tx) => {
      await tx.delete(orgAccessPolicy).where(eq(orgAccessPolicy.orgId, SEED.otherOrgId))
    })
    clearAccessCachesForTests()
  })
})
