/** The signed-in user's own interface preferences (F-226 User Settings).
 *
 *    GET   /user-preferences   dashboard:v — any staff role
 *    PATCH /user-preferences   dashboard:v
 *
 *  `GET` answers the whole account section the screen shows: the display name
 *  and email from the caller's own `users` row — the account record, not the
 *  token's copy of it — plus the language and theme the account chose on this
 *  or any other device (`user_prefs`, drizzle/0168). `PATCH` writes the
 *  language and theme and nothing else. The name stays on `PATCH /auth/me`
 *  (`users.name`), so "who owns the display name" keeps exactly one answer;
 *  this route reads it, and reading it twice is a screen's convenience, not a
 *  second owner.
 *
 *  Gated on `dashboard` rather than ungated like `/auth/me`, because every
 *  role that opens the staff app holds `dashboard:v` (rbac.ts) and the screen
 *  these routes serve is module `dashboard` in the registry. A customer- or
 *  supplier-role login is refused here — their portals never call it, and
 *  their own language rides `portal_contact_prefs` (0032) instead.
 *
 *  Narrowing is the database's, twice over: `p_tenant` fences the tenant, and
 *  `r_owner` (0168) is an unconditional `user_id = app_user()` — a manager
 *  with scope `all` reaches exactly their own row, the same row an advisor
 *  reaches. The reads below carry no `WHERE user_id = …` on purpose, the same
 *  way `portal.ts`'s `readPrefs` does not: which row is "mine" is the policy's
 *  answer, and the tests prove that with a bare select and a second login.
 */
import { and, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { userPreferencesUpdate, type UserPreferencesView } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { userPrefs, users } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, forbidden, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

const MODULE = 'dashboard'

/** The language/theme row the caller reaches. No `user_id` predicate: under
 *  `r_owner` the only rows visible are the caller's own, and more than one
 *  would mean the policy is not narrowing — refuse rather than pick. */
async function ownPrefs(tx: Tx): Promise<typeof userPrefs.$inferSelect | null> {
  const found = await tx
    .select()
    .from(userPrefs)
    .where(isNull(userPrefs.deletedAt))
    .limit(2)
  if (found.length > 1) throw forbidden('Preference rows do not resolve to a single owner.')
  return found[0] ?? null
}

function presentView(name: string, email: string, prefs: typeof userPrefs.$inferSelect | null): UserPreferencesView {
  return {
    name,
    email,
    language: (prefs?.language ?? null) as UserPreferencesView['language'],
    theme: (prefs?.theme ?? null) as UserPreferencesView['theme'],
  }
}

/** The account row the caller is. RLS does not need help here — `users` is a
 *  tenant table and the caller sees their own row — but the predicate keeps a
 *  stale token from naming a row it does not carry. */
async function ownAccount(tx: Tx, principal: Principal) {
  const [row] = await tx
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(and(eq(users.id, principal.userId), isNull(users.deletedAt)))
    .limit(1)
  return row ?? null
}

export function registerUserPreferencesRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/user-preferences', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx): Promise<UserPreferencesView> => {
      const account = await ownAccount(tx, principal)
      /* The token verified but the row is gone — deleted while a token was
       * still live, the same case `GET /auth/me` answers with `user: null`. A
       * settings screen has nothing to render without an account, and 404 is
       * the honest shape of that. */
      if (!account) throw notFound('User')
      return presentView(account.name, account.email, await ownPrefs(tx))
    })
  })

  app.patch('/user-preferences', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const parsed = userPreferencesUpdate.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid preferences update.', issue?.path.map(String).join('.') || undefined)
    }
    const input = parsed.data

    return withTenant(deps.db, principal, async (tx): Promise<UserPreferencesView> => {
      const account = await ownAccount(tx, principal)
      if (!account) throw notFound('User')
      const before = await ownPrefs(tx)

      /* Only the keys the body carried: an omitted field is left alone. The
       * contract's `.strict()` refuses anything else by name. */
      const changes: Record<string, unknown> = {}
      if (input.language !== undefined) changes.language = input.language
      if (input.theme !== undefined) changes.theme = input.theme

      let after: typeof userPrefs.$inferSelect | undefined
      if (before) {
        ;[after] = await tx
          .update(userPrefs)
          .set({ ...changes, updatedBy: principal.userId, updatedAt: new Date() })
          .where(and(eq(userPrefs.id, before.id), eq(userPrefs.version, before.version)))
          .returning()
        if (!after) throw conflict('Your preferences changed since they were loaded.')
      } else {
        ;[after] = await tx
          .insert(userPrefs)
          .values({
            id: ulid(),
            orgId: principal.orgId,
            branchId: principal.branchId,
            userId: principal.userId,
            ...changes,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          } as never)
          .returning()
        if (!after) throw conflict('Your preferences could not be saved.')
      }

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'user_prefs',
        entityId: after.id,
        before: before ? { language: before.language, theme: before.theme } : null,
        after: { language: after.language, theme: after.theme },
        ...metaOf(request),
      })
      return presentView(account.name, account.email, after)
    })
  })
}
