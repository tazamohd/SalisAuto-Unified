/** Audit log rules: the shape of a feed entry, the derived category each row
 *  falls into, and the CSV export that records itself.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `audit-log.repository.ts`. The route has already checked the `audit`
 *  grant before any of this runs.
 */
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import * as repo from './audit-log.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

export type AuditLogCategory = 'auth' | 'data' | 'system'

export interface AuditLogEntry {
  id: string
  actorId: string | null
  actorName: string | null
  actorRole: string | null
  action: string
  entity: string
  entityId: string | null
  reason: string | null
  source: string
  ip: string | null
  category: AuditLogCategory
  at: string
}

/** The export's row cap: a file may go further than the screen's page, but
 *  not forever. A cut is reported on the wire, never silent. */
export const AUDIT_EXPORT_LIMIT = 50_000

const AUTH_ENTITIES = new Set(['session', 'password_reset'])

function categoryOf(entity: string, source: string, actorId: string | null): AuditLogCategory {
  if (AUTH_ENTITIES.has(entity)) return 'auth'
  if (source !== 'api' || !actorId) return 'system'
  return 'data'
}

/** The feed: the newest `limit` entries matching the filters. */
export async function readAuditLog(
  tx: Tx,
  options: repo.AuditFilter & { limit: number },
): Promise<AuditLogEntry[]> {
  const rows = await repo.listAuditRows(tx, options)

  return rows.map((row) => ({
    id: row.id,
    actorId: row.actorId,
    actorName: row.actorName,
    actorRole: row.actorRole,
    action: row.action,
    entity: row.entity,
    entityId: row.entityId,
    reason: row.reason,
    source: row.source,
    ip: row.ip,
    category: categoryOf(row.entity, row.source, row.actorId),
    at: new Date(row.ts).toISOString(),
  }))
}

/** The export: the same filters as the feed, up to `AUDIT_EXPORT_LIMIT` rows,
 *  with an `export` row written in the same transaction that read them. */
export async function exportAuditLog(
  tx: Tx,
  principal: Principal,
  options: repo.AuditFilter,
  meta: AuditMeta = {},
): Promise<{ entries: AuditLogEntry[]; truncated: boolean }> {
  const { category, q, sessionRenewals = false } = options
  /* One past the cap, so a cut can be told from a set that fits exactly. */
  const read = await readAuditLog(tx, { category, q, sessionRenewals, limit: AUDIT_EXPORT_LIMIT + 1 })
  const cut = read.length > AUDIT_EXPORT_LIMIT
  const kept = cut ? read.slice(0, AUDIT_EXPORT_LIMIT) : read
  await writeAudit(tx, {
    actor: principal,
    action: 'export',
    entity: 'audit_log',
    /* An export is an act on a set, not on one record. */
    entityId: null,
    after: {
      format: 'csv',
      rowCount: kept.length,
      truncated: cut,
      query: { category: category ?? null, q: q ?? null, sessionRenewals },
    },
    ...meta,
  })
  return { entries: kept, truncated: cut }
}
