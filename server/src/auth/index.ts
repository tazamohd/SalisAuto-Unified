/** Authentication, assembled.
 *
 *  One function builds the whole module from the pieces so that `app.ts` gains
 *  a single call rather than a wiring diagram, and so a test can build the same
 *  service against the same configuration without going through HTTP.
 */
import type { FastifyInstance } from 'fastify'
import type { Database } from '../db/client'
import type { Env } from '../env'
import { memoryAlerts, unconfiguredAlerts, type MemoryAlerts, type SecurityAlertSink } from './alerts'
import { assertOtpTransportAllowed, loadAuthConfig, type AuthConfig } from './config'
import { memoryTransport, transportFor, type MemoryTransport, type OtpTransport } from './otp'
import { buildProviders, type Providers } from './providers'
import { registerAuthRoutes } from './routes'
import { registerFactorRoutes } from './factor-routes'
import { createMfaService, type MfaService } from './mfa'
import { createSsoService, type SsoService } from './sso'
import { createWebAuthnService, type WebAuthnService } from './webauthn'
import { createCustomerPinService, type CustomerPinService } from './customer-pin'
import { registerCustomerPinRoutes } from './customer-pin-routes'
import { createSignInNumberService, type SignInNumberService } from './sign-in-number'
import { registerSignInNumberRoutes } from './sign-in-number-routes'
import { createAuthService, LoginThrottle, type AuthService } from './service'
import { createTokenSigner, type TokenSigner } from './tokens'

export { isPublicAuthPath } from './routes'
export { withAuthPlane, sessionPrincipal } from './context'
export { loadAuthConfig } from './config'
export type { AuthConfig } from './config'
export type { AuthService } from './service'
export { AuthFailure, LockedOut } from './service'
export { hashPassword, verifyPassword, checkPasswordPolicy, needsRehash, MIN_PASSWORD_LENGTH } from './password'
export { memoryTransport } from './otp'
export type { MemoryTransport, OtpTransport } from './otp'
export { AlertUndeliverable, memoryAlerts, unconfiguredAlerts } from './alerts'
export type { MemoryAlerts, NewDeviceAlert, SecurityAlertSink } from './alerts'
export { DEVICE_COOKIE } from './devices'
export { providerStatus } from './providers'

export interface AuthModule {
  service: AuthService
  config: AuthConfig
  signer: TokenSigner
  transport: OtpTransport
  alerts: SecurityAlertSink
  providers: Providers
  mfa: MfaService
  webauthn: WebAuthnService
  /** The customer PIN: an alternative to a texted code (`customer-pin.ts`). */
  customerPin: CustomerPinService
  /** A staff member's own phone sign-in number (`sign-in-number.ts`). */
  signInNumber: SignInNumberService
  sso: SsoService
  /** Carried so `registerAuth` can mark the refresh cookie `Secure` even on a
   *  loopback host in production. */
  production: boolean
}

export interface BuildAuthOptions {
  db: Database
  env: Env
  /** Overrides the environment's transport. The test suite passes a memory
   *  transport so a suite can complete a code flow; nothing else should. */
  transport?: OtpTransport
  /** The provider-backed transport `OTP_TRANSPORT=live` selects, assembled by
   *  `app.ts` from the messaging and email integrations. */
  liveTransport?: OtpTransport
  /** Where new-device sign-in alerts go (OC-05/T22). `app.ts` passes the email
   *  adapter; a test passes `memoryAlerts()`. Omitted, the refusing sink
   *  records the alert as undelivered rather than pretending. */
  alerts?: SecurityAlertSink
  log?: (line: string) => void
}

export function buildAuth(options: BuildAuthOptions): AuthModule {
  const config = loadAuthConfig()
  /* A test override (`options.transport`) is allowed; the deployment's own
   * configured transport is held to the environment rule. */
  if (!options.transport) assertOtpTransportAllowed(config, options.env.APP_ENV)
  const signer = createTokenSigner({
    secret: options.env.JWT_SECRET ?? '',
    issuer: options.env.JWT_ISSUER,
    audience: options.env.JWT_AUDIENCE,
    accessTokenTtlSeconds: config.accessTokenTtlSeconds,
    refreshTokenTtlSeconds: config.refreshTokenTtlSeconds,
    rememberMeTokenTtlSeconds: config.rememberMeTokenTtlSeconds,
  })
  const transport =
    options.transport ??
    transportFor(config, options.log ?? ((line) => process.stderr.write(`${line}\n`)), options.liveTransport)
  const providers = buildProviders()
  const throttle = new LoginThrottle(options.db, config)
  const alerts = options.alerts ?? unconfiguredAlerts
  const service = createAuthService({
    db: options.db,
    config,
    signer,
    transport,
    throttle,
    alerts,
    /* The test account's role switch is a development and QA instrument; a
     * production process refuses it outright (S0-T4). */
    allowRoleSwitch: options.env.NODE_ENV !== 'production',
  })
  const mfa = createMfaService({ db: options.db, config, signer, service, throttle })
  const webauthn = createWebAuthnService({ db: options.db, config, service })
  const customerPin = createCustomerPinService({ db: options.db, config, service, transport })
  const signInNumber = createSignInNumberService({ db: options.db, config, transport, throttle })
  const sso = createSsoService({
    db: options.db,
    config,
    service,
    /* A local IdP mock on http://127.0.0.1 is a development and test
     * instrument; production refuses it whatever the flag says. */
    allowPrivateIssuers: config.SSO_ALLOW_PRIVATE_ISSUERS && options.env.NODE_ENV !== 'production',
  })
  return {
    service,
    config,
    signer,
    transport,
    alerts,
    providers,
    mfa,
    webauthn,
    customerPin,
    signInNumber,
    sso,
    production: options.env.NODE_ENV === 'production',
  }
}

export function registerAuth(app: FastifyInstance, module: AuthModule): void {
  registerAuthRoutes(app, {
    service: module.service,
    config: module.config,
    providers: module.providers,
    customerPin: module.customerPin,
    production: module.production,
  })
  registerCustomerPinRoutes(app, { config: module.config, customerPin: module.customerPin })
  registerSignInNumberRoutes(app, { config: module.config, signInNumber: module.signInNumber })
  registerFactorRoutes(app, {
    config: module.config,
    service: module.service,
    mfa: module.mfa,
    webauthn: module.webauthn,
    sso: module.sso,
    customerPin: module.customerPin,
    production: module.production,
  })
}

/** Convenience for a suite that wants the whole module with a capturable
 *  transport. */
export function buildAuthForTests(
  options: BuildAuthOptions,
): AuthModule & { codes: MemoryTransport; alerts: MemoryAlerts } {
  const codes = memoryTransport()
  const alerts = memoryAlerts()
  const module = buildAuth({ ...options, transport: codes, alerts })
  return { ...module, codes, alerts }
}
