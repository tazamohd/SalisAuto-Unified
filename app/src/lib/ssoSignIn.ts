import { API_URL } from '@/data/repository/active'
import { request } from '@/data/repository/http'
import { RepositoryError } from '@/data/repository/types'

/** The first half of enterprise single sign-on: `POST /auth/sso/start`.
 *
 *  The server checks `redirectUri` against its own `SSO_REDIRECT_URIS`
 *  allow-list, finds the organization's identity provider, stores the state,
 *  nonce and PKCE verifier, and answers with the provider's authorization URL.
 *  The second half is `completeSso` in the session provider. */

export interface SsoStart {
  redirectUrl: string
  state: string
}

/** Where the identity provider sends the browser back: the SSO Login screen,
 *  which is its own callback. The deployment registers exactly this URL. */
export function ssoRedirectUri(): string {
  return `${window.location.origin}/ssologin`
}

export async function startSso(orgSlug: string, redirectUri: string): Promise<SsoStart> {
  const started = await request<SsoStart>(`${API_URL.replace(/\/$/, '')}/auth/sso/start`, {
    method: 'POST',
    body: JSON.stringify({ orgSlug, redirectUri }),
    /* Nobody is signed in yet, and a token left over from another session in
     * this browser has no business on a sign-in request. */
    anonymous: true,
  })
  /* Only ever leave for an http(s) address. The server builds this from the
   * provider's discovery document; a `javascript:` or other scheme here would
   * be a server bug, and following it is not this screen's call. */
  let parsed: URL
  try {
    parsed = new URL(started?.redirectUrl ?? '')
  } catch {
    throw new RepositoryError('internal', 'The server answered with no usable sign-in address.')
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new RepositoryError('internal', 'The server answered with no usable sign-in address.')
  }
  return started
}
