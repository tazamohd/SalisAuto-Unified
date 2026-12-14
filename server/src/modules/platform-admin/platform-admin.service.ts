/** Platform administration's rules (BLK-013 pack Q): the tenant directory, one
 *  tenant's detail, suspend / activate, the administrator IP allowlist
 *  break-glass (OC-06), and the platform's own audit feed.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route under the platform scope) and returns what the route sends. Queries
 *  live in `platform-admin.repository.ts`. Who may call — the platform
 *  operator, `requirePlatformOperator` — is checked in the route before any of
 *  this runs; the "why" of the whole surface is written at the top of
 *  `routes/platform.ts`.
 *
 *  Every read and write of tenant data writes one platform audit row in the
 *  same transaction; the audit feed itself does not.
 */
import type {
  OrganizationStatus,
  PlatformAuditQuery,
  PlatformOrganizationListQuery,
} from '@salis/contract'
import { writePlatformAudit } from '../../audit/platform'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated, versionConflict } from '../../http/errors'
import { assertTransition } from '../../writers/writers'
import * as repo from './platform-admin.repository'
import type { OrganizationRow } from './platform-admin.repository'

export type { OrganizationRow } from './platform-admin.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** How many subscription requests and status transitions the detail shows. */
const DETAIL_REQUESTS_LIMIT = 10
const DETAIL_ACTIVITY_LIMIT = 20

const iso = (value: Date | string | null | undefined): string | null =>
  value === null || value === undefined ? null : new Date(value).toISOString()

/* ─────────────────────────────────────────────────────────── presenters */

/** `json_build_object` arrives parsed from the driver; tolerate a string too
 *  rather than depend on a parser setting. */
function jsonOf(value: unknown): Record<string, unknown> | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'string') return JSON.parse(value) as Record<string, unknown>
  return value as Record<string, unknown>
}

/** A tenant as the directory shows it. Counts come back from PostgreSQL as
 *  bigint strings and are mapped through `Number()`. */
export function presentOrganization(row: OrganizationRow) {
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
export function presentOrganizationDetail(row: OrganizationRow) {
  return { ...presentOrganization(row), crNumber: row.crNumber, vatNumber: row.vatNumber }
}

/* ─────────────────────────────────────────────────────────── directory */

export async function listOrganizations(
  tx: Tx,
  principal: Principal,
  query: PlatformOrganizationListQuery,
  meta: AuditMeta = {},
) {
  const rows = await repo.listOrganizations(tx, query)
  const total = await repo.countOrganizations(tx, query)

  /* The KPIs cover the whole directory, not the filtered page: the console
   * reads them as "the platform", whatever the list is narrowed to. */
  const orgSummary = await repo.organizationSummary(tx)
  const userSummary = await repo.userSummary(tx)

  const presented = rows.map(presentOrganization)
  await writePlatformAudit(tx, {
    actor: principal,
    action: 'read',
    entity: 'organizations',
    entityId: null,
    after: { orgIds: presented.map((row) => row.id), total, query },
    ...meta,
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
}

export async function organizationDetail(tx: Tx, principal: Principal, id: string, meta: AuditMeta = {}) {
  const row = await repo.findOrganization(tx, id)
  if (!row) throw notFound('Organization')

  const requests = await repo.recentSubscriptionRequests(tx, id, DETAIL_REQUESTS_LIMIT)

  /* The tenant's status history: the platform's own transitions on it.
   * Reads are left out here (they are in `/platform/audit`) — every open of
   * this drawer writes one, and a history that is mostly "the operator
   * looked" hides the two lines that matter. */
  const activity = await repo.organizationTransitions(tx, id, DETAIL_ACTIVITY_LIMIT)

  await writePlatformAudit(tx, {
    actor: principal,
    action: 'read',
    entity: 'organization',
    entityId: id,
    ...meta,
  })

  return {
    organization: presentOrganizationDetail(row),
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
}

/* ─────────────────────────────────────────────────────── the transition */

/** active → suspended, or suspended → active. The lifecycle is the
 *  framework's: `assertTransition('organization', …)` against
 *  `LIFECYCLES.organization`, and 0036's trigger refuses a status change
 *  outside the platform scope. */
export async function moveStatus(
  tx: Tx,
  principal: Principal,
  id: string,
  to: OrganizationStatus,
  input: { reason?: string; version?: number },
  meta: AuditMeta = {},
) {
  const current = await repo.lockOrganizationStatus(tx, id)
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

  await repo.setOrganizationStatus(tx, id, {
    status: to,
    statusReason: input.reason ?? null,
    statusChangedAt: new Date(),
    statusChangedBy: principal.userId,
  })

  /* Suspension ends every open session of the tenant now, rather than at the
   * next refresh. The platform scope passes `p_tenant`, and `r_own` narrows
   * only the own/self/assigned scopes, so this reaches every user's rows. */
  let revokedSessions = 0
  if (to === 'suspended') {
    const revoked = await repo.revokeOpenSessions(tx, id, new Date())
    revokedSessions = revoked.length
  }

  const updated = await repo.findOrganization(tx, id)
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
    ...meta,
  })
  return presentOrganizationDetail(updated)
}

/* ──────────────────────────────────────────── OC-06: the break-glass path */

/** Turns a tenant's administrator IP allowlist off. Off, never on; the "why"
 *  is written beside the route.
 *
 *  Idempotent: a tenant with no policy row, or one already off, answers 200
 *  and writes no audit row. Nothing changed, so there is nothing to record,
 *  and a retried recovery should not read as a second incident. */
export async function disableAdminIpAllowlist(
  tx: Tx,
  principal: Principal,
  id: string,
  reason: string,
  meta: AuditMeta = {},
) {
  const org = await repo.findOrganizationId(tx, id)
  if (!org) throw notFound('Organization')

  const policy = await repo.findAccessPolicy(tx, id)

  if (!policy || !policy.enabled) return { organizationId: id, enabled: false, changed: false }

  await repo.disableAdminIpAllowlist(tx, policy.id, new Date(), principal.userId)

  await writePlatformAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'admin_ip_allowlist',
    entityId: id,
    before: { enabled: true },
    after: { enabled: false },
    reason,
    ...meta,
  })

  return { organizationId: id, enabled: false, changed: true }
}

/* ───────────────────────────────────────────────── the platform audit feed */

/** Not audited: it reads only the NULL-org platform rows, so it discloses no
 *  tenant data, and — like `/audit-log` — it never produces a row in the feed
 *  it serves. */
export async function platformAudit(tx: Tx, query: PlatformAuditQuery) {
  const rows = await repo.platformAuditRows(tx, query)
  return { rows: rows.map((row) => ({ ...row, at: iso(row.at) as string })) }
}
