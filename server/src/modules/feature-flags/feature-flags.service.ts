/** Feature flags: reading the organization's toggles, and an administrator
 *  setting or removing one.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route). Queries live in `feature-flags.repository.ts`; the static `admin`
 *  grant is checked by the route. What an absent key, an override and a
 *  removal mean is written at the top of `routes/feature-flags.ts`.
 */
import { ulid } from 'ulid'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound } from '../../http/errors'
import * as repo from './feature-flags.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** True only when the organization has stored `false` for the feature. No
 *  row means *not configured*, which is not "off". */
export async function isSwitchedOff(tx: Tx, orgId: string, feature: string): Promise<boolean> {
  const row = await repo.findEnabled(tx, orgId, feature)
  return Boolean(row && row.enabled === false)
}

/** The client's view: only keys that have a row appear. */
export async function flagMap(tx: Tx, principal: Principal): Promise<{ flags: Record<string, boolean> }> {
  const rows = await repo.listStates(tx, principal.orgId)
  return { flags: Object.fromEntries(rows.map((r) => [r.featureKey, r.enabled])) }
}

export async function adminList(tx: Tx, principal: Principal) {
  const rows = await repo.listForAdmin(tx, principal.orgId)
  return { flags: rows }
}

export interface FlagPut {
  enabled: boolean
  config?: Record<string, unknown> | null
}

/** Sets one flag as an `override`, creating the row if there is none.
 *  Answers whether it was created, which decides the reply code. */
export async function setFlag(
  tx: Tx,
  principal: Principal,
  key: string,
  body: FlagPut,
  meta: AuditMeta = {},
): Promise<{ created: boolean }> {
  const existing = await repo.findByKey(tx, principal.orgId, key)

  const before = existing ? { enabled: existing.enabled, source: existing.source, config: existing.config } : null
  /* Sent config replaces; omitted config is left alone, so a toggle does
   * not wipe a feature's settings. */
  const config = body.config === undefined ? (existing?.config ?? null) : body.config
  /* Written by an administrator for this organization, so it is an
   * override whatever it was before — including a flag a plan implied. */
  const after = { enabled: body.enabled, source: 'override', config }

  const id = existing?.id ?? ulid()
  if (existing) {
    await repo.updateFlag(tx, existing.id, { ...after, updatedAt: new Date(), updatedBy: principal.userId })
  } else {
    await repo.insertFlag(tx, {
      id,
      orgId: principal.orgId,
      /* A flag belongs to the organization, not a branch. */
      branchId: null,
      featureKey: key,
      ...after,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  }

  await writeAudit(tx, {
    actor: principal,
    action: existing ? 'update' : 'create',
    entity: 'feature_flag',
    entityId: id,
    before,
    after: { ...after, featureKey: key },
    ...meta,
  })
  return { created: !existing }
}

/** Soft-deletes one flag: the feature goes back to *not configured*. */
export async function removeFlag(tx: Tx, principal: Principal, key: string, meta: AuditMeta = {}): Promise<void> {
  const existing = await repo.findByKey(tx, principal.orgId, key)
  if (!existing) throw notFound('No such feature flag.')

  await repo.updateFlag(tx, existing.id, { deletedAt: new Date(), updatedAt: new Date(), updatedBy: principal.userId })

  await writeAudit(tx, {
    actor: principal,
    action: 'delete',
    entity: 'feature_flag',
    entityId: existing.id,
    before: { featureKey: key, enabled: existing.enabled, source: existing.source, config: existing.config },
    after: null,
    ...meta,
  })
}
