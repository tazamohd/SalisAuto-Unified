/** `GET /security/summary` — the security policy this deployment actually
 *  enforces, and how many of the caller's sessions are currently live.
 *
 *  `Security-Settings` used to hold six hand-picked values: a password
 *  minimum, a "Require 2FA" toggle, a session timeout, a max-login-attempts
 *  figure, an "IP Whitelist Enabled" toggle and an audit-log retention
 *  period — none of it read from anywhere, all of it a plausible-looking
 *  guess. Three of those six describe features this system does not have at
 *  all (2FA, IP allow-listing, audit-log retention) and are dropped rather
 *  than re-sourced. The other three are genuinely enforced, just not by a
 *  database row:
 *
 *  - **`passwordMinLength`** — `MIN_PASSWORD_LENGTH` (`auth/password.ts`),
 *    the same constant `checkPasswordPolicy` rejects a weak password against
 *    on every sign-up and password change.
 *  - **`loginMaxAttempts` / `loginLockoutSeconds`** — `AuthConfig`'s
 *    `LOGIN_MAX_ATTEMPTS` / `LOGIN_LOCKOUT_SECONDS`, the same figures
 *    `LoginThrottle` (`auth/service.ts`) locks a repeatedly-failing sign-in
 *    out with.
 *  - **`refreshTokenTtlDays`** — `AuthConfig`'s `REFRESH_TOKEN_TTL_DAYS`,
 *    how long a signed-in session stays valid before it must sign in again.
 *
 *  **`activeSessions`** is a real count from `user_sessions`
 *  (`revoked_at IS NULL AND expires_at > now()`), read the ordinary way
 *  through `withTenant` with no scope override — the same row-level policy
 *  that narrows every other read narrows this one: an owner sees every
 *  live session in the organization, a `own`-scoped role sees only its own.
 *  That is not a special case written for this endpoint; it is what the
 *  policy already does for anyone who queries this table.
 *
 *  On top of the policy, the count is **organization-wide only for a caller
 *  holding `settings:v`** (owner, superadmin, manager, test — the roles that
 *  administer this screen); every other role counts its *own* live sessions
 *  (S0-T13). Row-level security alone left the org-wide figure visible to
 *  every `all`-scope role — callcenter, accountant, hr, procurement — which is
 *  session-activity telemetry none of them holds a module grant for. The
 *  predicate only narrows, and the policy still applies beneath it (a
 *  branch-scoped manager counts its branch).
 *
 *  **Authenticated but ungated — deliberately no `requirePermission`
 *  (S0-T13)**, the same reasoning as `GET /organization`: nothing returned
 *  here is more sensitive than the policy already printed on every sign-up
 *  and login-lockout error message, and `Security-Settings` and
 *  `System-Settings` — both callers — are in no `SCREEN_MODULE` entry, so
 *  every role may open them; a module gate would 403 a screen the app lets
 *  them reach. The one caller-varying figure, `activeSessions`, is narrowed
 *  by grant as described above rather than gated.
 *  `tests/security-hardening.test.ts` pins both halves.
 *
 *  **OC-06 brought allow-listing back, as a feature rather than a toggle.**
 *  The row that was deleted — "IP Whitelist Enabled" — described nothing: no
 *  table, no list, and no code on the sign-in path that consulted either, so
 *  the screen was telling an administrator they were protected by something
 *  that did not exist. That is why it went rather than being re-sourced; the
 *  note above is the record of it. What is here now is the other thing: a
 *  per-organization list of networks (`admin_ip_allowlist`, migration 0103), a
 *  switch that starts off, a sign-in path that refuses an administrator
 *  outside the list and audits the refusal (`auth/service.ts`
 *  `assertAdminIpAllowed`), and the four endpoints below that administer it.
 *  `GET /security/summary` names the state again — honestly this time, and
 *  only for a caller holding `settings:v`, the same narrowing `activeSessions`
 *  carries and for the same reason: which networks an organization trusts is
 *  not telemetry for every role to read.
 */
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  IP_ALLOWLIST_ENFORCED_ROLES,
  adminIpAllowlistRuleCreate,
  adminIpAllowlistUpdate,
} from '@salis/contract'
import { z } from 'zod'
import type { AuthConfig } from '../auth/config'
import { MIN_PASSWORD_LENGTH } from '../auth/password'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { adminIpAllowlist, orgAccessPolicy, userSessions } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { hasPermission, requireStaticPermission } from '../security/permissions'
import { evaluateAdminIpAllowlist, normalizeClientIp } from '../security/admin-ip-allowlist'

export interface SecurityDeps {
  db: Database
  authConfig: AuthConfig
}

/* ── OC-06: the administrator IP allowlist ──────────────────────────────── */

/** The module the allowlist is administered under, read from the **static**
 *  matrix.
 *
 *  `admin`, not `settings`, and static rather than effective — the same two
 *  choices `routes/access-policy.ts` makes, for the two reasons it documents
 *  and one more of its own:
 *
 *  - Static, because this is an authorization control. Were it gated on the
 *    effective matrix, a per-user grant of `admin` would buy the power to
 *    rewrite the list that decides where administrators may sign in from.
 *  - `admin`, because `settings:e` reaches further than this should: the
 *    matrix gives `manager` `settings: 've'`, and a branch manager is itself
 *    one of the roles the list refuses. Somebody the control applies to must
 *    not be able to edit the control. On `admin` the manager keeps `v` — it
 *    may read the list, and the write answers 403.
 *
 *  So: `owner`, `superadmin` and `test` write; those plus `manager` read. */
const ALLOWLIST_MODULE = 'admin'

/** The list, the switch, and what the server makes of the caller's own
 *  address. One shape for the three endpoints that return it, so the screen
 *  never has to merge a write's answer into a read's. */
async function presentAllowlist(
  tx: Tx,
  principal: Principal,
  ip: string | null,
): Promise<{
  enabled: boolean
  rules: { id: string; cidr: string; label: string | null; createdAt: string }[]
  currentIp: string | null
  currentIpAllowed: boolean
  enforcedRoles: readonly string[]
}> {
  const verdict = await evaluateAdminIpAllowlist(tx, principal.orgId, ip)
  const rows = await tx
    .select({
      id: adminIpAllowlist.id,
      cidr: adminIpAllowlist.cidr,
      label: adminIpAllowlist.label,
      createdAt: adminIpAllowlist.createdAt,
    })
    .from(adminIpAllowlist)
    .where(and(eq(adminIpAllowlist.orgId, principal.orgId), isNull(adminIpAllowlist.deletedAt)))
    .orderBy(desc(adminIpAllowlist.createdAt), desc(adminIpAllowlist.id))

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
  const [row] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(adminIpAllowlist)
    .where(and(eq(adminIpAllowlist.orgId, orgId), isNull(adminIpAllowlist.deletedAt)))
  return row?.n ?? 0
}

function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request body.', issue?.path.join('.'))
  }
  return parsed.data
}

/* ── end OC-06 ── */

export function registerSecurityRoutes(app: FastifyInstance, deps: SecurityDeps): void {
  app.get('/security/summary', async (request) => {
    const principal = principalOf(request)
    /* Organization-wide only for the roles that administer security settings;
     * everyone else counts their own sessions. `and` drops the `undefined`. */
    const orgWide = hasPermission(principal, 'settings', 'v')

    const activeSessions = await withTenant(deps.db, principal, async (tx) => {
      const [row] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(userSessions)
        .where(
          and(
            isNull(userSessions.revokedAt),
            gt(userSessions.expiresAt, new Date()),
            orgWide ? undefined : eq(userSessions.userId, principal.userId),
          ),
        )
      return row?.count ?? 0
    })

    /* ── OC-06. Two figures, and only for the roles that administer this
     * screen — the same `settings:v` narrowing `activeSessions` carries above.
     * Which networks an organization trusts, and whether it is holding anyone
     * to them, is not a row for a technician's settings page. `null` is the
     * honest answer for everyone else: not "off", which would be a false
     * reassurance, and not a 403, which would break a screen every role may
     * open. ── */
    const allowlist = orgWide
      ? await withTenant(deps.db, principal, async (tx) => {
          const verdict = await evaluateAdminIpAllowlist(
            tx,
            principal.orgId,
            normalizeClientIp(request.ip),
          )
          const [count] = await tx
            .select({ n: sql<number>`count(*)::int` })
            .from(adminIpAllowlist)
            .where(
              and(eq(adminIpAllowlist.orgId, principal.orgId), isNull(adminIpAllowlist.deletedAt)),
            )
          return { enabled: verdict.enabled, rules: count?.n ?? 0 }
        })
      : null

    return {
      passwordMinLength: MIN_PASSWORD_LENGTH,
      loginMaxAttempts: deps.authConfig.LOGIN_MAX_ATTEMPTS,
      loginLockoutSeconds: deps.authConfig.LOGIN_LOCKOUT_SECONDS,
      refreshTokenTtlDays: deps.authConfig.REFRESH_TOKEN_TTL_DAYS,
      activeSessions,
      adminIpAllowlistEnabled: allowlist ? allowlist.enabled : null,
      adminIpAllowlistRules: allowlist ? allowlist.rules : null,
    }
  })

  /* ── OC-06: administering the list ─────────────────────────────────────── */

  /** The list, the switch, and whether the caller's own address passes it.
   *
   *  That last field is the lock-out guard, and it is the server's to answer
   *  because the server is the only party that knows which address it sees:
   *  behind a reverse proxy the client cannot tell, and a client that guessed
   *  would reassure an administrator who is one save away from being locked
   *  out of their own organization. */
  app.get('/security/admin-ip-allowlist', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, ALLOWLIST_MODULE, 'v')
    return withTenant(deps.db, principal, (tx) =>
      presentAllowlist(tx, principal, normalizeClientIp(request.ip)),
    )
  })

  /** Turns the list on or off.
   *
   *  **It warns rather than refuses.** Turning the list on while the caller's
   *  own address is outside it is exactly the lock-out this feature can cause,
   *  and the response says so (`currentIpAllowed: false`) for the screen to
   *  put in front of the administrator. It is still allowed: an operator
   *  configuring a tenant's office ranges from somewhere else, ahead of the
   *  move, is a real thing to be doing, and the recovery is real too — the
   *  platform operator is never refused by a tenant's list and can turn it
   *  back off (`POST /platform/organizations/:id/admin-ip-allowlist/disable`).
   *  A refusal here would block the legitimate case to prevent a recoverable
   *  one.
   *
   *  The switch lives on `org_access_policy`, which may not have a row yet —
   *  the same upsert `PATCH /admin/access-policy` does, and it leaves that
   *  route's two columns at their defaults when it inserts. */
  app.put('/security/admin-ip-allowlist', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, ALLOWLIST_MODULE, 'e')
    const body = parse(adminIpAllowlistUpdate, request.body)

    return withTenant(deps.db, principal, async (tx) => {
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

      const [existing] = await tx
        .select({ id: orgAccessPolicy.id, enabled: orgAccessPolicy.adminIpAllowlistEnabled })
        .from(orgAccessPolicy)
        .where(and(eq(orgAccessPolicy.orgId, principal.orgId), isNull(orgAccessPolicy.deletedAt)))
        .limit(1)

      const id = existing?.id ?? ulid()
      if (existing) {
        await tx
          .update(orgAccessPolicy)
          .set({
            adminIpAllowlistEnabled: body.enabled,
            updatedAt: new Date(),
            updatedBy: principal.userId,
          })
          .where(eq(orgAccessPolicy.id, existing.id))
      } else {
        await tx.insert(orgAccessPolicy).values({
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
        ...metaOf(request),
      })

      return presentAllowlist(tx, principal, normalizeClientIp(request.ip))
    })
  })

  /** Adds one network.
   *
   *  Stored through `network(...)::cidr`, so `10.0.0.5/8` is kept as
   *  `10.0.0.0/8` — the list reads back as what it actually matches, and the
   *  masking is PostgreSQL's rather than arithmetic written here and in the
   *  contract and agreeing by luck. The contract's `cidrText` has already
   *  proved the text parses, so this cast cannot fail on caller input; what it
   *  can still hit is the unique index, which is a `conflict`, not a 500. */
  app.post('/security/admin-ip-allowlist/rules', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, ALLOWLIST_MODULE, 'e')
    const body = parse(adminIpAllowlistRuleCreate, request.body)

    return withTenant(deps.db, principal, async (tx) => {
      const [stored] = await tx
        .select({ normalised: sql<string>`network(${body.cidr}::inet)::cidr::text` })
        .from(sql`(select 1) as one`)
      const normalised = stored?.normalised ?? body.cidr

      const [clash] = await tx
        .select({ id: adminIpAllowlist.id })
        .from(adminIpAllowlist)
        .where(
          and(
            eq(adminIpAllowlist.orgId, principal.orgId),
            isNull(adminIpAllowlist.deletedAt),
            sql`${adminIpAllowlist.cidr} = ${normalised}::cidr`,
          ),
        )
        .limit(1)
      /* 409, not 400: the text was well-formed, the state is what refuses it.
       * It matches what a genuine race produces — two administrators adding
       * the same range at once lose the partial unique index instead of this
       * check, and `app.ts`'s 23505 handler answers 409 for that — so the same
       * condition cannot come back as two different statuses. */
      if (clash) throw conflict(`${normalised} is already on this organization's list.`)

      const id = ulid()
      await tx.insert(adminIpAllowlist).values({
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
        ...metaOf(request),
      })

      return presentAllowlist(tx, principal, normalizeClientIp(request.ip))
    })
  })

  /** Withdraws one network. Soft-deleted, like every other row here, so the
   *  audit trail still names what the rule was. */
  app.delete('/security/admin-ip-allowlist/rules/:id', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, ALLOWLIST_MODULE, 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const [row] = await tx
        .select({ id: adminIpAllowlist.id, cidr: adminIpAllowlist.cidr })
        .from(adminIpAllowlist)
        .where(
          and(
            eq(adminIpAllowlist.id, id),
            eq(adminIpAllowlist.orgId, principal.orgId),
            isNull(adminIpAllowlist.deletedAt),
          ),
        )
        .limit(1)
      /* 404 for a rule in another tenant as well as for one that never
       * existed: the two are indistinguishable to the caller on purpose. */
      if (!row) throw notFound('Allowlist rule')

      /* The other half of the same invariant the PUT above holds. Withdrawing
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

      await tx
        .update(adminIpAllowlist)
        .set({ deletedAt: new Date(), updatedBy: principal.userId })
        .where(eq(adminIpAllowlist.id, row.id))

      await writeAudit(tx, {
        actor: principal,
        action: 'delete',
        entity: 'admin_ip_allowlist',
        entityId: row.id,
        before: { cidr: row.cidr },
        ...metaOf(request),
      })

      return presentAllowlist(tx, principal, normalizeClientIp(request.ip))
    })
  })

  /* ── end OC-06 ── */
}
