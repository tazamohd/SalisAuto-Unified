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
 *  `r_self` (0168) is an unconditional `user_id = app_user()` — a manager
 *  with scope `all` reaches exactly their own row, the same row an advisor
 *  reaches. The reads below carry no `WHERE user_id = …` on purpose, the same
 *  way `modules/portal/portal.service.ts`'s `readPrefs` does not: which row is "mine" is the policy's
 *  answer, and the tests prove that with a bare select and a second login.
 *
 *  The rules live in `modules/user-preferences/user-preferences.service.ts`,
 *  the queries in its repository.
 */
import type { FastifyInstance } from 'fastify'
import { userPreferencesUpdate, type UserPreferencesView } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as userPreferences from '../modules/user-preferences/user-preferences.service'
import type { UserPrefsRow } from '../modules/user-preferences/user-preferences.service'

const MODULE = 'dashboard'

function presentView(name: string, email: string, prefs: UserPrefsRow | null): UserPreferencesView {
  return {
    name,
    email,
    language: (prefs?.language ?? null) as UserPreferencesView['language'],
    theme: (prefs?.theme ?? null) as UserPreferencesView['theme'],
  }
}

export function registerUserPreferencesRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/user-preferences', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx): Promise<UserPreferencesView> => {
      const { account, prefs } = await userPreferences.readOwnPreferences(tx, principal)
      return presentView(account.name, account.email, prefs)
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
      const { account, prefs } = await userPreferences.updateOwnPreferences(tx, principal, input, metaOf(request))
      return presentView(account.name, account.email, prefs)
    })
  })
}
