/** Push delivery — the provider interface, the honest defaults, and the two
 *  live adapters: FCM HTTP v1 (Android) and APNs token auth over HTTP/2 (iOS).
 *
 *  The same three-state idiom `integrations/messaging.ts` and `obd.ts` use,
 *  with the difference that a live adapter ships here:
 *
 *  | `PUSH_TRANSPORT` | Behaviour |
 *  |---|---|
 *  | `unconfigured` (default) | `send` throws `PushUnavailable` naming the missing keys |
 *  | `mock` | records the message in `outbox`, returns `delivered` flagged `mock: true` |
 *  | `live` | FCM / APNs for each platform whose credentials are present; a platform without them stays `unconfigured` — never mock |
 *
 *  Nothing here decides *what* to send. `templates.ts` builds the payload and
 *  it carries no personal data; this file only moves it.
 */
import http2 from 'node:http2'
import { importPKCS8, SignJWT } from 'jose'
import type { DevicePlatform, DeviceLocale } from '@salis/contract'
import type { IntegrationConfig } from '../integrations/config'
import type { IntegrationStatus } from '../integrations/config'

export interface PushMessage {
  token: string
  locale: DeviceLocale
  title: string
  body: string
  /** String-valued, because FCM's `data` map rejects anything else. */
  data: Record<string, string>
}

/** `invalid-token` means the provider says this address is dead — the caller
 *  deletes the row. `failed` is anything else, and the row is kept. */
export type PushOutcome = 'delivered' | 'invalid-token' | 'failed'

export interface PushResult {
  outcome: PushOutcome
  /** True when this came from the mock, never a real provider. */
  mock: boolean
  /** Provider status/reason for a non-delivery — never the token. */
  detail?: string
}

export interface PushProvider {
  readonly name: 'unconfigured' | 'mock' | 'fcm' | 'apns'
  readonly configured: boolean
  send(message: PushMessage): Promise<PushResult>
}

/** What the dispatcher holds: one provider per platform. */
export interface PushTransport {
  readonly name: 'unconfigured' | 'mock' | 'live'
  forPlatform(platform: DevicePlatform): PushProvider
}

export class PushUnavailable extends Error {
  readonly requires: readonly string[]
  constructor(requires: readonly string[]) {
    super('Push notifications are not configured in this deployment.')
    this.name = 'PushUnavailable'
    this.requires = requires
  }
}

export const FCM_REQUIRES = ['PUSH_TRANSPORT=live', 'FCM_PROJECT_ID', 'FCM_CLIENT_EMAIL', 'FCM_PRIVATE_KEY'] as const
export const APNS_REQUIRES = ['PUSH_TRANSPORT=live', 'APNS_KEY_ID', 'APNS_TEAM_ID', 'APNS_PRIVATE_KEY'] as const

const requiresFor = (platform: DevicePlatform) => (platform === 'ios' ? APNS_REQUIRES : FCM_REQUIRES)

function unconfiguredProvider(platform: DevicePlatform): PushProvider {
  return {
    name: 'unconfigured',
    configured: false,
    async send() {
      throw new PushUnavailable(requiresFor(platform))
    },
  }
}

export const unconfiguredPushTransport: PushTransport = {
  name: 'unconfigured',
  forPlatform: unconfiguredProvider,
}

/** Development / test transport. Deterministic: a token beginning `invalid`
 *  is answered `invalid-token` so the pruning path can be exercised; every
 *  other token is `delivered`. Every result says `mock: true`. */
export interface MockPushTransport extends PushTransport {
  readonly outbox: Array<PushMessage & { platform: DevicePlatform }>
}

export function createMockPushTransport(): MockPushTransport {
  const outbox: Array<PushMessage & { platform: DevicePlatform }> = []
  const providerFor = (platform: DevicePlatform): PushProvider => ({
    name: 'mock',
    configured: false,
    async send(message) {
      outbox.push({ ...message, platform })
      return message.token.startsWith('invalid')
        ? { outcome: 'invalid-token', mock: true, detail: 'mock: token rejected' }
        : { outcome: 'delivered', mock: true }
    },
  })
  return { name: 'mock', outbox, forPlatform: providerFor }
}

/* ---------------------------------------------------------------- FCM v1 */

/** `fetch`'s shape, injected so the live adapters are testable without the
 *  network. */
export type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{
  status: number
  text(): Promise<string>
}>

/** Service-account PEMs usually arrive through an env var with literal `\n`. */
const pem = (value: string) => value.replace(/\\n/g, '\n')

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const FCM_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging'

export interface FcmCredentials {
  projectId: string
  clientEmail: string
  privateKey: string
}

/** FCM HTTP v1. Authenticates with an OAuth2 access token minted from the
 *  service account (RFC 7523 JWT bearer grant) and cached until a minute
 *  before it expires. */
export function createFcmProvider(creds: FcmCredentials, fetchImpl: FetchLike = fetch as unknown as FetchLike): PushProvider {
  let cached: { token: string; expiresAt: number } | null = null

  async function accessToken(): Promise<string> {
    const now = Math.floor(Date.now() / 1000)
    if (cached && cached.expiresAt - 60 > now) return cached.token
    const key = await importPKCS8(pem(creds.privateKey), 'RS256')
    const assertion = await new SignJWT({ scope: FCM_SCOPE })
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
      .setIssuer(creds.clientEmail)
      .setAudience(GOOGLE_TOKEN_URL)
      .setIssuedAt(now)
      .setExpirationTime(now + 3600)
      .sign(key)
    const response = await fetchImpl(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }).toString(),
    })
    const text = await response.text()
    if (response.status !== 200) throw new Error(`FCM auth failed with HTTP ${response.status}`)
    const parsed = JSON.parse(text) as { access_token?: string; expires_in?: number }
    if (!parsed.access_token) throw new Error('FCM auth returned no access token')
    cached = { token: parsed.access_token, expiresAt: now + (parsed.expires_in ?? 3600) }
    return cached.token
  }

  return {
    name: 'fcm',
    configured: true,
    async send(message) {
      let bearer: string
      try {
        bearer = await accessToken()
      } catch (cause) {
        return { outcome: 'failed', mock: false, detail: cause instanceof Error ? cause.message : 'FCM auth failed' }
      }
      const response = await fetchImpl(
        `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(creds.projectId)}/messages:send`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json; charset=utf-8' },
          body: JSON.stringify({
            message: {
              token: message.token,
              notification: { title: message.title, body: message.body },
              data: message.data,
              android: { priority: 'high' },
            },
          }),
        },
      )
      if (response.status === 200) return { outcome: 'delivered', mock: false }
      const text = await response.text().catch(() => '')
      /* FCM answers a dead registration with 404 `UNREGISTERED`, and a token
       * that was never valid with 400 `INVALID_ARGUMENT` naming the token.
       * Both mean the row should go; anything else is a failure to retry. */
      const unregistered = response.status === 404 || /UNREGISTERED/.test(text)
      const badToken = response.status === 400 && /registration token/i.test(text)
      return {
        outcome: unregistered || badToken ? 'invalid-token' : 'failed',
        mock: false,
        detail: `FCM HTTP ${response.status}`,
      }
    },
  }
}

/* ------------------------------------------------------------------ APNs */

/** One HTTP/2 POST. APNs speaks only HTTP/2, which Node's `fetch` does not,
 *  so the default uses `node:http2`; tests inject a fake. */
export type Http2Post = (
  origin: string,
  path: string,
  headers: Record<string, string>,
  body: string,
) => Promise<{ status: number; body: string }>

export const nodeHttp2Post: Http2Post = (origin, path, headers, body) =>
  new Promise((resolve, reject) => {
    const client = http2.connect(origin)
    client.on('error', reject)
    const request = client.request({ ':method': 'POST', ':path': path, ...headers })
    let status = 0
    let data = ''
    request.setEncoding('utf8')
    request.on('response', (h) => {
      status = Number(h[':status'] ?? 0)
    })
    request.on('data', (chunk: string) => {
      data += chunk
    })
    request.on('end', () => {
      client.close()
      resolve({ status, body: data })
    })
    request.on('error', (error) => {
      client.close()
      reject(error)
    })
    request.end(body)
  })

export interface ApnsCredentials {
  keyId: string
  teamId: string
  privateKey: string
  bundleId: string
  environment: 'production' | 'sandbox'
}

/** APNs reasons that mean the device token is dead rather than the request
 *  being wrong. */
const APNS_DEAD_TOKEN = new Set(['BadDeviceToken', 'Unregistered', 'DeviceTokenNotForTopic', 'ExpiredToken'])

/** APNs, token-based. The provider JWT (ES256, `kid` + `iss`) is reused for
 *  50 minutes — Apple rejects one refreshed more than once per 20 minutes and
 *  one older than 60. */
export function createApnsProvider(creds: ApnsCredentials, post: Http2Post = nodeHttp2Post): PushProvider {
  let cached: { jwt: string; issuedAt: number } | null = null
  const origin =
    creds.environment === 'sandbox' ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com'

  async function providerToken(): Promise<string> {
    const now = Math.floor(Date.now() / 1000)
    if (cached && now - cached.issuedAt < 50 * 60) return cached.jwt
    const key = await importPKCS8(pem(creds.privateKey), 'ES256')
    const jwt = await new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: creds.keyId })
      .setIssuer(creds.teamId)
      .setIssuedAt(now)
      .sign(key)
    cached = { jwt, issuedAt: now }
    return jwt
  }

  return {
    name: 'apns',
    configured: true,
    async send(message) {
      let jwt: string
      try {
        jwt = await providerToken()
      } catch (cause) {
        return { outcome: 'failed', mock: false, detail: cause instanceof Error ? cause.message : 'APNs auth failed' }
      }
      let response: { status: number; body: string }
      try {
        response = await post(
          origin,
          `/3/device/${encodeURIComponent(message.token)}`,
          {
            authorization: `bearer ${jwt}`,
            'apns-topic': creds.bundleId,
            'apns-push-type': 'alert',
            'apns-priority': '10',
            'content-type': 'application/json',
          },
          JSON.stringify({
            aps: { alert: { title: message.title, body: message.body }, sound: 'default' },
            ...message.data,
          }),
        )
      } catch (cause) {
        return { outcome: 'failed', mock: false, detail: cause instanceof Error ? cause.message : 'APNs unreachable' }
      }
      if (response.status === 200) return { outcome: 'delivered', mock: false }
      let reason = ''
      try {
        reason = (JSON.parse(response.body) as { reason?: string }).reason ?? ''
      } catch {
        /* An empty or non-JSON body leaves the status as the only signal. */
      }
      const dead = response.status === 410 || APNS_DEAD_TOKEN.has(reason)
      return {
        outcome: dead ? 'invalid-token' : 'failed',
        mock: false,
        detail: `APNs HTTP ${response.status}${reason ? ` ${reason}` : ''}`,
      }
    },
  }
}

/* ------------------------------------------------------------- selection */

export interface LiveOverrides {
  fetch?: FetchLike
  http2Post?: Http2Post
}

export function pushTransportFor(config: IntegrationConfig, overrides: LiveOverrides = {}): PushTransport {
  switch (config.PUSH_TRANSPORT) {
    case 'mock':
      return createMockPushTransport()
    case 'live': {
      const fcm = config.fcmConfigured
        ? createFcmProvider(
            {
              projectId: config.FCM_PROJECT_ID,
              clientEmail: config.FCM_CLIENT_EMAIL,
              privateKey: config.FCM_PRIVATE_KEY,
            },
            overrides.fetch,
          )
        : unconfiguredProvider('android')
      const apns = config.apnsConfigured
        ? createApnsProvider(
            {
              keyId: config.APNS_KEY_ID,
              teamId: config.APNS_TEAM_ID,
              privateKey: config.APNS_PRIVATE_KEY,
              bundleId: config.APNS_BUNDLE_ID,
              environment: config.APNS_ENVIRONMENT,
            },
            overrides.http2Post,
          )
        : unconfiguredProvider('ios')
      return { name: 'live', forPlatform: (platform) => (platform === 'ios' ? apns : fcm) }
    }
    default:
      return unconfiguredPushTransport
  }
}

export function pushStatus(config: IntegrationConfig, transport: PushTransport): IntegrationStatus {
  const configured = config.fcmConfigured || config.apnsConfigured
  const parts: string[] = []
  if (transport.name === 'mock') {
    parts.push('mock transport: pushes are recorded, no provider is called')
  } else if (transport.name === 'live') {
    parts.push(`FCM (Android): ${config.fcmConfigured ? 'live' : 'unconfigured'}`)
    parts.push(`APNs (iOS, ${config.APNS_ENVIRONMENT}): ${config.apnsConfigured ? 'live' : 'unconfigured'}`)
  } else {
    parts.push('unconfigured: events reach the inbox; every push is reported as skipped')
  }
  return {
    id: 'push',
    configured,
    requires: [...new Set([...FCM_REQUIRES, ...APNS_REQUIRES])],
    state: parts.join('; '),
    dependency: 'Firebase Cloud Messaging (HTTP v1) and Apple Push Notification service',
  }
}
