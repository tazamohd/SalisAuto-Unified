/** DB-backed permission matrix, with static `PERMS` as the baseline.
 *
 *  The static matrix in `@salis/contract` decides what a role may do when the
 *  tenant has not overridden a cell. `rbac_matrix` stores per-org overrides
 *  written through the admin Roles & Permissions screen. Authorization reads
 *  the merged result: static defaults, overlaid by that org's active cells.
 *
 *  Soft-deleted cells do not authorize. An override applies to every branch
 *  (`branch_id` is always NULL, migration 0192). The cache is keyed by org,
 *  scope and branch and invalidated per org after every matrix write, so Org
 *  A's overrides never affect Org B and a write takes effect on the next
 *  request.
 *
 *  A read that fails does not fall back to the static table: it refuses the
 *  request. See `loadPermissionMatrix` for why the baseline is not a policy.
 *
 *  Every load runs inside `withTenant`, so row-level security confines the
 *  read to the principal's organization even when the query is otherwise
 *  unscoped. */
import { and, eq, isNull } from 'drizzle-orm'
import { PERMS } from '@salis/contract'
import { rbacMatrix } from '../db/schema'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { accessPolicyUnavailable, forbidden } from '../http/errors'
import { describeAction, type GrantAction } from './actions'

/** module → role → granted letters. Unknown module/role ⇒ denied. */
export type PermissionMatrix = Readonly<Record<string, Readonly<Record<string, string>>>>

const staticMatrix = PERMS as unknown as PermissionMatrix

/** How long a cached authorization answer may be served without a re-read.
 *
 *  Invalidation after a write is in-process only, so a single-instance
 *  deployment sees a revocation on the very next request and a
 *  multi-instance one sees it when the writing replica's invalidation
 *  reaches it — which it never does. The TTL is the bound on that: whatever
 *  another replica changed becomes visible here within
 *  `ACCESS_CACHE_TTL_MS`, without a restart and without adding a
 *  cross-instance bus. A database blip shorter than the TTL is still
 *  survived from the cache; a longer one re-reads and takes what that read
 *  gives — for the matrix a refusal rather than a revocation that may have
 *  landed in the meantime, and for the two caches in `user-access.ts` their
 *  own documented answers, which differ. */
export const ACCESS_CACHE_TTL_MS = 15_000

/** cache key → last loaded matrix, and when. Process-local; tests clear it
 *  explicitly.
 *
 *  Keyed by org *and* the scope/branch the read was made under, not org
 *  alone. `loadPermissionMatrix` reads through `withTenant`, so row-level
 *  security can confine the rows it sees; an org-only key would let the first
 *  principal after an invalidation decide the matrix for everyone in that
 *  org. */
const cache = new Map<string, { matrix: PermissionMatrix; at: number }>()

function cacheKey(principal: Principal): string {
  return `${principal.orgId}|${principal.scope}|${principal.branchId ?? ''}`
}

export function clearPermissionMatrixCacheForTests(): void {
  cache.clear()
}

/** Ages every cached entry by `ms`, so a test can cross the TTL without
 *  waiting it out. Test-only, beside the clear function above. */
export function agePermissionMatrixCacheForTests(ms: number): void {
  for (const [key, entry] of cache) cache.set(key, { ...entry, at: entry.at - ms })
}

/** Drop every cached matrix for one org (or all, when `orgId` is omitted). */
export function invalidatePermissionMatrix(orgId?: string): void {
  if (orgId === undefined) {
    cache.clear()
    return
  }
  const prefix = `${orgId}|`
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) cache.delete(key)
  }
}

function overlay(
  base: PermissionMatrix,
  rows: readonly { module: string; role: string; actions: string }[],
): PermissionMatrix {
  const out: Record<string, Record<string, string>> = {}
  for (const [mod, roles] of Object.entries(base)) {
    out[mod] = { ...(roles as Record<string, string>) }
  }
  for (const row of rows) {
    if (!out[row.module]) out[row.module] = {}
    out[row.module][row.role] = row.actions
  }
  return out
}

function matrixGranted(matrix: PermissionMatrix, module: string, action: GrantAction, role: string): boolean {
  return (matrix[module]?.[role] ?? '').includes(action)
}

/** Load the effective matrix for `principal`'s org, from cache or the DB.
 *
 *  Empty table ⇒ pure static `PERMS`. Rows overlay cell-by-cell: a stored
 *  action string replaces the static grant for that (module, role) only.
 *
 *  **A failed read refuses the request; it does not fall back to the static
 *  table.** The static table is the *baseline*, not the tenant's policy: a
 *  cell the tenant revoked is an override that only the row knows, so serving
 *  the baseline while that row is unreadable hands back exactly the access
 *  the tenant took away — and keeps handing it back for as long as the read
 *  fails. A revocation that has to survive a database hiccup cannot live in
 *  a table the hiccup takes away.
 *
 *  The cache is how a tenant's own decisions survive that hiccup: the last
 *  matrix this process read for the organization is served from it (a hit
 *  returns above, before any read is attempted), and only an organization
 *  this process has never read fails closed. The failure is not cached, so
 *  the next request retries the database. */
export async function loadPermissionMatrix(db: Database, principal: Principal): Promise<PermissionMatrix> {
  const key = cacheKey(principal)
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < ACCESS_CACHE_TTL_MS) return hit.matrix

  try {
    const matrix = await withTenant(db, principal, async (tx) => {
      const rows = await tx
        .select()
        .from(rbacMatrix)
        .where(and(eq(rbacMatrix.orgId, principal.orgId), isNull(rbacMatrix.deletedAt)))
      return overlay(staticMatrix, rows)
    })
    cache.set(key, { matrix, at: Date.now() })
    return matrix
  } catch (error) {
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

/** The action letters `role` holds on `module` for this principal's org. */
export async function getGrantedActions(
  db: Database,
  principal: Principal,
  module: string,
  role: string,
): Promise<string> {
  const matrix = await loadPermissionMatrix(db, principal)
  return matrix[module]?.[role] ?? ''
}

export async function hasPermissionFor(
  db: Database,
  principal: Principal,
  module: string,
  action: GrantAction,
): Promise<boolean> {
  const matrix = await loadPermissionMatrix(db, principal)
  return matrixGranted(matrix, module, action, principal.role)
}

export async function requirePermissionFor(
  db: Database,
  principal: Principal,
  module: string,
  action: GrantAction,
): Promise<void> {
  if (await hasPermissionFor(db, principal, module, action)) return
  throw forbidden(`The ${principal.role} role may not ${describeAction(action)} ${module}.`)
}

/** Static fallback, for callers that have no DB handle (seed, lab oracle). */
export function staticGranted(module: string, action: GrantAction, role: string): boolean {
  return matrixGranted(staticMatrix, module, action, role)
}

export { describeAction }
export type { GrantAction }
