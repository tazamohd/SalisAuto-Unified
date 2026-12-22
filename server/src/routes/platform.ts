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
 *
 *  The rules live in `modules/platform-admin/platform-admin.service.ts` and
 *  the queries in `modules/platform-admin/platform-admin.repository.ts`; this
 *  file parses the request, checks the operator, and opens the transaction.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import {
  adminIpAllowlistBreakGlass,
  organizationActivate,
  organizationSuspend,
  platformAuditQuery,
  platformOrganizationListQuery,
  ulid as ulidSchema,
} from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePlatformOperator } from '../security/platform'
import * as platformAdmin from '../modules/platform-admin/platform-admin.service'

export interface PlatformDeps {
  db: Database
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

/* ---------------------------------------------------------------- routes */

export function registerPlatformRoutes(app: FastifyInstance, deps: PlatformDeps): void {
  app.get('/platform/organizations', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'v')
    const query = parseOrThrow(platformOrganizationListQuery.safeParse(request.query ?? {}), 'Invalid query.')

    return withTenant(deps.db, principal, (tx) =>
      platformAdmin.listOrganizations(tx, principal, query, metaOf(request)),
    )
  })

  app.get('/platform/organizations/:id', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'v')
    const id = orgIdParam(request)

    return withTenant(deps.db, principal, (tx) =>
      platformAdmin.organizationDetail(tx, principal, id, metaOf(request)),
    )
  })

  app.post('/platform/organizations/:id/suspend', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'e')
    const input = parseOrThrow(organizationSuspend.safeParse(request.body ?? {}), 'A reason is required.')
    const id = orgIdParam(request)
    return withTenant(deps.db, principal, (tx) =>
      platformAdmin.moveStatus(tx, principal, id, 'suspended', input, metaOf(request)),
    )
  })

  app.post('/platform/organizations/:id/activate', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'e')
    const input = parseOrThrow(organizationActivate.safeParse(request.body ?? {}), 'Invalid request.')
    const id = orgIdParam(request)
    return withTenant(deps.db, principal, (tx) =>
      platformAdmin.moveStatus(
        tx,
        principal,
        id,
        'active',
        { reason: input.reason ? input.reason : undefined, version: input.version },
        metaOf(request),
      ),
    )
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
   *  Idempotent: see `platformAdmin.disableAdminIpAllowlist`.
   */
  app.post('/platform/organizations/:id/admin-ip-allowlist/disable', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'e')
    const id = orgIdParam(request)
    const input = parseOrThrow(
      adminIpAllowlistBreakGlass.safeParse(request.body ?? {}),
      'A reason is required.',
    )

    return withTenant(deps.db, principal, (tx) =>
      platformAdmin.disableAdminIpAllowlist(tx, principal, id, input.reason, metaOf(request)),
    )
  })

  /* ── end OC-06 ── */

  app.get('/platform/audit', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'v')
    const query = parseOrThrow(platformAuditQuery.safeParse(request.query ?? {}), 'Invalid query.')

    return withTenant(deps.db, principal, (tx) => platformAdmin.platformAudit(tx, query))
  })
}
