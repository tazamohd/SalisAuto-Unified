/** Authentication configuration.
 *
 *  Kept beside the module it configures rather than folded into `src/env.ts`,
 *  which belongs to another agent. Same rules apply: **no secret has a default
 *  literal**. Argon2 parameters and token lifetimes do have defaults, because a
 *  cost parameter is not a secret and a deployment that forgets one should get
 *  the OWASP figure rather than a weaker guess.
 *
 *  Every key here is documented in `server/.env.example` with no value beside
 *  it.
 */
import { z } from 'zod'

const schema = z.object({
  /** OWASP Password Storage Cheat Sheet, argon2id: m=19 MiB, t=2, p=1. */
  ARGON2_MEMORY_KIB: z.coerce.number().int().min(8192).max(1_048_576).default(19_456),
  ARGON2_TIME_COST: z.coerce.number().int().min(2).max(10).default(2),
  ARGON2_PARALLELISM: z.coerce.number().int().min(1).max(16).default(1),

  /** Minutes. `API_ENDPOINTS.md` §Auth: the access token is short-lived and the
   *  refresh token carries the session. */
  ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().min(1).max(120).default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  /** Days a "Remember me" session lasts from its latest rotation. Must be
   *  strictly longer than `REFRESH_TOKEN_TTL_DAYS`; `loadAuthConfig` refuses
   *  a deployment where it is not, so ticking the box can only lengthen a
   *  session and never shorten or match it. */
  REMEMBER_ME_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(90),

  /** Seconds between OTP sends to one destination (`handoff/README.md` §6b). */
  OTP_RESEND_SECONDS: z.coerce.number().int().min(30).max(600).default(60),
  OTP_TTL_MINUTES: z.coerce.number().int().min(1).max(60).default(10),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().min(3).max(10).default(5),
  /** `unconfigured` (default) refuses to pretend a code was delivered.
   *  `log` writes it to the server log — a development transport, and it says
   *  so on every send. `memory` exists for the test suite. `live` delivers
   *  phone codes through the messaging provider (Unifonic SMS/WhatsApp) and
   *  email codes, reset and invite links through SMTP — each channel only when
   *  its own provider is configured, refusing with 503 otherwise. */
  OTP_TRANSPORT: z.enum(['unconfigured', 'log', 'memory', 'live']).default('unconfigured'),

  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(30),

  /** Days a staff invite link stays live before it must be reissued. Longer
   *  than a password reset on purpose — an invite is often handed to someone
   *  who has not started yet. */
  INVITE_TTL_MINUTES: z.coerce.number().int().min(60).max(43_200).default(10_080),

  /** Per-route budgets for the unauthenticated endpoints. The global limiter
   *  keys on `orgId:ip`, and before sign-in there is no `orgId` — every
   *  anonymous caller in the world would otherwise share one bucket. */
  AUTH_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(100_000).default(20),
  LOGIN_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(100_000).default(10),

  /** Failed sign-ins against one account (the normalised email, whatever the
   *  source IP) before it is locked out, and for how long. Shared by every API
   *  instance through the `login_throttle` table — see `LoginThrottle` in
   *  `service.ts`. */
  LOGIN_MAX_ATTEMPTS: z.coerce.number().int().min(3).max(50).default(8),
  LOGIN_LOCKOUT_SECONDS: z.coerce.number().int().min(30).max(3600).default(300),
  /** Failed sign-ins from one source IP, across every email, before that IP is
   *  locked out for `LOGIN_LOCKOUT_SECONDS`. A separate budget from the
   *  account one and deliberately larger: a whole workshop behind one NAT'd
   *  address shares it. */
  LOGIN_IP_MAX_ATTEMPTS: z.coerce.number().int().min(3).max(100_000).default(40),

  /** Seconds after a rotation during which the *immediately previous* refresh
   *  token, presented again, returns the same successor pair instead of
   *  revoking the family (DEF-003: two page loads racing on one token, or a
   *  response lost to a reload). 0 restores strict one-use behaviour. */
  REFRESH_REUSE_GRACE_SECONDS: z.coerce.number().int().min(0).max(60).default(10),

  /** `body` (default): the refresh token travels in the JSON body and the
   *  client stores it. `cookie`: it travels only in an httpOnly, SameSite=Strict
   *  cookie and the JSON stops carrying it. See `cookies.ts`. */
  AUTH_REFRESH_TRANSPORT: z.enum(['body', 'cookie']).default('body'),
  /** Path the refresh cookie is scoped to. Not `/api/v1/auth/refresh`: logout
   *  must receive the cookie too, or signing out could not revoke the session
   *  row. Still never sent to a data route. */
  AUTH_REFRESH_COOKIE_PATH: z.string().regex(/^\//, 'must start with /').default('/api/v1/auth'),

  /** 32 bytes (64 hex or base64) sealing the secrets that must be read back:
   *  TOTP shared secrets, per-organization OIDC client secrets, PKCE
   *  verifiers. TOTP and per-organization SSO are unconfigured without it —
   *  a second factor stored in clear is not one. */
  AUTH_ENCRYPTION_KEY: z.string().default(''),

  /** Enterprise SSO (generic OIDC). Two ways to configure an IdP:
   *  per organization, stored sealed in `org_identity_providers` (needs
   *  `AUTH_ENCRYPTION_KEY`), or one deployment IdP from these keys bound to the
   *  organization `SSO_ORG_SLUG` names. Empty means unconfigured, and the
   *  routes say so with a 503 rather than returning a fabricated success. */
  SSO_ISSUER_URL: z.string().default(''),
  SSO_CLIENT_ID: z.string().default(''),
  SSO_CLIENT_SECRET: z.string().default(''),
  SSO_ORG_SLUG: z.string().default(''),
  /** Comma-separated. `redirectUri` on `/auth/sso/start` must be one of these
   *  exactly — an open redirect here would hand authorization codes to
   *  whoever named the URL. */
  SSO_REDIRECT_URIS: z.string().default(''),
  /** Minutes an authorization request (state + PKCE verifier) stays valid. */
  SSO_STATE_TTL_MINUTES: z.coerce.number().int().min(1).max(30).default(10),
  /** Development and test only: lets a per-organization issuer (and the
   *  endpoints its discovery document names) be plain `http:` or a private /
   *  loopback address, for a local IdP mock. Off by default, and ignored when
   *  `NODE_ENV=production` (`auth/index.ts`) — in production an org owner must
   *  never be able to aim the server at its own network (`security/outbound-url.ts`). */
  SSO_ALLOW_PRIVATE_ISSUERS: z
    .string()
    .default('')
    .transform((raw) => raw.trim().toLowerCase() === 'true'),

  /** WebAuthn / passkeys. The relying party is this deployment's domain and
   *  the origin the browser reports; both must match exactly. */
  WEBAUTHN_RP_ID: z.string().default(''),
  WEBAUTHN_ORIGIN: z.string().default(''),
  WEBAUTHN_RP_NAME: z.string().default('SALIS AUTO'),
})

/** Development/test OTP transports must not run where real customers are.
 *  `log` writes every code to the server log; `memory` keeps codes only in
 *  process memory for the test suite. Neither belongs in `production` or
 *  `delivery`, where a code is a live credential. */
export function assertOtpTransportAllowed(
  config: { OTP_TRANSPORT: string },
  appEnv: string,
): void {
  if (config.OTP_TRANSPORT !== 'log' && config.OTP_TRANSPORT !== 'memory') return
  if (appEnv !== 'production' && appEnv !== 'delivery') return
  throw new Error(
    `OTP_TRANSPORT=${config.OTP_TRANSPORT} is a development/test transport and cannot run with APP_ENV=${appEnv}. ` +
      'Set OTP_TRANSPORT=live or leave it unset.',
  )
}

export interface AuthConfig extends z.infer<typeof schema> {
  accessTokenTtlSeconds: number
  refreshTokenTtlSeconds: number
  /** Lifetime of a session opened with "Remember me" — always longer than
   *  `refreshTokenTtlSeconds`. */
  rememberMeTokenTtlSeconds: number
  /** The deployment IdP (env keys + `SSO_ORG_SLUG`) is complete. */
  ssoEnvConfigured: boolean
  /** Any SSO path is available: the deployment IdP, or per-org IdPs. */
  ssoConfigured: boolean
  webauthnConfigured: boolean
  /** `AUTH_ENCRYPTION_KEY` is present and well-formed. */
  encryptionConfigured: boolean
  totpConfigured: boolean
  ssoRedirectUris: string[]
}

function validKey(raw: string): boolean {
  const trimmed = raw.trim()
  if (!trimmed) return false
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) return true
  return Buffer.from(trimmed, 'base64').length === 32
}

export function loadAuthConfig(source: NodeJS.ProcessEnv = process.env): AuthConfig {
  const parsed = schema.safeParse(source)
  if (!parsed.success) {
    const detail = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
    throw new Error(`Invalid authentication environment: ${detail}`)
  }
  const value = parsed.data
  if (value.AUTH_ENCRYPTION_KEY && !validKey(value.AUTH_ENCRYPTION_KEY)) {
    /* A malformed key is refused at boot rather than read as "unconfigured":
     * someone meant to turn second factors on. */
    throw new Error('Invalid authentication environment: AUTH_ENCRYPTION_KEY must be 32 bytes (64 hex or base64 characters)')
  }
  if (value.REMEMBER_ME_TTL_DAYS <= value.REFRESH_TOKEN_TTL_DAYS) {
    throw new Error(
      'Invalid authentication environment: REMEMBER_ME_TTL_DAYS must be greater than REFRESH_TOKEN_TTL_DAYS',
    )
  }
  const encryptionConfigured = validKey(value.AUTH_ENCRYPTION_KEY)
  const ssoEnvConfigured = Boolean(
    value.SSO_ISSUER_URL && value.SSO_CLIENT_ID && value.SSO_CLIENT_SECRET && value.SSO_ORG_SLUG,
  )
  const ssoRedirectUris = value.SSO_REDIRECT_URIS.split(',').map((u) => u.trim()).filter(Boolean)
  return {
    ...value,
    accessTokenTtlSeconds: value.ACCESS_TOKEN_TTL_MINUTES * 60,
    refreshTokenTtlSeconds: value.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60,
    rememberMeTokenTtlSeconds: value.REMEMBER_ME_TTL_DAYS * 24 * 60 * 60,
    ssoEnvConfigured,
    ssoConfigured: (ssoEnvConfigured || encryptionConfigured) && ssoRedirectUris.length > 0,
    webauthnConfigured: Boolean(value.WEBAUTHN_RP_ID && value.WEBAUTHN_ORIGIN),
    encryptionConfigured,
    totpConfigured: encryptionConfigured,
    ssoRedirectUris,
  }
}
