/** SSRF guard on per-organization OIDC issuers (`auth/sso.ts`,
 *  `security/outbound-url.ts`).
 *
 *  An org owner names the issuer; the server fetches its discovery document
 *  and later calls the token and JWKS endpoints that document names. Each of
 *  those must be https on a public address — checked on the literal host and
 *  on every address the host resolves to — or the save is refused with a 400
 *  before anything is fetched from the forbidden address.
 *
 *  Service-level: no database is needed, because the guard runs before the
 *  first query. A stub database that throws `DB_REACHED` proves a URL that
 *  *should* pass got past the guard. */
import { randomBytes } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { loadAuthConfig } from '../src/auth/config'
import type { AuthService } from '../src/auth/service'
import { createSsoService, SsoRefused } from '../src/auth/sso'
import type { Database } from '../src/db/client'
import type { Principal } from '../src/db/tenant'
import { assertPublicUrl, isPrivateAddress, UnsafeOutboundUrl } from '../src/security/outbound-url'

const DB_REACHED = 'DB_REACHED'
const db = new Proxy(
  {},
  {
    get() {
      throw new Error(DB_REACHED)
    },
  },
) as unknown as Database

const config = loadAuthConfig({
  AUTH_ENCRYPTION_KEY: randomBytes(32).toString('hex'),
  SSO_REDIRECT_URIS: 'https://app.example.sa/sso/callback',
})

const owner = { userId: 'u1', orgId: 'o1', branchId: null, role: 'owner' } as unknown as Principal

/** A DNS table: anything not listed does not resolve. */
const dns = (table: Record<string, string[]>) => async (host: string) => {
  const hit = table[host]
  if (!hit) throw Object.assign(new Error(`ENOTFOUND ${host}`), { code: 'ENOTFOUND' })
  return hit
}

function discoveryFetch(overrides: Partial<Record<'token_endpoint' | 'jwks_uri' | 'authorization_endpoint', string>> = {}) {
  const calls: string[] = []
  const impl = (async (input: string | URL | Request) => {
    const url = String(input)
    calls.push(url)
    const issuer = url.replace(/\/\.well-known\/openid-configuration$/, '')
    return new Response(
      JSON.stringify({
        issuer,
        authorization_endpoint: `${issuer}/authorize`,
        token_endpoint: `${issuer}/token`,
        jwks_uri: `${issuer}/jwks`,
        ...overrides,
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    )
  }) as typeof fetch
  return { impl, calls }
}

function service(options: {
  fetch: typeof fetch
  resolve?: (host: string) => Promise<string[]>
  allowPrivateIssuers?: boolean
}) {
  return createSsoService({
    db,
    config,
    service: {} as AuthService,
    fetch: options.fetch,
    resolveHost: options.resolve ?? dns({ 'idp.example.com': ['93.184.216.34'] }),
    allowPrivateIssuers: options.allowPrivateIssuers,
  })
}

const put = (sso: ReturnType<typeof service>, issuer: string) =>
  sso.putOrgIdp(owner, { issuer, clientId: 'c', clientSecret: 's', allowedDomains: [], enabled: true }, {})

async function refusal(promise: Promise<unknown>): Promise<SsoRefused> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  )
  expect(error).toBeInstanceOf(SsoRefused)
  expect((error as SsoRefused).status).toBe(400)
  return error as SsoRefused
}

describe('isPrivateAddress', () => {
  it.each([
    '127.0.0.1',
    '127.255.255.254',
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '255.255.255.255',
    '224.0.0.1',
    '::',
    '::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '::ffff:a9fe:a9fe',
    'fd00::1',
    'fc00::1',
    'fe80::1',
    'fe80::1%eth0',
    '64:ff9b::a9fe:a9fe',
    '2002:7f00:1::',
    'ff02::1',
    'not-an-ip',
  ])('refuses %s', (address) => {
    expect(isPrivateAddress(address)).toBe(true)
  })

  it.each(['93.184.216.34', '8.8.8.8', '172.32.0.1', '100.128.0.1', '2606:4700:4700::1111'])('allows %s', (address) => {
    expect(isPrivateAddress(address)).toBe(false)
  })
})

describe('assertPublicUrl', () => {
  const resolve = dns({
    'idp.example.com': ['93.184.216.34'],
    'localhost': ['127.0.0.1', '::1'],
    'mixed.example.com': ['93.184.216.34', '10.0.0.5'],
    'v6.example.com': ['2606:4700:4700::1111', 'fd12::1'],
  })

  it.each([
    ['http://idp.example.com', /https/],
    ['ftp://idp.example.com', /https/],
    ['https://user:pw@idp.example.com', /credentials/],
    ['https://127.0.0.1', /private/],
    ['https://0x7f.1', /private/], // normalised to 127.0.0.1 by the URL parser
    ['https://2130706433', /private/],
    ['https://[::1]', /private/],
    ['https://[::ffff:169.254.169.254]', /private/],
    ['https://169.254.169.254/latest/meta-data', /private/],
    ['https://localhost', /resolves to a private/],
    ['https://mixed.example.com', /resolves to a private/], // every address, not just the first
    ['https://v6.example.com', /resolves to a private/],
    ['https://nowhere.invalid', /does not resolve/],
    ['not a url', /valid URL/],
  ])('refuses %s', async (url, message) => {
    await expect(assertPublicUrl(url, { resolve })).rejects.toThrow(message)
    await expect(assertPublicUrl(url, { resolve })).rejects.toBeInstanceOf(UnsafeOutboundUrl)
  })

  it('allows an https URL whose host resolves only to public addresses', async () => {
    await expect(assertPublicUrl('https://idp.example.com/.well-known/x', { resolve })).resolves.toBeInstanceOf(URL)
  })

  it('allows http and private hosts only when explicitly told to (dev/test)', async () => {
    await expect(assertPublicUrl('http://127.0.0.1:4000', { resolve, allowPrivate: true })).resolves.toBeInstanceOf(URL)
    await expect(assertPublicUrl('file:///etc/passwd', { resolve, allowPrivate: true })).rejects.toThrow(/https/)
  })
})

describe('PUT /admin/sso issuer validation (putOrgIdp)', () => {
  it('refuses a loopback issuer without fetching it', async () => {
    const { impl, calls } = discoveryFetch()
    const error = await refusal(put(service({ fetch: impl }), 'http://127.0.0.1:8080'))
    expect(error.message).toMatch(/issuer URL must use https/)
    expect(calls).toHaveLength(0)
  })

  it('refuses the cloud metadata address', async () => {
    const { impl, calls } = discoveryFetch()
    const error = await refusal(put(service({ fetch: impl }), 'https://169.254.169.254'))
    expect(error.message).toMatch(/issuer URL points at a private/)
    expect(calls).toHaveLength(0)
  })

  it('refuses a host name that resolves to a private address', async () => {
    const { impl, calls } = discoveryFetch()
    const sso = service({ fetch: impl, resolve: dns({ 'idp.attacker.example': ['192.168.0.10'] }) })
    const error = await refusal(put(sso, 'https://idp.attacker.example'))
    expect(error.message).toMatch(/issuer URL resolves to a private/)
    expect(calls).toHaveLength(0)
  })

  it('refuses a public issuer whose discovery document points the token endpoint inside', async () => {
    const { impl, calls } = discoveryFetch({ token_endpoint: 'https://169.254.169.254/latest/meta-data/iam' })
    const error = await refusal(put(service({ fetch: impl }), 'https://idp.example.com'))
    expect(error.message).toMatch(/token endpoint points at a private/)
    expect(calls).toEqual(['https://idp.example.com/.well-known/openid-configuration'])
  })

  it('refuses a discovered JWKS URL on plain http, and one on an internal host name', async () => {
    const plain = discoveryFetch({ jwks_uri: 'http://idp.example.com/jwks' })
    expect((await refusal(put(service({ fetch: plain.impl }), 'https://idp.example.com'))).message).toMatch(
      /JWKS URL must use https/,
    )
    const internal = discoveryFetch({ jwks_uri: 'https://keys.internal/jwks' })
    const sso = service({
      fetch: internal.impl,
      resolve: dns({ 'idp.example.com': ['93.184.216.34'], 'keys.internal': ['10.0.0.7'] }),
    })
    expect((await refusal(put(sso, 'https://idp.example.com'))).message).toMatch(/JWKS URL resolves to a private/)
  })

  it('refuses a discovered authorization endpoint that is not https', async () => {
    const { impl } = discoveryFetch({ authorization_endpoint: 'javascript:alert(1)' })
    expect((await refusal(put(service({ fetch: impl }), 'https://idp.example.com'))).message).toMatch(
      /authorization endpoint must use https/,
    )
  })

  it('lets a public https issuer with public endpoints through to the save', async () => {
    const { impl, calls } = discoveryFetch()
    await expect(put(service({ fetch: impl }), 'https://idp.example.com')).rejects.toThrow(DB_REACHED)
    expect(calls).toHaveLength(1)
  })

  it('permits a local http issuer only when the dev/test flag is on', async () => {
    const { impl, calls } = discoveryFetch()
    await expect(put(service({ fetch: impl, allowPrivateIssuers: true }), 'http://127.0.0.1:8080')).rejects.toThrow(
      DB_REACHED,
    )
    expect(calls).toEqual(['http://127.0.0.1:8080/.well-known/openid-configuration'])
  })
})

describe('SSO_ALLOW_PRIVATE_ISSUERS', () => {
  it('is off unless set to true', () => {
    expect(loadAuthConfig({}).SSO_ALLOW_PRIVATE_ISSUERS).toBe(false)
    expect(loadAuthConfig({ SSO_ALLOW_PRIVATE_ISSUERS: 'yes' }).SSO_ALLOW_PRIVATE_ISSUERS).toBe(false)
    expect(loadAuthConfig({ SSO_ALLOW_PRIVATE_ISSUERS: 'true' }).SSO_ALLOW_PRIVATE_ISSUERS).toBe(true)
  })
})
