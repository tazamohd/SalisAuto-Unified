/** `/platform/*` — platform administration (BLK-013 pack Q).
 *
 *  The SuperAdmin console and the Organizations directory were hand-written
 *  gap cards: there was no route that could list tenants, because every other
 *  route in this API is, correctly, confined to one. These are the routes that
 *  deliberately are not:
 *
 *    GET  /platform/organizations               the tenant directory + KPIs
 *    GET  /platform/organizations/:id           one tenant (counts, no PII)
 *    POST /platform/organizations/:id/suspend   active → suspended
 *    POST /platform/organizations/:id/activate  suspended → active
 *    GET  /platform/audit                       the platform's own audit feed
 *    POST /platform/organizations/:id/admin-ip-allowlist/disable
 *                                               break-glass: turns a tenant's
 *                                               administrator IP allowlist off
 *
 *  **Who.** `requirePlatformOperator` (`../security/platform.ts`) — scope
 *  `platform` AND the `superadmin` module grant — before any database access.
 *  Today that is exactly the `superadmin` role. `owner` and `test` hold the
 *  module in the design matrix but are tenant-scoped, and get 403.
 *
 *  **How it spans tenants.** Every handler runs in `withTenant` with the
 *  caller's own principal, whose scope `principalFromClaims` derives from the
 *  role as `platform`. `app.scope = 'platform'` is what the RLS policies
 *  already admit (`p_self` on organizations, `p_tenant` on users, branches,
 *  user_sessions and subscription_requests, `p_tenant_read`/`_write` on
 *  audit_log). Nothing here sets the scope by hand and nothing opens the
 *  authentication plane — `isolation.test.ts` fences both — so a request that
 *  somehow reached a handler with a tenant principal would see one tenant, not
 *  all of them.
 *
 *  **Audit.** Every read and write of tenant data writes one platform audit row
 *  (`org_id NULL`, see `../audit/platform.ts` for why) in the same transaction.
 *  `GET /platform/audit` is itself not audited: it reads only those NULL-org
 *  platform rows, so it discloses no tenant data, and — like `/audit-log` — it
 *  never produces a row in the feed it serves.
 *
 *  **Deliberately not a CollectionDef/writer.** The generic router gates on the
 *  module alone (so `owner` and `test` would pass) and assumes a tenant-owned
 *  table (`org_id`, `branch_id`, `created_by`); `organizations` IS the tenant.
 *  The same reasoning `routes/organization.ts` and `routes/subscription.ts`
 *  give. The lifecycle is still the framework's: each action calls
 *  `assertTransition('organization', …)` against `LIFECYCLES.organization`,
 *  and 0036's trigger refuses a status change outside the platform scope.
 *
 *  **What a suspension does.** Revokes every open session of the tenant, and
 *  from then on login, refresh and role switch refuse
 *  (`auth/service.ts` `assertOrganizationActive`). An access token already
 *  issued stays valid until it expires (ACCESS_TOKEN_TTL_MINUTES, default 15):
 *  cutting it off immediately needs an org-status read on every request, a
 *  decision left open rather than made here.
 *
 *  Money: none. Counts come back from PostgreSQL as bigint strings and are
 *  mapped through `Number()`.
 */
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import {
  adminIpAllowlistBreakGlass,
  organizationActivate,
  organizationSuspend,
  platformAuditQuery,
  platformOrganizationListQuery,
  ulid as ulidSchema,
  type OrganizationStatus,
  type PlatformOrganizationListQuery,
} from '@salis/contract'
import { writePlatformAudit } from '../audit/platform'
import type { Database } from '../db/client'
import {
  auditLog,
  garageApplications,
  orgAccessPolicy,
  organizations,
  subscriptionRequests,
  userSessions,
  users,
} from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated, versionConflict } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePlatformOperator } from '../security/platform'
import { assertTransition } from '../writers'

export interface PlatformDeps {
  db: Database
}

/* ------------------------------------------------------------- the row shape */

/** The per-tenant facts the directory shows. Every figure is a scalar
 *  subquery evaluated under the platform scope, so RLS admits every tenant's
 *  rows and the correlation (`= organizations.id`) is what keeps each figure to
 *  its own tenant.
 *
 *  The correlation is written as literal `organizations.id`, not interpolated
 *  as `${organizations.id}`: in a single-table select the query builder
 *  renders a column unqualified (`"id"`), which inside the subquery binds to
 *  `u.id` instead — every count silently came back 0. */
const usersTotal = sql<number>`(select count(*) from users u where u.org_id = organizations.id and u.deleted_at is null)`.mapWith(Number)
const usersActive = sql<number>`(select count(*) from users u where u.org_id = organizations.id and u.deleted_at is null and u.status = 'active')`.mapWith(Number)
const branchCount = sql<number>`(select count(*) from branches b where b.org_id = organizations.id and b.deleted_at is null)`.mapWith(Number)
const pendingRequest = sql<unknown>`(
  select json_build_object('id', r.id, 'fromPlan', r.from_plan, 'toPlan', r.to_plan, 'direction', r.direction, 'createdAt', r.created_at)
    from subscription_requests r
   where r.org_id = organizations.id and r.status = 'pending'
   order by r.created_at desc, r.id desc
   limit 1)`
const lastDecision = sql<unknown>`(
  select json_build_object('id', r.id, 'toPlan', r.to_plan, 'status', r.status, 'reviewedAt', r.reviewed_at)
    from subscription_requests r
   where r.org_id = organizations.id and r.status <> 'pending'
   order by coalesce(r.reviewed_at, r.created_at) desc, r.id desc
   limit 1)`

const ROW_FIELDS = {
  id: organizations.id,
  name: organizations.name,
  nameAr: organizations.nameAr,
  slug: organizations.slug,
  plan: organizations.plan,
  status: organizations.status,
  crNumber: organizations.crNumber,
  vatNumber: organizations.vatNumber,
  createdAt: organizations.createdAt,
  statusChangedAt: organizations.statusChangedAt,
  statusReason: organizations.statusReason,
  version: organizations.version,
  usersTotal,
  usersActive,
  branches: branchCount,
  pendingRequest,
  lastDecision,
}

interface RawRow {
  id: string
  name: string
  nameAr: string | null
  slug: string
  plan: string
  status: string
  crNumber: string | null
  vatNumber: string | null
  createdAt: Date
  statusChangedAt: Date | null
  statusReason: string | null
  version: number
  usersTotal: number
  usersActive: number
  branches: number
  pendingRequest: unknown
  lastDecision: unknown
}

const iso = (value: Date | string | null | undefined): string | null =>
  value === null || value === undefined ? null : new Date(value).toISOString()

/** `json_build_object` arrives parsed from the driver; tolerate a string too
 *  rather than depend on a parser setting. */
function jsonOf(value: unknown): Record<string, unknown> | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'string') return JSON.parse(value) as Record<string, unknown>
  return value as Record<string, unknown>
}

function present(row: RawRow) {
  const pending = jsonOf(row.pendingRequest)
  const decision = jsonOf(row.lastDecision)
  return {
    id: row.id,
    name: row.name,
    nameAr: row.nameAr,
    slug: row.slug,
    plan: row.plan,
    status: row.status,
    active: row.status === 'active',
    createdAt: iso(row.createdAt) as string,
    statusChangedAt: iso(row.statusChangedAt),
    statusReason: row.statusReason,
    version: row.version,
    users: { total: Number(row.usersTotal), active: Number(row.usersActive) },
    branches: Number(row.branches),
    subscription: {
      plan: row.plan,
      pendingRequest: pending
        ? {
            id: String(pending.id),
            fromPlan: String(pending.fromPlan),
            toPlan: String(pending.toPlan),
            direction: String(pending.direction),
            createdAt: iso(pending.createdAt as string) as string,
          }
        : null,
      lastDecision: decision
        ? {
            id: String(decision.id),
            toPlan: String(decision.toPlan),
            status: String(decision.status),
            reviewedAt: iso(decision.reviewedAt as string | null),
          }
        : null,
    },
  }
}

/** Detail adds the registration numbers; the list leaves them out because the
 *  directory does not show them. Neither carries a user list: a tenant's
 *  people are that tenant's data, and the operator needs counts, not names. */
function presentDetail(row: RawRow) {
  return { ...present(row), crNumber: row.crNumber, vatNumber: row.vatNumber }
}

async function loadOne(tx: Tx, id: string): Promise<RawRow | null> {
  const [row] = await tx
    .select(ROW_FIELDS)
    .from(organizations)
    .where(and(eq(organizations.id, id), isNull(organizations.deletedAt)))
    .limit(1)
  return (row as RawRow | undefined) ?? null
}

/* --------------------------------------------------------------- parsing */

function parseOrThrow<T>(result: { success: true; data: T } | { success: false; error: { issues: { message: string; path: PropertyKey[] }[] } }, fallback: string): T {
  if (result.success) return result.data
  const issue = result.error.issues[0]
  throw badRequest(issue?.message ?? fallback, issue?.path.join('.') || undefined)
}

function orgIdParam(request: FastifyRequest): string {
  const raw = (request.params as { id?: string }).id
  const parsed = ulidSchema.safeParse(raw)
  if (!parsed.success) throw badRequest('That is not an organization id.', 'id')
  return parsed.data
}

/** `%` and `_` are matched literally — a search for `al_` means "al_". */
function likeTerm(q: string): string {
  return `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`
}

function listConditions(query: PlatformOrganizationListQuery): SQL {
  const parts: SQL[] = [isNull(organizations.deletedAt)]
  if (query.status) parts.push(eq(organizations.status, query.status))
  if (query.q) {
    const term = likeTerm(query.q)
    parts.push(
      or(ilike(organizations.name, term), ilike(organizations.nameAr, term), ilike(organizations.slug, term)) as SQL,
    )
  }
  return and(...parts) as SQL
}

/* ----------------------------------------------------------- the transition */

async function moveStatus(
  deps: PlatformDeps,
  request: FastifyRequest,
  principal: Principal,
  to: OrganizationStatus,
  input: { reason?: string; version?: number },
) {
  const id = orgIdParam(request)
  return withTenant(deps.db, principal, async (tx) => {
    const [current] = await tx
      .select({ id: organizations.id, status: organizations.status, version: organizations.version })
      .from(organizations)
      .where(and(eq(organizations.id, id), isNull(organizations.deletedAt)))
      .for('update')
      .limit(1)
    if (!current) throw notFound('Organization')

    /* The operator's home tenant holds the operator's own account: suspending
     * it would revoke this very session and refuse the next login — a
     * platform locked out of itself, with no one left to reverse it. */
    if (to === 'suspended' && id === principal.orgId) {
      throw ruleViolated("The platform operator's own organization cannot be suspended.", 'id')
    }
    if (input.version !== undefined && input.version !== current.version) throw versionConflict()
    /* Same-state is a 409 "already done", per the framework's convention; any
     * other illegal move is the table's 422. */
    if (current.status === to) throw conflict(`The organization is already ${to}.`)
    assertTransition('organization', current.status, to, { allowSame: false, via: 'action' })

    await tx
      .update(organizations)
      .set({
        status: to,
        statusReason: input.reason ?? null,
        statusChangedAt: new Date(),
        statusChangedBy: principal.userId,
      })
      .where(eq(organizations.id, id))

    /* Suspension ends every open session of the tenant now, rather than at the
     * next refresh. The platform scope passes `p_tenant`, and `r_own` narrows
     * only the own/self/assigned scopes, so this reaches every user's rows. */
    let revokedSessions = 0
    if (to === 'suspended') {
      const revoked = await tx
        .update(userSessions)
        .set({ revokedAt: new Date() })
        .where(and(eq(userSessions.orgId, id), isNull(userSessions.revokedAt)))
        .returning({ id: userSessions.id })
      revokedSessions = revoked.length
    }

    const updated = await loadOne(tx, id)
    if (!updated) throw notFound('Organization')

    await writePlatformAudit(tx, {
      actor: principal,
      action: 'transition',
      entity: 'organization',
      entityId: id,
      before: { status: current.status, version: current.version },
      after: {
        status: updated.status,
        version: updated.version,
        ...(to === 'suspended' ? { revokedSessions } : {}),
      },
      reason: input.reason ?? null,
      ...metaOf(request),
    })
    return presentDetail(updated)
  })
}

/* ---------------------------------------------------------------- routes */

export function registerPlatformRoutes(app: FastifyInstance, deps: PlatformDeps): void {
  app.get('/platform/organizations', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'v')
    const query = parseOrThrow(platformOrganizationListQuery.safeParse(request.query ?? {}), 'Invalid query.')

    return withTenant(deps.db, principal, async (tx) => {
      const where = listConditions(query)
      const orderColumn = query.sort === 'name' ? organizations.name : organizations.createdAt
      const direction = query.dir === 'asc' ? asc : desc

      const rows = (await tx
        .select(ROW_FIELDS)
        .from(organizations)
        .where(where)
        .orderBy(direction(orderColumn), direction(organizations.id))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize)) as RawRow[]

      const [counted] = await tx
        .select({ total: sql<number>`count(*)`.mapWith(Number) })
        .from(organizations)
        .where(where)
      const total = Number(counted?.total ?? 0)

      /* The KPIs cover the whole directory, not the filtered page: the console
       * reads them as "the platform", whatever the list is narrowed to. */
      const [orgSummary] = await tx
        .select({
          organizations: sql<number>`count(*)`.mapWith(Number),
          active: sql<number>`count(*) filter (where organizations.status = 'active')`.mapWith(Number),
          suspended: sql<number>`count(*) filter (where organizations.status = 'suspended')`.mapWith(Number),
        })
        .from(organizations)
        .where(isNull(organizations.deletedAt))
      const [userSummary] = await tx
        .select({
          users: sql<number>`count(*)`.mapWith(Number),
          activeUsers: sql<number>`count(*) filter (where users.status = 'active')`.mapWith(Number),
        })
        .from(users)
        .innerJoin(organizations, eq(organizations.id, users.orgId))
        .where(and(isNull(users.deletedAt), isNull(organizations.deletedAt)))

      const presented = rows.map(present)
      await writePlatformAudit(tx, {
        actor: principal,
        action: 'read',
        entity: 'organizations',
        entityId: null,
        after: { orgIds: presented.map((row) => row.id), total, query },
        ...metaOf(request),
      })

      return {
        rows: presented,
        page: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
        },
        summary: {
          organizations: Number(orgSummary?.organizations ?? 0),
          active: Number(orgSummary?.active ?? 0),
          suspended: Number(orgSummary?.suspended ?? 0),
          users: Number(userSummary?.users ?? 0),
          activeUsers: Number(userSummary?.activeUsers ?? 0),
        },
      }
    })
  })

  app.get('/platform/organizations/:id', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'v')
    const id = orgIdParam(request)

    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadOne(tx, id)
      if (!row) throw notFound('Organization')

      const requests = await tx
        .select()
        .from(subscriptionRequests)
        .where(eq(subscriptionRequests.orgId, id))
        .orderBy(desc(subscriptionRequests.createdAt), desc(subscriptionRequests.id))
        .limit(10)

      /* The tenant's status history: the platform's own transitions on it.
       * Reads are left out here (they are in `/platform/audit`) — every open of
       * this drawer writes one, and a history that is mostly "the operator
       * looked" hides the two lines that matter. */
      const activity = await tx
        .select({
          id: auditLog.id,
          action: auditLog.action,
          actorId: auditLog.actorId,
          actorName: users.name,
          actorRole: auditLog.actorRole,
          before: auditLog.before,
          after: auditLog.after,
          reason: auditLog.reason,
          at: auditLog.ts,
        })
        .from(auditLog)
        .leftJoin(users, eq(users.id, auditLog.actorId))
        .where(
          and(
            isNull(auditLog.orgId),
            eq(auditLog.entity, 'organization'),
            eq(auditLog.entityId, id),
            eq(auditLog.action, 'transition'),
          ),
        )
        .orderBy(desc(auditLog.ts), desc(auditLog.id))
        .limit(20)

      await writePlatformAudit(tx, {
        actor: principal,
        action: 'read',
        entity: 'organization',
        entityId: id,
        ...metaOf(request),
      })

      return {
        organization: presentDetail(row),
        subscriptionRequests: requests.map((r) => ({
          id: r.id,
          fromPlan: r.fromPlan,
          toPlan: r.toPlan,
          direction: r.direction,
          reason: r.reason,
          status: r.status,
          reviewedAt: iso(r.reviewedAt),
          effectiveAt: iso(r.effectiveAt),
          createdAt: iso(r.createdAt) as string,
        })),
        platformActivity: activity.map((a) => ({
          id: a.id,
          action: a.action,
          actorId: a.actorId,
          actorName: a.actorName,
          actorRole: a.actorRole,
          from: (a.before as { status?: string } | null)?.status ?? null,
          to: (a.after as { status?: string } | null)?.status ?? null,
          reason: a.reason,
          at: iso(a.at) as string,
        })),
      }
    })
  })

  app.post('/platform/organizations/:id/suspend', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'e')
    const input = parseOrThrow(organizationSuspend.safeParse(request.body ?? {}), 'A reason is required.')
    return moveStatus(deps, request, principal, 'suspended', input)
  })

  app.post('/platform/organizations/:id/activate', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'e')
    const input = parseOrThrow(organizationActivate.safeParse(request.body ?? {}), 'Invalid request.')
    return moveStatus(deps, request, principal, 'active', {
      reason: input.reason ? input.reason : undefined,
      version: input.version,
    })
  })

  /* ── OC-06: the break-glass path ──────────────────────────────────────── */

  /** Turns a tenant's administrator IP allowlist off.
   *
   *  The lock-out this feature can cause is the whole reason it needs a way
   *  back. A tenant that allow-lists an office and then loses that office — a
   *  moved workshop, a changed ISP, a typo in a range — has refused its own
   *  administrators, and there is nobody inside the tenant left to fix it: the
   *  only roles that may edit the list are the roles the list is refusing.
   *
   *  So the recovery sits outside the tenant, with the operator who is already
   *  trusted across tenants and is never refused by a tenant's list
   *  (`isIpAllowlistEnforced` excludes the platform scope, derived rather than
   *  written as an exception in the sign-in path). It needs `superadmin:e` and
   *  a reason, exactly like a suspension, and it writes a platform audit row:
   *  an operator reaching into a tenant's security configuration is precisely
   *  the act the platform audit feed exists to record.
   *
   *  **Off, never on.** There is no platform route that turns a tenant's list
   *  *on*, or that edits its rules. Those are the tenant's to decide; this
   *  endpoint only ever widens access, so the worst an abused one can do is
   *  return a tenant to the behaviour that ships. Turning one on from here, or
   *  adding a range to it, would let the operator decide where a tenant's
   *  administrators may work from, which is not the platform's business.
   *
   *  Idempotent: a tenant with no policy row, or one already off, answers 200
   *  and writes no audit row. Nothing changed, so there is nothing to record,
   *  and a retried recovery should not read as a second incident.
   */
  app.post('/platform/organizations/:id/admin-ip-allowlist/disable', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'e')
    const id = orgIdParam(request)
    const input = parseOrThrow(
      adminIpAllowlistBreakGlass.safeParse(request.body ?? {}),
      'A reason is required.',
    )

    return withTenant(deps.db, principal, async (tx) => {
      const [org] = await tx
        .select({ id: organizations.id })
        .from(organizations)
        .where(and(eq(organizations.id, id), isNull(organizations.deletedAt)))
        .limit(1)
      if (!org) throw notFound('Organization')

      const [policy] = await tx
        .select({ id: orgAccessPolicy.id, enabled: orgAccessPolicy.adminIpAllowlistEnabled })
        .from(orgAccessPolicy)
        .where(and(eq(orgAccessPolicy.orgId, id), isNull(orgAccessPolicy.deletedAt)))
        .limit(1)

      if (!policy || !policy.enabled) return { organizationId: id, enabled: false, changed: false }

      await tx
        .update(orgAccessPolicy)
        .set({ adminIpAllowlistEnabled: false, updatedAt: new Date(), updatedBy: principal.userId })
        .where(eq(orgAccessPolicy.id, policy.id))

      await writePlatformAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'admin_ip_allowlist',
        entityId: id,
        before: { enabled: true },
        after: { enabled: false },
        reason: input.reason,
        ...metaOf(request),
      })

      return { organizationId: id, enabled: false, changed: true }
    })
  })

  /* ── end OC-06 ── */

  app.get('/platform/audit', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'v')
    const query = parseOrThrow(platformAuditQuery.safeParse(request.query ?? {}), 'Invalid query.')

    return withTenant(deps.db, principal, async (tx) => {
      const parts: SQL[] = [isNull(auditLog.orgId)]
      if (query.orgId) {
        /* A platform row names its tenant through `entity_id`: the
         * organization itself, or — for a registration review — the
         * registration, whose `org_id` is the tenant. */
        const tenantRow = or(
          eq(auditLog.entityId, query.orgId),
          and(
            eq(auditLog.entity, 'business_registration'),
            inArray(
              auditLog.entityId,
              tx.select({ id: garageApplications.id }).from(garageApplications).where(eq(garageApplications.orgId, query.orgId)),
            ),
          ),
        )
        if (tenantRow) parts.push(tenantRow)
      }
      /* Rows are served with `at` at millisecond precision, so the cursor is
       * compared at that precision too, with the id breaking ties: a strict
       * `ts < before` against the microsecond column would skip the rest of
       * the boundary millisecond. */
      const atMs = sql`date_trunc('milliseconds', ${auditLog.ts})`
      if (query.before) {
        const before = new Date(query.before)
        parts.push(
          query.beforeId
            ? sql`(${atMs}, ${auditLog.id}) < (${before}::timestamptz, ${query.beforeId})`
            : sql`${atMs} < ${before}::timestamptz`,
        )
      }

      const rows = await tx
        .select({
          id: auditLog.id,
          actorId: auditLog.actorId,
          actorName: users.name,
          actorRole: auditLog.actorRole,
          action: auditLog.action,
          entity: auditLog.entity,
          entityId: auditLog.entityId,
          orgName: organizations.name,
          reason: auditLog.reason,
          /* The control room's event detail: where the act came from, the
           * request that carried it, the state it changed, and — for an act
           * taken while impersonating — the operator who actually took it. */
          ip: auditLog.ip,
          requestId: auditLog.requestId,
          impersonatorId: auditLog.impersonatorId,
          before: auditLog.before,
          after: auditLog.after,
          at: auditLog.ts,
        })
        .from(auditLog)
        .leftJoin(users, eq(users.id, auditLog.actorId))
        .leftJoin(organizations, eq(organizations.id, auditLog.entityId))
        .where(and(...parts))
        .orderBy(desc(atMs), desc(auditLog.id))
        .limit(query.limit)

      return { rows: rows.map((row) => ({ ...row, at: iso(row.at) as string })) }
    })
  })
}
