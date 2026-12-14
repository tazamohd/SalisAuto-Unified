/** Security rules: the live-session count and the allowlist state behind
 *  `GET /security/summary`, and the OC-06 administrator IP allowlist — reading
 *  it, turning it on or off, adding and withdrawing networks.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns what the route sends. Queries live in
 *  `security.repository.ts`. The route has already checked the grant
 *  (`admin` on the static matrix for the allowlist) and decided whether the
 *  summary is organization-wide (`settings:v`) before any of this runs; the
 *  "why" of the summary and of the allowlist is written at the top of
 *  `routes/security.ts`. Whether an address passes the list is answered by
 *  `evaluateAdminIpAllowlist`, the same function the sign-in path uses.
 */
import { ulid } from 'ulid'
import {
  IP_ALLOWLIST_ENFORCED_ROLES,
  type AdminIpAllowlistRuleCreate,
  type AdminIpAllowlistUpdate,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound } from '../../http/errors'
import { evaluateAdminIpAllowlist } from '../../security/admin-ip-allowlist'
import * as repo from './security.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

export interface AllowlistView {
  enabled: boolean
  rules: { id: string; cidr: string; label: string | null; createdAt: string }[]
  currentIp: string | null
  currentIpAllowed: boolean
  enforcedRoles: readonly string[]
}

/* ──────────────────────────────────────────────────────────── summary */

/** Live sessions: organization-wide when `orgWide`, otherwise the caller's
 *  own. The row-level policy still applies beneath either. */
export async function activeSessions(tx: Tx, principal: Principal, orgWide: boolean): Promise<number> {
  return (await repo.countActiveSessions(tx, orgWide ? undefined : principal.userId)) ?? 0
}

/** Whether the list is on, and how many rules it holds. */
export async function allowlistSummary(
  tx: Tx,
  principal: Principal,
  ip: string | null,
): Promise<{ enabled: boolean; rules: number }> {
  const verdict = await evaluateAdminIpAllowlist(tx, principal.orgId, ip)
  const rules = await repo.countActiveRules(tx, principal.orgId)
  return { enabled: verdict.enabled, rules: rules ?? 0 }
}

/* ── OC-06: the administrator IP allowlist ──────────────────────────────── */

/** The list, the switch, and what the server makes of the caller's own
 *  address. One shape for the three endpoints that return it, so the screen
 *  never has to merge a write's answer into a read's. */
export async function presentAllowlist(tx: Tx, principal: Principal, ip: string | null): Promise<AllowlistView> {
  const verdict = await evaluateAdminIpAllowlist(tx, principal.orgId, ip)
  const rows = await repo.listRules(tx, principal.orgId)

  return {
    enabled: verdict.enabled,
    rules: rows.map((row) => ({
      id: row.id,
      cidr: row.cidr,
      label: row.label,
      createdAt: row.createdAt.toISOString(),
    })),
    currentIp: verdict.ip,
    currentIpAllowed: verdict.allowed,
    enforcedRoles: IP_ALLOWLIST_ENFORCED_ROLES,
  }
}

/** How many rules the organization has in force. The guard on both
 *  transitions below reads it, so an enabled list is never an empty one. */
async function activeRuleCount(tx: Tx, orgId: string): Promise<number> {
  return (await repo.countActiveRules(tx, orgId)) ?? 0
}

/** Turns the list on or off. It warns (`currentIpAllowed: false`) rather than
 *  refuses when the caller's own address is outside it — see the route. */
export async function setEnabled(
  tx: Tx,
  principal: Principal,
  body: AdminIpAllowlistUpdate,
  ip: string | null,
  meta: AuditMeta = {},
): Promise<AllowlistView> {
  /* An enabled list with no rules refuses every administrator of the
   * organization, with no way back short of the platform break-glass. The
   * panel disables the control, but the panel is not the boundary — a
   * direct call is — so the invariant is held here. Refused rather than
   * silently ignored: the caller asked for a state the system will not
   * hold, and saying so is more use than a 200 that did nothing. */
  if (body.enabled && (await activeRuleCount(tx, principal.orgId)) === 0) {
    throw badRequest(
      'Add at least one network before turning the allowlist on. ' +
        'An empty list in force refuses every administrator of this organization.',
      'enabled',
    )
  }

  /* The switch lives on `org_access_policy`, which may not have a row yet —
   * the same upsert `PATCH /admin/access-policy` does, and it leaves that
   * route's two columns at their defaults when it inserts. */
  const existing = await repo.findAccessPolicy(tx, principal.orgId)

  const id = existing?.id ?? ulid()
  if (existing) {
    await repo.setAllowlistEnabled(tx, existing.id, body.enabled, principal.userId)
  } else {
    await repo.insertAccessPolicy(tx, {
      id,
      orgId: principal.orgId,
      /* Organization configuration, not a branch's. Nobody signs in to a
       * branch, so the list is never one branch's. */
      branchId: null,
      adminIpAllowlistEnabled: body.enabled,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'admin_ip_allowlist',
    entityId: id,
    before: { enabled: existing?.enabled ?? false },
    after: { enabled: body.enabled },
    ...meta,
  })

  return presentAllowlist(tx, principal, ip)
}

/** Adds one network, stored as PostgreSQL masks it (`network(...)::cidr`).
 *  The contract's `cidrText` has already proved the text parses, so the cast
 *  cannot fail on caller input; what it can still hit is the unique index,
 *  which is a `conflict`, not a 500. */
export async function addRule(
  tx: Tx,
  principal: Principal,
  body: AdminIpAllowlistRuleCreate,
  ip: string | null,
  meta: AuditMeta = {},
): Promise<AllowlistView> {
  const normalised = (await repo.normaliseCidr(tx, body.cidr)) ?? body.cidr

  const clash = await repo.findRuleByCidr(tx, principal.orgId, normalised)
  /* 409, not 400: the text was well-formed, the state is what refuses it.
   * It matches what a genuine race produces — two administrators adding
   * the same range at once lose the partial unique index instead of this
   * check, and `app.ts`'s 23505 handler answers 409 for that — so the same
   * condition cannot come back as two different statuses. */
  if (clash) throw conflict(`${normalised} is already on this organization's list.`)

  const id = ulid()
  await repo.insertRule(tx, {
    id,
    orgId: principal.orgId,
    branchId: null,
    cidr: normalised,
    label: body.label ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'admin_ip_allowlist',
    entityId: id,
    after: { cidr: normalised, label: body.label ?? null },
    ...meta,
  })

  return presentAllowlist(tx, principal, ip)
}

/** Withdraws one network. Soft-deleted, like every other row here, so the
 *  audit trail still names what the rule was. */
export async function removeRule(
  tx: Tx,
  principal: Principal,
  id: string,
  ip: string | null,
  meta: AuditMeta = {},
): Promise<AllowlistView> {
  const row = await repo.findRule(tx, principal.orgId, id)
  /* 404 for a rule in another tenant as well as for one that never
   * existed: the two are indistinguishable to the caller on purpose. */
  if (!row) throw notFound('Allowlist rule')

  /* The other half of the same invariant `setEnabled` holds. Withdrawing
   * the last rule while the list is in force would reach the identical
   * locked-out state by the other door, and it is the likelier of the two
   * to happen by accident — tidying a list down to nothing is an ordinary
   * thing to do. Turning the list off first is one extra call and makes
   * the consequence explicit. */
  const verdict = await evaluateAdminIpAllowlist(tx, principal.orgId, null)
  if (verdict.enabled && (await activeRuleCount(tx, principal.orgId)) === 1) {
    throw badRequest(
      'This is the only network on the list, and the list is in force. ' +
        'Turn the allowlist off first, or add another network before removing this one.',
      'id',
    )
  }

  await repo.softDeleteRule(tx, row.id, principal.userId)

  await writeAudit(tx, {
    actor: principal,
    action: 'delete',
    entity: 'admin_ip_allowlist',
    entityId: row.id,
    before: { cidr: row.cidr },
    ...meta,
  })

  return presentAllowlist(tx, principal, ip)
}
