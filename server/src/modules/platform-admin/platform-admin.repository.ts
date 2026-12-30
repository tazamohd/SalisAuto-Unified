/** Platform administration: every query behind the tenant directory, one
 *  tenant's detail, the suspend / activate transition, the administrator IP
 *  allowlist break-glass, and the platform's own audit feed.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()` under the
 *  platform scope) and returns rows, or `undefined` when nothing matched.
 *  None of them names an organization for isolation: under `app.scope =
 *  'platform'` the RLS policies admit every tenant, and the `org_id` filters
 *  here select a tenant rather than confine the caller to one.
 */
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from 'drizzle-orm'
import type { PlatformAuditQuery, PlatformOrganizationListQuery } from '@salis/contract'
import {
  auditLog,
  garageApplications,
  orgAccessPolicy,
  organizations,
  subscriptionRequests,
  userSessions,
  users,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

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

export interface OrganizationRow {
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

/* ------------------------------------------------------------- the directory */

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

/** One page of the directory, filtered and sorted as the query asks. */
export async function listOrganizations(tx: Tx, query: PlatformOrganizationListQuery): Promise<OrganizationRow[]> {
  const orderColumn = query.sort === 'name' ? organizations.name : organizations.createdAt
  const direction = query.dir === 'asc' ? asc : desc
  return (await tx
    .select(ROW_FIELDS)
    .from(organizations)
    .where(listConditions(query))
    .orderBy(direction(orderColumn), direction(organizations.id))
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize)) as OrganizationRow[]
}

/** How many organizations the same filter matches, across every page. */
export async function countOrganizations(tx: Tx, query: PlatformOrganizationListQuery): Promise<number> {
  const [counted] = await tx
    .select({ total: sql<number>`count(*)`.mapWith(Number) })
    .from(organizations)
    .where(listConditions(query))
  return Number(counted?.total ?? 0)
}

/** Live organizations, active and suspended, over the whole platform. */
export async function organizationSummary(tx: Tx) {
  const [row] = await tx
    .select({
      organizations: sql<number>`count(*)`.mapWith(Number),
      active: sql<number>`count(*) filter (where organizations.status = 'active')`.mapWith(Number),
      suspended: sql<number>`count(*) filter (where organizations.status = 'suspended')`.mapWith(Number),
    })
    .from(organizations)
    .where(isNull(organizations.deletedAt))
  return row
}

/** Live users of live organizations, over the whole platform. */
export async function userSummary(tx: Tx) {
  const [row] = await tx
    .select({
      users: sql<number>`count(*)`.mapWith(Number),
      activeUsers: sql<number>`count(*) filter (where users.status = 'active')`.mapWith(Number),
    })
    .from(users)
    .innerJoin(organizations, eq(organizations.id, users.orgId))
    .where(and(isNull(users.deletedAt), isNull(organizations.deletedAt)))
  return row
}

/* --------------------------------------------------------------- one tenant */

export async function findOrganization(tx: Tx, id: string): Promise<OrganizationRow | undefined> {
  const [row] = await tx
    .select(ROW_FIELDS)
    .from(organizations)
    .where(and(eq(organizations.id, id), isNull(organizations.deletedAt)))
    .limit(1)
  return row as OrganizationRow | undefined
}

/** Whether a live organization with this id exists, without its figures. */
export async function findOrganizationId(tx: Tx, id: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: organizations.id })
    .from(organizations)
    .where(and(eq(organizations.id, id), isNull(organizations.deletedAt)))
    .limit(1)
  return row
}

export function recentSubscriptionRequests(tx: Tx, orgId: string, limit: number) {
  return tx
    .select()
    .from(subscriptionRequests)
    .where(eq(subscriptionRequests.orgId, orgId))
    .orderBy(desc(subscriptionRequests.createdAt), desc(subscriptionRequests.id))
    .limit(limit)
}

/** The platform's own status transitions on one tenant (NULL-org rows). */
export function organizationTransitions(tx: Tx, orgId: string, limit: number) {
  return tx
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
        eq(auditLog.entityId, orgId),
        eq(auditLog.action, 'transition'),
      ),
    )
    .orderBy(desc(auditLog.ts), desc(auditLog.id))
    .limit(limit)
}

/* ----------------------------------------------------------- the transition */

/** The organization's status and version, locked for the transition. */
export async function lockOrganizationStatus(
  tx: Tx,
  id: string,
): Promise<{ id: string; status: string; version: number } | undefined> {
  const [row] = await tx
    .select({ id: organizations.id, status: organizations.status, version: organizations.version })
    .from(organizations)
    .where(and(eq(organizations.id, id), isNull(organizations.deletedAt)))
    .for('update')
    .limit(1)
  return row
}

export async function setOrganizationStatus(
  tx: Tx,
  id: string,
  values: { status: string; statusReason: string | null; statusChangedAt: Date; statusChangedBy: string },
): Promise<void> {
  await tx.update(organizations).set(values).where(eq(organizations.id, id))
}

/** Revokes every open session of one tenant; returns the revoked ids. */
export function revokeOpenSessions(tx: Tx, orgId: string, at: Date): Promise<{ id: string }[]> {
  return tx
    .update(userSessions)
    .set({ revokedAt: at })
    .where(and(eq(userSessions.orgId, orgId), isNull(userSessions.revokedAt)))
    .returning({ id: userSessions.id })
}

/* ------------------------------------------------- the IP allowlist policy */

export async function findAccessPolicy(
  tx: Tx,
  orgId: string,
): Promise<{ id: string; enabled: boolean } | undefined> {
  const [row] = await tx
    .select({ id: orgAccessPolicy.id, enabled: orgAccessPolicy.adminIpAllowlistEnabled })
    .from(orgAccessPolicy)
    .where(and(eq(orgAccessPolicy.orgId, orgId), isNull(orgAccessPolicy.deletedAt)))
    .limit(1)
  return row
}

export async function disableAdminIpAllowlist(tx: Tx, policyId: string, at: Date, userId: string): Promise<void> {
  await tx
    .update(orgAccessPolicy)
    .set({ adminIpAllowlistEnabled: false, updatedAt: at, updatedBy: userId })
    .where(eq(orgAccessPolicy.id, policyId))
}

/* ------------------------------------------------------- the platform audit */

/** One page of the platform's own (NULL-org) audit rows, newest first. */
export function platformAuditRows(tx: Tx, query: PlatformAuditQuery) {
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

  return tx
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
}
