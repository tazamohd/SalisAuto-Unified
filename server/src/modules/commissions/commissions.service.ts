/** Commissions (CC-07): writing commission rules and reading the monthly
 *  statement.
 *
 *  Commission lines themselves are derived by `server/src/commissions.ts`
 *  inside the invoice/job/credit-note transactions; nothing here writes one.
 *  Queries live in `commissions.repository.ts`; the `hr` grant is checked by
 *  the route.
 */
import { ulid } from 'ulid'
import type { CommissionRuleCreate, CommissionRuleUpdate } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound } from '../../http/errors'
import * as repo from './commissions.repository'
import type { RuleRow } from './commissions.repository'

export type { RuleRow } from './commissions.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

function validateRule(input: {
  scope: string
  service?: string | null
  cannedJobId?: string | null
  type: string
  rateBps?: number | null
  fixedHalalas?: number | null
}): void {
  if (input.scope === 'service' && !input.service) throw badRequest('A service rule must name a service.', 'service')
  if (input.scope === 'canned_job' && !input.cannedJobId) throw badRequest('A canned-job rule must name a canned job.', 'cannedJobId')
  if (input.scope === 'role' && (input.service || input.cannedJobId)) {
    throw badRequest('A role rule carries no service or canned job.', 'scope')
  }
  if (input.type === 'percentage' && input.rateBps == null) throw badRequest('A percentage rule needs rateBps.', 'rateBps')
  if (input.type === 'fixed' && input.fixedHalalas == null) throw badRequest('A fixed rule needs fixedHalalas.', 'fixedHalalas')
}

async function loadRule(tx: Tx, ref: string, forUpdate = false): Promise<RuleRow> {
  const row = await repo.findRule(tx, ref, { forUpdate })
  if (!row) throw notFound('Commission rule')
  return row
}

/* ──────────────────────────────────────────────────────────────── rules */

export function listRules(tx: Tx): Promise<RuleRow[]> {
  return repo.listRules(tx)
}

/** The rule's shape is checked before anything is read or written. */
export async function createRule(
  tx: Tx,
  principal: Principal,
  input: CommissionRuleCreate,
  meta: AuditMeta = {},
): Promise<RuleRow> {
  validateRule(input)
  const row = await repo.insertRule(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: null,
    name: input.name,
    earnerRole: input.earnerRole,
    scope: input.scope,
    service: input.service ?? null,
    cannedJobId: input.cannedJobId ?? null,
    employeeId: input.employeeId ?? null,
    type: input.type,
    rateBps: input.rateBps ?? null,
    fixedHalalas: input.fixedHalalas ?? null,
    base: input.base,
    trigger: input.trigger,
    active: input.active,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Commission rule')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'commission_rule',
    entityId: row.id,
    after: row as Record<string, unknown>,
    ...meta,
  })
  return row
}

/** The patch is validated against the rule as it will be after the edit, so a
 *  change of scope or type cannot leave a rule missing the field it needs. */
export async function updateRule(
  tx: Tx,
  principal: Principal,
  id: string,
  input: CommissionRuleUpdate,
  meta: AuditMeta = {},
): Promise<RuleRow> {
  const before = await loadRule(tx, id, true)
  const merged = {
    scope: input.scope ?? before.scope,
    service: input.service !== undefined ? input.service : before.service,
    cannedJobId: input.cannedJobId !== undefined ? input.cannedJobId : before.cannedJobId,
    type: input.type ?? before.type,
    rateBps: input.rateBps !== undefined ? input.rateBps : before.rateBps,
    fixedHalalas: input.fixedHalalas !== undefined ? input.fixedHalalas : before.fixedHalalas,
  }
  validateRule(merged)

  const patch: Record<string, unknown> = { updatedBy: principal.userId }
  if (input.name !== undefined) patch.name = input.name
  if (input.earnerRole !== undefined) patch.earnerRole = input.earnerRole
  if (input.scope !== undefined) patch.scope = input.scope
  if (input.service !== undefined) patch.service = input.service ?? null
  if (input.cannedJobId !== undefined) patch.cannedJobId = input.cannedJobId ?? null
  if (input.employeeId !== undefined) patch.employeeId = input.employeeId ?? null
  if (input.type !== undefined) patch.type = input.type
  if (input.rateBps !== undefined) patch.rateBps = input.rateBps ?? null
  if (input.fixedHalalas !== undefined) patch.fixedHalalas = input.fixedHalalas ?? null
  if (input.base !== undefined) patch.base = input.base
  if (input.trigger !== undefined) patch.trigger = input.trigger
  if (input.active !== undefined) patch.active = input.active

  const after = await repo.updateRuleAtVersion(tx, before.id, before.version, patch)
  if (!after) throw conflict('This commission rule changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'commission_rule',
    entityId: after.id,
    before,
    after,
    ...meta,
  })
  return after
}

/* ──────────────────────────────────────────────────────────── statement */

/** One row per employee: the period's net commission as a number of halalas
 *  (the driver hands a bigint sum back as a string). */
export async function statement(tx: Tx, period: string) {
  const rows = await repo.statementRows(tx, period)
  return rows.map((row) => ({
    employeeId: row.employeeId,
    employeeName: row.employeeName,
    net: Number(row.net),
  }))
}
