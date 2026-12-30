/** Per-user access: the layer between the tenant's matrix and one person.
 *
 *  `permission-matrix.ts` answers "what may a role do here". This answers
 *  "what may *this user* do here", and it does it by rewriting exactly one
 *  column of the matrix the principal carries — the column for their own role.
 *
 *  That is the whole trick, and it is why this feature needed no change to
 *  `requirePermission`, to the approval ceiling, to `/auth/me`, or to any of
 *  the hundred-odd handlers that ask whether a principal may do something.
 *  They all read `matrix[module][principal.role]`; this makes that cell mean
 *  "this user on this module" instead of "anyone with this role". The other
 *  columns are left alone because they are what the admin matrix editor reads,
 *  and rewriting them would make one person's overrides look like the tenant's
 *  policy.
 *
 *  **A grant is authoritative, in both directions.** It may widen as well as
 *  narrow — an advisor can be given `accounting`, a technician can have
 *  `jobcards` taken away — and nothing here bounds it by what the role already
 *  held. The control is not arithmetic, it is the write side: only a principal
 *  holding `admin` in the **static** matrix may write a grant (same reasoning
 *  as the matrix editor: static authority is what stops an escalation loop
 *  where an edited grant buys the power to edit grants), and every write is
 *  audited with the actor, the target user, the before and the after.
 *
 *  Reads run inside the requesting principal's own RLS transaction, like the
 *  matrix loader. The two degrade differently, and both fail closed:
 *
 *  - **The policy refuses the request on a failed read.** The shipped default
 *    is `role`/`off`, and `off` is *unconfined*: a tenant that confined its
 *    staff to their own branch would, for as long as the read kept failing,
 *    see that confinement dropped and its staff read the whole organization.
 *    A restriction that vanishes with the database is not a restriction.
 *  - **The grants come back empty on a failed read.** No grants rather than no
 *    access: a failed read must not lock a user out of a product they are
 *    entitled to under `role`, which is what every tenant runs until it
 *    chooses otherwise. Under `assigned` this does mean a read failure denies
 *    everything — that is the honest consequence of a model where silence is
 *    denial, and it fails closed, which is the right direction for the
 *    stricter model.
 *
 *  Both keep the last answer this process read: the caches below are consulted
 *  before any read is attempted, so a tenant's own decisions survive a
 *  database hiccup and only an organization this process has never read
 *  fails closed.
 */
import { and, eq, isNull } from 'drizzle-orm'
import {
  DEFAULT_ACCESS_POLICY,
  accessModel as accessModelEnum,
  branchConfinement as branchConfinementEnum,
  isAccessModelActive,
  type AccessModel,
  type BranchConfinement,
  type DataScope,
} from '@salis/contract'
import { orgAccessPolicy, userAccessGrants } from '../db/schema'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { accessPolicyUnavailable } from '../http/errors'
import { ACCESS_CACHE_TTL_MS } from './permission-matrix'
import type { PermissionMatrix } from './permission-matrix'

export interface AccessPolicy {
  accessModel: AccessModel
  branchConfinement: BranchConfinement
}

/** module → actions, for one user. */
export type UserGrants = Readonly<Record<string, string>>

/** orgId → policy, and when. Process-local, like the matrix cache beside it.
 *  Entries older than `ACCESS_CACHE_TTL_MS` are re-read, so a change made on
 *  another replica becomes visible here within the TTL — the same bound the
 *  matrix cache carries, for the same multi-instance reason. */
const policyCache = new Map<string, { policy: AccessPolicy; at: number }>()
/** `orgId:userId` → that user's grants, and when. */
const grantCache = new Map<string, { grants: UserGrants; at: number }>()

function grantKey(orgId: string, userId: string): string {
  return `${orgId}:${userId}`
}

export function invalidateAccessPolicy(orgId?: string): void {
  if (orgId === undefined) policyCache.clear()
  else policyCache.delete(orgId)
}

/** Drop one user's grants, or an org's, or everything.
 *
 *  An org-wide drop is what a policy change needs: switching `access_model`
 *  changes what every stored grant *means*, so every cached answer derived
 *  from one is stale, not just the user whose row moved. */
export function invalidateUserGrants(orgId?: string, userId?: string): void {
  if (orgId === undefined) {
    grantCache.clear()
    return
  }
  if (userId !== undefined) {
    grantCache.delete(grantKey(orgId, userId))
    return
  }
  for (const key of grantCache.keys()) {
    if (key.startsWith(`${orgId}:`)) grantCache.delete(key)
  }
}

export function clearAccessCachesForTests(): void {
  policyCache.clear()
  grantCache.clear()
}

/** Ages every cached entry by `ms`, so a test can cross the TTL without
 *  waiting it out. Test-only, beside the clear function above. */
export function ageAccessCachesForTests(ms: number): void {
  for (const [key, entry] of policyCache) policyCache.set(key, { ...entry, at: entry.at - ms })
  for (const [key, entry] of grantCache) grantCache.set(key, { ...entry, at: entry.at - ms })
}

export async function loadAccessPolicy(db: Database, principal: Principal): Promise<AccessPolicy> {
  const hit = policyCache.get(principal.orgId)
  if (hit && Date.now() - hit.at < ACCESS_CACHE_TTL_MS) return hit.policy
  try {
    const policy = await withTenant(db, principal, async (tx) => {
      const [row] = await tx
        .select()
        .from(orgAccessPolicy)
        .where(and(eq(orgAccessPolicy.orgId, principal.orgId), isNull(orgAccessPolicy.deletedAt)))
        .limit(1)
      if (!row) return { ...DEFAULT_ACCESS_POLICY }
      /* Parsed rather than cast: a value outside the enum is a corrupt row. */
      const model = accessModelEnum.safeParse(row.accessModel)
      const confinement = branchConfinementEnum.safeParse(row.branchConfinement)
      /* A stored model this release does not run (`ACTIVE_ACCESS_MODELS`) is
       * read as the shipped default, not as itself: the row is a tenant's
       * earlier choice and is left in place, but every request from here on
       * is decided by the role alone. This is the one place the switch is
       * applied to a *read*, so the auth hook and the IP-allowlist check
       * cannot disagree about which model is in force. */
      const stored = model.success ? model.data : DEFAULT_ACCESS_POLICY.accessModel
      return {
        accessModel: isAccessModelActive(stored) ? stored : DEFAULT_ACCESS_POLICY.accessModel,
        /* A corrupt confinement value reads as `staff`, not as the shipped
         * `off`. `off` is *unconfined*, so reading a tenant's damaged setting
         * as the default quietly hands back the whole organization to staff
         * the tenant had confined to their branch — a restriction that fails
         * open is not a restriction. `staff` is the restrictive reading that
         * still leaves the owner able to administer, so the setting can be
         * corrected from the admin surface rather than locking the tenant out
         * of its own organization. */
        branchConfinement: confinement.success ? confinement.data : 'staff',
      }
    })
    policyCache.set(principal.orgId, { policy, at: Date.now() })
    return policy
  } catch (error) {
    /* Fail closed. The shipped default is `role`/`off`, and `off` is
     * unconfined: a tenant that confined its staff to their own branch would,
     * for as long as this read kept failing, see that confinement dropped and
     * its staff read the whole organization. A restriction that vanishes with
     * the database is not a restriction, so the request is refused instead —
     * the same answer the matrix loader gives, and for the same reason.
     *
     * The cache is how the tenant's own setting survives the hiccup: the last
     * policy this process read for the organization is served from it (a hit
     * returns above, before any read is attempted), and only an organization
     * this process has never read fails closed. */
    throw accessPolicyUnavailable(
      'The access policy for this organization could not be read, so the request was refused.',
      {
        en: 'The access policy for this organization could not be read, so the request was refused.',
        ar: 'تعذّرت قراءة سياسة الوصول لهذه المؤسسة، لذا رُفض الطلب.',
      },
      { cause: error instanceof Error ? error.message : String(error) },
    )
  }
}

export async function loadUserGrants(db: Database, principal: Principal): Promise<UserGrants> {
  const key = grantKey(principal.orgId, principal.userId)
  const hit = grantCache.get(key)
  if (hit && Date.now() - hit.at < ACCESS_CACHE_TTL_MS) return hit.grants
  try {
    const grants = await withTenant(db, principal, async (tx) => {
      const rows = await tx
        .select()
        .from(userAccessGrants)
        .where(
          and(
            eq(userAccessGrants.orgId, principal.orgId),
            eq(userAccessGrants.userId, principal.userId),
            isNull(userAccessGrants.deletedAt),
          ),
        )
      const out: Record<string, string> = {}
      for (const row of rows) out[row.module] = row.actions
      return out
    })
    grantCache.set(key, { grants, at: Date.now() })
    return grants
  } catch {
    /* No grants rather than no access: a failed read must not lock a user out
     * of a product they are entitled to under `role`, which is what every
     * tenant runs until it chooses otherwise. Under `assigned` this does mean
     * a read failure denies everything — that is the honest consequence of a
     * model where silence is denial, and it fails closed, which is the right
     * direction for the stricter model. */
    return {}
  }
}

/** The matrix as it applies to *this user*: the tenant matrix with the
 *  principal's own role column replaced by their effective grants.
 *
 *  Under `role` the matrix is returned untouched — same object, no copy — so
 *  the default model costs nothing per request beyond the policy lookup. */
export function applyUserGrants(
  matrix: PermissionMatrix,
  role: string,
  grants: UserGrants,
  model: AccessModel,
): PermissionMatrix {
  if (model === 'role') return matrix

  const out: Record<string, Record<string, string>> = {}
  for (const [module, roles] of Object.entries(matrix)) {
    out[module] = { ...(roles as Record<string, string>) }
  }

  if (model === 'assigned') {
    /* The grants are the entitlement in full. Every module the user was not
     * assigned collapses to nothing for them, however generous the role is —
     * and modules the matrix has never heard of still appear, because a grant
     * naming one is how an assignment reaches a module the tenant added. */
    for (const module of Object.keys(out)) out[module][role] = ''
    for (const [module, actions] of Object.entries(grants)) {
      out[module] ??= {}
      out[module][role] = actions
    }
    return out
  }

  /* `role_user`: the role is the baseline and a grant edits it, in either
   * direction. An empty-string grant is a revocation, which is why this reads
   * the grant's presence rather than its truthiness. */
  for (const [module, actions] of Object.entries(grants)) {
    out[module] ??= {}
    out[module][role] = actions
  }
  return out
}

/** The scope this principal runs under once the tenant's confinement policy
 *  is applied.
 *
 *  Narrowing only. `branch` is never widened to `all` here, and `platform` is
 *  never touched: `superadmin` is the cross-tenant console, and confining it
 *  to a branch does not make the system safer, it makes it broken.
 *
 *  Everything else follows from the database. `r_branch` is RESTRICTIVE and
 *  already bites for `branch`/`own`/`self`/`assigned`/`external`; it simply
 *  never applied to an `all`-scoped role because that role never carried a
 *  qualifying scope. Handing it `branch` is therefore the entire mechanism —
 *  no policy change, no new SQL, and confinement that holds for every query in
 *  the process rather than every query somebody remembered to filter. */
export function confineScope(
  scope: DataScope,
  role: string,
  confinement: BranchConfinement,
  branchId: string | null,
): DataScope {
  if (confinement === 'off') return scope
  /* Only the two org-wide scopes are narrowed. `platform` is excluded by this
   * same test — it is not `all` or `org` — which is what keeps `superadmin`
   * cross-tenant; the role is named below only to make that explicit for a
   * reader, and for the day a platform role is given an org-wide scope. */
  if (scope !== 'all' && scope !== 'org') return scope
  if (role === 'superadmin') return scope
  if (confinement === 'staff' && role === 'owner') return scope
  /* A user with no branch cannot be confined to one: narrowing them would hand
   * `r_branch` a null to match against, which denies every row and locks the
   * account out of its own organization. Organization-wide staff who belong to
   * no branch keep the scope their role gives them, and the admin surface is
   * where that is corrected — by assigning them a branch, not by silently
   * blinding them. */
  if (!branchId) return scope
  return 'branch'
}
