/** A client for Odoo's documented JSON-RPC external API.
 *
 *  Odoo is the workshop's own ERP, not an authority: the server, the database
 *  and the API key all belong to the tenant, and every call here goes to the
 *  URL the workshop itself typed into the Integration Center. Nothing in this
 *  file guesses an endpoint — the three calls (`common.version`,
 *  `common.authenticate`, `object.execute_kw` on `POST <base>/jsonrpc`) are
 *  Odoo's published external API, stable across the supported versions.
 *
 *  Three disciplines, inherited from `integrations/http.ts` and the gov
 *  ports:
 *
 *  - **Credentials never reach a log or an error.** An error from here names
 *    the call and Odoo's own fault *message*; the API key is used in the RPC
 *    arguments and nowhere else.
 *  - **A failure is a failure.** An unreachable server, a timeout, an HTTP
 *    error or an Odoo fault throws `OdooRpcFailure`; `authenticate` answering
 *    `false` (Odoo's way of saying "wrong login or key") throws
 *    `OdooAuthenticationFailed`. Nothing returns "probably fine".
 *  - **A test talks to a fake.** The constructor takes a `fetch`
 *    implementation so the suite runs an in-test HTTP server; no test reaches
 *    a real Odoo.
 */
import { assertPublicUrl, UnsafeOutboundUrl } from '../../security/outbound-url'
import { callProvider, ProviderFailure, type FetchLike } from '../http'

export const ODOO_PROVIDER = 'odoo'

/** What a tenant's sealed set holds, already opened. Field names match the
 *  contract's `ODOO_CREDENTIAL_KEYS`. */
export interface OdooCredentials {
  baseUrl: string
  database: string
  username: string
  apiKey: string
}

/** Odoo could be reached but answered a JSON-RPC fault, or answered a shape
 *  that is not JSON-RPC at all (a login page, a proxy error). */
export class OdooRpcFailure extends Error {
  readonly call: string
  constructor(call: string, message: string) {
    super(message)
    this.name = 'OdooRpcFailure'
    this.call = call
  }
}

/** Odoo answered, and the answer was "these credentials are wrong". */
export class OdooAuthenticationFailed extends Error {
  constructor() {
    super('Odoo refused the login: the database, username or API key is wrong.')
    this.name = 'OdooAuthenticationFailed'
  }
}

/** `common.version` as Odoo reports it. Only the display string is read. */
export interface OdooVersion {
  serverVersion: string
}

interface JsonRpcEnvelope {
  jsonrpc?: string
  result?: unknown
  error?: { message?: string; data?: { message?: string } }
}

/** Validates and normalises the base URL once, so a typo ("odoo.example",
 *  "ftp://…") fails at the first call with a sentence instead of a stack. */
export function odooRpcUrl(baseUrl: string): string {
  let parsed: URL
  try {
    parsed = new URL(baseUrl)
  } catch {
    throw new OdooRpcFailure('base_url', `The Odoo base URL is not a URL: ${baseUrl}`)
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new OdooRpcFailure('base_url', `The Odoo base URL must be http(s), not ${parsed.protocol.replace(':', '')}.`)
  }
  const trimmed = parsed.href.replace(/\/+$/, '')
  return `${trimmed}/jsonrpc`
}

export class OdooClient {
  private readonly url: string
  private readonly credentials: OdooCredentials
  private readonly fetchImpl: FetchLike
  private readonly timeoutMs: number
  private readonly allowPrivateUrl: boolean
  private urlChecked: Promise<void> | null = null
  private nextId = 1

  constructor(
    credentials: OdooCredentials,
    options?: { fetchImpl?: FetchLike; timeoutMs?: number; allowPrivateUrl?: boolean },
  ) {
    this.credentials = credentials
    this.url = odooRpcUrl(credentials.baseUrl)
    this.fetchImpl = options?.fetchImpl ?? fetch
    this.timeoutMs = options?.timeoutMs ?? 15_000
    this.allowPrivateUrl = options?.allowPrivateUrl ?? false
  }

  /** The base URL is a value a tenant typed in, so before the first request
   *  it has to pass the same server-side-request-forgery guard the SSO issuer
   *  does (`security/outbound-url.ts`): https only, no credentials in the
   *  URL, and a host none of whose addresses is loopback, private, link-local
   *  or otherwise internal. Checked once per client, and every request also
   *  refuses redirects, so a public host cannot answer with a 302 into the
   *  private network. `allowPrivateUrl` is the test/dev escape hatch that
   *  `loadIntegrationConfig` refuses to produce in production. */
  private checkUrl(): Promise<void> {
    this.urlChecked ??= assertPublicUrl(this.credentials.baseUrl, { allowPrivate: this.allowPrivateUrl }).then(
      () => undefined,
    )
    return this.urlChecked
  }

  /** One JSON-RPC call. Throws `ProviderFailure` for transport/HTTP trouble,
   *  `UnsafeOutboundUrl` for a base URL the guard refuses, and
   *  `OdooRpcFailure` for a fault or a non-RPC body. */
  private async call(service: 'common' | 'object', method: string, args: unknown[]): Promise<unknown> {
    await this.checkUrl()
    const name = `${service}.${method}`
    const { body } = await callProvider<JsonRpcEnvelope>(
      ODOO_PROVIDER,
      {
        method: 'POST',
        url: this.url,
        body: {
          jsonrpc: '2.0',
          method: 'call',
          id: this.nextId++,
          params: { service, method, args },
        },
        timeoutMs: this.timeoutMs,
        redirect: 'error',
      },
      this.fetchImpl,
    )
    if (typeof body !== 'object' || body === null || body.jsonrpc !== '2.0') {
      throw new OdooRpcFailure(name, 'Odoo answered something that is not JSON-RPC — check the base URL points at an Odoo server.')
    }
    if (body.error) {
      const reason = body.error.data?.message ?? body.error.message ?? 'an unnamed JSON-RPC fault'
      throw new OdooRpcFailure(name, `Odoo refused ${name}: ${reason}`)
    }
    return body.result
  }

  /** `common.version` — unauthenticated, the documented way to confirm the
   *  URL points at an Odoo server before any credential is used. */
  async version(): Promise<OdooVersion> {
    const result = (await this.call('common', 'version', [])) as { server_version?: unknown } | null
    const serverVersion = result && typeof result.server_version === 'string' ? result.server_version : 'unknown'
    return { serverVersion }
  }

  /** `common.authenticate` — returns the user id Odoo resolved, and throws
   *  `OdooAuthenticationFailed` when Odoo answers `false`. */
  async authenticate(): Promise<number> {
    const { database, username, apiKey } = this.credentials
    const result = await this.call('common', 'authenticate', [database, username, apiKey, {}])
    if (typeof result !== 'number' || !Number.isInteger(result) || result <= 0) {
      throw new OdooAuthenticationFailed()
    }
    return result
  }

  /** `object.execute_kw` — a model method under an authenticated uid. */
  async executeKw(uid: number, model: string, method: string, args: unknown[], kwargs?: Record<string, unknown>): Promise<unknown> {
    const { database, apiKey } = this.credentials
    return this.call('object', 'execute_kw', [database, uid, apiKey, model, method, args, kwargs ?? {}])
  }
}

export { ProviderFailure, UnsafeOutboundUrl }
