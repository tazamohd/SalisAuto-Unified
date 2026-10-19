/** Impersonation, at the row level (OC-07, N40).
 *
 *  `sessions.ts` is the model: this module decides what the
 *  `impersonation_sessions` table means and nothing else. Every function takes
 *  a transaction the caller already opened, so an impersonation and the
 *  session it issues either both land or neither does — and so the service
 *  layer in `service.ts` stays the one place that mints tokens.
 *
 *  **The row is the authority.** An impersonated access token names the row
 *  and repeats its deadline, which is what lets an ordinary request refuse an
 *  expired impersonation with no read at all. But the token cannot be taken
 *  back and the row can, so the row is what `judge` reads on every refresh and
 *  what `end` writes to. The same division `sessions.ts` draws between a
 *  refresh JWT and the session row it names.
 *
 *  **Tied to the refresh family, not to one session.** A family id survives
 *  rotation, so the link holds for the whole impersonation and a refresh can
 *  re-read the window from the `fid` the presented token already carries —
 *  no second claim to keep in step and none to forge. Ending an impersonation
 *  is therefore `revokeFamily`: the mechanism already in place for a stolen
 *  token, which signs out every device in the chain.
 */
import { and, desc, eq, gt, isNull, lt, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  accountExpired,
  isPlatformOperator,
  roleId,
  type ImpersonationEndReason,
  type ImpersonationRow,
  type RoleId,
} from '@salis/contract'
import { impersonationSessions, organizations, users } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'

export type ImpersonationSessionRow = typeof impersonationSessions.$inferSelect

export interface ImpersonationActor {
  userId: string
  orgId: string
  role: RoleId
  /** Snapshotted onto the row — see the column's own note in `schema.ts`. */
  email: string
  name: string
}

export interface NewImpersonation {
  /** Chosen by the caller, so the access token can name the row before it is
   *  written — one insert, and no window in which an impersonated session
   *  exists carrying a placeholder id. The same reason `NewSession` takes one. */
  id: string
  familyId: string
  reason: string
  expiresAt: Date
  subject: { userId: string; orgId: string; branchId: string | null; role: RoleId }
  /** The operator, as the row records them. Passed in rather than read from
   *  the principal: a token's `name` claim is optional, and a row saying
   *  "undefined is acting as you" is worse than one naming the platform. */
  actor: ImpersonationActor
}

/** Why a user may not be impersonated. Each is a different sentence to the
 *  operator, so they are values rather than one refusal. */
export type ImpersonationRefusal =
  | 'not_found'
  | 'self'
  | 'platform_operator'
  | 'inactive'
  | 'expired'
  | 'organization_suspended'
  | 'already_active'
  /** The window asked for is longer than `IMPERSONATION_MAX_MINUTES`. Refused
   *  by the schema at the route and by the CHECK at the row; this is the
   *  service's own answer, so a caller that reached it directly gets the same
   *  refusal with the same words rather than a constraint violation. */
  | 'window_too_long'

export interface ImpersonationTarget {
  userId: string
  orgId: string
  branchId: string | null
  role: RoleId
  email: string
  name: string
}

/** Writes the impersonation record. Runs inside the operator's own
 *  platform-scoped transaction, which is what `p_platform` admits; a tenant
 *  transaction could not insert this row at all. */
export async function create(
  tx: Tx,
  input: NewImpersonation,
): Promise<ImpersonationSessionRow> {
  const { actor } = input
  const [row] = await tx
    .insert(impersonationSessions)
    .values({
      id: input.id,
      /* The SUBJECT's tenant, not the operator's: the record is about one of
       * that tenant's users, and it is where the audit rows this session
       * produces are filed (`audit/target.ts`). */
      orgId: input.subject.orgId,
      branchId: input.subject.branchId,
      actorUserId: actor.userId,
      actorOrgId: actor.orgId,
      actorRole: actor.role,
      actorEmail: actor.email,
      actorName: actor.name,
      subjectUserId: input.subject.userId,
      subjectRole: input.subject.role,
      reason: input.reason,
      familyId: input.familyId,
      expiresAt: input.expiresAt,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    })
    .returning()
  if (!row) throw new Error('the impersonation row was refused by row-level security')
  return row
}

/** The live impersonation a refresh family runs under, or undefined.
 *
 *  "Live" is only `ended_at IS NULL` here — the deadline is `judge`'s to rule
 *  on, because a window that has run out is a *different* answer to a
 *  refreshing client than no impersonation at all: the first ends the session,
 *  the second would silently promote it to an ordinary one. */
export async function byFamily(
  tx: Tx,
  familyId: string,
): Promise<ImpersonationSessionRow | undefined> {
  const [row] = await tx
    .select()
    .from(impersonationSessions)
    .where(
      and(
        eq(impersonationSessions.familyId, familyId),
        isNull(impersonationSessions.endedAt),
        isNull(impersonationSessions.deletedAt),
      ),
    )
    .limit(1)
  return row
}

export async function byId(
  tx: Tx,
  id: string,
): Promise<ImpersonationSessionRow | undefined> {
  const [row] = await tx
    .select()
    .from(impersonationSessions)
    .where(and(eq(impersonationSessions.id, id), isNull(impersonationSessions.deletedAt)))
    .limit(1)
  return row
}

export type ImpersonationVerdict =
  | { kind: 'live'; row: ImpersonationSessionRow }
  | { kind: 'expired'; row: ImpersonationSessionRow }
  | { kind: 'ended'; row: ImpersonationSessionRow }
  /** No record for this family — an ordinary session. */
  | { kind: 'none' }

/** What a presented impersonation means, without changing anything. Separate
 *  from the reads above for the reason `sessions.ts` keeps `judge` separate:
 *  the decision is the part worth testing on its own, and a function that both
 *  decided and wrote would make "what would this do" unanswerable. */
export function judge(
  row: ImpersonationSessionRow | undefined,
  now = new Date(),
): ImpersonationVerdict {
  if (!row) return { kind: 'none' }
  if (row.endedAt) return { kind: 'ended', row }
  if (row.expiresAt.getTime() <= now.getTime()) return { kind: 'expired', row }
  return { kind: 'live', row }
}

/** Closes an impersonation. Returns false when there was nothing live to
 *  close, which makes ending one idempotent: the banner's button, the
 *  operator's console and the refresh path all race each other by design, and
 *  the loser must not see an error.
 *
 *  The `ended_at IS NULL` predicate is what makes that safe rather than
 *  merely tidy — the first writer wins and the second changes no row, so the
 *  recorded reason is the one that actually ended it. */
export async function end(
  tx: Tx,
  principal: Principal,
  id: string,
  reason: ImpersonationEndReason,
  now = new Date(),
): Promise<boolean> {
  const rows = await tx
    .update(impersonationSessions)
    .set({ endedAt: now, endedReason: reason, updatedBy: principal.userId })
    .where(and(eq(impersonationSessions.id, id), isNull(impersonationSessions.endedAt)))
    .returning({ id: impersonationSessions.id })
  return rows.length > 0
}

/** Marks every impersonation whose window has passed as `expired`.
 *
 *  Not a cleanup job and not required for correctness: `judge` already refuses
 *  a passed window and the access token's own `exp` is capped to it, so an
 *  unmarked row grants nothing. What this does is keep the *record* honest —
 *  a row that reads as open forever says the impersonation never ended, which
 *  is the opposite of what happened. Called on the operator's own list read,
 *  so the feed cannot show a stale "active" row. */
export async function sweepExpired(tx: Tx, principal: Principal, now = new Date()): Promise<number> {
  const rows = await tx
    .update(impersonationSessions)
    .set({ endedAt: now, endedReason: 'expired', updatedBy: principal.userId })
    .where(
      and(
        isNull(impersonationSessions.endedAt),
        lt(impersonationSessions.expiresAt, now),
        isNull(impersonationSessions.deletedAt),
      ),
    )
    .returning({ id: impersonationSessions.id })
  return rows.length
}

/** The operator's feed. Joined to `users` and `organizations` so a reviewer
 *  reads addresses and a tenant name rather than three ULIDs — the whole point
 *  of the record is that somebody can read it later.
 *
 *  Both joins are `leftJoin`: a deleted account or tenant must not make the
 *  impersonation of it disappear from the log. */
export async function list(
  tx: Tx,
  options: { limit: number; subjectUserId?: string; activeOnly?: boolean },
  now = new Date(),
): Promise<ImpersonationRow[]> {
  /* The subject's address is joined, because the subject is in the row's own
   * organization and a platform read sees it; the operator's is read from the
   * snapshot on the row, for the reason the column's note gives. */
  const subject = sql<string>`(select u.email from users u where u.id = ${impersonationSessions.subjectUserId} limit 1)`
  const rows = await tx
    .select({
      id: impersonationSessions.id,
      orgId: impersonationSessions.orgId,
      orgName: organizations.name,
      actorUserId: impersonationSessions.actorUserId,
      actorEmail: impersonationSessions.actorEmail,
      subjectUserId: impersonationSessions.subjectUserId,
      subjectEmail: subject,
      subjectRole: impersonationSessions.subjectRole,
      reason: impersonationSessions.reason,
      startedAt: impersonationSessions.startedAt,
      expiresAt: impersonationSessions.expiresAt,
      endedAt: impersonationSessions.endedAt,
      endedReason: impersonationSessions.endedReason,
    })
    .from(impersonationSessions)
    .leftJoin(organizations, eq(organizations.id, impersonationSessions.orgId))
    .where(
      and(
        isNull(impersonationSessions.deletedAt),
        options.subjectUserId
          ? eq(impersonationSessions.subjectUserId, options.subjectUserId)
          : undefined,
        options.activeOnly ? isNull(impersonationSessions.endedAt) : undefined,
      ),
    )
    .orderBy(desc(impersonationSessions.startedAt))
    .limit(options.limit)

  return rows.map((row) => ({
    id: row.id,
    orgId: row.orgId,
    orgName: row.orgName ?? '',
    actorUserId: row.actorUserId,
    actorEmail: row.actorEmail,
    subjectUserId: row.subjectUserId,
    subjectEmail: row.subjectEmail ?? '',
    subjectRole: row.subjectRole,
    reason: row.reason,
    startedAt: row.startedAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    endedAt: row.endedAt?.toISOString() ?? null,
    endedReason: (row.endedReason as ImpersonationEndReason | null) ?? null,
    /* Derived from both halves, so a window that ran out without anybody
     * ending it does not read as live. */
    active: row.endedAt === null && row.expiresAt.getTime() > now.getTime(),
  }))
}

/** Whether `userId` may be impersonated, and the facts needed to do it.
 *
 *  Every refusal is a deliberate one:
 *
 *  - **`not_found`** — no such account, or a soft-deleted one. Read under the
 *    operator's platform scope, which is the one scope that can see another
 *    tenant's users at all.
 *  - **`self`** — acting as oneself records nothing.
 *  - **`platform_operator`** — a platform role may not be impersonated.
 *    Otherwise the `impersonation` column of the matrix is escapable: act as
 *    another operator and the session holds authority the record never
 *    mentions, with a trail naming an operator who was themselves being
 *    driven.
 *  - **`inactive`** / **`expired`** — a session this account could not open
 *    for itself must not be openable on its behalf. Support seeing what a
 *    disabled user sees is not a thing; the disabled user sees a refusal.
 *  - **`organization_suspended`** — the same rule `assertOrganizationActive`
 *    applies to every other way in. A suspension that impersonation walked
 *    through would be no suspension.
 *  - **`already_active`** — one live impersonation per account. Two operators
 *    driving one identity at once makes the audit trail ambiguous at exactly
 *    the moment it matters.
 */
export async function resolveTarget(
  tx: Tx,
  operator: Principal,
  userId: string,
  now = new Date(),
): Promise<{ ok: true; target: ImpersonationTarget } | { ok: false; refusal: ImpersonationRefusal }> {
  const [row] = await tx
    .select()
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1)
  if (!row) return { ok: false, refusal: 'not_found' }
  if (row.id === operator.userId) return { ok: false, refusal: 'self' }

  /* The stored role is read with the same suspicion `toUser` applies: a value
   * the matrix does not name is a data defect, and the safe reading of a
   * defect is no access — here, that the account cannot be impersonated. */
  const parsed = roleOf(row.role)
  if (!parsed) return { ok: false, refusal: 'not_found' }
  if (isPlatformOperator(parsed)) return { ok: false, refusal: 'platform_operator' }
  if (row.status !== 'active') return { ok: false, refusal: 'inactive' }
  if (accountExpired(row.expiresAt, now)) return { ok: false, refusal: 'expired' }

  const [org] = await tx
    .select({ status: organizations.status, deletedAt: organizations.deletedAt })
    .from(organizations)
    .where(eq(organizations.id, row.orgId))
    .limit(1)
  if (!org || org.deletedAt || org.status !== 'active') {
    return { ok: false, refusal: 'organization_suspended' }
  }

  const [live] = await tx
    .select({ id: impersonationSessions.id })
    .from(impersonationSessions)
    .where(
      and(
        eq(impersonationSessions.subjectUserId, row.id),
        isNull(impersonationSessions.endedAt),
        isNull(impersonationSessions.deletedAt),
        /* `gt`, not a raw `sql` fragment: a bare `${now}` in template SQL is
         * handed to the driver as a JS Date it cannot bind, which is a 500
         * rather than a comparison. */
        gt(impersonationSessions.expiresAt, now),
      ),
    )
    .limit(1)
  if (live) return { ok: false, refusal: 'already_active' }

  return {
    ok: true,
    target: {
      userId: row.id,
      orgId: row.orgId,
      branchId: row.branchId,
      role: parsed,
      email: row.email,
      name: row.name,
    },
  }
}

export function newImpersonationId(): string {
  return ulid()
}

function roleOf(value: string): RoleId | null {
  const parsed = roleId.safeParse(value)
  return parsed.success ? parsed.data : null
}
