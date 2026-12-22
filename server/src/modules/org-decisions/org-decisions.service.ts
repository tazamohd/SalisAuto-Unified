/** Org decisions rules: listing what the organization has set, setting one key
 *  (create or update) and returning a key to "not configured".
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns rows; the route presents them against the
 *  `ORG_DECISIONS` catalog. Queries live in `org-decisions.repository.ts`. The
 *  key's `<module>:v` / `<module>:e` grant and the value's schema are checked
 *  in the route before any of this runs; the "why" is written at the top of
 *  `routes/org-decisions.ts`.
 */
import { ulid } from 'ulid'
import type { OrgDecisionKey } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound } from '../../http/errors'
import * as repo from './org-decisions.repository'
import type { StoredDecisionRow } from './org-decisions.repository'

export type { StoredDecisionRow } from './org-decisions.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** Every key the organization has set, by key. */
export async function storedDecisionsByKey(tx: Tx, principal: Principal): Promise<Map<string, StoredDecisionRow>> {
  const rows = await repo.listForOrg(tx, principal.orgId)
  return new Map(rows.map((row) => [row.key, row]))
}

/** Whether `id` names an active payment term of the organization; the route
 *  checks it before storing D-002 (`finance.defaultPaymentTermsDays`). */
export function paymentTermExists(tx: Tx, orgId: string, id: string): Promise<boolean> {
  return repo.paymentTermExists(tx, orgId, id)
}

/** Sets one key to an already-validated value. Audited with the before and
 *  after value. */
export async function setDecision(
  tx: Tx,
  principal: Principal,
  key: OrgDecisionKey,
  value: unknown,
  meta: AuditMeta = {},
): Promise<StoredDecisionRow> {
  const before = await repo.findByKey(tx, principal.orgId, key)

  const row = before
    ? await repo.updateValue(tx, before.id, { value, updatedAt: new Date(), updatedBy: principal.userId })
    : await repo.insertDecision(tx, {
        id: ulid(),
        orgId: principal.orgId,
        key,
        value,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
  if (!row) throw notFound('Setting')

  await writeAudit(tx, {
    actor: principal,
    action: before ? 'update' : 'create',
    entity: 'org_setting',
    entityId: row.id,
    before: before ? { key, value: before.value } : undefined,
    after: { key, value: row.value },
    ...meta,
  })
  return row
}

/** Returns a key to "not configured" (BLK-013 wave 2, pack AH). A decision
 *  set by mistake has to be undoable without inventing a replacement value;
 *  deleting the row is the only honest undo, and every screen that reads the
 *  key falls back to its stated "not configured" behaviour. Audited with the
 *  value it removed; a key that was not set writes no audit row. */
export async function clearDecision(
  tx: Tx,
  principal: Principal,
  key: OrgDecisionKey,
  meta: AuditMeta = {},
): Promise<void> {
  const before = await repo.deleteByKey(tx, principal.orgId, key)
  if (before) {
    await writeAudit(tx, {
      actor: principal,
      action: 'delete',
      entity: 'org_setting',
      entityId: before.id,
      before: { key, value: before.value },
      ...meta,
    })
  }
}
