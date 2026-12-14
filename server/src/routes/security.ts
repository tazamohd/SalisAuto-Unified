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
 *
 *  The rules (the lock-out guards, the upsert of the switch, the audit rows)
 *  live in `modules/security/security.service.ts`; the queries in
 *  `modules/security/security.repository.ts`.
 */
import type { FastifyInstance } from 'fastify'
import { adminIpAllowlistRuleCreate, adminIpAllowlistUpdate } from '@salis/contract'
import { z } from 'zod'
import type { AuthConfig } from '../auth/config'
import { MIN_PASSWORD_LENGTH } from '../auth/password'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { hasPermission, requireStaticPermission } from '../security/permissions'
import { normalizeClientIp } from '../security/admin-ip-allowlist'
import * as security from '../modules/security/security.service'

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
     * everyone else counts their own sessions. */
    const orgWide = hasPermission(principal, 'settings', 'v')

    const activeSessions = await withTenant(deps.db, principal, (tx) =>
      security.activeSessions(tx, principal, orgWide),
    )

    /* ── OC-06. Two figures, and only for the roles that administer this
     * screen — the same `settings:v` narrowing `activeSessions` carries above.
     * Which networks an organization trusts, and whether it is holding anyone
     * to them, is not a row for a technician's settings page. `null` is the
     * honest answer for everyone else: not "off", which would be a false
     * reassurance, and not a 403, which would break a screen every role may
     * open. ── */
    const allowlist = orgWide
      ? await withTenant(deps.db, principal, (tx) =>
          security.allowlistSummary(tx, principal, normalizeClientIp(request.ip)),
        )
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
      security.presentAllowlist(tx, principal, normalizeClientIp(request.ip)),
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
   *  The empty-list guard and the upsert of the switch are in the service. */
  app.put('/security/admin-ip-allowlist', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, ALLOWLIST_MODULE, 'e')
    const body = parse(adminIpAllowlistUpdate, request.body)

    return withTenant(deps.db, principal, (tx) =>
      security.setEnabled(tx, principal, body, normalizeClientIp(request.ip), metaOf(request)),
    )
  })

  /** Adds one network.
   *
   *  Stored through `network(...)::cidr`, so `10.0.0.5/8` is kept as
   *  `10.0.0.0/8` — the list reads back as what it actually matches, and the
   *  masking is PostgreSQL's rather than arithmetic written here and in the
   *  contract and agreeing by luck. */
  app.post('/security/admin-ip-allowlist/rules', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, ALLOWLIST_MODULE, 'e')
    const body = parse(adminIpAllowlistRuleCreate, request.body)

    return withTenant(deps.db, principal, (tx) =>
      security.addRule(tx, principal, body, normalizeClientIp(request.ip), metaOf(request)),
    )
  })

  /** Withdraws one network. Soft-deleted, like every other row here, so the
   *  audit trail still names what the rule was. */
  app.delete('/security/admin-ip-allowlist/rules/:id', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, ALLOWLIST_MODULE, 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, (tx) =>
      security.removeRule(tx, principal, id, normalizeClientIp(request.ip), metaOf(request)),
    )
  })

  /* ── end OC-06 ── */
}
