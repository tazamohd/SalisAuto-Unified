/** The second-factor, passkey and SSO endpoints (H.5 Y).
 *
 *  Every route checks its provider first and answers the same 503
 *  `external_dependency_unavailable` envelope the stubs did while it is
 *  unconfigured — so an unconfigured deployment behaves exactly as before, and
 *  a configured one gets the real flow.
 *
 *  Two public routes act on behalf of a signed-in user (`/auth/2fa/enrol`,
 *  `/auth/biometric/enrol`): they sit in `PUBLIC_AUTH_PATHS` so the 503 is
 *  answered before authentication, and then require the principal that
 *  `app.ts` attaches when a valid bearer token is present.
 */
import { z } from 'zod'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from '@simplewebauthn/server'
import { requirePermission } from '../security/permissions'
import { principalOf } from '../http/context'
import { assertNotImpersonating } from '../security/impersonation'
import type { Principal } from '../db/tenant'
import type { AuthConfig } from './config'
import { MfaRefused, TOTP_KEYS, type MfaService } from './mfa'
import { ProviderNotConfigured } from './providers'
import { authFailureReply, facts, parse, presentUser, signInFacts, unavailable } from './routes'
import type { AuthService } from './service'
import { SsoRefused, type SsoService } from './sso'
import { PasskeyRefused, type WebAuthnService } from './webauthn'
import { isCustomerPrincipal, PinRefused, type CustomerPinService } from './customer-pin'
import { pinRefusalReply } from './customer-pin-routes'

export interface FactorRouteDeps {
  config: AuthConfig
  service: AuthService
  mfa: MfaService
  webauthn: WebAuthnService
  sso: SsoService
  /** Consumes the fresh account-bound code a customer's passkey enrolment needs. */
  customerPin: CustomerPinService
  /** `NODE_ENV === 'production'`: the device correlator these sign-in paths
   *  set is then `Secure` even on a loopback host, exactly as the refresh
   *  cookie is. */
  production: boolean
}

const codeBody = z.object({ code: z.string().trim().min(6).max(32) })
const verifyBody = z.object({ mfaToken: z.string().min(20).max(4096), code: z.string().trim().min(6).max(32) })
const passkeyRegisterBody = z.object({
  challengeId: z.string().min(10).max(40),
  response: z.record(z.string(), z.unknown()),
  name: z.string().trim().max(80).optional(),
  /** Customers only: the challenge id and code from
   *  `POST /auth/customer/pin/request-otp`. Staff enrolment does not take them. */
  otpChallengeId: z.string().min(10).max(40).optional(),
  otpCode: z.string().trim().min(4).max(12).optional(),
})
const passkeyVerifyBody = z.object({ challengeId: z.string().min(10).max(40), response: z.record(z.string(), z.unknown()) })
const ssoStartBody = z.object({ orgSlug: z.string().trim().min(1).max(80), redirectUri: z.string().trim().url().max(500) })
const ssoCallbackBody = z.object({ code: z.string().min(1).max(2048), state: z.string().min(20).max(200) })
const idpBody = z.object({
  issuer: z.string().trim().url().max(300),
  clientId: z.string().trim().min(1).max(200),
  clientSecret: z.string().min(1).max(500).optional(),
  allowedDomains: z.array(z.string().trim().min(3).max(200)).max(20).default([]),
  enabled: z.boolean().default(true),
  scopes: z.string().trim().min(6).max(200).optional(),
})

function tokensReply(reply: FastifyReply, result: Awaited<ReturnType<AuthService['startVerifiedSession']>>) {
  return reply.code(200).send({
    accessToken: result.tokens.accessToken,
    refreshToken: result.tokens.refreshToken,
    expiresIn: result.tokens.expiresIn,
    tokenType: result.tokens.tokenType,
    user: presentUser(result.user),
  })
}

/** The signed-in caller on a public-listed route, or a 401. */
function signedIn(request: FastifyRequest): Principal | null {
  return request.principal ?? null
}

/** OC-07. Every route below that **changes a second factor** refuses while the
 *  caller is impersonating, for the same reason `change-password` does: a
 *  factor the operator enrolled, or one they removed, outlives the
 *  impersonation window, and either direction hands them a way back into the
 *  account after the record stopped applying — enrolling adds a credential
 *  they hold, and disabling removes the one standing between them and a
 *  stolen password.
 *
 *  The reads (`GET /auth/2fa`, `GET /auth/biometric/credentials`) and the
 *  challenge endpoints are untouched: support needs to be able to *see* that
 *  the person they are helping has two-factor turned on, which is usually the
 *  answer to why they cannot sign in. */
function assertFactorChangeAllowed(request: FastifyRequest): void {
  const principal = request.principal
  if (principal) assertNotImpersonating(principal, 'credentials')
}

function unauthenticatedReply(reply: FastifyReply, request: FastifyRequest) {
  return reply.code(401).send({
    error: { code: 'unauthenticated', message: 'Sign in first.', requestId: request.id },
  })
}

function refusal(reply: FastifyReply, request: FastifyRequest, status: number, message: string) {
  return reply.code(status).send({
    error: { code: status === 403 ? 'forbidden' : status === 401 ? 'unauthenticated' : 'bad_request', message, requestId: request.id },
  })
}

/** Maps the factor modules' refusals onto the shared envelope. */
function handle(reply: FastifyReply, request: FastifyRequest, error: unknown) {
  if (error instanceof ProviderNotConfigured) return unavailable(reply, request, error.message)
  if (error instanceof MfaRefused) {
    return refusal(reply, request, error.code === 'already_enabled' ? 409 : 400, error.message)
  }
  if (error instanceof PasskeyRefused) return refusal(reply, request, 400, error.message)
  if (error instanceof PinRefused) return pinRefusalReply(reply, request, error)
  if (error instanceof SsoRefused) return refusal(reply, request, error.status, error.message)
  return authFailureReply(reply, request, error)
}

export function registerFactorRoutes(app: FastifyInstance, deps: FactorRouteDeps): void {
  const { config, service, mfa, webauthn, sso, customerPin, production } = deps
  const limit = { config: { rateLimit: { max: config.LOGIN_RATE_LIMIT_PER_MINUTE, timeWindow: '1 minute' } } }
  const accountOf = async (principal: Principal) => {
    const user = await service.me(principal)
    return { email: user?.email ?? principal.userId, name: user?.name ?? '' }
  }

  /* ----------------------------------------------------------------- TOTP */

  const totpUnconfigured = (reply: FastifyReply, request: FastifyRequest) =>
    unavailable(
      reply,
      request,
      new ProviderNotConfigured('totp', TOTP_KEYS, 'TOTP two-factor authentication').message +
        ' No secret was generated and nothing was verified.',
    )

  app.get('/auth/2fa', async (request) => mfa.status(principalOf(request)))

  app.post('/auth/2fa/enrol', limit, async (request, reply) => {
    if (!config.totpConfigured) return totpUnconfigured(reply, request)
    assertFactorChangeAllowed(request)
    const principal = signedIn(request)
    if (!principal) return unauthenticatedReply(reply, request)
    try {
      const account = await accountOf(principal)
      return reply.code(200).send(await mfa.enrol(principal, account.email, facts(request)))
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.post('/auth/2fa/confirm', limit, async (request, reply) => {
    assertFactorChangeAllowed(request)
    const body = parse(codeBody, request.body)
    try {
      return reply.code(200).send(await mfa.confirm(principalOf(request), body.code, facts(request)))
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.post('/auth/2fa/disable', limit, async (request, reply) => {
    assertFactorChangeAllowed(request)
    const body = parse(codeBody, request.body)
    try {
      await mfa.disable(principalOf(request), body.code, facts(request))
      return reply.code(204).send()
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.post('/auth/2fa/recovery-codes', limit, async (request, reply) => {
    assertFactorChangeAllowed(request)
    const body = parse(codeBody, request.body)
    try {
      return reply.code(200).send(await mfa.regenerateRecoveryCodes(principalOf(request), body.code, facts(request)))
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.post('/auth/2fa/verify', limit, async (request, reply) => {
    if (!config.totpConfigured) return totpUnconfigured(reply, request)
    const body = parse(verifyBody, request.body)
    try {
      /* A sign-in, so it carries the device correlator the new-device alert is
       * recorded against (OC-05/T22) — a second factor must not make a device
       * invisible to the alert that a password sign-in would have raised. */
      return tokensReply(reply, await mfa.redeem(body, signInFacts(request, reply, production)))
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  /* ------------------------------------------------------------- passkeys */

  app.post('/auth/biometric/enrol', limit, async (request, reply) => {
    assertFactorChangeAllowed(request)
    try {
      if (!config.webauthnConfigured) return await webauthn.authenticationOptions() // throws the 503
      const principal = signedIn(request)
      if (!principal) return unauthenticatedReply(reply, request)
      return reply.code(200).send(await webauthn.registrationOptions(principal, await accountOf(principal)))
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.post('/auth/biometric/enrol/verify', limit, async (request, reply) => {
    assertFactorChangeAllowed(request)
    const body = parse(passkeyRegisterBody, request.body)
    try {
      const principal = principalOf(request)
      /* A customer's passkey can sign estimates, so adding one is a credential
       * change like setting a PIN: it needs a fresh code to the account's own
       * phone, consumed before anything is stored. Without it a stolen session
       * could enrol its own authenticator and sign with it. Staff enrolment is
       * unchanged — staff passkeys sign nothing on a customer's behalf. */
      if (isCustomerPrincipal(principal)) {
        if (!body.otpChallengeId || !body.otpCode) {
          return refusal(reply, request, 401, 'Adding a passkey needs a fresh code. Request one and enter it.')
        }
        await customerPin.consumeCredentialCode(principal, body.otpChallengeId, body.otpCode)
      }
      const created = await webauthn.register(
        principal,
        { challengeId: body.challengeId, response: body.response as unknown as RegistrationResponseJSON, name: body.name },
        facts(request),
      )
      return reply.code(201).send(created)
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.post('/auth/biometric/challenge', limit, async (request, reply) => {
    try {
      return reply.code(200).send(await webauthn.authenticationOptions())
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  /* A punch-time challenge, bound to the signed-in caller and scoped to their
   * own passkeys. Authenticated (not public-listed): the caller must already be
   * signed in. */
  app.post('/auth/biometric/punch-challenge', async (request, reply) => {
    try {
      return reply.code(200).send(await webauthn.punchOptions(principalOf(request)))
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.post('/auth/biometric/verify', limit, async (request, reply) => {
    if (!config.webauthnConfigured) return handle(reply, request, new ProviderNotConfigured('webauthn', ['WEBAUTHN_RP_ID', 'WEBAUTHN_ORIGIN'], 'WebAuthn / biometric sign-in'))
    const body = parse(passkeyVerifyBody, request.body)
    try {
      const result = await webauthn.authenticate(
        { challengeId: body.challengeId, response: body.response as unknown as AuthenticationResponseJSON },
        signInFacts(request, reply, production),
      )
      return tokensReply(reply, result)
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.get('/auth/biometric/credentials', async (request) => ({ credentials: await webauthn.list(principalOf(request)) }))

  app.delete('/auth/biometric/credentials/:id', async (request, reply) => {
    assertFactorChangeAllowed(request)
    const { id } = request.params as { id: string }
    const removed = await webauthn.remove(principalOf(request), id, facts(request))
    if (!removed) {
      return reply.code(404).send({ error: { code: 'not_found', message: 'Passkey not found.', requestId: request.id } })
    }
    return reply.code(204).send()
  })

  /* ------------------------------------------------------------------ SSO */

  app.post('/auth/sso/start', limit, async (request, reply) => {
    try {
      if (!config.ssoConfigured) return await sso.start({ orgSlug: '', redirectUri: '' }) // throws the 503
      const body = parse(ssoStartBody, request.body)
      return reply.code(200).send(await sso.start(body))
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.post('/auth/sso/callback', limit, async (request, reply) => {
    try {
      if (!config.ssoConfigured) return await sso.callback({ code: '', state: '' }, facts(request)) // throws the 503
      const body = parse(ssoCallbackBody, request.body)
      return tokensReply(reply, await sso.callback(body, signInFacts(request, reply, production)))
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.get('/admin/sso', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'v')
    return { provider: await sso.getOrgIdp(principal), perOrganizationAvailable: config.encryptionConfigured }
  })

  app.put('/admin/sso', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'e')
    /* OC-07, and the sharpest version of the credentials rule: the tenant's
     * identity provider *is* a credential. An operator who could point it at
     * an IdP they control could mint a verified-email assertion for any user
     * here and walk back in through SSO's identity linking long after the
     * impersonation window shut. Reviewer finding on #154. */
    assertFactorChangeAllowed(request)
    const body = parse(idpBody, request.body)
    try {
      return reply.code(200).send({ provider: await sso.putOrgIdp(principal, body, facts(request)) })
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.delete('/admin/sso', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'e')
    /* Removing the provider is the same authority as replacing it, and the
     * same hole: it decides how this tenant's people prove who they are. */
    assertFactorChangeAllowed(request)
    const removed = await sso.deleteOrgIdp(principal, facts(request))
    return reply.code(removed ? 204 : 404).send()
  })
}
