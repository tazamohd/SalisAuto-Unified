/** Whose audit log a platform principal's act belongs in (DEF-010).
 *
 *  A tenant principal can only ever touch its own organization's rows — RLS
 *  sees to that — so its audit row goes to `actor.orgId` and nothing here
 *  changes for it. A `superadmin` is different: its scope is `platform`, the
 *  one scope every tenant policy admits (`app_scope() = 'platform' OR org_id =
 *  app_org()`), so through an ordinary tenant endpoint it can read or change a
 *  row of *any* organization while its token still names its home org.
 *
 *  Stamping such an act with the actor's home org gets it wrong twice: the
 *  organization whose data was touched has no record of it, and the home org's
 *  log — which its own owner and auditors read — gains a row describing another
 *  tenant's record, before and after values included. So for a platform actor
 *  the audit row is filed under the organization that owns the record:
 *
 *   1. an explicit `orgId` the caller passes, when it knows better;
 *   2. the `orgId`/`branchId` on the row itself (`after`, else `before`) —
 *      every generic write and most custom ones pass the database row;
 *   3. a lookup of the entity by id (or business code) in its own table, for
 *      the callers whose payload is a summary rather than a row;
 *   4. only when none of those names a tenant — an act on something that has
 *      no tenant row — the actor's own org.
 *
 *  The branch follows the org: a record in another tenant is filed under its
 *  own branch, never the superadmin's home branch, which means nothing there.
 */
import { eq, getTableColumns, or, type SQL } from 'drizzle-orm'
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core'
import { COLLECTIONS } from '../registry'
import { creditNotes, organizations, subscriptionRequests, users } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'

export interface AuditTenant {
  orgId: string
  branchId: string | null
}

interface EntityTable {
  table: PgTable
  codeColumn?: string
}

/** Audit entity name → the table its ids live in. The registry's own entity
 *  names first (every generic collection, and most custom routers reuse them),
 *  then the handful of custom routers whose entity is not a registry
 *  collection. `organization` is its own tenant and is handled apart. */
const ENTITY_TABLES: ReadonlyMap<string, EntityTable> = new Map<string, EntityTable>([
  ...COLLECTIONS.map((def) => [def.entity, { table: def.table, codeColumn: def.codeColumn }] as const),
  ['user', { table: users }],
  ['credit_note', { table: creditNotes, codeColumn: 'code' }],
  ['subscription_request', { table: subscriptionRequests }],
])

/** `/api/v1/invoices/:id/lines` → `invoices`: the static part before the
 *  first parameter, without the API prefix. */
function pathOf(routeUrl: string): string {
  return routeUrl.replace(/^\/api\/v1\//, '').replace(/\/:.*$/, '')
}

/** The collection a request path belongs to — `/api/v1/invoices/:id/lines` →
 *  `invoices` — by the longest registry path that prefixes it. */
export function collectionForRoute(routeUrl: string) {
  const path = pathOf(routeUrl)
  let best: (typeof COLLECTIONS)[number] | undefined
  for (const def of COLLECTIONS) {
    if (path === def.path || path.startsWith(`${def.path}/`)) {
      if (!best || def.path.length > best.path.length) best = def
    }
  }
  return best
}

/** Custom routers whose path is not a registry collection's. */
const ROUTE_ENTITIES: ReadonlyMap<string, string> = new Map([['credit-notes', 'credit_note']])

/** The audit entity a request path reads — the collection's, or a custom
 *  router's — or undefined for a path that names no entity (an aggregate). */
export function entityForRoute(routeUrl: string): string | undefined {
  const def = collectionForRoute(routeUrl)
  if (def) return def.entity
  const path = pathOf(routeUrl)
  return ROUTE_ENTITIES.get(path)
}

function tenantOfRow(entity: string, value: unknown): AuditTenant | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const row = value as Record<string, unknown>
  if (entity === 'organization') {
    return typeof row.id === 'string' ? { orgId: row.id, branchId: null } : null
  }
  const orgId = row.orgId ?? row.org_id
  if (typeof orgId !== 'string' || !orgId) return null
  const branchId = row.branchId ?? row.branch_id
  return { orgId, branchId: typeof branchId === 'string' && branchId ? branchId : null }
}

/** The tenant that owns `entity` `entityId`, read under the caller's own
 *  transaction (and so its own RLS: a platform principal sees every org, and
 *  nothing else ever needs this). Null when the entity has no tenant table or
 *  the id is not found. */
export async function lookupEntityTenant(
  tx: Tx,
  entity: string,
  entityId: string,
): Promise<AuditTenant | null> {
  if (entity === 'organization') {
    const [row] = await tx
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.id, entityId))
      .limit(1)
    return row ? { orgId: row.id, branchId: null } : null
  }
  const target = ENTITY_TABLES.get(entity)
  if (!target) return null
  const cols = getTableColumns(target.table) as unknown as Record<string, PgColumn>
  const idCol = cols.id
  const orgCol = cols.orgId
  if (!idCol || !orgCol) return null
  const branchCol = cols.branchId
  const codeCol = target.codeColumn ? cols[target.codeColumn] : undefined
  const match: SQL | undefined = codeCol ? or(eq(idCol, entityId), eq(codeCol, entityId)) : eq(idCol, entityId)
  const [row] = (await tx
    .select({ orgId: orgCol, ...(branchCol ? { branchId: branchCol } : {}) })
    .from(target.table)
    .where(match)
    .limit(1)) as { orgId: string; branchId?: string | null }[]
  return row ? { orgId: row.orgId, branchId: row.branchId ?? null } : null
}

export interface AuditTargetInput {
  actor: Principal
  entity: string
  entityId: string | null
  before?: unknown
  after?: unknown
  orgId?: string
  branchId?: string | null
}

export async function auditTargetOf(tx: Tx, input: AuditTargetInput): Promise<AuditTenant> {
  const { actor } = input
  const home: AuditTenant = { orgId: actor.orgId, branchId: actor.branchId }
  if (actor.scope !== 'platform') return home
  if (input.orgId) return { orgId: input.orgId, branchId: input.branchId ?? null }
  const fromRow = tenantOfRow(input.entity, input.after) ?? tenantOfRow(input.entity, input.before)
  if (fromRow) return fromRow
  if (input.entityId) {
    const looked = await lookupEntityTenant(tx, input.entity, input.entityId)
    if (looked) return looked
  }
  return home
}
