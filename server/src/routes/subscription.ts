/** `GET /subscription` / `POST /subscription/requests` — the organization's
 *  current plan and its own upgrade/downgrade request history (BLK-013).
 *
 *  `Subscription.tsx` used to render a fabricated plan name, a fabricated
 *  billing amount and fabricated usage stats ("8 / 15 Users", "4.2 / 20 GB
 *  Storage") — disclosed as "simulated demo data" but rendered either way
 *  (BLK-004). Once nothing in the repository backed any of it, the screen was
 *  converted to an honest gap state naming the one collection that could:
 *  `subscription_requests`, a complete review workflow
 *  (`from_plan`/`to_plan`/`direction`/`status`/`reviewed_by`/`reviewed_at`/
 *  `effective_at`), tenant-scoped by RLS (`drizzle/0001_rls.sql`), with zero
 *  routes reading or writing it before this.
 *
 *  **What this serves.** It used to serve the org's plan string and nothing
 *  else, because there was no plan catalogue in the schema to serve. There is
 *  now: 0146 filled `saas_plans` with the four tiers derived in
 *  `docs/24_COMMERCIAL_FINANCIAL/PLAN_CATALOGUE.md` and added
 *  `saas_plan_modules` for what each one includes. So `GET /subscription`
 *  returns three real things — `organizations.plan`, the active catalogue with
 *  its prices, limits and modules, and this org's own `subscription_requests`
 *  rows. Still nothing invented: a tier with no price returns null and says
 *  through `isQuoteOnly`/`limitBasis` which kind of absence that is.
 *
 *  Inactive plans are left out of `plans` — the legacy `starter` code is kept
 *  in the catalogue for the organizations still on it, not offered to anyone —
 *  but `plan` is still whatever string the org actually carries, so an org on a
 *  retired code reads its own plan correctly and simply finds no catalogue
 *  entry matching it. The catalogue is read inside `withTenant()` like
 *  everything else; `saas_plans`/`saas_plan_modules` carry 0088's own policy
 *  set, under which every internal principal may read and only the platform
 *  scope may write.
 *
 *  **Reviewing a request — approving or rejecting it — is deliberately not
 *  here.** `reviewed_by`/`reviewed_at` exist for that, but a plan decision is
 *  not one a tenant makes about itself; it belongs on the platform side this
 *  table's own RLS policy already carves out (`app_scope() = 'platform'`).
 *  That review is `POST /platform/subscription-requests/:id/review` in
 *  `routes/platform.ts` (BLK-013 wave 2, pack AH), behind the Super Admin
 *  screen and the platform scope. This stays scoped to what the tenant-facing
 *  `/subscription` screen needs: read its plan and its request history, file
 *  a new request.
 *
 *  Gated on `settings`, the module the registry already assigns this screen
 *  (`owner:vcedax`, `manager:ve`, `superadmin:vcedax`) — a manager may view
 *  but not file a request, per the matrix as written.
 */
import { and, asc, desc, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { subscriptionRequestCreate, type SaasPlan } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { organizations, saasPlanModules, saasPlans, subscriptionRequests } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'

const MODULE = 'settings'

export interface SubscriptionDeps {
  db: Database
}

type SubscriptionRequestRow = typeof subscriptionRequests.$inferSelect

function presentRequest(row: SubscriptionRequestRow) {
  return {
    id: row.id,
    fromPlan: row.fromPlan,
    toPlan: row.toPlan,
    direction: row.direction,
    reason: row.reason,
    status: row.status,
    reviewedAt: row.reviewedAt ? new Date(row.reviewedAt).toISOString() : null,
    effectiveAt: row.effectiveAt ? new Date(row.effectiveAt).toISOString() : null,
    createdAt: new Date(row.createdAt).toISOString(),
  }
}

/** The active catalogue with each tier's modules attached.
 *
 *  Two queries rather than a join: the membership rows carry nothing but their
 *  two keys, so a join would return every plan's columns once per module and the
 *  grouping would happen here anyway. */
async function catalogue(tx: Tx): Promise<SaasPlan[]> {
  const rows = await tx
    .select()
    .from(saasPlans)
    .where(and(eq(saasPlans.isActive, true), isNull(saasPlans.deletedAt)))
    .orderBy(asc(saasPlans.sortOrder), asc(saasPlans.code))
  if (rows.length === 0) return []

  const memberships = await tx
    .select({ planId: saasPlanModules.planId, module: saasPlanModules.module })
    .from(saasPlanModules)
  const byPlan = new Map<string, string[]>()
  for (const row of memberships) {
    const list = byPlan.get(row.planId)
    if (list) list.push(row.module)
    else byPlan.set(row.planId, [row.module])
  }

  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    nameAr: row.nameAr,
    description: row.description,
    descriptionAr: row.descriptionAr,
    maxUsers: row.maxUsers,
    maxBranches: row.maxBranches,
    limitBasis: row.limitBasis as SaasPlan['limitBasis'],
    monthlyPriceHalalas: row.monthlyPriceHalalas,
    annualPriceHalalas: row.annualPriceHalalas,
    isQuoteOnly: row.isQuoteOnly,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    modules: (byPlan.get(row.id) ?? []).sort() as SaasPlan['modules'],
  }))
}

async function currentPlan(tx: Tx, orgId: string): Promise<string> {
  const [org] = await tx
    .select({ plan: organizations.plan })
    .from(organizations)
    .where(and(eq(organizations.id, orgId), isNull(organizations.deletedAt)))
    .limit(1)
  if (!org) throw notFound('Organization')
  return org.plan
}

export function registerSubscriptionRoutes(app: FastifyInstance, deps: SubscriptionDeps): void {
  app.get('/subscription', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const plan = await currentPlan(tx, principal.orgId)
      const plans = await catalogue(tx)
      const requests = await tx
        .select()
        .from(subscriptionRequests)
        .where(eq(subscriptionRequests.orgId, principal.orgId))
        .orderBy(desc(subscriptionRequests.createdAt))

      return { plan, plans, requests: requests.map(presentRequest) }
    })
  })

  app.post('/subscription/requests', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const parsed = subscriptionRequestCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid subscription request.', issue?.path.join('.'))
    }
    const input = parsed.data

    const created = await withTenant(deps.db, principal, async (tx) => {
      const fromPlan = await currentPlan(tx, principal.orgId)

      const id = ulid()
      const [row] = await tx
        .insert(subscriptionRequests)
        .values({
          id,
          orgId: principal.orgId,
          fromPlan,
          toPlan: input.toPlan,
          direction: input.direction,
          reason: input.reason ?? null,
          status: 'pending',
          requestedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Subscription request')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'subscription_request',
        entityId: id,
        after: row,
        ...metaOf(request),
      })
      return presentRequest(row)
    })

    reply.code(201)
    return created
  })
}
