/** DB-backed permission matrix, with static `PERMS` as the baseline.
 *
 *  The static matrix in `@salis/contract` decides what a role may do when the
 *  tenant has not overridden a cell. `rbac_matrix` stores per-org overrides
 *  written through the admin Roles & Permissions screen. Authorization reads
 *  the merged result: static defaults, overlaid by that org's active cells.
 *
 *  Soft-deleted cells do not authorize. Cache is keyed by `orgId` and
 *  invalidated after every matrix write, so Org A's overrides never affect
 *  Org B and a write takes effect on the next request.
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

/** orgId → last loaded matrix. Process-local; tests clear it explicitly. */
const cache = new Map<string, PermissionMatrix>()

export function clearPermissionMatrixCacheForTests(): void {
  cache.clear()
}

/** Drop the cached matrix for one org (or all, when `orgId` is omitted). */
export function invalidatePermissionMatrix(orgId?: string): void {
  if (orgId === undefined) cache.clear()
  else cache.delete(orgId)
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
  const key = principal.orgId
  const hit = cache.get(key)
  if (hit) return hit

  try {
    const matrix = await withTenant(db, principal, async (tx) => {
      const rows = await tx
        .select()
        .from(rbacMatrix)
        .where(and(eq(rbacMatrix.orgId, principal.orgId), isNull(rbacMatrix.deletedAt)))
      return overlay(staticMatrix, rows)
    })
    cache.set(key, matrix)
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
