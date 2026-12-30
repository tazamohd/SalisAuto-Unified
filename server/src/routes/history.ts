/** The audit-history read — the client half of F-004.
 *
 *  The server enforces segregation of duties over the audit trail (`security/
 *  sod.ts`): the actor who performed a repair may not pass its QC, and the
 *  actor who raised an estimate may not approve it. But a *screen* could not
 *  flag that per row, because no endpoint returned the trail. WorkshopQC and
 *  EstimateDetail therefore showed a control they could not evidence. These
 *  reads close that gap — for every collection, not a hand-picked two: the
 *  registry documents `GET /<path>/:id/history` for each one, and a route the
 *  docs promise but the server does not register is exactly the kind of drift
 *  this file existed to end (verified against the live route table,
 *  `server/scripts/route-probe.ts`).
 *
 *  Three properties hold, and each is tested:
 *
 *  1. **Tenant-scoped.** The entity is resolved first under the caller's RLS
 *     context, so another organization's id is a 404 before any trail is read;
 *     the `audit_log` read is itself RLS-scoped on `org_id` (drizzle/0001), so
 *     the entries can only be the caller's own org. Two defences, not one.
 *  2. **Permission-gated.** The history of a record is gated on the same module
 *     the record is — `estimates:v`, `jobcards:v`. If you may not see the
 *     estimate, you may not see who did what to it.
 *  3. **Read-only.** Nothing here writes. It reports the trail and annotates
 *     each row with the SOD activities it evidences, plus the conflicts a single
 *     actor holding both sides of a pair would create, so the client can flag a
 *     row rather than re-deriving the control from scratch.
 *
 *  The rules (resolving the record, the SOD conflicts) live in
 *  `modules/history/history.service.ts` and the query in its repository.
 */
import type { FastifyInstance } from 'fastify'
import type { ModuleId } from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission, redact } from '../security/permissions'
import { activitiesOf } from '../security/sod'
import { collectionByKey, COLLECTIONS, REDACTIONS } from '../registry'
import * as history from '../modules/history/history.service'
import type { RouteDeps } from './collections'

/** One presented history entry — what a screen renders as a row in the trail. */
interface HistoryEntry {
  id: string
  actorId: string | null
  actorRole: string | null
  action: string
  at: string | null
  reason: string | null
  before: unknown
  after: unknown
  /** The SOD activities this row evidences (empty for most rows). */
  activities: string[]
}

function presentEntry(principal: Principal, collectionKey: string, row: history.AuditTrailRow): HistoryEntry {
  return {
    id: row.id,
    actorId: row.actorId,
    actorRole: row.actorRole,
    action: row.action,
    at: row.ts ? new Date(row.ts).toISOString() : null,
    reason: row.reason ?? null,
    /* Defence in depth: the trail's snapshots pass through the same redaction
     * the live rows do, the collection's own rules included, so a field a role may not see on the record is not
     * handed back through its history either. */
    before: redact(principal, snapshot(collectionKey, row.before), REDACTIONS[collectionKey]),
    after: redact(principal, snapshot(collectionKey, row.after), REDACTIONS[collectionKey]),
    activities: activitiesOf(history.trailFactOf(row)),
  }
}

/** The snapshot as the trail may show it. An inbox row's text is read from the
 *  row, not from its trail: nobody edits it, and the trail would keep wording
 *  that has since been taken off the row for naming a person. */
function snapshot(collectionKey: string, value: unknown): Record<string, unknown> {
  const wrapped = wrap(value)
  if (collectionKey !== 'notifications') return wrapped
  const { message: _message, ...rest } = wrapped
  return rest
}

/** `redact` operates on an object; a scalar or null audit payload is wrapped so
 *  it survives the pass unchanged and is unwrapped on return. */
function wrap(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  return { value }
}

function registerOne(
  app: FastifyInstance,
  deps: RouteDeps,
  collectionKey: string,
  module: ModuleId,
): void {
  const def = collectionByKey(collectionKey)
  if (!def) throw new Error(`collection "${collectionKey}" is not registered`)

  app.get(`/${def.path}/:id/history`, async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, module, 'v')
    if (def.alsoRequires) requirePermission(principal, def.alsoRequires, 'v')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const { entityId, rows } = await history.readRecordTrail(tx, def, id)
      const entries = rows.map((row) => presentEntry(principal, def.key, row))
      return { entityId, entries, sodConflicts: history.trailConflictsIn(rows.map(history.trailFactOf)) }
    })
  })
}

export function registerHistoryRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* Every registered collection gets the read: same handler shape (RLS-scoped
   * findOne first, then the tenant-scoped audit trail, redacted per role), so
   * broadening the list changes no semantics — only which collections have the
   * route the registry already documents. `estimates` and `jobs` keep their
   * entries so their module gates stay explicit and greppable. */
  for (const def of COLLECTIONS) registerOne(app, deps, def.key, def.module)
}
