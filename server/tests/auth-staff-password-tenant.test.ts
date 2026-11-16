/** Administrative password writes stay inside one tenant (S-01).
 *
 *  `POST /admin/staff/:id/reset-password` generates a temporary password,
 *  flags the account `must_change_password`, revokes the target's sessions —
 *  and returns the plaintext in the response body. That last part is what
 *  makes the tenant boundary on this route sharper than on most: a caller who
 *  can reach another organization's user here does not merely edit a row, they
 *  are handed a working credential for it.
 *
 *  The audit finding said the UPDATE's predicate was only
 *  `users.id = … AND deleted_at IS NULL`, with no org check, and that an actor
 *  in organization A could therefore reset a user in organization B. Half of
 *  that was already false and half was true, and the split is the whole point
 *  of this file:
 *
 *  - For a **tenant** principal (owner, manager) `p_tenant` in
 *    `drizzle/0001_rls.sql` already refused it. `users` is in that migration's
 *    `tenant_tables`, so it gets `ENABLE` *and* `FORCE ROW LEVEL SECURITY`
 *    plus `USING (app_scope() = 'platform' OR org_id = app_org())`, and
 *    `withTenant` pins `app.org_id` before the statement runs. The foreign row
 *    matched nothing and the route answered 404.
 *  - For a **platform-scoped** principal it was real. `p_tenant`'s first
 *    disjunct admits every organization to `app_scope() = 'platform'`,
 *    `superadmin` carries that scope (`ROLE_META`), and `superadmin` holds
 *    `admin:e` — the exact grant this route requires. RLS was not a floor
 *    there, and an UPDATE keyed only on `users.id` reached every tenant.
 *
 *  So both are pinned here, and each one guards a different mechanism: the
 *  tenant cases would still pass with the fix reverted (RLS catches them), and
 *  the platform cases are the ones that would fail. A suite that only tested
 *  the tenant actor would have reported this fixed while it was not — which is
 *  roughly how the finding came to be written as it was.
 *
 *  Every refusal is also checked against the stored hash, not just the status
 *  code: a 404 proves what the caller was told, and only the unchanged hash
 *  proves the write did not happen.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { AuthFailure } from '../src/auth/service'
import type { Principal } from '../src/db/tenant'
import { insertUser, principalId, startHarness, SEED, type Harness } from './harness'

let h: Harness

/** A user in the neighbouring organization — the one nobody outside it may touch. */
let foreignUserId: string
/** A user in the caller's own organization, as the positive control. */
let ownUserId: string
/** An administrator *inside* the neighbouring organization, used only to give
 *  the foreign user its initial credential under a principal of its own org. */
let foreignAdminId: string

const PASSWORD = 'a-long-and-entirely-adequate-password'

function resetVia(token: string, userId: string) {
  return h.app.inject({
    method: 'POST',
    url: `/api/v1/admin/staff/${userId}/reset-password`,
    headers: { authorization: `Bearer ${token}` },
  })
}

/** The stored credential, read with platform scope so the assertion itself is
 *  never the thing that RLS blocks. */
async function hashOf(userId: string): Promise<{ hash: string | null; mustChange: boolean }> {
  const rows = (await withAuthPlane(h.handle.db, (tx) =>
    tx.execute(
      sql`select password_hash, must_change_password from users where id = ${userId}`,
    ),
  )) as unknown as { password_hash: string | null; must_change_password: boolean }[]
  const row = rows[0]
  if (!row) throw new Error(`fixture lost user ${userId}`)
  return { hash: row.password_hash, mustChange: row.must_change_password }
}

/** A principal with the `platform` data scope, as `superadmin` resolves to. */
function platformPrincipal(userId: string, orgId: string): Principal {
  return { userId, orgId, branchId: null, role: 'superadmin', scope: 'platform' }
}

/** A principal confined to one tenant, as `owner` resolves to. */
function tenantPrincipal(userId: string, orgId: string): Principal {
  return { userId, orgId, branchId: null, role: 'owner', scope: 'all' }
}

beforeAll(async () => {
  h = await startHarness()
  foreignUserId = ulid()
  ownUserId = ulid()
  foreignAdminId = ulid()

  await withAuthPlane(h.handle.db, async (tx) => {
    /* The principals the suite signs tokens for. `harness.token()` will sign
     * for any subject, but the request path reads the account behind it. */
    await insertUser(tx, { id: principalId('superadmin'), role: 'superadmin' })
    await insertUser(tx, { id: principalId('owner'), role: 'owner' })
    await insertUser(tx, {
      id: foreignAdminId,
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      role: 'owner',
    })
    /* The victim, in the neighbouring tenant. */
    await insertUser(tx, {
      id: foreignUserId,
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      role: 'advisor',
      name: 'Neighbour Advisor',
    })
    /* The control, in the caller's own tenant. */
    await insertUser(tx, { id: ownUserId, role: 'advisor', name: 'Colleague Advisor' })
  })

  /* Give both a real credential, so "the hash did not change" is a statement
   * about a hash that existed. Each under a principal in its own org, which is
   * what every existing `setPassword` caller already does. */
  await h.app.auth.service.setPassword(
    tenantPrincipal(principalId('owner'), SEED.orgId),
    { userId: ownUserId },
    PASSWORD,
    {},
  )
  await h.app.auth.service.setPassword(
    tenantPrincipal(foreignAdminId, SEED.otherOrgId),
    { userId: foreignUserId },
    PASSWORD,
    {},
  )
}, 180_000)

afterAll(async () => {
  await h?.close()
})

describe('POST /admin/staff/:id/reset-password — the route', () => {
  it('refuses a platform-scoped superadmin reaching into another tenant', async () => {
    /* The case RLS did *not* cover. With the org predicate reverted this
     * returns 200 and a usable password for someone else's organization. */
    const before = await hashOf(foreignUserId)

    const response = await resetVia(await h.token('superadmin'), foreignUserId)

    expect(response.statusCode).toBe(404)
    expect(response.json()).toMatchObject({ error: { code: 'not_found' } })
    /* Nothing was handed back and nothing was written. */
    expect(response.body).not.toMatch(/temporaryPassword/)

    const after = await hashOf(foreignUserId)
    expect(after.hash).toBe(before.hash)
    expect(after.mustChange).toBe(before.mustChange)
  })

  it('refuses a tenant owner reaching into another tenant', async () => {
    /* The case the finding described, and the one RLS already refused. Kept so
     * a future change that moves this route off `withTenant` is caught. */
    const before = await hashOf(foreignUserId)

    const response = await resetVia(await h.token('owner'), foreignUserId)

    expect(response.statusCode).toBe(404)
    expect((await hashOf(foreignUserId)).hash).toBe(before.hash)
  })

  it('still resets a colleague in the caller’s own organization', async () => {
    /* The positive control, and it is not optional: without it, both refusals
     * above are satisfied by any broken fixture, a missing grant, or a route
     * that 404s for everyone. */
    const before = await hashOf(ownUserId)

    const response = await resetVia(await h.token('superadmin'), ownUserId)

    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as {
      temporaryPassword: string
      mustChangePassword: boolean
      sessionsRevoked: number
    }
    expect(body.temporaryPassword).toBeTypeOf('string')
    expect(body.temporaryPassword.length).toBeGreaterThan(8)
    expect(body.mustChangePassword).toBe(true)

    const after = await hashOf(ownUserId)
    expect(after.hash).not.toBe(before.hash)
    expect(after.mustChange).toBe(true)
  })

  it('refuses resetting one’s own password, whatever the scope', async () => {
    /* Unchanged by this work, and asserted because the org predicate must not
     * be what produces this refusal — it is a 409, not a 404. */
    const response = await resetVia(await h.token('superadmin'), principalId('superadmin'))
    expect(response.statusCode).toBe(409)
    expect(response.json()).toMatchObject({ error: { code: 'conflict' } })
  })
})

describe('resetStaffPassword — the service, called directly', () => {
  it('reports not_found for another tenant’s user under a platform principal', async () => {
    const before = await hashOf(foreignUserId)

    const outcome = await h.app.auth.service.resetStaffPassword(
      platformPrincipal(principalId('superadmin'), SEED.orgId),
      { userId: foreignUserId },
      {},
    )

    expect(outcome).toEqual({ ok: false, code: 'not_found' })
    expect((await hashOf(foreignUserId)).hash).toBe(before.hash)
  })

  it('does not distinguish a foreign user from an absent one', async () => {
    /* Same code for both, so the response cannot be used to enumerate which
     * ids exist in other organizations. */
    const absent = await h.app.auth.service.resetStaffPassword(
      platformPrincipal(principalId('superadmin'), SEED.orgId),
      { userId: ulid() },
      {},
    )
    expect(absent).toEqual({ ok: false, code: 'not_found' })
  })
})

describe('setPassword — the sibling with the same shape', () => {
  it('refuses another tenant’s user under a platform principal', async () => {
    /* No route reaches `setPassword` today — provisioning and the suite are
     * its only callers — so this is a latent defect rather than a live one.
     * Pinned anyway: it is one `app.post` away from being reachable, and its
     * own refusal message has always claimed this scoping. */
    const before = await hashOf(foreignUserId)

    await expect(
      h.app.auth.service.setPassword(
        platformPrincipal(principalId('superadmin'), SEED.orgId),
        { userId: foreignUserId },
        'another-perfectly-adequate-password',
        {},
      ),
    ).rejects.toThrow(AuthFailure)

    expect((await hashOf(foreignUserId)).hash).toBe(before.hash)
  })

  it('still sets a password for a user in the actor’s own organization', async () => {
    const before = await hashOf(ownUserId)

    await h.app.auth.service.setPassword(
      platformPrincipal(principalId('superadmin'), SEED.orgId),
      { userId: ownUserId },
      'yet-another-adequate-password',
      {},
    )

    expect((await hashOf(ownUserId)).hash).not.toBe(before.hash)
  })
})
