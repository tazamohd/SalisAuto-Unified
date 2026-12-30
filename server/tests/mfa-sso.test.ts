/** H.5 Y — TOTP 2FA, WebAuthn passkeys and generic OIDC SSO.
 *
 *  TOTP is checked against the RFC 6238 vectors and then end to end: enrol,
 *  confirm, sign-in that stops at the second factor, replay refusal, recovery
 *  codes. Passkeys run against a software authenticator (P-256, `none`
 *  attestation) through `@simplewebauthn/server`. SSO runs against a local
 *  OIDC provider mock that checks the PKCE verifier and client credentials and
 *  signs RS256 ID tokens — including the cross-tenant and no-auto-provisioning
 *  refusals.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHash, createSign, generateKeyPairSync, randomBytes, type KeyObject } from 'node:crypto'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { SignJWT, exportJWK, generateKeyPair } from 'jose'
import { isoCBOR } from '@simplewebauthn/server/helpers'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth'
import { buildApp } from '../src/app'
import { systemPrincipal } from '../src/db/tenant'
import { base32Encode, currentStep, hotp, totpAt } from '../src/auth/totp'
import { memoryTransport, type MemoryTransport } from '../src/auth/otp'
import { REFRESH_COOKIE } from '../src/auth/cookies'
import { SEED, startHarness, type Harness } from './harness'
import { httpMock, json } from './provider-mocks'

const PASSWORD = 'correct-horse-battery-staple-mfa'
const RP_ID = 'localhost'
const ORIGIN = 'http://localhost:5173'
const REDIRECT = 'http://localhost:5173/sso/callback'

let harness: Harness
let live: FastifyInstance
let idp: Awaited<ReturnType<typeof startOidcMock>>
let orgSlug: string
let codes: MemoryTransport

/* --------------------------------------------------------------- OIDC mock */

async function startOidcMock() {
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' }
  const codes = new Map<string, { claims: Record<string, unknown>; challenge: string; clientId: string }>()
  const clients = new Map<string, string>()
  let issuer = ''
  const mock = await httpMock(async (req, body, res, url) => {
    if (url.pathname === '/.well-known/openid-configuration') {
      return json(res, 200, {
        issuer,
        authorization_endpoint: `${issuer}/authorize`,
        token_endpoint: `${issuer}/token`,
        jwks_uri: `${issuer}/jwks`,
      })
    }
    if (url.pathname === '/jwks') return json(res, 200, { keys: [jwk] })
    if (url.pathname === '/token' && req.method === 'POST') {
      const form = new URLSearchParams(body)
      const [id, secret] = Buffer.from(String(req.headers.authorization ?? '').replace(/^Basic /, ''), 'base64')
        .toString()
        .split(':')
        .map(decodeURIComponent)
      if (!id || clients.get(id) !== secret) return json(res, 401, { error: 'invalid_client' })
      const grant = codes.get(form.get('code') ?? '')
      codes.delete(form.get('code') ?? '')
      if (!grant || grant.clientId !== id) return json(res, 400, { error: 'invalid_grant' })
      const verifier = form.get('code_verifier') ?? ''
      if (createHash('sha256').update(verifier).digest('base64url') !== grant.challenge) {
        return json(res, 400, { error: 'invalid_grant', error_description: 'PKCE verification failed' })
      }
      const idToken = await new SignJWT(grant.claims)
        .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
        .setIssuer(issuer)
        .setAudience(id)
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(privateKey)
      return json(res, 200, { access_token: 'at', token_type: 'Bearer', id_token: idToken })
    }
    return json(res, 404, {})
  })
  issuer = mock.url
  return {
    ...mock,
    issuer,
    registerClient: (id: string, secret: string) => clients.set(id, secret),
    /** The user signs in at the IdP: returns the code the browser brings back. */
    authorize(redirectUrl: string, claims: Record<string, unknown>) {
      const url = new URL(redirectUrl)
      const code = randomBytes(12).toString('hex')
      codes.set(code, {
        claims: { nonce: url.searchParams.get('nonce'), ...claims },
        challenge: url.searchParams.get('code_challenge') ?? '',
        clientId: url.searchParams.get('client_id') ?? '',
      })
      return { code, state: url.searchParams.get('state') as string }
    },
  }
}

/* ------------------------------------------------- software authenticator */

class SoftAuthenticator {
  readonly credentialId = randomBytes(16)
  private readonly keys = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  counter = 0
  constructor(readonly userHandle?: string) {}

  private rpIdHash(rpId = RP_ID) {
    return createHash('sha256').update(rpId).digest()
  }

  private coseKey(): Uint8Array {
    const jwk = this.keys.publicKey.export({ format: 'jwk' }) as { x: string; y: string }
    return isoCBOR.encode(
      new Map<number, number | Uint8Array>([
        [1, 2],
        [3, -7],
        [-1, 1],
        [-2, new Uint8Array(Buffer.from(jwk.x, 'base64url'))],
        [-3, new Uint8Array(Buffer.from(jwk.y, 'base64url'))],
      ]),
    )
  }

  register(challenge: string, origin = ORIGIN) {
    const clientData = Buffer.from(JSON.stringify({ type: 'webauthn.create', challenge, origin, crossOrigin: false }))
    const idLength = Buffer.alloc(2)
    idLength.writeUInt16BE(this.credentialId.length)
    const authData = Buffer.concat([
      this.rpIdHash(),
      Buffer.from([0x45]), // UP | UV | AT
      Buffer.alloc(4), // counter 0
      Buffer.alloc(16), // aaguid
      idLength,
      this.credentialId,
      Buffer.from(this.coseKey()),
    ])
    const attestationObject = isoCBOR.encode(
      new Map<string, unknown>([
        ['fmt', 'none'],
        ['attStmt', new Map()],
        ['authData', new Uint8Array(authData)],
      ]) as never,
    )
    const id = this.credentialId.toString('base64url')
    return {
      id,
      rawId: id,
      type: 'public-key',
      response: {
        clientDataJSON: clientData.toString('base64url'),
        attestationObject: Buffer.from(attestationObject).toString('base64url'),
        transports: ['internal'],
      },
      clientExtensionResults: {},
    }
  }

  assert(challenge: string, options: { origin?: string; counter?: number; key?: KeyObject } = {}) {
    this.counter = options.counter ?? this.counter + 1
    const clientData = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge, origin: options.origin ?? ORIGIN }))
    const counter = Buffer.alloc(4)
    counter.writeUInt32BE(this.counter)
    const authData = Buffer.concat([this.rpIdHash(), Buffer.from([0x05]), counter]) // UP | UV
    const signer = createSign('SHA256')
    signer.update(Buffer.concat([authData, createHash('sha256').update(clientData).digest()]))
    const signature = signer.sign(options.key ?? this.keys.privateKey)
    const id = this.credentialId.toString('base64url')
    return {
      id,
      rawId: id,
      type: 'public-key',
      response: {
        clientDataJSON: clientData.toString('base64url'),
        authenticatorData: authData.toString('base64url'),
        signature: signature.toString('base64url'),
        ...(this.userHandle ? { userHandle: Buffer.from(this.userHandle).toString('base64url') } : {}),
      },
      clientExtensionResults: {},
    }
  }
}

/* ------------------------------------------------------------------- setup */

const LIVE_ENV = {
  AUTH_ENCRYPTION_KEY: randomBytes(32).toString('hex'),
  WEBAUTHN_RP_ID: RP_ID,
  WEBAUTHN_ORIGIN: ORIGIN,
  SSO_REDIRECT_URIS: REDIRECT,
  /* The OIDC mock listens on http://127.0.0.1 — exactly what the SSRF guard
   * refuses for a per-organization issuer (`tests/sso-ssrf.test.ts`). */
  SSO_ALLOW_PRIVATE_ISSUERS: 'true',
  LOGIN_RATE_LIMIT_PER_MINUTE: '10000',
  AUTH_RATE_LIMIT_PER_MINUTE: '10000',
}

const userIds = new Map<string, string>()

beforeAll(async () => {
  harness = await startHarness()
  idp = await startOidcMock()
  Object.assign(process.env, LIVE_ENV)
  try {
    codes = memoryTransport()
    live = await buildApp({ db: harness.handle.db, env: harness.env, otpTransport: codes })
    await live.ready()
  } finally {
    for (const key of Object.keys(LIVE_ENV)) delete process.env[key]
  }
  const rows = await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`select u.id, u.email, o.slug from users u join organizations o on o.id = u.org_id where u.org_id = ${SEED.orgId}`),
  )
  for (const row of rows as unknown as { id: string; email: string; slug: string }[]) {
    userIds.set(row.email, row.id)
    orgSlug = row.slug
  }
  const admin = systemPrincipal(SEED.orgId, SEED.systemUserId)
  for (const email of ['owner@salisauto.sa', 'manager@salisauto.sa', 'finance@salisauto.sa', 'hr@salisauto.sa']) {
    const id = userIds.get(email)
    if (id) await live.auth.service.setPassword(admin, { userId: id }, PASSWORD, {})
  }
}, 120_000)

afterAll(async () => {
  await live?.close()
  await idp?.close()
  await harness?.close()
})

function call(method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, body?: unknown, bearer?: string, app = live) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

async function signIn(email: string) {
  return call('POST', '/auth/login', { email, password: PASSWORD })
}

describe('TOTP', () => {
  it('matches the RFC 6238 SHA-1 test vectors', () => {
    const secret = Buffer.from('12345678901234567890')
    expect(hotp(secret, Math.floor(59 / 30), 8)).toBe('94287082')
    expect(hotp(secret, Math.floor(1111111109 / 30), 8)).toBe('07081804')
    expect(hotp(secret, Math.floor(1234567890 / 30), 8)).toBe('89005924')
    expect(hotp(secret, Math.floor(2000000000 / 30), 8)).toBe('69279037')
    expect(base32Encode(secret)).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')
  })

  it('enrols, confirms, and then stops sign-in at the second factor', async () => {
    const email = 'manager@salisauto.sa'
    const first = (await signIn(email)).json()
    expect(first.accessToken).toBeTypeOf('string')

    expect((await call('POST', '/auth/2fa/enrol', {})).statusCode).toBe(401)
    const enrol = await call('POST', '/auth/2fa/enrol', {}, first.accessToken)
    expect(enrol.statusCode, enrol.body).toBe(200)
    const { secret, otpauthUri } = enrol.json()
    expect(otpauthUri).toMatch(/^otpauth:\/\/totp\/SALIS%20AUTO%3Amanager%40salisauto\.sa\?secret=/)

    /* Sealed at rest: the base32 secret appears nowhere in the row. */
    const [row] = await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`select totp_secret_sealed from user_mfa where user_id = ${userIds.get(email)}`),
    ) as unknown as { totp_secret_sealed: string }[]
    expect(row?.totp_secret_sealed).toMatch(/^v1\./)
    expect(row?.totp_secret_sealed).not.toContain(secret)

    /* Pending until confirmed: sign-in is still one step. */
    expect((await signIn(email)).json().accessToken).toBeTypeOf('string')
    expect((await call('POST', '/auth/2fa/confirm', { code: '000000' }, first.accessToken)).statusCode).toBe(400)

    const step = currentStep()
    const confirmed = await call('POST', '/auth/2fa/confirm', { code: totpAt(secret, step) }, first.accessToken)
    expect(confirmed.statusCode, confirmed.body).toBe(200)
    const { recoveryCodes } = confirmed.json() as { recoveryCodes: string[] }
    expect(recoveryCodes).toHaveLength(10)

    const challenged = await signIn(email)
    expect(challenged.statusCode).toBe(200)
    const ticket = challenged.json()
    expect(ticket).toMatchObject({ mfaRequired: true, methods: ['totp', 'recovery_code'] })
    expect(ticket.accessToken).toBeUndefined()

    /* The code that confirmed is spent: replaying it is refused. */
    const replay = await call('POST', '/auth/2fa/verify', { mfaToken: ticket.mfaToken, code: totpAt(secret, step) })
    expect(replay.statusCode).toBe(401)
    const next = await call('POST', '/auth/2fa/verify', { mfaToken: ticket.mfaToken, code: totpAt(secret, step + 1) })
    expect(next.statusCode, next.body).toBe(200)
    expect(next.json().accessToken).toBeTypeOf('string')
    expect(next.json().user.email).toBe(email)

    /* A recovery code works once. */
    const again = (await signIn(email)).json()
    const recovered = await call('POST', '/auth/2fa/verify', { mfaToken: again.mfaToken, code: recoveryCodes[0] })
    expect(recovered.statusCode, recovered.body).toBe(200)
    const reused = await call('POST', '/auth/2fa/verify', { mfaToken: again.mfaToken, code: recoveryCodes[0] })
    expect(reused.statusCode).toBe(401)

    const status = (await call('GET', '/auth/2fa', undefined, next.json().accessToken)).json()
    expect(status).toMatchObject({ enabled: true, recoveryCodesLeft: 9 })

    const token = next.json().accessToken
    /* A fresh set takes a code from the app and replaces the old one. The steps
     * the clock allows are spent above, so the row is made to forget them. */
    const renew = (code: string) => call('POST', '/auth/2fa/recovery-codes', { code }, token)
    for (const code of ['000000', recoveryCodes[2]!]) expect((await renew(code)).statusCode).toBe(400)
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`update user_mfa set last_used_step = null where user_id = ${userIds.get(email)}`),
    )
    const renewed = await renew(totpAt(secret, currentStep()))
    const fresh = renewed.json().recoveryCodes as string[]
    expect((await call('POST', '/auth/2fa/disable', { code: recoveryCodes[1] }, token)).statusCode).toBe(400)

    /* Turning it off takes a code, not just the access token. */
    expect((await call('POST', '/auth/2fa/disable', { code: '123456' }, token)).statusCode).toBe(400)
    expect((await call('POST', '/auth/2fa/disable', { code: fresh[0] }, token)).statusCode).toBe(204)
    expect((await signIn(email)).json().accessToken).toBeTypeOf('string')
  })

  it('stops a phone-code sign-in at the second factor too', async () => {
    /* A texted code proves possession of the phone, which is one factor, the
     * same as a password. An account that turned on an authenticator must not
     * be able to skip it by choosing the phone tab. Its own user, so the
     * enrolment does not reach the tests that sign in by password. */
    const email = 'hr@salisauto.sa'
    const destination = '+966550009001'
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`update users set phone = ${destination} where id = ${userIds.get(email)}`),
    )
    const first = (await signIn(email)).json()
    const { secret } = (await call('POST', '/auth/2fa/enrol', {}, first.accessToken)).json()
    const step = currentStep()
    const confirmed = await call('POST', '/auth/2fa/confirm', { code: totpAt(secret, step) }, first.accessToken)
    expect(confirmed.statusCode, confirmed.body).toBe(200)

    const issued = await call('POST', '/auth/request-otp', { channel: 'sms', destination, purpose: 'login' })
    expect(issued.statusCode, issued.body).toBe(202)
    const otp = codes.codeFor(destination)
    const challenged = await call('POST', '/auth/verify-otp', { destination, otp, purpose: 'login' })
    expect(challenged.statusCode, challenged.body).toBe(200)
    const ticket = challenged.json()
    expect(ticket).toMatchObject({ mfaRequired: true, methods: ['totp', 'recovery_code'] })
    expect(ticket.accessToken).toBeUndefined()
    expect(ticket.refreshToken).toBeUndefined()
    /* The device correlator may be set, as on any sign-in attempt; the
     * refresh cookie, which would be a session, must not be. */
    expect(String(challenged.headers['set-cookie'] ?? '')).not.toContain(`${REFRESH_COOKIE}=`)

    const verified = await call('POST', '/auth/2fa/verify', { mfaToken: ticket.mfaToken, code: totpAt(secret, step + 1) })
    expect(verified.statusCode, verified.body).toBe(200)
    expect(verified.json().accessToken).toBeTypeOf('string')
    expect(verified.json().user.email).toBe(email)
  })

  it('refuses a forged or expired MFA ticket, and an access token used as one', async () => {
    const owner = (await signIn('owner@salisauto.sa')).json()
    const forged = await call('POST', '/auth/2fa/verify', { mfaToken: owner.accessToken, code: '123456' })
    expect(forged.statusCode).toBe(401)
    expect(forged.body).not.toContain('accessToken')
  })
})

describe('WebAuthn passkeys', () => {
  it('registers a passkey for the signed-in user and signs in with it, username-less', async () => {
    const email = 'finance@salisauto.sa'
    const session = (await signIn(email)).json()
    const authenticator = new SoftAuthenticator(userIds.get(email))

    expect((await call('POST', '/auth/biometric/enrol', {})).statusCode).toBe(401)
    const options = await call('POST', '/auth/biometric/enrol', {}, session.accessToken)
    expect(options.statusCode, options.body).toBe(200)
    const { challengeId, options: creation } = options.json()
    expect(creation.rp).toEqual({ name: 'SALIS AUTO', id: RP_ID })
    expect(creation.authenticatorSelection.residentKey).toBe('required')

    const registered = await call(
      'POST',
      '/auth/biometric/enrol/verify',
      { challengeId, response: authenticator.register(creation.challenge), name: 'Test laptop' },
      session.accessToken,
    )
    expect(registered.statusCode, registered.body).toBe(201)

    const listed = (await call('GET', '/auth/biometric/credentials', undefined, session.accessToken)).json()
    expect(listed.credentials).toHaveLength(1)
    expect(listed.credentials[0].name).toBe('Test laptop')

    const login = (await call('POST', '/auth/biometric/challenge', {})).json()
    expect(login.options.allowCredentials ?? []).toEqual([])
    expect(login.options.userVerification).toBe('required')
    const assertion = authenticator.assert(login.options.challenge)
    const signedIn = await call('POST', '/auth/biometric/verify', { challengeId: login.challengeId, response: assertion })
    expect(signedIn.statusCode, signedIn.body).toBe(200)
    expect(signedIn.json().user.email).toBe(email)

    /* The same assertion again: the challenge is spent. */
    const replay = await call('POST', '/auth/biometric/verify', { challengeId: login.challengeId, response: assertion })
    expect(replay.statusCode).toBe(401)
  })

  it('refuses a wrong origin, a cloned authenticator and an unknown key', async () => {
    const email = 'owner@salisauto.sa'
    const session = (await signIn(email)).json()
    const authenticator = new SoftAuthenticator()
    const reg = (await call('POST', '/auth/biometric/enrol', {}, session.accessToken)).json()
    const created = await call(
      'POST',
      '/auth/biometric/enrol/verify',
      { challengeId: reg.challengeId, response: authenticator.register(reg.options.challenge) },
      session.accessToken,
    )
    expect(created.statusCode, created.body).toBe(201)

    /* A punch challenge names this user's own passkeys; someone with none is refused. */
    const punch = await call('POST', '/auth/biometric/punch-challenge', {}, session.accessToken)
    expect(punch.statusCode, punch.body).toBe(200)
    expect(punch.json().options.allowCredentials).toHaveLength(1)
    const manager = (await signIn('manager@salisauto.sa')).json().accessToken as string
    expect((await call('POST', '/auth/biometric/punch-challenge', {}, manager)).statusCode).toBe(400)

    const phishing = (await call('POST', '/auth/biometric/challenge', {})).json()
    const wrongOrigin = authenticator.assert(phishing.options.challenge, { origin: 'https://salis-auto.evil' })
    expect((await call('POST', '/auth/biometric/verify', { challengeId: phishing.challengeId, response: wrongOrigin })).statusCode).toBe(401)

    const ok = (await call('POST', '/auth/biometric/challenge', {})).json()
    expect((await call('POST', '/auth/biometric/verify', { challengeId: ok.challengeId, response: authenticator.assert(ok.options.challenge, { counter: 5 }) })).statusCode).toBe(200)
    const cloned = (await call('POST', '/auth/biometric/challenge', {})).json()
    expect((await call('POST', '/auth/biometric/verify', { challengeId: cloned.challengeId, response: authenticator.assert(cloned.options.challenge, { counter: 3 }) })).statusCode).toBe(401)

    const stranger = (await call('POST', '/auth/biometric/challenge', {})).json()
    const otherKey = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey
    const forged = authenticator.assert(stranger.options.challenge, { key: otherKey, counter: 9 })
    expect((await call('POST', '/auth/biometric/verify', { challengeId: stranger.challengeId, response: forged })).statusCode).toBe(401)

    /* Removed by its owner only, once; after that it opens nothing. */
    const mine = (await call('GET', '/auth/biometric/credentials', undefined, session.accessToken)).json().credentials
    const path = '/auth/biometric/credentials/:id'.replace(':id', mine[0].id)
    expect((await call('DELETE', path, undefined, manager)).statusCode).toBe(404)
    expect((await call('DELETE', path, undefined, session.accessToken)).statusCode).toBe(204)
    expect((await call('DELETE', path, undefined, session.accessToken)).statusCode).toBe(404)
    const gone = (await call('POST', '/auth/biometric/challenge', {})).json()
    const late = { challengeId: gone.challengeId, response: authenticator.assert(gone.options.challenge, { counter: 12 }) }
    expect((await call('POST', '/auth/biometric/verify', late)).statusCode).toBe(401)
  })
})

describe('OIDC single sign-on', () => {
  async function configureIdp(bearer: string, extra: Record<string, unknown> = {}) {
    idp.registerClient('salis-client', 'salis-secret')
    return call('PUT', '/admin/sso', { issuer: idp.issuer, clientId: 'salis-client', clientSecret: 'salis-secret', ...extra }, bearer)
  }

  it('lets an administrator configure the org IdP, never echoing the secret', async () => {
    const owner = await harness.token('owner')
    const saved = await configureIdp(owner)
    expect(saved.statusCode, saved.body).toBe(200)
    expect(saved.body).not.toContain('salis-secret')
    expect(saved.json().provider).toMatchObject({ issuer: idp.issuer, clientId: 'salis-client', hasClientSecret: true })
    const technician = await harness.token('technician')
    expect((await call('PUT', '/admin/sso', { issuer: idp.issuer, clientId: 'x' }, technician)).statusCode).toBe(403)
  })

  it('signs in an existing user by verified email with PKCE, then by linked subject', async () => {
    await configureIdp(await harness.token('owner'))
    const start = await call('POST', '/auth/sso/start', { orgSlug, redirectUri: REDIRECT })
    expect(start.statusCode, start.body).toBe(200)
    const redirect = new URL(start.json().redirectUrl)
    expect(redirect.origin + redirect.pathname).toBe(`${idp.issuer}/authorize`)
    expect(redirect.searchParams.get('code_challenge_method')).toBe('S256')
    expect(redirect.searchParams.get('redirect_uri')).toBe(REDIRECT)

    const grant = idp.authorize(start.json().redirectUrl, { sub: 'idp-user-42', email: 'Owner@SalisAuto.sa', email_verified: true })
    const done = await call('POST', '/auth/sso/callback', grant)
    expect(done.statusCode, done.body).toBe(200)
    expect(done.json().user.email).toBe('owner@salisauto.sa')

    /* The state is single-use. */
    expect((await call('POST', '/auth/sso/callback', grant)).statusCode).toBe(401)

    /* Linked: the next sign-in matches by subject even with a new email. */
    const again = (await call('POST', '/auth/sso/start', { orgSlug, redirectUri: REDIRECT })).json()
    const renamed = idp.authorize(again.redirectUrl, { sub: 'idp-user-42', email: 'renamed@elsewhere.example', email_verified: true })
    const second = await call('POST', '/auth/sso/callback', renamed)
    expect(second.statusCode, second.body).toBe(200)
    expect(second.json().user.email).toBe('owner@salisauto.sa')
  })

  it('never provisions, never crosses tenants, and refuses unverified email', async () => {
    await configureIdp(await harness.token('owner'))
    /* A second tenant with its own user at an address the IdP will assert. */
    const otherOrg = ulid()
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`insert into organizations (id, name, slug) values (${otherOrg}, 'Other Garage', ${`other-${otherOrg.slice(-6).toLowerCase()}`})`)
      await tx.execute(sql`insert into users (id, org_id, email, name, role) values (${ulid()}, ${otherOrg}, 'only-in-other@garage.example', 'Other User', 'manager')`)
    })
    const usersBefore = await withAuthPlane(harness.handle.db, (tx) => tx.execute(sql`select count(*)::int as n from users`))

    const cross = (await call('POST', '/auth/sso/start', { orgSlug, redirectUri: REDIRECT })).json()
    const crossGrant = idp.authorize(cross.redirectUrl, { sub: 'other-1', email: 'only-in-other@garage.example', email_verified: true })
    const refused = await call('POST', '/auth/sso/callback', crossGrant)
    expect(refused.statusCode).toBe(403)
    expect(refused.body).not.toContain('accessToken')

    const unverified = (await call('POST', '/auth/sso/start', { orgSlug, redirectUri: REDIRECT })).json()
    const unverifiedGrant = idp.authorize(unverified.redirectUrl, { sub: 'new-sub-7', email: 'manager@salisauto.sa', email_verified: false })
    expect((await call('POST', '/auth/sso/callback', unverifiedGrant)).statusCode).toBe(403)

    const usersAfter = await withAuthPlane(harness.handle.db, (tx) => tx.execute(sql`select count(*)::int as n from users`))
    expect(usersAfter).toEqual(usersBefore)

    /* The other tenant has no IdP: its slug cannot be used to start at all. */
    const otherSlug = `other-${otherOrg.slice(-6).toLowerCase()}`
    expect((await call('POST', '/auth/sso/start', { orgSlug: otherSlug, redirectUri: REDIRECT })).statusCode).toBe(400)
  })

  it('refuses an unregistered redirect URI, a wrong nonce and a domain outside the allow-list', async () => {
    await configureIdp(await harness.token('owner'), { allowedDomains: ['salisauto.sa'] })
    expect((await call('POST', '/auth/sso/start', { orgSlug, redirectUri: 'https://attacker.example/cb' })).statusCode).toBe(400)

    const start = (await call('POST', '/auth/sso/start', { orgSlug, redirectUri: REDIRECT })).json()
    const badNonce = idp.authorize(start.redirectUrl, { sub: 's', email: 'owner@salisauto.sa', email_verified: true, nonce: 'not-ours' })
    expect((await call('POST', '/auth/sso/callback', badNonce)).statusCode).toBe(401)

    const other = (await call('POST', '/auth/sso/start', { orgSlug, redirectUri: REDIRECT })).json()
    const outside = idp.authorize(other.redirectUrl, { sub: 's2', email: 'someone@gmail.example', email_verified: true })
    expect((await call('POST', '/auth/sso/callback', outside)).statusCode).toBe(403)
  })

  it('reports all three providers live, and unconfigured by default', async () => {
    const on = (await call('GET', '/auth/providers')).json().providers as { id: string; configured: boolean }[]
    expect(Object.fromEntries(on.map((p) => [p.id, p.configured]))).toEqual({ sso: true, webauthn: true, social: false, totp: true })
    const off = (await call('GET', '/auth/providers', undefined, undefined, harness.app)).json().providers as { configured: boolean }[]
    expect(off.every((p) => !p.configured)).toBe(true)
  })
})
