/** Subscription's rules (BLK-013): reading the organization's plan with its
 *  catalogue names and request history, and filing a plan-change request.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route). Queries live in `subscription.repository.ts`; the `settings` grant
 *  is checked by the route, and the route presents the rows this returns.
 *  Reviewing a request is not here — it is platform-side
 *  (`routes/platform.ts`); the "why" is written at the top of
 *  `routes/subscription.ts`.
 */
import { ulid } from 'ulid'
import type { z } from 'zod'
import type { subscriptionRequestCreate } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound } from '../../http/errors'
import * as repo from './subscription.repository'
import type { SubscriptionRequestRow } from './subscription.repository'

export type { SubscriptionRequestRow } from './subscription.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The catalogue's names for a plan code, or nulls when the catalogue
 *  (`saas_plans`, 0088) has no live row for it. `organizations.plan` stays a
 *  free string, so a tenant can be on a code the catalogue never listed; the
 *  screen then shows the code as it always did. `saas_plans` is readable from
 *  every tenant scope (its `p_read` policy), so this needs no platform scope. */
async function planNames(tx: Tx, code: string): Promise<{ planName: string | null; planNameAr: string | null }> {
  const row = await repo.findPlanNames(tx, code)
  return { planName: row?.name ?? null, planNameAr: row?.nameAr ?? null }
}

async function currentPlan(tx: Tx, orgId: string): Promise<string> {
  const org = await repo.findOrgPlan(tx, orgId)
  if (!org) throw notFound('Organization')
  return org.plan
}

/** GET /subscription: the plan the organization is on, the catalogue's names
 *  for it, and its own request history (rows, for the route to present). */
export async function readOrgSubscription(tx: Tx, principal: Principal) {
  const plan = await currentPlan(tx, principal.orgId)
  const requests = await repo.listOrgSubscriptionRequests(tx, principal.orgId)
  return { plan, ...(await planNames(tx, plan)), requests }
}

/** Files a pending plan-change request from the organization's current plan,
 *  and audits it. */
export async function fileSubscriptionRequest(
  tx: Tx,
  principal: Principal,
  input: z.infer<typeof subscriptionRequestCreate>,
  meta: AuditMeta = {},
): Promise<SubscriptionRequestRow> {
  const fromPlan = await currentPlan(tx, principal.orgId)

  const id = ulid()
  const row = await repo.insertSubscriptionRequest(tx, {
    id,
    orgId: principal.orgId,
    fromPlan,
    toPlan: input.toPlan,
    direction: input.direction,
    reason: input.reason ?? null,
    status: 'pending',
    requestedBy: principal.userId,
  })
  if (!row) throw notFound('Subscription request')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'subscription_request',
    entityId: id,
    after: row,
    ...meta,
  })
  return row
}
