/** `GET /audit-log` — the org-wide audit trail feed AuditLog reads.
 *
 *  `routes/history.ts` answers "what happened to this one record"; this
 *  answers "what happened across the tenant", the feed the AuditLog screen
 *  shows. Same table, same RLS scoping (`audit_log` is org-scoped, and this
 *  read runs inside the caller's `withTenant` transaction like every other),
 *  different shape: a flat, most-recent-first list rather than one entity's
 *  history, with the actor's name joined in so a row reads as "who", not
 *  just an id.
 *
 *  Gated on `audit:v` — the same module the screen registry files
 *  D-AuditLog under. The feed is read-only: it never itself produces a row
 *  in the feed it serves.
 *
 *  `GET /audit-log/export` is the screen's Export button: the same filters
 *  as the feed, as a CSV file, gated on `audit:x` (owner, manager and
 *  accountant hold it). Taking the trail out of the system is a disclosure
 *  like any other bulk export, so it records itself the way
 *  `GET /{collection}/export` does — an `export` row written in the same
 *  transaction that read the rows, carrying the narrowing and the count.
 *
 *  `category` is derived, not stored — the table has no such column. A
 *  `session` or `password_reset` entity is how a login, logout, token
 *  refresh or password reset already gets audited (`auth/service.ts`); a
 *  row with no human actor or written by something other than a live
 *  request (`source !== 'api'`) is the system acting, not a person. Every
 *  other row is a change to business data. The three are a partition of the
 *  same rows the query already reads, not a fourth classification that
 *  could drift from them.
 *
 *  Routine session renewals are recorded but left out of both answers unless
 *  the caller passes `sessionRenewals=true`: one signed-in browser writes one
 *  every few minutes. A refused or reused token is never left out.
 *
 *  The rules live in `modules/audit-log/audit-log.service.ts` and the query
 *  in `audit-log.repository.ts`; this file is the HTTP half.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { toCsv, type RouteDeps } from './collections'
import * as auditLog from '../modules/audit-log/audit-log.service'

const DEFAULT_LIMIT = 50
const MAX_LIMIT = 200

function parseLimit(raw: unknown): number {
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_LIMIT
  return Math.min(Math.trunc(parsed), MAX_LIMIT)
}

/** The filters the feed and its export share. */
function filterOf(query: unknown) {
  const { category, q, sessionRenewals } = query as { category?: string; q?: string; sessionRenewals?: string }
  return { category, q, sessionRenewals: sessionRenewals === 'true' }
}

export function registerAuditLogRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/audit-log', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'audit', 'v')
    const { limit } = request.query as { limit?: string }
    const filter = filterOf(request.query)

    return withTenant(deps.db, principal, async (tx) => {
      const entries = await auditLog.readAuditLog(tx, { ...filter, limit: parseLimit(limit) })
      return { entries }
    })
  })

  app.get('/audit-log/export', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'audit', 'x')
    const filter = filterOf(request.query)

    const { entries, truncated } = await withTenant(deps.db, principal, (tx) =>
      auditLog.exportAuditLog(tx, principal, filter, metaOf(request)),
    )

    const date = new Date().toISOString().slice(0, 10)
    reply
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="audit-log-${date}.csv"`)
    if (truncated) {
      reply.header('x-export-truncated', 'true')
      request.log.warn({ cap: auditLog.AUDIT_EXPORT_LIMIT }, 'audit export truncated at the row cap')
    }
    return toCsv(
      entries.map((entry) => ({
        at: entry.at,
        actorName: entry.actorName,
        actorRole: entry.actorRole,
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId,
        category: entry.category,
        reason: entry.reason,
        source: entry.source,
        ip: entry.ip,
      })),
    )
  })
}
