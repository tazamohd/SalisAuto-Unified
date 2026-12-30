/** The signed-in user's own account record and interface preferences — the
 *  client half of `server/src/routes/user-preferences.ts` (F-226 User
 *  Settings).
 *
 *  One read for the whole account section the screen shows: name and email
 *  from the `users` row (the account record, not the token's copy of it), and
 *  the language/theme the account chose on this or any other device
 *  (`user_prefs`, drizzle/0168, narrowed to `user_id = app_user()` by RLS).
 *  The update carries the language and theme and nothing else — the display
 *  name keeps exactly one writer, `PATCH /auth/me`, reached through the
 *  profile screen.
 *
 *  Null language/theme is "not stated on the server": the client keeps its
 *  local resolution, which is also what an anonymous or offline session sees.
 *  The wire shapes are transcribed from
 *  `packages/contract/src/entities/user-preferences.ts`.
 */
import { API_URL } from './active'
import { request } from './http'

export type UserLanguage = 'ar' | 'en'
export type UserTheme = 'light' | 'dark'

export interface UserPreferencesView {
  name: string
  email: string | null
  language: UserLanguage | null
  theme: UserTheme | null
}

export interface UserPreferencesPatch {
  language?: UserLanguage
  theme?: UserTheme
}

export interface UserPreferencesApi {
  read(): Promise<UserPreferencesView>
  update(patch: UserPreferencesPatch): Promise<UserPreferencesView>
}

export function createUserPreferencesApi(baseUrl: string): UserPreferencesApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async read() {
      return request<UserPreferencesView>(`${root}/user-preferences`)
    },
    async update(patch) {
      return request<UserPreferencesView>(`${root}/user-preferences`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      })
    },
  }
}

export const userPreferencesApi: UserPreferencesApi | null = API_URL ? /* @__PURE__ */ createUserPreferencesApi(API_URL) : null
