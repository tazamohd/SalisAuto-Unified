/** Audit log: the one query behind the org-wide audit trail feed and its CSV
 *  export — a flat, most-recent-first read of `audit_log` with the actor's
 *  name joined in, narrowed by category and a search term.
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to the caller's organization — and
 *  returns rows.
 */
import { and, desc, eq, ilike, isNotNull, isNull, ne, or, type SQL } from 'drizzle-orm'
import { auditLog, users } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** Escapes `%`/`_` the way `query.ts`'s `?q=` search does, so a search term
 *  containing them matches literally rather than as a wildcard. */
function likeTerm(q: string): string {
  return `%${q.replace(/[%_]/g, (m) => `\\${m}`)}%`
}

/** Mirrors `categoryOf` (in the service) as a SQL predicate, so the same three
 *  buckets that function assigns in JS are what `?category=` narrows to in
 *  the query — filtering by a fourth, independently-drifting notion of "auth"
 *  would be a bug waiting to surface as "this row is missing from its own
 *  category". */
function categoryCondition(category: string | undefined): SQL | undefined {
  const notAuth = and(ne(auditLog.entity, 'session'), ne(auditLog.entity, 'password_reset'))
  switch (category) {
    case 'auth':
      return or(eq(auditLog.entity, 'session'), eq(auditLog.entity, 'password_reset'))
    case 'data':
      return and(notAuth, eq(auditLog.source, 'api'), isNotNull(auditLog.actorId))
    case 'system':
      return and(notAuth, or(ne(auditLog.source, 'api'), isNull(auditLog.actorId)))
    default:
      return undefined
  }
}

/** The newest `limit` audit rows matching the category and search term, with
 *  the actor's name joined in. */
export async function listAuditRows(tx: Tx, options: { category?: string; q?: string; limit: number }) {
  const conditions: SQL[] = []

  const categoryFilter = categoryCondition(options.category)
  if (categoryFilter) conditions.push(categoryFilter)

  if (options.q) {
    const term = likeTerm(options.q)
    const matches = or(
      ilike(auditLog.action, term),
      ilike(auditLog.entity, term),
      ilike(auditLog.reason, term),
      ilike(users.name, term),
    )
    if (matches) conditions.push(matches)
  }

  return tx
    .select({
      id: auditLog.id,
      actorId: auditLog.actorId,
      actorName: users.name,
      actorRole: auditLog.actorRole,
      action: auditLog.action,
      entity: auditLog.entity,
      entityId: auditLog.entityId,
      reason: auditLog.reason,
      source: auditLog.source,
      ip: auditLog.ip,
      ts: auditLog.ts,
    })
    .from(auditLog)
    .leftJoin(users, eq(users.id, auditLog.actorId))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(auditLog.ts))
    .limit(options.limit)
}
