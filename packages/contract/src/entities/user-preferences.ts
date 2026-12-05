/** Per-user interface preferences — the language and theme the signed-in
 *  user chose, stored server-side so they follow the account across devices
 *  (F-226 User Settings).
 *
 *  The session's own name and email come from `GET /auth/me`; this view carries
 *  them so the settings screen has one read for the whole account section
 *  rather than joining two endpoints. The route writes **none** of them — the
 *  name is `PATCH /auth/me` — so this stays a second reader of one fact, never
 *  a second owner.
 *
 *  `language` and `theme` are null until the user first saves a choice. Null
 *  means "not stated on the server": the client keeps whatever it resolved
 *  locally (stored preference, else the app default), which is also what an
 *  anonymous or offline session sees — the server value is a refinement of the
 *  local one, never a requirement for the app to render.
 *
 *  There is no "system" theme. The app's theme is light or dark
 *  (`PreferencesProvider`); a third value here would be a setting nothing
 *  applies.
 */
import { z } from 'zod'
import { portalLanguage } from './portal'

export const userTheme = z.enum(['light', 'dark'])
export type UserTheme = z.infer<typeof userTheme>

/** `GET /user-preferences` — the caller's own account record and preferences,
 *  read under RLS (`user_prefs` narrows to `user_id = app_user()`), so a user
 *  can neither read nor write a colleague's row. */
export const userPreferencesView = z.object({
  name: z.string(),
  email: z.string().nullable(),
  language: portalLanguage.nullable(),
  theme: userTheme.nullable(),
})
export type UserPreferencesView = z.infer<typeof userPreferencesView>

/** `PATCH /user-preferences` — the choices this route owns. Name is
 *  deliberately absent: it belongs to `PATCH /auth/me`, and a second writer
 *  would make "who owns the display name" ambiguous. */
export const userPreferencesUpdate = z
  .object({
    language: portalLanguage.optional(),
    theme: userTheme.optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'nothing to change')
export type UserPreferencesUpdate = z.infer<typeof userPreferencesUpdate>
