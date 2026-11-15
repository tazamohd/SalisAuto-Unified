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
 *  matrix loader. A failed read propagates: an unavailable policy store must
 *  never silently turn into role-only access, missing grants, or no confinement.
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
import type { PermissionMatrix } from './permission-matrix'

export interface AccessPolicy {
  accessModel: AccessModel
  branchConfinement: BranchConfinement
}

/** module → actions, for one user. */
export type UserGrants = Readonly<Record<string, string>>

/* Authorization is deliberately not memoized. Invalidating a process-local
 * cache after an admin write cannot invalidate its peers, so every API
 * instance must read the current policy and grants for its next request. */
export function invalidateAccessPolicy(_orgId?: string): void {}

export function invalidateUserGrants(_orgId?: string, _userId?: string): void {}

export function clearAccessCachesForTests(): void {}

export async function loadAccessPolicy(db: Database, principal: Principal): Promise<AccessPolicy> {
  return withTenant(db, principal, async (tx) => {
    const [row] = await tx
      .select()
      .from(orgAccessPolicy)
      .where(and(eq(orgAccessPolicy.orgId, principal.orgId), isNull(orgAccessPolicy.deletedAt)))
      .limit(1)
    if (!row) return { ...DEFAULT_ACCESS_POLICY }
    /* Parsed rather than cast: a value outside the enum is a corrupt row, and
     * the safe reading of a corrupt access policy is the shipped default. */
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
      branchConfinement: confinement.success
        ? confinement.data
        : DEFAULT_ACCESS_POLICY.branchConfinement,
    }
  })
}

export async function loadUserGrants(db: Database, principal: Principal): Promise<UserGrants> {
  return withTenant(db, principal, async (tx) => {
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
