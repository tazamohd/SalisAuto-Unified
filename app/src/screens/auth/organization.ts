import { authFetch } from '@/providers/auth-fetch'
import { getAccessToken, isLive } from '@/data/repository'

/** The one organization the signed-in account belongs to, as `GET /auth/me`
 *  answers it (`organization`). An account belongs to exactly one
 *  organization — `users.org_id`, bound into the session — so this is the
 *  account's whole membership, not the first of a list. The Arabic name is
 *  null when the organization has not recorded one. */
export interface MyOrganization {
  id: string
  name: string
  nameAr: string | null
}

/** Reads the signed-in account's organization from the server.
 *
 *  Null, not an error, when there is no session to ask for: a fixture build
 *  has no server, and a signed-out reader has no token. A server that refuses
 *  the read throws, so the screen can offer to try again rather than show a
 *  blank card. */
export async function fetchMyOrganization(): Promise<MyOrganization | null> {
  if (!isLive) return null
  const token = getAccessToken()
  if (!token) return null
  const result = await authFetch('/me', { token })
  if (!result.ok) {
    throw new Error(result.status === 401 ? 'Your session has ended. Sign in again.' : 'The server could not be reached. Nothing was loaded.')
  }
  const body = result.body as { organization?: MyOrganization | null } | null
  return body?.organization ?? null
}
