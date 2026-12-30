/** Token issuing. Verification of the *access* token lives in
 *  `src/security/principal.ts`, which is what every request runs through; this
 *  module is the other half — it signs.
 *
 *  Two tokens, deliberately different in kind:
 *
 *  - The **access token** is a 15-minute JWT carrying
 *    `{sub, role, org_id, branch_id, scope}` exactly as `API_ENDPOINTS.md`
 *    §Auth specifies. It is a bearer credential and it is not revocable, which
 *    is why it is short.
 *  - The **refresh token** is a 30-day JWT that names a *session row*. The JWT
 *    only identifies the session and proves we issued it; the session row in
 *    the database decides whether it is still valid. That is what makes
 *    revocation and reuse detection possible at all — a self-contained
 *    refresh token cannot be taken back.
 *
 *  The refresh token carries a secret whose SHA-256 is stored on the session
 *  row. The database never holds a usable token, only a digest of one, so a
 *  leaked table dump cannot be replayed.
 *
 *  A session's *first* secret is random. A *rotated* session's secret is
 *  derived: `HMAC-SHA256(JWT_SECRET, "refresh-successor\0" + successorId +
 *  "\0" + presentedSecret)`. That is what lets the refresh-reuse grace window
 *  (DEF-003, `sessions.ts`) hand back the byte-identical successor token to a
 *  client that lost the first response, without the successor token — even
 *  encrypted — ever being stored: re-deriving it needs both the presented
 *  predecessor token *and* the server key. The database still holds digests
 *  only. The derived secret is as unpredictable as the random one to anyone
 *  without the key, and it is bound to the successor's id so two successors
 *  can never share a secret.
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { SignJWT, jwtVerify } from 'jose'
import { scopeOf, type RoleId } from '@salis/contract'

/** The refresh token is issued for a different audience than the API, so a
 *  refresh token presented as `Authorization: Bearer` fails verification
 *  instead of being accepted as an access token that never expires. */
export const REFRESH_AUDIENCE_SUFFIX = '-refresh'
export const MFA_AUDIENCE_SUFFIX = '-mfa'
export const MFA_TICKET_TTL_SECONDS = 300
export const ORG_CHOICE_AUDIENCE_SUFFIX = '-org-choice'
export const ORG_CHOICE_TICKET_TTL_SECONDS = 300

/** "This phone's code was right, and it is still owed an organization."
 *  `auth/phone-accounts.ts` says how `attempts` makes it good only once. */
export interface OrgChoiceTicket {
  challengeId: string
  phone: string
  attempts: number
}

export interface AccessTokenInput {
  userId: string
  role: RoleId
  orgId: string
  branchId: string | null
  /** The `customers` row a portal login is. Read back from `users` on every
   *  issue and refresh, so revoking the link takes effect within an access
   *  token's lifetime rather than a refresh token's. */
  customerId?: string | null
  name?: string
  /** OC-07. Present only when a platform operator is acting as this user.
   *
   *  The token is signed for the **subject** — same `sub`, same `role`, same
   *  derived scope — and these claims ride beside it: `act` names the
   *  operator, `imp` the `impersonation_sessions` row, `imp_exp` the deadline.
   *  Nothing here widens anything; `security/principal.ts` reads it for the
   *  audit trail and for the blocked-action guard.
   *
   *  The token's own `exp` is capped to `endsAt` when it is earlier than the
   *  ordinary access-token lifetime, so an impersonation's last token dies
   *  with the window rather than up to 15 minutes after it. */
  impersonation?: {
    id: string
    actorUserId: string
    actorOrgId: string
    actorRole: RoleId
    endsAt: Date
  }
  /** The account must replace its password before it may do anything else
   *  (OC-05/T13). A claim rather than a per-request database read: the
   *  authentication hook already resolves three things per request, and this
   *  one is settled the moment the token is issued. Read back from `users` on
   *  every issue and refresh, so clearing the flag takes effect within an
   *  access token's fifteen minutes, and an administrator setting it revokes
   *  the account's sessions so the next token carries it. Omitted when false,
   *  so the overwhelmingly common token is byte-for-byte what it was. */
  mustChangePassword?: boolean
}

export interface TokenSigner {
  signAccessToken(input: AccessTokenInput): Promise<string>
  /** Signs a refresh token. `opts.secret` and `opts.issuedAtSeconds` make the
   *  output deterministic: the same inputs give the byte-identical JWT, which
   *  is how an idempotent rotation re-issues a successor it did not store. */
  signRefreshToken(
    input: RefreshTokenInput,
    opts?: { secret?: string; issuedAtSeconds?: number },
  ): Promise<{ token: string; secretHash: string; expiresAt: Date }>
  /** The secret a rotation gives the session that succeeds the one whose
   *  secret was `presentedSecret`. Needs the server key; see the header. */
  deriveSuccessorSecret(presentedSecret: string, successorSessionId: string): string
  verifyRefreshToken(token: string): Promise<RefreshClaims>
  /** A five-minute ticket saying "this user proved their password and owes a
   *  second factor". Its own audience, so it is neither an access nor a
   *  refresh token and cannot be used as one. */
  signMfaTicket(input: { userId: string; orgId: string; rememberMe?: boolean }): Promise<string>
  verifyMfaTicket(
    token: string,
  ): Promise<{ userId: string; orgId: string; ticketId: string; rememberMe: boolean } | null>
  /** A five-minute ticket for choosing an organization after a phone code.
   *  Its own audience, like the second factor's. */
  signOrgChoiceTicket(input: OrgChoiceTicket): Promise<string>
  verifyOrgChoiceTicket(token: string): Promise<OrgChoiceTicket | null>
  accessTokenTtlSeconds: number
  refreshTokenTtlSeconds: number
  /** Lifetime of a "Remember me" refresh token; strictly longer than
   *  `refreshTokenTtlSeconds`. */
  rememberMeTokenTtlSeconds: number
}

export interface RefreshTokenInput {
  sessionId: string
  familyId: string
  userId: string
  orgId: string
  branchId: string | null
  /** "Remember me": use `rememberMeTokenTtlSeconds` and stamp the intent on
   *  the signed token so every rotation of this family keeps it. Omitted for
   *  an ordinary session, whose token is byte-for-byte what it was. */
  rememberMe?: boolean
}

export interface RefreshClaims {
  sessionId: string
  familyId: string
  userId: string
  orgId: string
  branchId: string | null
  /** True when the session was opened with "Remember me". Re-derived from
   *  the signed `rmb` claim on every refresh; absent means the default
   *  lifetime. */
  rememberMe: boolean
  /** The random secret whose digest the session row stores. */
  secret: string
}

export class InvalidRefreshToken extends Error {
  constructor(message = 'That refresh token is not valid.') {
    super(message)
    this.name = 'InvalidRefreshToken'
  }
}

export function hashSecret(secret: string): string {
  return createHash('sha256').update(secret).digest('hex')
}

/** Constant-time comparison, so a token digest cannot be recovered a byte at a
 *  time from response timing. */
export function digestsMatch(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8')
  const right = Buffer.from(b, 'utf8')
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

export function createTokenSigner(config: {
  secret: string
  issuer: string
  audience: string
  accessTokenTtlSeconds: number
  refreshTokenTtlSeconds: number
  rememberMeTokenTtlSeconds: number
}): TokenSigner {
  if (!config.secret) {
    throw new Error('JWT_SECRET is not set: the API cannot issue access tokens')
  }
  const key = new TextEncoder().encode(config.secret)
  const refreshAudience = `${config.audience}${REFRESH_AUDIENCE_SUFFIX}`
  const mfaAudience = `${config.audience}${MFA_AUDIENCE_SUFFIX}`
  const orgChoiceAudience = `${config.audience}${ORG_CHOICE_AUDIENCE_SUFFIX}`

  return {
    accessTokenTtlSeconds: config.accessTokenTtlSeconds,
    refreshTokenTtlSeconds: config.refreshTokenTtlSeconds,
    rememberMeTokenTtlSeconds: config.rememberMeTokenTtlSeconds,

    async signAccessToken(input) {
      const impersonation = input.impersonation
      /* Whole seconds, like every other `exp` this module writes. Rounded
       * *down*, so the cap can never land a second past the window. */
      const impersonationEndsAt = impersonation
        ? Math.floor(impersonation.endsAt.getTime() / 1000)
        : undefined
      const issuedAt = Math.floor(Date.now() / 1000)
      const ordinaryExpiry = issuedAt + config.accessTokenTtlSeconds
      const expiry =
        impersonationEndsAt === undefined
          ? ordinaryExpiry
          : Math.min(ordinaryExpiry, impersonationEndsAt)
      return new SignJWT({
        role: input.role,
        org_id: input.orgId,
        branch_id: input.branchId,
        /* Included because the contract specifies it. The API does **not**
         * trust it: `principalFromClaims` derives scope from the role, so a
         * tampered claim cannot widen what its holder sees. */
        scope: scopeOf(input.role),
        /* Unlike `scope`, this one is trusted — see `principalFromClaims`. It
         * only ever narrows, and it is omitted entirely for staff, so a token
         * that carries no link cannot be told from one whose link is null. */
        ...(input.customerId ? { customer_id: input.customerId } : {}),
        ...(input.name ? { name: input.name } : {}),
        /* OC-07. `act` after RFC 8693's actor claim: who is really acting,
         * beside the `sub` the act is attributed to. */
        ...(impersonation
          ? {
              act: {
                sub: impersonation.actorUserId,
                org_id: impersonation.actorOrgId,
                role: impersonation.actorRole,
              },
              imp: impersonation.id,
              imp_exp: impersonationEndsAt,
            }
          : {}),
        /* Trusted for the same reason `customer_id` is: it only ever *narrows*
         * what the holder may do — to one endpoint — so a tampered claim trades
         * a working session for a useless one. Dropping it would not widen
         * anything either, because the flag is re-read from `users` on every
         * refresh and the sessions that predate it are revoked. */
        ...(input.mustChangePassword ? { must_change_password: true } : {}),
      })
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setSubject(input.userId)
        .setIssuer(config.issuer)
        .setAudience(config.audience)
        .setIssuedAt(issuedAt)
        .setExpirationTime(expiry)
        .sign(key)
    },

    deriveSuccessorSecret(presentedSecret, successorSessionId) {
      return createHmac('sha256', key)
        .update(`refresh-successor\0${successorSessionId}\0${presentedSecret}`)
        .digest('base64url')
    },

    async signRefreshToken(input, opts) {
      const secret = opts?.secret ?? randomBytes(32).toString('base64url')
      /* Whole seconds, and `exp` computed from `iat` rather than from a second
       * clock read, so `(secret, iat)` fully determines the token. The claim
       * insertion order below is fixed for the same reason: HS256 over the
       * same bytes is the same signature. */
      const iat = opts?.issuedAtSeconds ?? Math.floor(Date.now() / 1000)
      /* The remembered lifetime is chosen here, from the signed intent, so no
       * caller can invent a third lifetime and a token's `exp` always agrees
       * with the claim its successor will be rebuilt from. */
      const ttlSeconds = input.rememberMe ? config.rememberMeTokenTtlSeconds : config.refreshTokenTtlSeconds
      const exp = iat + ttlSeconds
      const token = await new SignJWT({
        sid: input.sessionId,
        fid: input.familyId,
        org_id: input.orgId,
        branch_id: input.branchId,
        /* Omitted for an ordinary session, so those tokens are unchanged. */
        ...(input.rememberMe ? { rmb: true } : {}),
        secret,
      })
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setSubject(input.userId)
        .setIssuer(config.issuer)
        .setAudience(refreshAudience)
        .setIssuedAt(iat)
        .setExpirationTime(exp)
        .sign(key)
      return { token, secretHash: hashSecret(secret), expiresAt: new Date(exp * 1000) }
    },

    async signMfaTicket(input) {
      return new SignJWT({ org_id: input.orgId, ...(input.rememberMe ? { rmb: true } : {}) })
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setSubject(input.userId)
        .setJti(randomBytes(16).toString('base64url'))
        .setIssuer(config.issuer)
        .setAudience(mfaAudience)
        .setIssuedAt()
        .setExpirationTime(`${MFA_TICKET_TTL_SECONDS}s`)
        .sign(key)
    },

    async verifyMfaTicket(token) {
      try {
        const { payload } = await jwtVerify(token, key, { issuer: config.issuer, audience: mfaAudience })
        if (typeof payload.sub !== 'string' || typeof payload.org_id !== 'string' || typeof payload.jti !== 'string') {
          return null
        }
        return { userId: payload.sub, orgId: payload.org_id, ticketId: payload.jti, rememberMe: payload.rmb === true }
      } catch {
        return null
      }
    },

    async signOrgChoiceTicket(input) {
      return new SignJWT({ att: input.attempts })
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setSubject(input.phone)
        .setJti(input.challengeId)
        .setIssuer(config.issuer)
        .setAudience(orgChoiceAudience)
        .setIssuedAt()
        .setExpirationTime(`${ORG_CHOICE_TICKET_TTL_SECONDS}s`)
        .sign(key)
    },

    async verifyOrgChoiceTicket(token) {
      try {
        const { payload } = await jwtVerify(token, key, { issuer: config.issuer, audience: orgChoiceAudience })
        if (typeof payload.sub !== 'string' || typeof payload.jti !== 'string' || typeof payload.att !== 'number') {
          return null
        }
        return { challengeId: payload.jti, phone: payload.sub, attempts: payload.att }
      } catch {
        return null
      }
    },

    async verifyRefreshToken(token) {
      let payload: Record<string, unknown>
      try {
        const result = await jwtVerify(token, key, {
          issuer: config.issuer,
          audience: refreshAudience,
        })
        payload = result.payload as Record<string, unknown>
      } catch {
        throw new InvalidRefreshToken('That refresh token is expired or invalid.')
      }
      const sessionId = payload.sid
      const familyId = payload.fid
      const userId = payload.sub
      const orgId = payload.org_id
      const secret = payload.secret
      if (
        typeof sessionId !== 'string' ||
        typeof familyId !== 'string' ||
        typeof userId !== 'string' ||
        typeof orgId !== 'string' ||
        typeof secret !== 'string'
      ) {
        throw new InvalidRefreshToken('That refresh token is missing required claims.')
      }
      const branchId = payload.branch_id
      return {
        sessionId,
        familyId,
        userId,
        orgId,
        branchId: typeof branchId === 'string' ? branchId : null,
        rememberMe: payload.rmb === true,
        secret,
      }
    },
  }
}
