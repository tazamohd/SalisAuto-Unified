/** The authorization caches' TTL bound (multi-instance staleness).
 *
 *  Invalidation after a write is in-process only, which a single API replica
 *  never notices and two replicas always do: a revocation written through
 *  replica A keeps authorizing on replica B until B restarts. The TTL
 *  (`ACCESS_CACHE_TTL_MS`) is the bound on that window. This file pins both
 *  halves of the trade, for each of the three caches:
 *
 *  - **inside the TTL, the cache is still the answer** — the resilience the
 *    caches exist for (a change written elsewhere is not yet this replica's
 *    knowledge);
 *  - **past the TTL, the next read re-reads the database** — a change made
 *    through another replica lands here without a restart.
 *
 *  Every case changes the database *after* the warm read and asserts the
 *  answer flips, so a loader that stopped re-reading fails its case rather
 *  than passing on an unchanged value.
 *
 *  The failure-injection side (a *failed* re-read refuses, never falls back
 *  to the static table) is access-policy-failure.test.ts's; the two files
 *  together are W1's coverage. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { orgAccessPolicy, rbacMatrix, userAccessGrants } from '../src/db/schema'
import { createDb, type DbHandle } from '../src/db/client'
import { systemPrincipal } from '../src/db/tenant'
import {
  ACCESS_CACHE_TTL_MS,
  clearPermissionMatrixCacheForTests,
  agePermissionMatrixCacheForTests,
  loadPermissionMatrix,
} from '../src/security/permission-matrix'
import {
  clearAccessCachesForTests,
  ageAccessCachesForTests,
  loadAccessPolicy,
  loadUserGrants,
} from '../src/security/user-access'
import { resetDatabase, SEED } from './harness'

let handle: DbHandle
const principal = systemPrincipal(SEED.orgId, 'ttl-test')
const ACTOR = SEED.systemUserId

/** Writes one matrix cell straight to the table, the same way. Replaces the
 *  row rather than upserting: the one-live-cell index is partial
 *  (`WHERE deleted_at IS NULL`, `drizzle/0079`), so an `ON CONFLICT` naming
 *  its columns alone cannot infer it, and the write path itself inserts. */
async function setMatrixCell(module: string, role: string, actions: string): Promise<void> {
  await withAuthPlane(handle.db, async (tx) => {
    await tx
      .delete(rbacMatrix)
      .where(and(eq(rbacMatrix.orgId, SEED.orgId), eq(rbacMatrix.module, module), eq(rbacMatrix.role, role)))
    await tx.insert(rbacMatrix).values({
      id: ulid(),
      orgId: SEED.orgId,
      module,
      role,
      actions,
      createdBy: ACTOR,
      updatedBy: ACTOR,
    } as never)
  })
}

/** Writes the tenant's branch confinement straight to the table — the write
 *  another API replica would make, which never reaches this process's
 *  invalidation. Replaces the org's row, so it holds whether or not the seed
 *  wrote one. */
async function setBranchConfinement(branchConfinement: 'off' | 'staff'): Promise<void> {
  await withAuthPlane(handle.db, async (tx) => {
    await tx.delete(orgAccessPolicy).where(eq(orgAccessPolicy.orgId, SEED.orgId))
    await tx.insert(orgAccessPolicy).values({
      id: ulid(),
      orgId: SEED.orgId,
      accessModel: 'role',
      branchConfinement,
      createdBy: ACTOR,
      updatedBy: ACTOR,
    } as never)
  })
}

/** Writes one grant cell straight to the table, the same way. */
async function setGrant(userId: string, module: string, actions: string): Promise<void> {
  await withAuthPlane(handle.db, async (tx) => {
    await tx
      .delete(userAccessGrants)
      .where(
        and(
          eq(userAccessGrants.orgId, SEED.orgId),
          eq(userAccessGrants.userId, userId),
          eq(userAccessGrants.module, module),
        ),
      )
    await tx.insert(userAccessGrants).values({
      id: ulid(),
      orgId: SEED.orgId,
      userId,
      module,
      actions,
      createdBy: ACTOR,
      updatedBy: ACTOR,
    } as never)
  })
}

beforeAll(async () => {
  const env = await resetDatabase()
  handle = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)
  clearPermissionMatrixCacheForTests()
  clearAccessCachesForTests()
}, 180_000)

afterAll(async () => {
  await handle?.close()
})

describe('the authorization caches past their TTL', () => {
  it('serves the cached matrix inside the TTL and re-reads past it', async () => {
    /* Warm the cache. The owner's jobcards grant is 'vcedax' from the seed. */
    const warm = await loadPermissionMatrix(handle.db, principal)
    expect(warm.jobcards?.owner).not.toBe('v')

    /* A grant revoked through "another replica": written straight to the
     * table, with no in-process invalidation — exactly what replica B never
     * hears about. 'vcedax' → 'v'. */
    await setMatrixCell('jobcards', 'owner', 'v')

    expect((await loadPermissionMatrix(handle.db, principal)).jobcards?.owner).toBe(warm.jobcards?.owner) // still the cached answer

    agePermissionMatrixCacheForTests(ACCESS_CACHE_TTL_MS + 1)
    expect((await loadPermissionMatrix(handle.db, principal)).jobcards?.owner).toBe('v') // the revocation has landed
  })

  it('serves the cached access policy inside the TTL and re-reads past it', async () => {
    /* Warm the cache on whatever the seed left. */
    const warm = await loadAccessPolicy(handle.db, principal)

    /* The tenant turns branch confinement on (or back off) through "another
     * replica". `off` and `staff` differ in what staff may read, so this is
     * a change a request can feel — the one a stale cache would hide. */
    const flipped = warm.branchConfinement === 'staff' ? 'off' : 'staff'
    await setBranchConfinement(flipped)

    expect(await loadAccessPolicy(handle.db, principal)).toEqual(warm) // still the cached answer

    ageAccessCachesForTests(ACCESS_CACHE_TTL_MS + 1)
    expect((await loadAccessPolicy(handle.db, principal)).branchConfinement).toBe(flipped) // the tenant's decision has landed
  })

  it("serves a user's cached grants inside the TTL and reads a new one past it", async () => {
    /* A user this process has never read: its warm answer is "no grants". */
    const userId = ulid()
    const user = systemPrincipal(SEED.orgId, userId)
    expect(await loadUserGrants(handle.db, user)).toEqual({}) // warm

    /* A grant written through "another replica". */
    await setGrant(userId, 'jobcards', 'v')
    expect(await loadUserGrants(handle.db, user)).toEqual({}) // still the cached answer

    ageAccessCachesForTests(ACCESS_CACHE_TTL_MS + 1)
    expect(await loadUserGrants(handle.db, user)).toEqual({ jobcards: 'v' }) // the grant has landed
  })

  it('stops serving a grant revoked through another replica once the TTL has passed', async () => {
    const userId = ulid()
    const user = systemPrincipal(SEED.orgId, userId)
    await setGrant(userId, 'jobcards', 'v')
    expect(await loadUserGrants(handle.db, user)).toEqual({ jobcards: 'v' }) // warm

    /* Revoked elsewhere — an empty-string grant is a revocation — with no
     * in-process invalidation, which is exactly what makes the TTL the bound
     * on how long the revoked grant keeps authorizing here. */
    await setGrant(userId, 'jobcards', '')
    expect(await loadUserGrants(handle.db, user)).toEqual({ jobcards: 'v' }) // inside the window

    ageAccessCachesForTests(ACCESS_CACHE_TTL_MS + 1)
    expect(await loadUserGrants(handle.db, user)).toEqual({ jobcards: '' }) // the revocation has landed
  })
})
