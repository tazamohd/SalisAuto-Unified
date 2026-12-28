/** The signed-in user's own interface preferences (F-226 User Settings):
 *  reading the caller's account and language/theme row, and writing the
 *  language and theme with their audit row.
 *
 *  Queries live in `user-preferences.repository.ts`. The `dashboard:v` grant
 *  is checked by the route, which also validates the body before any
 *  transaction opens and presents the result. Why the name stays on
 *  `PATCH /auth/me` and how `r_self` narrows the rows is written at the top
 *  of `routes/user-preferences.ts`.
 */
import { ulid } from 'ulid'
import type { z } from 'zod'
import type { userPreferencesUpdate } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, forbidden, notFound } from '../../http/errors'
import * as repo from './user-preferences.repository'
import type { UserPrefsRow } from './user-preferences.repository'

export type { UserPrefsRow } from './user-preferences.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

export interface OwnPreferences {
  account: { id: string; name: string; email: string }
  prefs: UserPrefsRow | null
}

/** The language/theme row the caller reaches. No `user_id` predicate: under
 *  `r_self` the only rows visible are the caller's own, and more than one
 *  would mean the policy is not narrowing — refuse rather than pick. */
async function ownPrefs(tx: Tx): Promise<UserPrefsRow | null> {
  const found = await repo.listVisiblePrefs(tx, 2)
  if (found.length > 1) throw forbidden({
    en: 'Preference rows do not resolve to a single owner.',
    ar: 'تعذّر تحديد صاحب هذه التفضيلات.',
  })
  return found[0] ?? null
}

/** The account row the caller is. RLS does not need help here — `users` is a
 *  tenant table and the caller sees their own row — but the predicate keeps a
 *  stale token from naming a row it does not carry. */
async function ownAccount(tx: Tx, principal: Principal) {
  return (await repo.findAccount(tx, principal.userId)) ?? null
}

export async function readOwnPreferences(tx: Tx, principal: Principal): Promise<OwnPreferences> {
  const account = await ownAccount(tx, principal)
  /* The token verified but the row is gone — deleted while a token was
   * still live, the same case `GET /auth/me` answers with `user: null`. A
   * settings screen has nothing to render without an account, and 404 is
   * the honest shape of that. */
  if (!account) throw notFound('User')
  return { account, prefs: await ownPrefs(tx) }
}

export async function updateOwnPreferences(
  tx: Tx,
  principal: Principal,
  input: z.infer<typeof userPreferencesUpdate>,
  meta: AuditMeta = {},
): Promise<OwnPreferences> {
  const account = await ownAccount(tx, principal)
  if (!account) throw notFound('User')
  const before = await ownPrefs(tx)

  /* Only the keys the body carried: an omitted field is left alone. The
   * contract's `.strict()` refuses anything else by name. */
  const changes: Record<string, unknown> = {}
  if (input.language !== undefined) changes.language = input.language
  if (input.theme !== undefined) changes.theme = input.theme

  let after: UserPrefsRow | undefined
  if (before) {
    after = await repo.updatePrefs(tx, before.id, before.version, {
      ...changes,
      updatedBy: principal.userId,
      updatedAt: new Date(),
    })
    if (!after) throw conflict('Your preferences changed since they were loaded.')
  } else {
    after = await repo.insertPrefs(tx, {
      id: ulid(),
      orgId: principal.orgId,
      branchId: principal.branchId,
      userId: principal.userId,
      ...changes,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    } as never)
    if (!after) throw conflict('Your preferences could not be saved.')
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'user_prefs',
    entityId: after.id,
    before: before ? { language: before.language, theme: before.theme } : null,
    after: { language: after.language, theme: after.theme },
    ...meta,
  })
  return { account, prefs: after }
}
