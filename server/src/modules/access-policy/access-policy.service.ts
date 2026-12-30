/** Access-policy rules: the model and confinement a tenant runs, and the
 *  per-user module grants — which model is in force, the upsert on
 *  (user, module), and the audit row for every change.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns plain results. Queries live in
 *  `access-policy.repository.ts`. The static `admin` gate and the cache
 *  invalidation after commit stay in the route.
 */
import { ulid } from 'ulid'
import {
  ACTIVE_ACCESS_MODELS,
  INACTIVE_ACCESS_MODEL_MESSAGE,
  accessModel as accessModelEnum,
  isAccessModelActive,
  DEFAULT_ACCESS_POLICY,
  type AccessModel,
  type BranchConfinement,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { ApiError, notFound } from '../../http/errors'
import * as repo from './access-policy.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

export interface PolicyPatch {
  accessModel?: AccessModel
  branchConfinement?: BranchConfinement
}

export interface GrantPut {
  userId: string
  module: string
  actions: string
  reason?: string
}

/* ──────────────────────────────────────────────────────────── policy */

/** Only an active access model may be chosen: 422 with the reason in both
 *  languages. Checked before any transaction opens. */
export function assertAccessModelActive(accessModel: AccessModel | undefined): void {
  if (accessModel !== undefined && !isAccessModelActive(accessModel)) {
    throw new ApiError('rule_violated', INACTIVE_ACCESS_MODEL_MESSAGE.en, {
      field: 'accessModel',
      messages: INACTIVE_ACCESS_MODEL_MESSAGE,
    })
  }
}

/** The model *in force* — a row that still names an inactive model reads as
 *  the shipped default, exactly as the policy loader reads it for every
 *  request — plus the list of models the panel may offer. */
export async function readPolicy(tx: Tx, principal: Principal) {
  const row = await repo.findPolicy(tx, principal.orgId)
  const stored = row ? accessModelEnum.safeParse(row.accessModel) : null
  const storedModel = stored?.success ? stored.data : DEFAULT_ACCESS_POLICY.accessModel
  return {
    policy: row
      ? {
          accessModel: isAccessModelActive(storedModel) ? storedModel : DEFAULT_ACCESS_POLICY.accessModel,
          branchConfinement: row.branchConfinement,
        }
      : { ...DEFAULT_ACCESS_POLICY },
    /* Said plainly, because "no row" and "the defaults" are the same
     * answer and an administrator deciding whether to change something
     * should know which one they are looking at. */
    configured: !!row,
    activeAccessModels: [...ACTIVE_ACCESS_MODELS],
  }
}

/** Changes the model, the confinement, or both, and returns the policy now in
 *  force. */
export async function changePolicy(tx: Tx, principal: Principal, body: PolicyPatch, meta: AuditMeta = {}) {
  const existing = await repo.findPolicy(tx, principal.orgId)

  const before = existing
    ? { accessModel: existing.accessModel, branchConfinement: existing.branchConfinement }
    : { ...DEFAULT_ACCESS_POLICY }
  /* A confinement-only change on a row that still names an inactive model
   * brings the row in line with what is in force, so the audit entry's
   * `after` is the policy the tenant actually runs. */
  const storedModel = accessModelEnum.safeParse(before.accessModel)
  const modelInForce =
    storedModel.success && isAccessModelActive(storedModel.data) ? storedModel.data : DEFAULT_ACCESS_POLICY.accessModel
  const after = {
    accessModel: body.accessModel ?? modelInForce,
    branchConfinement: body.branchConfinement ?? before.branchConfinement,
  }

  const id = existing?.id ?? ulid()
  if (existing) {
    await repo.updatePolicy(tx, existing.id, { ...after, updatedAt: new Date(), updatedBy: principal.userId })
  } else {
    await repo.insertPolicy(tx, {
      id,
      orgId: principal.orgId,
      /* Organization configuration, not a branch's: explicit null, never
       * the token's branch. */
      branchId: null,
      ...after,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'org_access_policy',
    entityId: id,
    before,
    after,
    ...meta,
  })
  return after
}

/* ──────────────────────────────────────────────────────────── grants */

export async function listGrants(tx: Tx, principal: Principal, userId: string | null) {
  return { grants: await repo.listGrants(tx, principal.orgId, userId) }
}

/** Sets one user's module cell — an upsert on (user, module). Returns the
 *  grant's id and whether it was created. */
export async function setGrant(
  tx: Tx,
  principal: Principal,
  body: GrantPut,
  meta: AuditMeta = {},
): Promise<{ id: string; created: boolean }> {
  /* The target must be a live user of this organization. Checked rather
   * than assumed: a grant written against an id from another tenant would
   * sit in this org's table doing nothing, and would read to an auditor as
   * access somebody was given. */
  const target = await repo.findLiveUser(tx, principal.orgId, body.userId)
  if (!target) throw notFound('No such user in this organization.')

  const existing = await repo.findGrantCell(tx, principal.orgId, body.userId, body.module)

  const id = existing?.id ?? ulid()
  const before = existing ? { actions: existing.actions, reason: existing.reason } : null
  const after = { actions: body.actions, reason: body.reason ?? null }

  if (existing) {
    await repo.updateGrant(tx, existing.id, { ...after, updatedAt: new Date(), updatedBy: principal.userId })
  } else {
    await repo.insertGrant(tx, {
      id,
      orgId: principal.orgId,
      branchId: null,
      userId: body.userId,
      module: body.module,
      ...after,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  }

  await writeAudit(tx, {
    actor: principal,
    action: existing ? 'update' : 'create',
    entity: 'user_access_grant',
    entityId: id,
    before,
    after: { ...after, userId: body.userId, module: body.module, targetRole: target.role },
    ...meta,
  })
  return { id, created: !existing }
}

/** Withdraws a grant (soft delete) and returns the user whose access moved. */
export async function withdrawGrant(tx: Tx, principal: Principal, id: string, meta: AuditMeta = {}): Promise<string> {
  const existing = await repo.findGrantById(tx, principal.orgId, id)
  if (!existing) throw notFound('No such access grant.')

  await repo.softDeleteGrant(tx, id, principal.userId)

  await writeAudit(tx, {
    actor: principal,
    action: 'delete',
    entity: 'user_access_grant',
    entityId: id,
    before: { userId: existing.userId, module: existing.module, actions: existing.actions },
    /* Withdrawing a grant is not the same as granting nothing: under
     * `role_user` the user falls back to their role, under `assigned` they
     * lose the module. The audit entry records the withdrawal; what it
     * means is the policy's business, not this row's. */
    after: null,
    ...meta,
  })
  return existing.userId
}
