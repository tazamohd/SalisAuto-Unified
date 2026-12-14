/** OEM software subscriptions rules: the totals the screen shows, adding a
 *  tool with its terms, and setting the terms of one already there.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `oem-subscriptions.repository.ts`. The route has already checked the
 *  `settings` grant before any of this runs. The "why" — reuse of `oem_tools`,
 *  and counting only where a figure is recorded — is written at the top of
 *  `routes/oem-subscriptions.ts`.
 */
import { ulid } from 'ulid'
import type { z } from 'zod'
import type { oemSubscriptionUpdate, oemToolCreate } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound, ruleViolated } from '../../http/errors'
import { findOne } from '../../query'
import { collectionByKey } from '../../registry'
import * as repo from './oem-subscriptions.repository'

export type { OemToolRow } from './oem-subscriptions.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** "Expiring soon" — the window the screen names. */
export const EXPIRING_WITHIN_DAYS = 30

function toolsDef() {
  const def = collectionByKey('oemTools')
  if (!def) throw new Error('collection "oemTools" is not registered')
  return def
}

export async function subscriptionSummary(tx: Tx) {
  const totals = await repo.subscriptionTotals(tx, EXPIRING_WITHIN_DAYS)
  return {
    tools: totals?.tools ?? 0,
    withTerms: totals?.with_terms ?? 0,
    active: totals?.active ?? 0,
    expiringSoon: totals?.expiring ?? 0,
    expiringWithinDays: EXPIRING_WITHIN_DAYS,
    expired: totals?.expired ?? 0,
    /* Null when no tool records the figure — "not recorded", not zero. */
    seats: totals?.seats_recorded ? totals.seats : null,
    seatsRecorded: totals?.seats_recorded ?? 0,
    seatsInUse: totals?.seats_in_use_recorded ? totals.seats_in_use : null,
    seatsInUseRecorded: totals?.seats_in_use_recorded ?? 0,
    annualCostHalalas: totals?.cost_recorded ? Number(totals.annual_cost) : null,
    annualCostRecorded: totals?.cost_recorded ?? 0,
  }
}

/** Add a tool with whatever terms are known. */
export async function addSubscribedTool(
  tx: Tx,
  principal: Principal,
  input: z.infer<typeof oemToolCreate>,
  meta: AuditMeta = {},
): Promise<repo.OemToolRow> {
  const id = ulid()
  const row = await repo.insertOemTool(tx, {
    id,
    orgId: principal.orgId,
    branchId: null,
    brand: input.brand,
    tool: input.tool,
    protocol: input.protocol ?? null,
    /* Nothing has connected it: the connection status is OEM
     * Integrations' to move, not this screen's. */
    status: 'available',
    seats: input.seats ?? null,
    seatsInUse: input.seatsInUse ?? null,
    annualCostHalalas: input.annualCostHalalas ?? null,
    subscriptionStatus: input.subscriptionStatus ?? null,
    expiresOn: input.renewsOn ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('OEM tool')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'oem_tool',
    entityId: id,
    after: row as unknown as Record<string, unknown>,
    ...meta,
  })
  return row
}

/** Set a tool's terms. Writing `renewsOn` sets `expires_on` and clears
 *  `expires_label`, so OEM Integrations shows the same date. */
export async function updateSubscriptionTerms(
  tx: Tx,
  principal: Principal,
  id: string,
  input: z.infer<typeof oemSubscriptionUpdate>,
  meta: AuditMeta = {},
): Promise<repo.OemToolRow> {
  /* Under the caller's RLS: another tenant's tool is a 404. */
  const before = await findOne(tx, toolsDef(), id)
  const values: Record<string, unknown> = { updatedBy: principal.userId }
  if ('seats' in input) values.seats = input.seats
  if ('seatsInUse' in input) values.seatsInUse = input.seatsInUse
  if ('annualCostHalalas' in input) values.annualCostHalalas = input.annualCostHalalas
  if ('subscriptionStatus' in input) values.subscriptionStatus = input.subscriptionStatus
  if ('renewsOn' in input) {
    values.expiresOn = input.renewsOn
    values.expiresLabel = null
  }
  /* The merged row must still fit — seats in use against the seats the
   * tool already records. A 422 here, not a CHECK-violation 500. */
  const seats = 'seats' in values ? (values.seats as number | null) : (before.seats as number | null)
  const inUse = 'seatsInUse' in values ? (values.seatsInUse as number | null) : (before.seatsInUse as number | null)
  if (seats != null && inUse != null && inUse > seats) {
    throw ruleViolated('Seats in use cannot exceed the seats licensed.', 'seatsInUse')
  }

  const after = await repo.updateOemTool(tx, String(before.id), values)
  if (!after) throw notFound('OEM tool')
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'oem_tool',
    entityId: String(before.id),
    before,
    after: after as unknown as Record<string, unknown>,
    ...meta,
  })
  return after
}
