/** The Odoo JSON-RPC client, against a fake Odoo that lives and dies inside
 *  this file. No test here reaches a real Odoo server; the fake speaks just
 *  enough of the documented protocol (`/jsonrpc`, `common.version`,
 *  `common.authenticate`, `object.execute_kw`) to prove the client's side of
 *  the conversation — including every way the conversation goes wrong.
 */
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  OdooAuthenticationFailed,
  OdooClient,
  OdooRpcFailure,
  odooRpcUrl,
  ProviderFailure,
  UnsafeOutboundUrl,
} from '../src/integrations/odoo/client'

const DATABASE = 'salis_fake'
const USERNAME = 'bot@example.sa'
const API_KEY = 'a-fixture-key-not-a-secret'

/** The fake. One endpoint, three methods, and a record of what was asked. */
let server: Server
let baseUrl = ''
const executeCalls: Array<{ model: string; method: string }> = []

function startFakeOdoo(): Promise<void> {
  server = createServer((req, res) => {
    let raw = ''
    req.on('data', (chunk) => (raw += chunk))
    req.on('end', () => {
      const send = (payload: unknown, status = 200, type = 'application/json') => {
        res.writeHead(status, { 'content-type': type })
        res.end(typeof payload === 'string' ? payload : JSON.stringify(payload))
      }
      if (req.url === '/html/jsonrpc') return send('<html>a login page</html>', 200, 'text/html')
      if (req.url !== '/jsonrpc') return send('not found', 404, 'text/plain')
      const rpc = JSON.parse(raw) as { id: number; params: { service: string; method: string; args: unknown[] } }
      const reply = (result: unknown) => send({ jsonrpc: '2.0', id: rpc.id, result })
      const fault = (message: string) =>
        send({ jsonrpc: '2.0', id: rpc.id, error: { message: 'Odoo Server Error', data: { message } } })
      const { service, method, args } = rpc.params
      if (service === 'common' && method === 'version') return reply({ server_version: '17.0' })
      if (service === 'common' && method === 'authenticate') {
        const [db, user, key] = args as string[]
        return reply(db === DATABASE && user === USERNAME && key === API_KEY ? 7 : false)
      }
      if (service === 'object' && method === 'execute_kw') {
        const [, , key, model, modelMethod] = args as [string, number, string, string, string]
        if (key !== API_KEY) return fault('Access Denied')
        executeCalls.push({ model, method: modelMethod })
        if (model === 'res.partner' && modelMethod === 'search') return reply([42])
        if (model === 'account.move' && modelMethod === 'search_read') return reply([])
        return fault(`Object ${model} doesn't exist`)
      }
      return fault(`Unknown call ${service}.${method}`)
    })
  })
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address() as AddressInfo
      baseUrl = `http://127.0.0.1:${address.port}`
      resolve()
    })
  })
}

beforeAll(async () => {
  await startFakeOdoo()
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
})

function client(overrides: Partial<{ baseUrl: string; database: string; username: string; apiKey: string }> = {}) {
  return new OdooClient(
    {
      baseUrl: overrides.baseUrl ?? baseUrl,
      database: overrides.database ?? DATABASE,
      username: overrides.username ?? USERNAME,
      apiKey: overrides.apiKey ?? API_KEY,
    },
    /* The fake listens on loopback, which the URL guard exists to refuse —
     * so these tests run with the same explicit exception the suite's app
     * configuration uses (`ODOO_ALLOW_PRIVATE_URLS`), and the guard itself
     * is pinned by its own tests below. */
    { timeoutMs: 5_000, allowPrivateUrl: true },
  )
}

describe('the base URL', () => {
  it('derives /jsonrpc and strips trailing slashes', () => {
    expect(odooRpcUrl('https://erp.example.sa')).toBe('https://erp.example.sa/jsonrpc')
    expect(odooRpcUrl('https://erp.example.sa///')).toBe('https://erp.example.sa/jsonrpc')
  })

  it('refuses something that is not a URL, with a sentence', () => {
    expect(() => odooRpcUrl('erp.example.sa')).toThrow(OdooRpcFailure)
  })

  it('refuses a non-http(s) scheme', () => {
    expect(() => odooRpcUrl('ftp://erp.example.sa')).toThrow(/http/)
  })
})

describe('the three documented calls', () => {
  it('reads the server version without a credential', async () => {
    const { serverVersion } = await client().version()
    expect(serverVersion).toBe('17.0')
  })

  it('authenticates and returns the uid Odoo resolved', async () => {
    await expect(client().authenticate()).resolves.toBe(7)
  })

  it('execute_kw reaches the model method under the authenticated uid', async () => {
    const uid = await client().authenticate()
    const found = await client().executeKw(uid, 'res.partner', 'search', [[['ref', '=', 'salis:x']]], { limit: 1 })
    expect(found).toEqual([42])
    expect(executeCalls.at(-1)).toEqual({ model: 'res.partner', method: 'search' })
  })
})

describe('the server-side-request-forgery guard', () => {
  it('refuses a loopback/private base URL unless the deployment explicitly allows it', async () => {
    const locked = new OdooClient(
      { baseUrl: 'https://127.0.0.1:8069', database: DATABASE, username: USERNAME, apiKey: API_KEY },
      { timeoutMs: 5_000 },
    )
    await expect(locked.version()).rejects.toBeInstanceOf(UnsafeOutboundUrl)
  })

  it('refuses plain http without the exception: a tenant URL the server calls is https only', async () => {
    const locked = new OdooClient(
      { baseUrl: 'http://erp.example.sa', database: DATABASE, username: USERNAME, apiKey: API_KEY },
      { timeoutMs: 5_000 },
    )
    await expect(locked.version()).rejects.toThrow(/https/)
  })
})

describe('every way the conversation goes wrong', () => {
  it('a wrong login is OdooAuthenticationFailed, not a result', async () => {
    await expect(client({ apiKey: 'wrong' }).authenticate()).rejects.toBeInstanceOf(OdooAuthenticationFailed)
  })

  it('an Odoo fault is OdooRpcFailure carrying Odoo’s own reason', async () => {
    const uid = await client().authenticate()
    await expect(client().executeKw(uid, 'no.such.model', 'search', [[]])).rejects.toThrow(/doesn't exist/)
  })

  it('a URL that answers something other than JSON-RPC is named as such', async () => {
    /* The fake serves an HTML "login page" at this path with a 200 — what a
     * typo'd URL most often points at. */
    const wrong = client({ baseUrl: `${baseUrl}/html` })
    await expect(wrong.version()).rejects.toThrow(/not JSON-RPC/)
  })

  it('an unreachable server is ProviderFailure, nothing invented', async () => {
    /* Port 9 (discard) answers nothing on this host. */
    const gone = client({ baseUrl: 'http://127.0.0.1:9' })
    await expect(gone.version()).rejects.toBeInstanceOf(ProviderFailure)
  })

  it('never puts the API key in an error message', async () => {
    /* Deliberately not key-shaped: a value that looked like a real secret
     * would trip the repository's own secret scan on a string that exists to
     * prove no secret leaks. */
    const typedInKey = 'wrong-value-typed-into-the-form'
    const failures: string[] = []
    await client({ apiKey: typedInKey }).authenticate().catch((cause: Error) => failures.push(cause.message))
    const uid = 7
    await client()
      .executeKw(uid, 'no.such.model', 'search', [[]])
      .catch((cause: Error) => failures.push(cause.message))
    expect(failures.length).toBe(2)
    for (const message of failures) {
      expect(message).not.toContain(API_KEY)
      expect(message).not.toContain(typedInKey)
    }
  })
})
