/** The `API_ENDPOINTS.md` §Auth surface.
 *
 *  Two groups, and the split is the security boundary:
 *
 *  - **Public** — login, refresh, logout, password recovery, OTP and the
 *    unconfigured provider stubs. These run before a principal exists, so they
 *    carry their own rate limits rather than inheriting the per-tenant one
 *    (there is no tenant yet to key it on).
 *  - **Authenticated** — `/auth/me`, the device list and revocation. These go
 *    through the same `onRequest` verification as every other route; nothing
 *    here re-implements token checking.
 *
 *  `isPublicAuthPath` is exported for `app.ts`, so the list of paths that skip
 *  authentication is written once, next to the handlers it describes, instead
 *  of drifting apart in two files.
 *
 *  **Refresh-token transport** (`AUTH_REFRESH_TRANSPORT`). In `body` mode (the
 *  default) every endpoint that issues a pair — login, register, refresh and
 *  switch-role — returns `refreshToken` in the JSON, exactly as it always has.
 *  In `cookie` mode the same four set it as an httpOnly, SameSite=Strict cookie
 *  (`cookies.ts`) and the JSON stops carrying it; refresh and logout read it
 *  from the cookie. CSRF in cookie mode is two layers: SameSite=Strict, and
 *  `x-salis-csrf: 1` required on refresh and logout — a custom header forces a
 *  CORS preflight, which only an origin in `CORS_ORIGINS` passes. `sendTokens`
 *  is the one place the two shapes are decided, so no issuing endpoint can
 *  forget the cookie.
 */
import { z } from 'zod'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import {
  PERMS,
  ROLE_META,
  authOtpRequest,
  CR_NUMBER_TAKEN_MESSAGE,
  crNumber,
  authOtpVerification,
  phoneSignInSelection,
  customerPinSignInBody,
  organizationKind,
  publicCustomerRegister,
  publicCustomerResend,
  publicCustomerVerify,
  publicGarageQuery,
  userExpirySet,
  type ModuleId,
} from '@salis/contract'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { assertNotImpersonating } from '../security/impersonation'
import { GRANT_ACTIONS, describeAction } from '../security/actions'
import { ceilingHalalas } from '../security/approvals'
import { requirePermission } from '../security/permissions'
import type { AuthConfig } from './config'
import {
  REFRESH_COOKIE,
  REFRESH_CSRF_HEADER,
  REFRESH_CSRF_VALUE,
  clearRefreshCookie,
  deviceCookie,
  readCookie,
  refreshCookie,
  secureFor,
} from './cookies'
import {
  DEVICE_COOKIE,
  DEVICE_COOKIE_MAX_AGE_SECONDS,
  isDeviceId,
  newDeviceId,
} from './devices'
import { ProviderNotConfigured, providerStatus, type Providers } from './providers'
import { ResendTooSoon, TransportUnavailable } from './otp'
import { type CustomerPinService } from './customer-pin'
import {
  AuthFailure,
  CustomerPortalAccessRefused,
  LockedOut,
  RegistrationRefused,
  RoleSwitchRefused,
  StaffCreationRefused,
  STAFF_ROLES,
  type AuthService,
  type AuthenticatedUser,
  type RequestFacts,
  type TokenPair,
} from './service'

const PUBLIC_AUTH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/request-otp',
  '/auth/verify-otp',
  '/auth/verify-otp/organization',
  '/auth/2fa/enrol',
  '/auth/2fa/verify',
  '/auth/biometric/enrol',
  '/auth/biometric/challenge',
  '/auth/biometric/verify',
  '/auth/sso/start',
  '/auth/sso/callback',
  '/auth/providers',
  /* Customer self-registration. These are `/public/…` rather than `/auth/…`
   * because that is the path `handoff/README.md` publishes, but they are
   * listed here because the handlers are in this file and this list is the one
   * that sits beside them. A route not named here is authenticated, which is
   * how these three were caught the first time they ran. */
  '/public/customers/register',
  '/public/customers/verify-otp',
  '/public/customers/resend-otp',
  /* A customer's PIN sign-in. Public because it *is* a sign-in; it needs a
   * device token that only a code-verified device holds, plus the PIN
   * (`customer-pin.ts`). */
  '/auth/customer/pin/sign-in',
  /* The garage directory a visitor registers from — read-only, and the only
   * public read; `service.listGarages` says what it exposes. */
  '/public/garages',
] as const

/* `/auth/invite/:token` (preview) and `/auth/invite/:token/accept` are public
 * for the same reason `/public/customers/verify-otp` is: the person holding
 * the link has not signed in yet — the link *is* how they get their first
 * credential. The token itself, not a session, is what authorizes these. */
const PUBLIC_AUTH_PREFIXES = ['/auth/social/', '/auth/invite/'] as const

/** Does this request path skip the access-token check?
 *
 *  Matched against the full path including the API prefix, and anchored: a
 *  path merely *containing* `/auth/login` is not public. */
export function isPublicAuthPath(path: string, apiPrefix = '/api/v1'): boolean {
  if (!path.startsWith(apiPrefix)) return false
  const rest = path.slice(apiPrefix.length)
  return (
    (PUBLIC_AUTH_PATHS as readonly string[]).includes(rest) ||
    PUBLIC_AUTH_PREFIXES.some((prefix) => rest.startsWith(prefix) && rest.length > prefix.length)
  )
}

const loginBody = z.object({
  email: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(200),
  /** "Remember me": ask for the longer remembered-session lifetime
   *  (`REMEMBER_ME_TTL_DAYS`, default 90 days). Optional boolean; omitted or
   *  false is the ordinary session (`REFRESH_TOKEN_TTL_DAYS`, default 30
   *  days), exactly as before. For an account with a second factor the intent
   *  rides the MFA ticket, so `/auth/2fa/verify` needs no extra field. */
  rememberMe: z.boolean().optional(),
  /** Optional tenant hint. One address can legitimately exist in two
   *  organizations — the unique index is `(org_id, email)`. */
  orgSlug: z.string().trim().min(1).max(80).optional(),
})

const registerBody = z.object({
  name: z.string().trim().min(1, 'Please enter your name.').max(200),
  email: z.string().trim().min(3).max(254).email('Please enter a valid email address.'),
  password: z.string().min(1).max(200),
  /* Collected by the form and recorded in the audit entry; the user row has no
   * column for it, so it is not stored as though it were one. */
  phone: z.string().trim().min(3).max(40).optional(),
  organizationName: z.string().trim().min(1).max(200).optional(),
  /** What the registrant is registering: a garage unless they say otherwise.
   *  Not a role — every kind's first user is the `owner` of its own tenant. */
  organizationKind: organizationKind.optional(),
  /** The commercial registration number the business gives at sign-up. Only
   *  checked here, never stored: the claim itself is made when the
   *  registration is submitted. See `register` in the service. */
  crNumber: crNumber.optional(),
})

const switchRoleBody = z.object({ role: z.string().trim().min(1).max(32) })

const refreshBody = z.object({ refreshToken: z.string().min(10).max(4096) })
/** Cookie mode: the token is the cookie. A body token is still accepted once,
 *  as the migration path for a client that switched over holding a token in
 *  `localStorage` — the response moves it into the cookie and never returns it
 *  in the body again. */
const refreshBodyOptional = z.object({ refreshToken: z.string().min(10).max(4096).optional() })
const forgotBody = z.object({ email: z.string().trim().min(3).max(254) })
const resetBody = z.object({
  token: z.string().min(10).max(512),
  password: z.string().min(1).max(200),
})
const requestOtpBody = authOtpRequest
const verifyOtpBody = authOtpVerification
/** Re-authentication for account deletion: the password, and nothing that
 *  could be replayed from a request log to mean anything else. */
const deleteAccountBody = z.object({ password: z.string().min(1).max(200) })
const revokeAllBody = z.object({ keepCurrent: z.boolean().optional(), sessionId: z.string().optional() })

const updateProfileBody = z.object({
  name: z.string().trim().min(1, 'Please enter your name.').max(200),
})
const changePasswordBody = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(1).max(200),
})

const staffCreateBody = z.object({
  name: z.string().trim().min(1, 'Please enter a name.').max(200),
  email: z.string().trim().min(3).max(254).email('Please enter a valid email address.'),
  role: z.enum(STAFF_ROLES as [string, ...string[]]),
  branchId: z.string().trim().min(1).max(40).optional(),
  mode: z.enum(['direct', 'invite']),
  /* OC-07. Optional, and omitting it is what it has always meant: an account
   * that does not expire. `null` is accepted as the same thing so a form that
   * clears its own date field does not have to delete the key. */
  expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
})

const inviteAcceptBody = z.object({
  password: z.string().min(1).max(200),
})

export function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request body.', issue?.path.join('.'))
  }
  return parsed.data
}

export function facts(request: FastifyRequest): RequestFacts {
  const meta = metaOf(request)
  return { ip: meta.ip, userAgent: meta.userAgent, requestId: meta.requestId }
}

/** `facts`, plus the device correlator a sign-in is recorded against
 *  (OC-05/T22).
 *
 *  Reads `salis_did` and mints one when the request carries none, setting it on
 *  the reply so the *next* sign-in from this browser is recognised. A value
 *  that is not one we could have written is replaced rather than hashed: see
 *  `isDeviceId`.
 *
 *  Only the endpoints that open a session *against an existing account* call
 *  this: login, and the second-factor, passkey and SSO paths. Everything else
 *  uses plain `facts`, because a cookie set on an arbitrary data request would
 *  start correlating devices for requests that are not sign-ins.
 *
 *  `POST /auth/register` is deliberately not one of them. A brand-new account
 *  has no device history to compare against, so registration records no device
 *  and raises no alert; setting the correlator there would buy nothing, since
 *  the owner's first actual sign-in is a new device either way.
 *
 *  The cookie is not a credential — it authorizes nothing and proves nothing —
 *  so setting it needs no consent banner and losing it costs nothing but an
 *  extra alert. `auth/devices.ts` is where that reasoning lives in full. */
export function signInFacts(
  request: FastifyRequest,
  reply: FastifyReply,
  production: boolean,
): RequestFacts {
  const existing = readCookie(request.headers.cookie, DEVICE_COOKIE)
  const deviceId = isDeviceId(existing) ? existing : newDeviceId()
  if (deviceId !== existing) {
    reply.header(
      'set-cookie',
      deviceCookie({
        name: DEVICE_COOKIE,
        value: deviceId,
        maxAgeSeconds: DEVICE_COOKIE_MAX_AGE_SECONDS,
        secure: secureFor(request, production),
      }),
    )
  }
  return { ...facts(request), deviceId }
}

/** A refusal that is a *deployment state*, not a caller error.
 *
 *  503 rather than 501 or a 200 with `{configured:false}`: the endpoint exists
 *  and would work, the dependency behind it does not. The body keeps the
 *  `{error:{code,message}}` envelope every other route uses so a client parses
 *  it the same way. */
export function unavailable(reply: FastifyReply, request: FastifyRequest, message: string) {
  request.log.warn({ path: request.url }, message)
  return reply.code(503).send({
    error: {
      code: 'external_dependency_unavailable',
      message,
      requestId: request.id,
    },
  })
}

export interface AuthRouteDeps {
  service: AuthService
  config: AuthConfig
  providers: Providers
  /** The customer PIN (`./customer-pin.ts`): set at sign-up beside the code,
   *  and the device-bound PIN sign-in. */
  customerPin: CustomerPinService
  /** `NODE_ENV === 'production'`: the refresh cookie is then `Secure` even on
   *  a loopback host. */
  production: boolean
}

export function registerAuthRoutes(app: FastifyInstance, deps: AuthRouteDeps): void {
  const { service, config, providers, customerPin, production } = deps
  const cookieMode = config.AUTH_REFRESH_TRANSPORT === 'cookie'
  const cookiePath = config.AUTH_REFRESH_COOKIE_PATH

  function setRefreshCookie(
    request: FastifyRequest,
    reply: FastifyReply,
    token: string,
    /** The token's own lifetime: a remembered session's cookie must outlive
     *  the default 30 days, or the browser would drop it while the server
     *  still honours the refresh token. */
    maxAgeSeconds: number,
  ) {
    reply.header(
      'set-cookie',
      refreshCookie({
        value: token,
        maxAgeSeconds,
        path: cookiePath,
        secure: secureFor(request, production),
      }),
    )
  }

  function clearCookie(request: FastifyRequest, reply: FastifyReply) {
    reply.header('set-cookie', clearRefreshCookie({ path: cookiePath, secure: secureFor(request, production) }))
  }

  /** The one responder for every endpoint that issues a token pair. Body mode
   *  is byte-for-byte the shape these endpoints always returned; cookie mode
   *  moves `refreshToken` into the cookie and leaves it out of the JSON. */
  function sendTokens(
    request: FastifyRequest,
    reply: FastifyReply,
    status: number,
    tokens: TokenPair,
    user: AuthenticatedUser,
    extra: Record<string, unknown> = {},
  ) {
    if (cookieMode) {
      setRefreshCookie(request, reply, tokens.refreshToken, tokens.refreshExpiresIn)
      return reply.code(status).send({
        accessToken: tokens.accessToken,
        expiresIn: tokens.expiresIn,
        tokenType: tokens.tokenType,
        user: presentUser(user),
        ...extra,
      })
    }
    return reply.code(status).send({
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      tokenType: tokens.tokenType,
      user: presentUser(user),
      ...extra,
    })
  }

  /** Cookie mode's refresh and logout: the CSRF header, then the token from
   *  the cookie or (once, for migration) the body. Returns null after sending
   *  the 403 when the header is missing. */
  function cookieModeToken(
    request: FastifyRequest,
    reply: FastifyReply,
  ): { token: string | undefined } | null {
    if (request.headers[REFRESH_CSRF_HEADER] !== REFRESH_CSRF_VALUE) {
      void reply.code(403).send({
        error: { code: 'forbidden', message: 'Missing CSRF header.', requestId: request.id },
      })
      return null
    }
    const body = parse(refreshBodyOptional, request.body)
    return { token: readCookie(request.headers.cookie, REFRESH_COOKIE) ?? body.refreshToken }
  }

  /* Sign-in and one-time-code endpoints get their own budget. The global
   * limiter keys on `orgId:ip`, and on these routes there is no `orgId` yet —
   * every anonymous caller in the world would otherwise share one bucket. */
  const strictLimit = {
    config: { rateLimit: { max: config.AUTH_RATE_LIMIT_PER_MINUTE, timeWindow: '1 minute' } },
  }
  const veryStrictLimit = {
    config: { rateLimit: { max: config.LOGIN_RATE_LIMIT_PER_MINUTE, timeWindow: '1 minute' } },
  }

  /* ------------------------------------------------------------- public */

  app.post('/auth/login', veryStrictLimit, async (request, reply) => {
    const body = parse(loginBody, request.body)
    try {
      const result = await service.login(body, signInFacts(request, reply, production))
      if ('mfaRequired' in result) {
        /* 200 with no tokens: the password was right, the sign-in is not
         * finished. The client shows the code prompt and posts the ticket to
         * `/auth/2fa/verify`. */
        return reply.code(200).send(result)
      }
      return sendTokens(request, reply, 200, result.tokens, result.user)
    } catch (error) {
      return authFailureReply(reply, request, error)
    }
  })

  app.post('/auth/register', veryStrictLimit, async (request, reply) => {
    const body = parse(registerBody, request.body)
    try {
      const { tokens, user, organizationKind } = await service.register(body, facts(request))
      /* The kind rides along so the client can land the new owner on the
       * screen their kind of business exists for, without a second request. */
      return sendTokens(request, reply, 201, tokens, user, { organizationKind })
    } catch (error) {
      if (error instanceof RegistrationRefused) {
        /* 409 for a taken address, 400 for a password the policy refuses: the
         * first is a state of the world the caller cannot fix by editing the
         * request, the second is exactly that. */
        const conflict = error.code === 'email_taken' || error.code === 'cr_number_taken'
        return reply.code(conflict ? 409 : 400).send({
          error: {
            code: conflict ? 'conflict' : 'bad_request',
            message: error.message,
            field: error.field,
            ...(error.code === 'cr_number_taken' ? { messages: CR_NUMBER_TAKEN_MESSAGE } : {}),
            requestId: request.id,
          },
        })
      }
      return authFailureReply(reply, request, error)
    }
  })

  app.post('/auth/refresh', strictLimit, async (request, reply) => {
    if (!cookieMode) {
      const body = parse(refreshBody, request.body)
      try {
        const { tokens, user } = await service.refresh(body.refreshToken, facts(request))
        return sendTokens(request, reply, 200, tokens, user)
      } catch (error) {
        return authFailureReply(reply, request, error)
      }
    }

    const presented = cookieModeToken(request, reply)
    if (!presented) return reply
    if (!presented.token) {
      clearCookie(request, reply)
      return reply.code(401).send({
        error: { code: 'unauthenticated', message: 'No session to refresh. Sign in again.', requestId: request.id },
      })
    }
    try {
      const { tokens, user } = await service.refresh(presented.token, facts(request))
      return sendTokens(request, reply, 200, tokens, user)
    } catch (error) {
      /* A dead credential should not keep riding along on every auth call. */
      if (error instanceof AuthFailure) clearCookie(request, reply)
      return authFailureReply(reply, request, error)
    }
  })

  app.post('/auth/logout', strictLimit, async (request, reply) => {
    if (!cookieMode) {
      const body = parse(refreshBody, request.body)
      await service.logout(body.refreshToken, facts(request))
      /* Always 204. Whether the token was already invalid is not the caller's
       * business and is an oracle if reported. */
      return reply.code(204).send()
    }
    const presented = cookieModeToken(request, reply)
    if (!presented) return reply
    if (presented.token) await service.logout(presented.token, facts(request))
    /* Always cleared and always 204, for the same reason as body mode. */
    clearCookie(request, reply)
    return reply.code(204).send()
  })

  app.post('/auth/forgot-password', veryStrictLimit, async (request, reply) => {
    const body = parse(forgotBody, request.body)
    try {
      const result = await service.forgotPassword(body.email, facts(request))
      return reply.code(202).send({
        /* Identical for a known and an unknown address. */
        message: 'If that address belongs to an account, a recovery link is on its way.',
        resendAfterSeconds: result.cooldownSeconds,
      })
    } catch (error) {
      if (error instanceof TransportUnavailable) {
        return unavailable(reply, request, `${error.message} ${error.detail}`)
      }
      throw error
    }
  })

  app.post('/auth/reset-password', veryStrictLimit, async (request, reply) => {
    const body = parse(resetBody, request.body)
    const result = await service.resetPassword(body, facts(request))
    if (!result.ok) {
      return reply.code(400).send({
        error: { code: 'bad_request', message: result.reason, requestId: request.id },
      })
    }
    return reply.code(200).send({
      message: 'Your password has been changed and every session has been signed out.',
    })
  })

  app.get('/auth/invite/:token', veryStrictLimit, async (request, reply) => {
    const { token } = request.params as { token: string }
    let invite: Awaited<ReturnType<typeof service.previewInvite>>
    try {
      /* `facts` for the source address only: the preview counts wrong guesses
       * at the token's six-digit half on the shared `login_throttle` lockout,
       * so it refuses with 429 once the budget is spent (S-02). See
       * `previewInvite`. */
      invite = await service.previewInvite(token, facts(request))
    } catch (error) {
      return authFailureReply(reply, request, error)
    }
    if (!invite) {
      return reply.code(404).send({
        error: {
          code: 'not_found',
          message: 'That invite link is invalid or has expired.',
          requestId: request.id,
        },
      })
    }
    return reply.code(200).send(invite)
  })

  app.post('/auth/invite/:token/accept', veryStrictLimit, async (request, reply) => {
    const { token } = request.params as { token: string }
    const body = parse(inviteAcceptBody, request.body)
    const result = await service.acceptInvite({ token, password: body.password }, facts(request))
    if (!result.ok) {
      return reply.code(400).send({
        error: { code: 'bad_request', message: result.reason, requestId: request.id },
      })
    }
    /* The membership the acceptance wrote — organization display name and
     * assigned role, read back off the activated account row — so the screen's
     * confirmation shows what the database now holds (`InviteAcceptance`). */
    return reply.code(200).send({
      message: 'Your password has been set. Sign in to continue.',
      membership: result.membership,
    })
  })

  app.post('/auth/request-otp', veryStrictLimit, async (request, reply) => {
    const body = parse(requestOtpBody, request.body)
    try {
      const result = await service.requestOtp(body)
      return reply.code(202).send({
        message: 'A one-time code has been sent.',
        resendAfterSeconds: result.cooldownSeconds,
        transport: result.transport,
      })
    } catch (error) {
      if (error instanceof ResendTooSoon) {
        reply.header('retry-after', String(error.retryAfterSeconds))
        return reply.code(429).send({
          error: { code: 'rate_limited', message: error.message, requestId: request.id },
        })
      }
      if (error instanceof TransportUnavailable) {
        return unavailable(reply, request, `${error.message} ${error.detail}`)
      }
      return authFailureReply(reply, request, error)
    }
  })

  app.post('/auth/verify-otp', veryStrictLimit, async (request, reply) => {
    const body = parse(verifyOtpBody, request.body)
    if (body.purpose === 'login') {
      try {
        const result = await service.loginWithOtp(
          { destination: body.destination, code: body.otp },
          signInFacts(request, reply, production),
        )
        if ('mfaRequired' in result || 'orgChoiceRequired' in result) {
          /* As on `/auth/login`: the code was right, the sign-in is not
           * finished, and neither tokens nor a session cookie go out until
           * `/auth/2fa/verify` or `/auth/verify-otp/organization`. */
          return reply.code(200).send(result)
        }
        return sendTokens(request, reply, 200, result.tokens, result.user)
      } catch (error) {
        return authFailureReply(reply, request, error)
      }
    }

    const verdict = await service.verifyOtp({ destination: body.destination, code: body.otp })
    if (verdict.kind === 'verified') {
      return reply.code(200).send({ verified: true, destination: verdict.destination })
    }
    const message =
      verdict.kind === 'expired'
        ? 'That code has expired. Request a new one.'
        : verdict.kind === 'exhausted'
          ? 'Too many incorrect attempts. Request a new code.'
          : verdict.kind === 'wrong_code'
            ? `That code is not correct. ${verdict.attemptsLeft} attempts left.`
            : 'There is no code outstanding for that destination.'
    return reply.code(401).send({
      error: { code: 'unauthenticated', message, requestId: request.id },
    })
  })

  app.post('/auth/verify-otp/organization', veryStrictLimit, async (request, reply) => {
    const body = parse(phoneSignInSelection, request.body)
    try {
      const result = await service.chooseOtpOrganization(body, signInFacts(request, reply, production))
      if ('mfaRequired' in result) return reply.code(200).send(result)
      return sendTokens(request, reply, 200, result.tokens, result.user)
    } catch (error) {
      return authFailureReply(reply, request, error)
    }
  })

  /* ------------------------------------------- customer self-registration */

  /* These three sit on `/public/…` rather than `/auth/…` because that is what
   * `handoff/README.md` publishes and what the sign-up screens call. They live
   * in this file, not `routes/public.ts`, because they need the auth service,
   * the OTP transport and the rate limiters that are already here — and
   * because everything that opens a session or issues a credential belongs in
   * `src/auth/**`, which is the boundary `tests/isolation.test.ts ('the authentication plane does not widen anything')`
   * enforces.
   *
   * The security posture is `routes/public.ts`'s, with one deliberate
   * widening: the caller names a tenant. `publicCustomerRegister` in the
   * contract says why that is safe and what bounds it. */

  app.post('/public/customers/register', veryStrictLimit, async (request, reply) => {
    const body = parse(publicCustomerRegister, request.body)
    try {
      const result = await service.registerCustomer(body, facts(request))
      /* 202, not 201: the account exists but cannot be used yet. The response
       * carries no id, no token and nothing about the organization — a public
       * caller learns only that a code is on its way, when it expires, and how
       * long before another may be asked for. The cooldown is the deployment's
       * setting, the same for every caller; the form counts it down instead of
       * guessing, since a guess shorter than the server's turned the resend
       * button into a 429. */
      return reply.code(202).send({
        status: result.status,
        message: 'A one-time code has been sent to that number.',
        expiresAt: result.expiresAt.toISOString(),
        cooldownSeconds: config.OTP_RESEND_SECONDS,
      })
    } catch (error) {
      if (error instanceof RegistrationRefused) {
        const conflict = error.code === 'email_taken'
        return reply.code(conflict ? 409 : 400).send({
          error: {
            code: conflict ? 'conflict' : 'bad_request',
            message: error.message,
            field: error.field,
            requestId: request.id,
          },
        })
      }
      if (error instanceof ResendTooSoon) {
        reply.header('retry-after', String(error.retryAfterSeconds))
        return reply.code(429).send({
          error: { code: 'rate_limited', message: error.message, requestId: request.id },
        })
      }
      if (error instanceof TransportUnavailable) {
        /* No SMS provider configured — refused before anything was written,
         * so no pending account and no challenge to start the cooldown — or
         * the provider refused the send itself; saying "sent" would be the
         * fiction §40 exists to prevent. */
        return unavailable(reply, request, `${error.message} ${error.detail}`)
      }
      return authFailureReply(reply, request, error)
    }
  })

  /* The directory a visitor registers from. Read-only, no principal, and
   * answers only the shop front (see `service.listGarages`). Rate-limited
   * like the other public routes — a directory is browsed, not hammered — but
   * more generously than a credential endpoint, since a map pans. */
  app.get(
    '/public/garages',
    { config: { rateLimit: { max: config.LOGIN_RATE_LIMIT_PER_MINUTE * 6, timeWindow: '1 minute' } } },
    async (request) => {
      const query = parse(publicGarageQuery, request.query)
      const garages = await service.listGarages(query)
      return { garages }
    },
  )

  app.post('/public/customers/verify-otp', veryStrictLimit, async (request, reply) => {
    const body = parse(publicCustomerVerify, request.body)
    try {
      const activated = await service.verifyCustomer(body.phone, body.code, facts(request))
      /* Without `signIn` or `pin` the answer is exactly what it always was.
       * With either, the code just verified is the same proof `/auth/verify-otp`
       * accepts for a sign-in, so the session opens here rather than texting a
       * second code — which is what lets a new customer enrol a passkey or
       * set a PIN as part of signing up (owner request 2026-12-05). */
      if (!body.signIn && !body.pin) return reply.code(200).send({ verified: true })
      const pinDevice = body.pin
        ? await customerPin.setAtRegistration(
            {
              userId: activated.userId,
              orgId: activated.orgId,
              branchId: activated.branchId,
              role: 'customer',
              scope: 'self',
              customerId: activated.customerId,
            },
            body.pin,
            facts(request),
          )
        : null
      const session = await service.startVerifiedSession(
        { userId: activated.userId, orgId: activated.orgId },
        signInFacts(request, reply, production),
        'otp',
      )
      return sendTokens(request, reply, 200, session.tokens, session.user, {
        verified: true,
        ...(pinDevice ? { pinDevice } : {}),
      })
    } catch (error) {
      return authFailureReply(reply, request, error)
    }
  })

  /* PIN sign-in: the device token a code-verified device was given, plus the
   * PIN. Rate-limited like the code routes; five wrong PINs lock the account's
   * PIN for fifteen minutes (429 with retry-after). */
  app.post('/auth/customer/pin/sign-in', veryStrictLimit, async (request, reply) => {
    const body = parse(customerPinSignInBody, request.body)
    try {
      const result = await customerPin.signIn(body, signInFacts(request, reply, production))
      return sendTokens(request, reply, 200, result.tokens, result.user)
    } catch (error) {
      return authFailureReply(reply, request, error)
    }
  })

  app.post('/public/customers/resend-otp', veryStrictLimit, async (request, reply) => {
    const body = parse(publicCustomerResend, request.body)
    try {
      await service.resendCustomerCode(body.phone)
      /* Always 202, whether or not that number has a pending account: a
       * different answer for a number nobody registered would make this an
       * oracle for which customers a workshop has. */
      return reply.code(202).send({
        message: 'If that number is awaiting verification, a new code has been sent.',
        cooldownSeconds: config.OTP_RESEND_SECONDS,
      })
    } catch (error) {
      if (error instanceof ResendTooSoon) {
        reply.header('retry-after', String(error.retryAfterSeconds))
        return reply.code(429).send({
          error: { code: 'rate_limited', message: error.message, requestId: request.id },
        })
      }
      if (error instanceof TransportUnavailable) {
        return unavailable(reply, request, `${error.message} ${error.detail}`)
      }
      throw error
    }
  })

  /* ------------------------------------- unconfigured external providers */

  /* `otpChannels` is what the app's code-delivery picker offers: a channel
   * is true only while its provider is configured here, so the picker never
   * offers a way to send a code this deployment would refuse. Booleans only —
   * never a credential, a sender id or a template name. */
  app.get('/auth/providers', async () => ({ providers: providerStatus(config), otpChannels: service.otpChannels() }))

  const refuse = (run: () => Promise<unknown>) =>
    async function handler(request: FastifyRequest, reply: FastifyReply) {
      try {
        await run()
        /* Unreachable while every adapter is the refusing one. Kept so that a
         * real adapter dropping in does not silently fall through to a 503. */
        return unavailable(
          reply,
          request,
          'This provider returned without producing a session. Refusing rather than issuing one.',
        )
      } catch (error) {
        if (error instanceof ProviderNotConfigured) {
          return unavailable(reply, request, error.message)
        }
        throw error
      }
    }

  app.post(
    '/auth/social/:provider',
    refuse(() => providers.social.exchange({ provider: '', idToken: '' })),
  )
  /* SSO, WebAuthn and TOTP are registered by `factor-routes.ts`. */

  /* ------------------------------------------------------- authenticated */

  app.get('/auth/me', async (request) => {
    const principal = principalOf(request)
    const user = await service.me(principal)
    if (!user) {
      /* The token verified but the row is gone — deleted while a token was
       * still live. Not an error: an absent user is simply not signed in. */
      return { user: null, entitlements: null, impersonation: null, organization: null }
    }
    return {
      user: presentUser(user),
      entitlements: entitlementsFor(user.role, principal.permissionMatrix),
      /* OC-07. Null for every ordinary session, which is the shape the client
       * reads as "render no banner". Present only while a platform operator is
       * acting as this user, and it carries the operator's own identity: the
       * person whose account is being driven is entitled to know who is
       * driving it, and the banner is where they find out. */
      impersonation: await service.impersonationBanner(principal),
      /* The one organization this account belongs to, by display name — what
       * the organization selection screen shows as the account's whole
       * membership (D-OrganizationSelection). Null only with the user. */
      organization: await service.organization(principal),
    }
  })

  app.patch('/auth/me', async (request, reply) => {
    const principal = principalOf(request)
    const body = parse(updateProfileBody, request.body)
    try {
      const user = await service.updateProfile(principal, { name: body.name }, facts(request))
      return { user: presentUser(user), entitlements: entitlementsFor(user.role, principal.permissionMatrix) }
    } catch (error) {
      return authFailureReply(reply, request, error)
    }
  })

  /** Every session dies on success (see the service method's own docstring),
   *  so this is the one authenticated route whose caller must expect its own
   *  access token to stop being renewable right after a 200 — the response
   *  carries no new tokens to replace it with, on purpose: the client signs
   *  itself out and returns to login rather than being handed a session that
   *  survived a password nothing set. */
  app.post('/auth/change-password', async (request, reply) => {
    const principal = principalOf(request)
    /* OC-07. The sharpest of the blocked actions: a password the operator
     * chose outlives the impersonation window, so without this the feature
     * would be a way to take an account rather than to look through its eyes.
     * The audit row naming both parties would record the theft, not prevent
     * it. Refused before the body is parsed — there is no shape of request
     * that makes this allowed. */
    assertNotImpersonating(principal, 'credentials')
    const body = parse(changePasswordBody, request.body)
    const result = await service.changePassword(
      principal,
      { currentPassword: body.currentPassword, newPassword: body.newPassword },
      facts(request),
    )
    if (!result.ok) {
      return reply.code(400).send({
        error: { code: 'invalid_credentials', message: result.reason, field: result.field, requestId: request.id },
      })
    }
    return { ok: true }
  })

  /** Deletes the caller's own account. Like `change-password`, every session
   *  dies on success, this one included, so the client signs itself out
   *  after a 200. 409 for the last owner of an organization — a state the
   *  caller can fix — rather than 403, which would read as "not allowed". */
  app.post('/auth/delete-account', veryStrictLimit, async (request, reply) => {
    const principal = principalOf(request)
    /* OC-07. Closing the account one is borrowing is not a support action by
     * any reading, and it is the one act on this list the subject could not
     * undo even with help. */
    assertNotImpersonating(principal, 'account_lifecycle')
    const body = parse(deleteAccountBody, request.body)
    const result = await service.deleteAccount(principal, { password: body.password }, facts(request))
    if (!result.ok) {
      const status = result.code === 'last_owner' ? 409 : result.code === 'gone' ? 404 : 400
      return reply.code(status).send({
        error: {
          code: result.code === 'last_owner' ? 'conflict' : result.code === 'gone' ? 'not_found' : 'invalid_credentials',
          message: result.reason,
          field: result.code === 'invalid_credentials' ? 'password' : undefined,
          requestId: request.id,
        },
      })
    }
    return { deleted: true, sessionsRevoked: result.sessionsRevoked, devicesRemoved: result.devicesRemoved }
  })

  app.post('/auth/switch-role', async (request, reply) => {
    const principal = principalOf(request)
    const body = parse(switchRoleBody, request.body)
    try {
      const { tokens, user } = await service.switchRole(principal, body.role, facts(request))
      return sendTokens(request, reply, 200, tokens, user, { entitlements: entitlementsFor(user.role) })
    } catch (error) {
      if (error instanceof RoleSwitchRefused) {
        return reply.code(403).send({
          error: { code: 'forbidden', message: error.message, requestId: request.id },
        })
      }
      return authFailureReply(reply, request, error)
    }
  })

  app.get('/auth/sessions', async (request) => {
    const principal = principalOf(request)
    return { sessions: await service.sessions(principal) }
  })

  app.delete('/auth/sessions/:id', async (request, reply) => {
    const principal = principalOf(request)
    const { id } = request.params as { id: string }
    const revoked = await service.revokeOne(principal, id, facts(request))
    if (!revoked) {
      /* 404, never 403 — a 403 would confirm that a session id belonging to
       * someone else exists. */
      return reply.code(404).send({
        error: { code: 'not_found', message: 'Session not found.', requestId: request.id },
      })
    }
    return reply.code(204).send()
  })

  app.post('/auth/sessions/revoke-all', async (request) => {
    const principal = principalOf(request)
    const body = parse(revokeAllBody, request.body)
    const count = await service.revokeAll(
      principal,
      { exceptSessionId: body.keepCurrent ? body.sessionId : undefined },
      facts(request),
    )
    return { revoked: count }
  })

  app.get('/admin/staff', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'v')
    const staff = await service.listStaffUsers(principal)
    /* `expiresAt` beside `status` and for the same reason: the list is where
     * an administrator finds out which accounts are time-limited, and one that
     * showed only the status would present a lapsing contractor as active
     * right up until the day they could not sign in (OC-07). */
    return {
      users: staff.map((u) => ({ ...presentUser(u), status: u.status, expiresAt: u.expiresAt })),
    }
  })

  /** A garage's own employee account — `admin:c`, so today only `owner`,
   *  `superadmin` and `test` may call it (the matrix gives `manager` view-only
   *  on `admin`). Widening that is a design-bundle change, not a hand-edit
   *  here — `rbac-parity.test.ts` would fail against the un-regenerated
   *  frontend copy the moment the two disagreed. */
  app.post('/admin/staff', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'c')
    /* OC-07. An account the operator creates while impersonating survives the
     * window with a password only the operator ever saw — the same hole as
     * changing one, reached from the other side. */
    assertNotImpersonating(principal, 'account_lifecycle')
    const body = parse(staffCreateBody, request.body)
    try {
      const result = await service.createStaffUser(principal, body, facts(request))
      if (result.mode === 'direct') {
        return reply.code(201).send({
          mode: 'direct',
          user: presentUser(result.user),
          /* Shown once. Not persisted anywhere in plaintext past this response. */
          temporaryPassword: result.temporaryPassword,
          /* What happened to the employee record: created, linked, or created
           * because the name matched more than one unlinked record. */
          employeeRecord: result.employeeRecord,
          /* What the administrator should know about the account that was made.
           *  A warning is never a refusal: the account exists, and the answer
           *  says so by being a 201. */
          warnings: result.warnings,
        })
      }
      return reply.code(201).send({
        mode: 'invite',
        user: presentUser(result.user),
        expiresAt: result.expiresAt.toISOString(),
        employeeRecord: result.employeeRecord,
        warnings: result.warnings,
      })
    } catch (error) {
      if (error instanceof StaffCreationRefused) {
        return reply.code(error.code === 'email_taken' ? 409 : 400).send({
          error: {
            code: error.code === 'email_taken' ? 'conflict' : 'bad_request',
            message: error.message,
            field: error.field,
            requestId: request.id,
          },
        })
      }
      if (error instanceof TransportUnavailable) {
        return unavailable(reply, request, `${error.message} ${error.detail}`)
      }
      throw error
    }
  })

  /** `PATCH /admin/staff/:id/expiry` — set, move or clear an account's end
   *  date (OC-07).
   *
   *  Gated on `admin:e`, which is where the rest of account administration
   *  lives: the same authority that can disable an account can date one. Not
   *  `admin:c` — this is not creating anything — and not a new module, because
   *  "who may administer this tenant's accounts" is a question `admin` already
   *  answers and a second answer would be a second thing to keep in step.
   *
   *  404 for an id in another tenant exactly as for one that does not exist:
   *  the service reads under the caller's own RLS context, so the two are
   *  indistinguishable without a lookup the caller cannot make. */
  app.patch('/admin/staff/:id/expiry', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'e')
    assertNotImpersonating(principal, 'account_lifecycle')
    const { id } = request.params as { id: string }
    const parsed = userExpirySet.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid end date.', issue?.path.join('.') || undefined)
    }
    try {
      const user = await service.setUserExpiry(principal, id, parsed.data, facts(request))
      if (!user) {
        return reply.code(404).send({
          error: { code: 'not_found', message: 'Account not found.', requestId: request.id },
        })
      }
      return { user: { ...presentUser(user), status: user.status, expiresAt: user.expiresAt } }
    } catch (error) {
      if (error instanceof StaffCreationRefused) {
        return reply.code(400).send({
          error: {
            code: 'bad_request',
            message: error.message,
            field: error.field,
            requestId: request.id,
          },
        })
      }
      throw error
    }
  })

  /** An administrator resets a staff password (OC-05/T13).
   *
   *  `admin:e`, not `admin:c`: this edits an existing account rather than
   *  creating one, and it is the grant a `manager` can plausibly hold while
   *  account *creation* stays with the owner. Whether any given role holds it
   *  is the design bundle's decision, not this file's —
   *  `rbac-parity.test.ts` fails the moment the two disagree.
   *
   *  409, not 403, for resetting one's own password: the caller is allowed to
   *  reset passwords, and the state of the world — that this one is theirs —
   *  is what refuses them. `POST /auth/change-password` is the path for one's
   *  own, and it proves the current password first.
   *
   *  The temporary password is in the response and nowhere else: not in the
   *  audit payload, not in a log line, and not in the database in plaintext.
   *  Shown once, to the administrator who will hand it over. */
  app.post('/admin/staff/:id/reset-password', veryStrictLimit, async (request, reply) => {
    const principal = principalOf(request)
    /* OC-07. A credential, and the sharpest of them: this route hands the new
     * password back in the response. An operator impersonating an owner — who
     * holds `admin:e` — could reset any colleague's password, read it here, and
     * sign in as that person long after the window shut. Same reasoning as
     * `PUT /admin/sso`, except there the operator had to wait for the person to
     * authenticate; here they are simply handed the credential.
     *
     * Before the grant check, like the money guards: the rule is "an
     * impersonated session cannot move credentials", not "…unless the subject's
     * role lacked `admin:e` anyway, in which case a different refusal". */
    assertNotImpersonating(principal, 'credentials')
    requirePermission(principal, 'admin', 'e')
    const { id } = request.params as { id: string }
    const result = await service.resetStaffPassword(principal, { userId: id }, facts(request))
    if (!result.ok) {
      if (result.code === 'self') {
        return reply.code(409).send({
          error: {
            code: 'conflict',
            message: 'Change your own password from your profile, where the current one is required.',
            requestId: request.id,
          },
        })
      }
      /* 404 for another tenant's user exactly as for one that does not exist —
       * the RLS-scoped update cannot tell them apart and neither may the
       * response. */
      return reply.code(404).send({
        error: { code: 'not_found', message: 'User not found.', requestId: request.id },
      })
    }
    return reply.code(200).send({
      /* Shown once. Not persisted anywhere in plaintext past this response. */
      temporaryPassword: result.temporaryPassword,
      mustChangePassword: true,
      sessionsRevoked: result.sessionsRevoked,
    })
  })

  /** The second way a customer gets an account (Phase B) — staff-granted,
   *  beside the public phone-OTP self-signup. `customers:e`: granting a
   *  login is a change to the customer record's standing, gated the same as
   *  editing one, and already reaches everyone who can (`manager`, `advisor`,
   *  `frontdesk`, `callcenter`, plus `owner`/`test`). */
  app.post('/customers/:id/portal-access', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'e')
    /* OC-07. This mints a `users` row and emails an invite, so it is account
     * creation wearing a customer-record verb — and the invite goes to
     * whatever address the customer row carries, which an impersonated
     * session may legitimately edit. The pair is a way to keep access after
     * the window closes. Reviewer finding on #154. */
    assertNotImpersonating(principal, 'account_lifecycle')
    const { id } = request.params as { id: string }
    try {
      const result = await service.grantCustomerPortalAccess(principal, id, facts(request))
      return reply.code(201).send({
        user: presentUser(result.user),
        expiresAt: result.expiresAt.toISOString(),
      })
    } catch (error) {
      if (error instanceof CustomerPortalAccessRefused) {
        const status =
          error.code === 'not_found' ? 404 : error.code === 'no_email' ? 400 : 409
        return reply.code(status).send({
          error: {
            code: status === 404 ? 'not_found' : status === 400 ? 'bad_request' : 'conflict',
            message: error.message,
            requestId: request.id,
          },
        })
      }
      if (error instanceof TransportUnavailable) {
        return unavailable(reply, request, `${error.message} ${error.detail}`)
      }
      throw error
    }
  })
}

export function presentUser(user: {
  id: string
  email: string
  name: string
  role: string
  baseRole?: string
  orgId: string
  branchId: string | null
  mustChangePassword?: boolean
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    /* The account's own role, beside the one it is acting as. The client needs
     * both: the effective role drives what it renders, and the base role is
     * what tells it whether to offer the role switcher at all. They are equal
     * for every account that has never switched. */
    baseRole: user.baseRole ?? user.role,
    orgId: user.orgId,
    branchId: user.branchId,
    /* So the client can land a forced change on the right screen rather than
     * discovering the flag by collecting a 403 from the first route it tries
     * (OC-05/T13). Always present, true or false: a client that reads it as
     * `undefined` on some responses and `false` on others would have to guess. */
    mustChangePassword: user.mustChangePassword === true,
  }
}

/** What `GET /auth/me` means by "entitlements": the role's own row of the
 *  matrix, its data scope and its approval ceiling. The client uses it to hide
 *  and disable; the server has already decided, and decides again on every
 *  request.
 *
 *  `matrix` is this tenant's **effective** table — static `PERMS` with the
 *  org's own `rbac_matrix` cells overlaid, carried on the principal by the auth
 *  hook. Reading it here is what lets the SPA honour a tenant's overrides: a
 *  module newly granted to the role appears, one revoked drops out, and the
 *  client's `can`/`canScreen`/nav follow the same table the API enforces
 *  instead of the shipped defaults. A principal with no resolved matrix (a seed
 *  or a test) falls back to static `PERMS`, exactly as it did before. */
export function entitlementsFor(
  role: string,
  matrix: Readonly<Record<string, Readonly<Record<string, string>>>> = PERMS as unknown as Readonly<
    Record<string, Readonly<Record<string, string>>>
  >,
) {
  const modules: Record<string, string> = {}
  for (const [module, row] of Object.entries(matrix)) {
    const grant = (row as Record<string, string>)[role] ?? ''
    if (grant) modules[module as ModuleId] = grant
  }
  const meta = (ROLE_META as Record<string, { scope: string; limitSar: number | null } | undefined>)[
    role
  ]
  return {
    modules,
    /* The grant alphabet, spelled out. `handoff/RBAC.md` documents five letters
     * and calls `x` delete; the matrix uses six and `x` is export. A client
     * that reads the letters from here cannot inherit the wrong reading. */
    actions: Object.fromEntries(GRANT_ACTIONS.map((a) => [a, describeAction(a)])),
    scope: meta?.scope ?? 'self',
    /* `?? 0` would be wrong here and wrong in the dangerous direction's mirror:
     * `limitSar` is legitimately `null` for the two unlimited roles, and `??`
     * would flatten that to "cannot approve". An *unknown* role is the case
     * that must read 0, and it is the `meta` that is missing, not the field. */
    approvalCeilingSar: meta ? meta.limitSar : 0,
    approvalCeilingHalalas: ceilingHalalas(role),
  }
}

export function authFailureReply(reply: FastifyReply, request: FastifyRequest, error: unknown) {
  if (error instanceof LockedOut) {
    reply.header('retry-after', String(error.retryAfterSeconds))
    return reply.code(429).send({
      error: { code: 'rate_limited', message: error.message, requestId: request.id },
    })
  }
  if (error instanceof AuthFailure) {
    request.log.warn({ code: error.code }, error.message)
    return reply.code(401).send({
      error: { code: 'unauthenticated', message: error.message, requestId: request.id },
    })
  }
  throw error
}
