/** Record history: the one query behind `GET /<path>/:id/history` — a
 *  record's audit trail, oldest first.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows. The `audit_log` read is RLS-scoped on `org_id`
 *  (drizzle/0001), so the entries can only be the caller's own org.
 */
import { and, asc, eq } from 'drizzle-orm'
import { auditLog } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type AuditTrailRow = Awaited<ReturnType<typeof listAuditTrail>>[number]

export function listAuditTrail(tx: Tx, entity: string, entityId: string) {
  return tx
    .select({
      id: auditLog.id,
      actorId: auditLog.actorId,
      actorRole: auditLog.actorRole,
      action: auditLog.action,
      entity: auditLog.entity,
      reason: auditLog.reason,
      before: auditLog.before,
      after: auditLog.after,
      ts: auditLog.ts,
    })
    .from(auditLog)
    .where(and(eq(auditLog.entity, entity), eq(auditLog.entityId, entityId)))
    .orderBy(asc(auditLog.ts))
}
