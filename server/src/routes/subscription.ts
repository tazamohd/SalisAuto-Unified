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
 *  **What this does and does not serve.** `GET /subscription` returns
 *  exactly what is real: `organizations.plan`, the string the org is actually
 *  on; that plan's English and Arabic names from the `saas_plans` catalogue
 *  (0088) when it lists the code, null when it does not; and this org's own
 *  `subscription_requests` rows. The catalogue's prices and limits are not
 *  served here — they are NULL (unknown) in the seed, and the old fabricated
 *  numbers are replaced with nothing, not with a differently shaped
 *  fabrication.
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
import { and, desc, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { subscriptionRequestCreate } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { organizations, saasPlans, subscriptionRequests } from '../db/schema'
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

/** The catalogue's names for a plan code, or nulls when the catalogue
 *  (`saas_plans`, 0088) has no live row for it. `organizations.plan` stays a
 *  free string, so a tenant can be on a code the catalogue never listed; the
 *  screen then shows the code as it always did. `saas_plans` is readable from
 *  every tenant scope (its `p_read` policy), so this needs no platform scope. */
async function planNames(tx: Tx, code: string): Promise<{ planName: string | null; planNameAr: string | null }> {
  const [row] = await tx
    .select({ name: saasPlans.name, nameAr: saasPlans.nameAr })
    .from(saasPlans)
    .where(and(eq(saasPlans.code, code), isNull(saasPlans.deletedAt)))
    .limit(1)
  return { planName: row?.name ?? null, planNameAr: row?.nameAr ?? null }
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
      const requests = await tx
        .select()
        .from(subscriptionRequests)
        .where(eq(subscriptionRequests.orgId, principal.orgId))
        .orderBy(desc(subscriptionRequests.createdAt))

      return { plan, ...(await planNames(tx, plan)), requests: requests.map(presentRequest) }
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
