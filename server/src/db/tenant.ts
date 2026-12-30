/** The request's tenant context, pushed into PostgreSQL.
 *
 *  Every query runs inside a transaction that has first executed
 *  `SET LOCAL app.org_id = …`. The RLS policies in `drizzle/0001_rls.sql` read
 *  those settings, so a handler that forgets a `WHERE org_id = …` still cannot
 *  see another tenant's rows — and a handler that *adds* one is writing a
 *  second, redundant defence rather than the only one.
 */
import { sql } from 'drizzle-orm'
import type { PgTransaction } from 'drizzle-orm/pg-core'
import type { DataScope, RoleId } from '@salis/contract'
import type { Database } from './client'

export interface Principal {
  userId: string
  orgId: string
  branchId: string | null
  role: RoleId
  scope: DataScope
  /** The `customers` row this principal *is*, for a portal login.
   *
   *  Only the `self` scope reads it, and it is the only thing that scope
   *  narrows by: `drizzle/0014`'s `r_self` policies compare `customer_id`
   *  against `app_customer()`. Null for staff, and null for a self-scoped
   *  account with no link — which sees nothing rather than everything, because
   *  NULL matches no row. */
  customerId?: string | null
  /** Display name, used for audit readability only. */
  name?: string
  /** The account must replace its password before it may do anything else
   *  (OC-05/T13). Resolved from the access token's `must_change_password`
   *  claim in `security/principal.ts`; the authentication hook in `app.ts`
   *  refuses every route but the change-password endpoint and `GET /auth/me`
   *  while it is true. Absent means "nothing set it", which every principal
   *  built outside the request path (a seed, a job, a test) is — and those are
   *  not sign-ins, so they are never confined by it. */
  mustChangePassword?: boolean
  /** This tenant's effective permission matrix — static `PERMS` with the org's
   *  own `rbac_matrix` cells overlaid, resolved once per request by the
   *  authentication hook in `app.ts`.
   *
   *  `security/permissions.ts` reads it so that every existing
   *  `requirePermission(principal, …)` call site becomes DB-backed without
   *  changing its signature. Absent means "nothing resolved it" — which
   *  `granted()` treats as static `PERMS`, so a principal built outside the
   *  request path (a seed, a migration, a test) authorizes exactly as it did
   *  before this field existed.
   *
   *  Typed structurally rather than as `PermissionMatrix` to keep this module
   *  free of a cycle: `security/permission-matrix.ts` imports this file. */
  permissionMatrix?: Readonly<Record<string, Readonly<Record<string, string>>>>
  /** Set only while a platform operator is acting as this user (OC-07).
   *
   *  Everything else on this principal is the *subject's*: the user id, the
   *  org, the role, the scope. That is the point — an impersonated request is
   *  authorised, scoped and row-level-secured exactly as the subject's own
   *  request would be, so no handler has to know the feature exists and none
   *  of them can accidentally grant the operator more than the person they are
   *  helping has.
   *
   *  What this field adds is the other half of the record, for the two things
   *  that do need to know: `audit/audit.ts`, which names the operator beside
   *  the subject on every row, and `security/impersonation.ts`, which refuses
   *  the actions an impersonated session may not take. Its presence is the
   *  whole test — a principal without it is an ordinary session.
   *
   *  It comes from the signed access token (`security/principal.ts`), so it
   *  cannot be asserted by a caller, and `endsAt` is repeated there so an
   *  expired impersonation is refused with no database read. */
  impersonation?: {
    /** The `impersonation_sessions` row this session runs under. */
    id: string
    actorUserId: string
    actorOrgId: string
    actorRole: RoleId
    /** When the window closes. Checked on every request. */
    endsAt: Date
  }
}

/** A transaction with the tenant context already applied. */
export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0] extends PgTransaction<
  infer TQ,
  infer TS,
  infer TR
>
  ? PgTransaction<TQ, TS, TR>
  : never

export async function applyTenantContext(tx: Tx, principal: Principal): Promise<void> {
  await tx.execute(sql`
    select
      set_config('app.org_id',    ${principal.orgId},          true),
      set_config('app.branch_id', ${principal.branchId ?? ''}, true),
      set_config('app.user_id',   ${principal.userId},         true),
      set_config('app.scope',     ${principal.scope},          true),
      set_config('app.customer_id', ${principal.customerId ?? ''}, true),
      set_config('app.fleet_id',    '',                          true),
      set_config('app.fleet_portal', '',                         true)
  `)
  await applyFleetContext(tx, principal)
}

/** Publishes `app.fleet_id` for a fleet portal manager and for no one else
 *  (`drizzle/0162`, `0164`).
 *
 *  Only a self-scoped principal with a linked customer is looked at, and the
 *  read is the customer's OWN row — which `r_self` already lets them see — so
 *  it runs under the context just set and cannot reach another customer or
 *  another tenant. The flag is staff-set (`PUT /fleets/:id/portal-settings`);
 *  a client cannot assert it. Anyone else keeps the '' set above, so
 *  `app_fleet()` is NULL and the fleet predicates match nothing. */
async function applyFleetContext(tx: Tx, principal: Principal): Promise<void> {
  if (principal.scope !== 'self' || !principal.customerId) return
  const rows = (await tx.execute(sql`
    select fleet_id from customers
     where id = ${principal.customerId}
       and fleet_portal_manager
       and fleet_id is not null
       and deleted_at is null
  `)) as unknown as Array<{ fleet_id: string }>
  const fleetId = rows[0]?.fleet_id
  if (fleetId) await tx.execute(sql`select set_config('app.fleet_id', ${fleetId}, true)`)
}

/** Opens the fleet's rows at every branch to a fleet portal manager, for
 *  reading, until this transaction ends (`drizzle/0228`).
 *
 *  Only the fleet portal calls it: the same login's other screens show the
 *  customer's own invoices and bookings, and must keep doing so. It grants
 *  nothing to anyone else — `app_fleet_portal()` is `app_fleet()` in this mode,
 *  which is NULL without a fleet context. */
export async function openFleetPortal(tx: Tx): Promise<void> {
  await tx.execute(sql`select set_config('app.fleet_portal', 'on', true)`)
}

/** Runs `fn` in a transaction scoped to `principal`.
 *
 *  Everything a request touches happens here: the isolation and the atomicity
 *  are the same boundary, so a mutation and the audit row that records it
 *  either both land or neither does. */
export async function withTenant<T>(
  db: Database,
  principal: Principal,
  fn: (tx: Tx) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await applyTenantContext(tx as Tx, principal)
    return fn(tx as Tx)
  })
}

/** The migration and seed paths need a context too — RLS is FORCE-d, so even
 *  the table owner is subject to it. */
export function systemPrincipal(orgId: string, userId: string): Principal {
  return { userId, orgId, branchId: null, role: 'owner', scope: 'all', name: 'system' }
}

/** The principal any future PUBLIC flow must run under once it touches tenant
 *  rows (S4-1). "Public" here means token-resolved, not signed in: a customer
 *  opens an approval link, the token is verified on a non-tenant surface, and
 *  only then does the handler enter `withTenant` — under this principal,
 *  never a wider one. Scope `self` plus the token's `customerId` is the
 *  narrowest context that still reads: `r_self` (0014, 0056/0059) confines
 *  every table to that customer's own rows, and the tables whose `r_self` is
 *  a blanket denial stay fully closed. The org and branch come from the
 *  token's stored binding, never from the caller.
 *
 *  No route uses this yet — there is no public approval-token flow. It exists
 *  so the first one starts from this and `public-principal.test.ts`, instead
 *  of inventing a principal the way `/public/leads` once ran under scope
 *  `all` (that intake writes leads for no particular customer, so it uses
 *  `external`; this one is FOR a particular customer, so it gets `self`). */
export function publicPrincipal(orgId: string, branchId: string | null, customerId: string): Principal {
  return { userId: 'public', orgId, branchId, role: 'customer', scope: 'self', customerId, name: 'public token' }
}
