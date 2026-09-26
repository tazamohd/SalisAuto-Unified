/** The platform console (BLK-013 wave 2, pack AH): every organization with real
 *  counts, and the review of subscription requests that `routes/subscription.ts`
 *  deliberately left to the platform side.
 *
 *  **Platform-only, twice over.** `superadmin` is a module the tenant `owner`
 *  also holds (`vcedax`) — it names the Super Admin screens, not the platform
 *  scope — so the module grant alone would let every organization's owner list
 *  every other organization. Each route therefore also requires the principal's
 *  data scope to be `platform`, which only the `superadmin` role carries
 *  (`ROLE_META`, derived server-side from the role, never from a token claim).
 *  A tenant principal gets 403 before any query runs. And RLS still holds: the
 *  cross-tenant reads here work because `withTenant` sets `app.scope =
 *  'platform'` for that principal and every `p_tenant` policy admits it — a
 *  tenant principal reaching this code would see its own organization and
 *  nothing else.
 *
 *  **Counts are counted, not stored.** Each organization's branches, users,
 *  customers, job cards (and open ones), issued invoices and pending requests
 *  are `count(*)` over live rows, grouped in SQL — nothing is summed on the
 *  client and no usage figure is invented. There is still no plan catalogue
 *  (no price, no seat limit), so none is shown.
 *
 *  **Review.** `pending → approved | rejected`, once
 *  (`SUBSCRIPTION_REQUEST_TRANSITIONS`). `reviewedBy`/`reviewedAt` come from the
 *  principal and the clock. Approving moves `organizations.plan` to `toPlan`
 *  and stamps `effectiveAt` — but only if the organization is still on the
 *  request's `fromPlan`: a request filed against a plan the organization has
 *  since left is stale, and approving it would silently undo whatever moved
 *  it, so it is a 409. The audit row is written into the *requesting*
 *  organization's log, so the tenant can see who changed its plan and when.
 */
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import {
  SUBSCRIPTION_REQUEST_TRANSITIONS,
  subscriptionReview,
  subscriptionRequestStatus,
  transitionAllowed,
  type SubscriptionRequestStatus,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { organizations, subscriptionRequests } from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { GrantAction } from '../security/actions'

export interface PlatformDeps {
  db: Database
}

/** The module grant *and* the platform scope. */
export function requirePlatform(principal: Principal, action: GrantAction): void {
  requirePermission(principal, 'superadmin', action)
  if (principal.scope !== 'platform') {
    throw forbidden('Platform administration needs a platform account; an organization account cannot reach other organizations.')
  }
}

type RequestRow = typeof subscriptionRequests.$inferSelect

function presentRequest(row: RequestRow, orgName: string | null) {
  return {
    id: row.id,
    orgId: row.orgId,
    orgName,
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

export function registerPlatformRoutes(app: FastifyInstance, deps: PlatformDeps): void {
  /** Every organization, with counts over its live rows. */
  app.get('/platform/organizations', async (request) => {
    const principal = principalOf(request)
    requirePlatform(principal, 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const rows = (await tx.execute(sql`
        select o.id, o.name, o.name_ar, o.slug, o.plan, o.status, o.created_at,
               (o.vat_number is not null) as vat_recorded,
               (select count(*) from branches b where b.org_id = o.id and b.deleted_at is null)::int as branches,
               (select count(*) from users u where u.org_id = o.id and u.deleted_at is null)::int as users,
               (select count(*) from customers c where c.org_id = o.id and c.deleted_at is null)::int as customers,
               (select count(*) from job_cards j where j.org_id = o.id and j.deleted_at is null)::int as job_cards,
               (select count(*) from job_cards j where j.org_id = o.id and j.deleted_at is null
                  and j.status in ('pending','in_progress'))::int as open_job_cards,
               (select count(*) from invoices i where i.org_id = o.id and i.deleted_at is null
                  and i.status not in ('draft','cancelled'))::int as issued_invoices,
               (select count(*) from subscription_requests r where r.org_id = o.id
                  and r.status = 'pending')::int as pending_requests
          from organizations o
         where o.deleted_at is null
         order by o.created_at asc, o.id asc
      `)) as unknown as Array<Record<string, unknown>>

      const organizationsOut = rows.map((row) => ({
        id: String(row.id),
        name: String(row.name),
        nameAr: (row.name_ar as string | null) ?? null,
        slug: String(row.slug),
        plan: String(row.plan),
        status: String(row.status),
        vatRecorded: Boolean(row.vat_recorded),
        createdAt: new Date(row.created_at as string).toISOString(),
        counts: {
          branches: Number(row.branches),
          users: Number(row.users),
          customers: Number(row.customers),
          jobCards: Number(row.job_cards),
          openJobCards: Number(row.open_job_cards),
          issuedInvoices: Number(row.issued_invoices),
          pendingRequests: Number(row.pending_requests),
        },
      }))

      const byPlan = new Map<string, number>()
      const byStatus = new Map<string, number>()
      for (const org of organizationsOut) {
        byPlan.set(org.plan, (byPlan.get(org.plan) ?? 0) + 1)
        byStatus.set(org.status, (byStatus.get(org.status) ?? 0) + 1)
      }
      return {
        organizations: organizationsOut,
        totals: {
          organizations: organizationsOut.length,
          pendingRequests: organizationsOut.reduce((sum, org) => sum + org.counts.pendingRequests, 0),
          byPlan: [...byPlan].map(([plan, count]) => ({ plan, count })),
          byStatus: [...byStatus].map(([status, count]) => ({ status, count })),
        },
      }
    })
  })

  /** Subscription requests across every organization, newest first;
   *  `?status=pending` for the review queue. */
  app.get('/platform/subscription-requests', async (request) => {
    const principal = principalOf(request)
    requirePlatform(principal, 'v')
    const raw = (request.query as { status?: string }).status
    let status: SubscriptionRequestStatus | null = null
    if (raw !== undefined && raw !== '') {
      const parsed = subscriptionRequestStatus.safeParse(raw)
      if (!parsed.success) throw badRequest('Unknown request status.', 'status')
      status = parsed.data
    }

    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx
        .select({ request: subscriptionRequests, orgName: organizations.name })
        .from(subscriptionRequests)
        .leftJoin(organizations, eq(organizations.id, subscriptionRequests.orgId))
        .where(status ? eq(subscriptionRequests.status, status) : undefined)
        .orderBy(
          status === 'pending' ? asc(subscriptionRequests.createdAt) : desc(subscriptionRequests.createdAt),
        )
        .limit(500)
      return { rows: rows.map((r) => presentRequest(r.request, r.orgName ?? null)) }
    })
  })

  app.post<{ Params: { id: string } }>('/platform/subscription-requests/:id/review', async (request) => {
    const principal = principalOf(request)
    requirePlatform(principal, 'a')
    const body = subscriptionReview.safeParse(request.body)
    if (!body.success) {
      const issue = body.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid review.', issue?.path.join('.'))
    }
    const { decision, note } = body.data

    return withTenant(deps.db, principal, async (tx) => {
      const [before] = await tx
        .select()
        .from(subscriptionRequests)
        .where(eq(subscriptionRequests.id, request.params.id))
        .for('update')
        .limit(1)
      if (!before) throw notFound('Subscription request')

      const from = before.status as SubscriptionRequestStatus
      if (!transitionAllowed(SUBSCRIPTION_REQUEST_TRANSITIONS, from, decision) || from === decision) {
        throw ruleViolated(`A request that is ${from} cannot be ${decision}.`, 'decision')
      }

      const now = new Date()
      const [org] = await tx
        .select({ id: organizations.id, name: organizations.name, plan: organizations.plan })
        .from(organizations)
        .where(and(eq(organizations.id, before.orgId), isNull(organizations.deletedAt)))
        .for('update')
        .limit(1)
      if (!org) throw notFound('Organization')

      if (decision === 'approved') {
        if (org.plan !== before.fromPlan) {
          throw conflict(
            `The organization is now on "${org.plan}", not "${before.fromPlan}" as when this request was filed; reject it and ask for a new one.`,
          )
        }
        await tx
          .update(organizations)
          .set({ plan: before.toPlan })
          .where(eq(organizations.id, org.id))
      }

      const [after] = await tx
        .update(subscriptionRequests)
        .set({
          status: decision,
          reviewedBy: principal.userId,
          reviewedAt: now,
          effectiveAt: decision === 'approved' ? now : null,
        })
        .where(eq(subscriptionRequests.id, before.id))
        .returning()
      if (!after) throw notFound('Subscription request')

      await writeAudit(tx, {
        /* Into the requesting organization's own log: the tenant is the one
         * whose plan moved and needs to see who moved it. The actor's id and
         * role are still the platform administrator's. */
        actor: { ...principal, orgId: before.orgId, branchId: null },
        action: decision === 'approved' ? 'approve' : 'reject',
        entity: 'subscription_request',
        entityId: before.id,
        before: { status: from, plan: org.plan },
        after: { status: decision, plan: decision === 'approved' ? before.toPlan : org.plan },
        reason: note ?? null,
        ...metaOf(request),
      })
      return presentRequest(after, org.name)
    })
  })
}
