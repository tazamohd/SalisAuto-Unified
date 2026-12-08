/** The shapes the session provider reads out of the server's answers.
 *
 *  Types only, and their own file for the 1,000-line budget
 *  `check-ux-ratchet` holds every source file to — the same reason
 *  `auth-fetch.ts` and `sign-in.ts` are separate files. Nothing here
 *  reaches for the network or for React.
 */
import type { RoleId } from '@/data/types'

export interface SessionUser {
  id: string
  email: string
  name: string
  /** The role in force: the acting role when the account is acting as one. */
  role: RoleId
  /** The role the account itself holds. Equal to `role` for every account that
   *  has never switched. */
  baseRole?: RoleId
  orgId: string
  branchId: string | null
  /** The account must choose a new password before it may do anything else
   *  (OC-05/T13). Read from the server on every sign-in, refresh and
   *  `GET /auth/me`, so it is never stale by more than an access token. */
  mustChangePassword?: boolean
}

/** What an impersonated session is told about itself — the server's
 *  `impersonation` key on `GET /auth/me` (OC-07).
 *
 *  Null for every ordinary session, which is the shape the banner reads as
 *  "render nothing". It names the operator on purpose: a person whose account
 *  is being driven by platform support is entitled to know who is driving it,
 *  and this is where they find out. */
export interface SessionImpersonation {
  id: string
  actorEmail: string
  actorName: string
  reason: string
  /** ISO-8601. The banner counts down to it, so the window closing is visible
   *  rather than something the session discovers by being refused. */
  expiresAt: string
}

export interface SessionDevice {
  id: string
  current: boolean
  userAgent: string | null
  ip: string | null
  createdAt: string
  expiresAt: string
  lastRotatedAt: string
}

/** The token pair every sign-in route answers with: the body of a 200 from
 *  `POST /auth/login`, `POST /auth/refresh`, `POST /auth/2fa/verify` and
 *  `POST /auth/biometric/verify`. The provider adopts one of these, and
 *  nothing else starts a session. */
export interface TokenResponse {
  accessToken: string
  /** Absent under the server's cookie transport: the token is then an httpOnly
   *  cookie this code never sees. */
  refreshToken?: string
  expiresIn: number
  user: SessionUser
}

/** Applies a token pair: stores it, arms the renewal and re-reads
 *  `GET /auth/me`. Every sign-in path ends here, which is why the passkey
 *  path ends here too. */
export type AdoptSession = (tokens: TokenResponse) => void
