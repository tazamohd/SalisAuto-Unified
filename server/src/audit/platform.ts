/** The platform audit trail (BLK-013 pack Q).
 *
 *  Every read and write `/platform/*` makes of tenant data writes one
 *  `audit_log` row here, in the same transaction as the read or the change.
 *  The row names the platform actor (`actor_id`, `actor_role = 'superadmin'`)
 *  and the target (`entity_id`, `after`) — and carries **`org_id = NULL`**.
 *
 *  Why NULL, and not the operator's home org (what `writeAudit` stamps) or
 *  the target org:
 *
 *   1. Tenants can never read these rows. `p_tenant_read` (0001_rls.sql) is
 *      `app_scope() = 'platform' OR org_id = app_org()`; `NULL = app_org()` is
 *      never true, so a NULL-org row is visible only under the platform scope —
 *      not to an owner, not to an accountant or manager holding `audit:vx`,
 *      not to `test`.
 *   2. Tenants can never forge them. `p_tenant_write`'s WITH CHECK is the same
 *      predicate, so a NULL-org insert from any non-platform transaction is
 *      refused by the database, not by this function.
 *   3. The operator's home org would leak. Its owner, manager and accountant
 *      read `/audit-log`; they would see every other tenant's name and id each
 *      time the operator opened the directory.
 *   4. The target org does not fit. A list read spans many orgs and has no
 *      single target, and a row in the target's own log would disclose the
 *      platform operator's identity to that tenant.
 *   5. Nothing is lost. The target is named in `entity_id` (and the list's
 *      org ids in `after`), and append-only immutability (0001, 0011) applies
 *      to these rows exactly as to every other.
 *
 *  A separate module rather than an option on `writeAudit`, so the shared
 *  tenant writer keeps its one invariant — every row it writes belongs to the
 *  actor's own tenant — with no flag to get wrong.
 */
import { ulid } from 'ulid'
import { auditLog } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { scrub } from './audit'

export interface PlatformAuditInput {
  actor: Principal
  /** `update` serves two callers, and it is deliberately not `transition`:
   *  `GET /platform/organizations/:id` builds a tenant's status history from
   *  `action = 'transition'` rows, so V5-01's verification-state decision and
   *  OC-06's break-glass — each a change to a row rather than a lifecycle
   *  move — would otherwise appear there as a status change from nothing to
   *  nothing. */
  action: 'read' | 'transition' | 'update'
  /** `organizations` for a directory read, `organization` for one tenant,
   *  `business_registration` for one tenant's registration (V5-01), and
   *  `admin_ip_allowlist` for OC-06's break-glass — which targets a tenant's
   *  security configuration rather than the tenant row itself. */
  entity: 'organizations' | 'organization' | 'business_registration' | 'admin_ip_allowlist'
  entityId: string | null
  before?: unknown
  after?: unknown
  reason?: string | null
  requestId?: string
  ip?: string
  userAgent?: string
}

export async function writePlatformAudit(tx: Tx, input: PlatformAuditInput): Promise<void> {
  /* RLS would refuse the insert anyway (reason 2 above); failing here first
   * names the wiring mistake instead of surfacing a policy violation. */
  if (input.actor.scope !== 'platform') {
    throw new Error('writePlatformAudit requires a platform-scoped principal')
  }
  await tx.insert(auditLog).values({
    id: ulid(),
    orgId: null,
    branchId: null,
    actorId: input.actor.userId,
    actorRole: input.actor.role,
    action: input.action,
    entity: input.entity,
    entityId: input.entityId,
    before: input.before === undefined ? null : scrub(input.before),
    after: input.after === undefined ? null : scrub(input.after),
    reason: input.reason ?? null,
    source: 'api',
    requestId: input.requestId ?? null,
    ip: input.ip ?? null,
    userAgent: input.userAgent ?? null,
  })
}
