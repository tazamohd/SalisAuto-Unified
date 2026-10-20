/** The plan catalogue and per-tenant feature flags (OC-04, N39).
 *
 *  `organizations.plan` was a free-text string with nothing behind it. These
 *  helpers are the one place that gives it meaning, so every route enforces
 *  the same plan the same way:
 *
 *  * `checkLimit` — a numeric ceiling from the plan's `limits` JSON. Refuses
 *    with `plan_limit_exceeded` (403) and a message that names the plan, the
 *    ceiling and the current count, so a screen can show exactly what is full.
 *  * `hasFeature` — the effective flag: an operator's `override` row wins over
 *    the org's plan-source row; no row means off.
 *  * `materializePlanFlags` — what a plan assignment does to the flag rows.
 *
 *  All of them take the caller's own transaction, so a limit check and the
 *  write it guards cannot be separated by another request. If a plan string
 *  has no catalogue row (impossible after 0096 migrates, but a repaired
 *  database can say anything), the numeric limits are simply absent and
 *  nothing is enforced — an unresolvable code refusing everything would take
 *  the tenant down with it.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import { organizations, plans, tenantFeatureFlags } from '../db/schema'
import type { Tx } from '../db/tenant'
import { ApiError } from '../http/errors'

/** The plan a tenant is on, with its `limits` JSON as stored. */
export interface PlanOf {
  code: string
  name: string
  limits: Record<string, unknown>
}

export async function planOf(tx: Tx, orgId: string): Promise<PlanOf | null> {
  const [row] = await tx
    .select({ code: plans.code, name: plans.name, limits: plans.limits })
    .from(organizations)
    .innerJoin(plans, eq(plans.code, organizations.plan))
    .where(eq(organizations.id, orgId))
    .limit(1)
  if (!row) return null
  return { code: row.code, name: row.name, limits: (row.limits ?? {}) as Record<string, unknown> }
}

/** `checkLimit(tx, orgId, 'maxUsers', 4)` — refuses when `current` has already
 *  reached the plan's ceiling for `key`. The ceiling is what the *next* write
 *  would have to fit inside, so the caller passes the count as it stands
 *  before its insert; `current >= limit` means this one does not fit. */
export async function checkLimit(
  tx: Tx,
  orgId: string,
  key: string,
  current: number,
): Promise<void> {
  const plan = await planOf(tx, orgId)
  const limit = plan?.limits[key]
  if (plan === null || typeof limit !== 'number') return
  if (current < limit) return
  const what = key === 'maxUsers' ? 'users' : key === 'maxBranches' ? 'branches' : key
  throw new ApiError(
    'plan_limit_exceeded',
    `The ${plan.name} plan allows at most ${limit} ${what}; this organization already has ${current}. Ask the platform operator to change the plan.`,
    { field: key, detail: { orgId, plan: plan.code, key, limit, current } },
  )
}

/** The effective feature flag for a tenant: an operator's override row wins
 *  over the plan's default; neither row means off. */
export async function hasFeature(tx: Tx, orgId: string, key: string): Promise<boolean> {
  const rows = await tx
    .select({ enabled: tenantFeatureFlags.enabled, source: tenantFeatureFlags.source })
    .from(tenantFeatureFlags)
    .where(
      and(
        eq(tenantFeatureFlags.orgId, orgId),
        eq(tenantFeatureFlags.key, key),
        isNull(tenantFeatureFlags.deletedAt),
      ),
    )
  const override = rows.find((r) => r.source === 'override')
  if (override) return override.enabled
  const fromPlan = rows.find((r) => r.source === 'plan')
  return fromPlan ? fromPlan.enabled : false
}

/** What a plan assignment does: the org's plan-source flag rows become exactly
 *  the new plan's `features` list. Override rows are untouched — an operator's
 *  per-tenant decision survives a plan change by design. Rows are
 *  configuration, not history; the audit log remembers every replacement. */
export async function materializePlanFlags(
  tx: Tx,
  orgId: string,
  planCode: string,
  actorId: string | null,
): Promise<void> {
  await tx
    .delete(tenantFeatureFlags)
    .where(
      and(
        eq(tenantFeatureFlags.orgId, orgId),
        eq(tenantFeatureFlags.source, 'plan'),
      ),
    )

  const [plan] = await tx
    .select({ limits: plans.limits })
    .from(plans)
    .where(eq(plans.code, planCode))
    .limit(1)
  const features = (plan?.limits as { features?: unknown } | null)?.features
  if (!Array.isArray(features)) return

  const rows = features
    .filter((f): f is string => typeof f === 'string')
    .map((key) => ({
      id: ulid(),
      orgId,
      key,
      enabled: true,
      source: 'plan',
      createdBy: actorId,
      updatedBy: actorId,
    }))
  if (rows.length > 0) await tx.insert(tenantFeatureFlags).values(rows)
}
