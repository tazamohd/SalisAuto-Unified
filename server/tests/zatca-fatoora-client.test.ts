/** The Fatoora client's contract with the queue: every answer is exactly one
 *  of accepted / rejected / retry / clearance_off, and the requests carry
 *  what Fatoora requires. A fake `fetch` stands in for the network. */
import { describe, expect, it } from 'vitest'
import { createFatooraClient } from '../src/zatca/fatoora'
import { Sealed } from '../src/zatca/keys'
import { backoffMs } from '../src/zatca/service'

type Seen = { url: string; headers: Record<string, string>; body: Record<string, unknown> }

function fake(status: number, body: unknown, seen: Seen[] = []): typeof fetch {
  return (async (url: string | URL, init?: RequestInit) => {
    seen.push({
      url: String(url),
      headers: init?.headers as Record<string, string>,
      body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>,
    })
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })
  }) as typeof fetch
}

const creds = { token: 'VE9LRU4=', secret: new Sealed('s3cret') }
const doc = { invoiceHash: 'aGFzaA==', uuid: '6f1f5a52-9d1d-4c8e-9a7a-6b3f4f4f4f4f', xml: '<Invoice/>' }

describe('outcome classification', () => {
  const cases: [string, number, unknown, 'clearance' | 'reporting', string][] = [
    ['200 CLEARED', 200, { clearanceStatus: 'CLEARED', clearedInvoice: Buffer.from('<x/>').toString('base64') }, 'clearance', 'accepted'],
    ['202 CLEARED with warnings', 202, { clearanceStatus: 'CLEARED', validationResults: { warningMessages: [{ code: 'W1', message: 'minor' }] } }, 'clearance', 'accepted'],
    ['200 REPORTED', 200, { reportingStatus: 'REPORTED' }, 'reporting', 'accepted'],
    ['400 NOT_CLEARED', 400, { clearanceStatus: 'NOT_CLEARED', validationResults: { errorMessages: [{ code: 'BR-KSA-1', message: 'bad' }] } }, 'clearance', 'rejected'],
    ['400 NOT_REPORTED', 400, { reportingStatus: 'NOT_REPORTED' }, 'reporting', 'rejected'],
    ['303 clearance off', 303, {}, 'clearance', 'clearance_off'],
    ['401 bad credentials', 401, {}, 'clearance', 'retry'],
    ['429 throttled', 429, {}, 'reporting', 'retry'],
    ['500 server error', 500, 'oops', 'reporting', 'retry'],
    ['503 unavailable', 503, {}, 'clearance', 'retry'],
  ]
  for (const [label, status, body, kind, outcome] of cases) {
    it(`${label} → ${outcome}`, async () => {
      const client = createFatooraClient({ baseUrl: 'https://fatoora.test/base/', timeoutMs: 1000, fetch: fake(status, body) })
      const result = kind === 'clearance' ? await client.clearance(creds, doc) : await client.reporting(creds, doc)
      expect(result.outcome).toBe(outcome)
      expect(result.httpStatus).toBe(status)
    })
  }

  it('a network failure is a retry with no status', async () => {
    const client = createFatooraClient({
      baseUrl: 'https://fatoora.test',
      timeoutMs: 1000,
      fetch: (async () => {
        throw new TypeError('fetch failed')
      }) as typeof fetch,
    })
    const result = await client.reporting(creds, doc)
    expect(result).toMatchObject({ outcome: 'retry', httpStatus: null })
    expect(result.errors[0]).toMatch(/network/)
  })

  it('decodes the cleared document and collects messages', async () => {
    const client = createFatooraClient({
      baseUrl: 'https://fatoora.test',
      timeoutMs: 1000,
      fetch: fake(202, {
        clearanceStatus: 'CLEARED',
        clearedInvoice: Buffer.from('<Invoice>cleared</Invoice>').toString('base64'),
        validationResults: { warningMessages: [{ code: 'BR-KSA-08', message: 'check the address' }] },
      }),
    })
    const result = await client.clearance(creds, doc)
    expect(result.clearedXml).toBe('<Invoice>cleared</Invoice>')
    expect(result.warnings).toEqual(['BR-KSA-08: check the address'])
  })
})

describe('the requests', () => {
  it('clearance: V2, Basic auth from token:secret, Clearance-Status 1, base64 document', async () => {
    const seen: Seen[] = []
    const client = createFatooraClient({ baseUrl: 'https://fatoora.test/e-invoicing/core/', timeoutMs: 1000, fetch: fake(200, { clearanceStatus: 'CLEARED' }, seen) })
    await client.clearance(creds, doc)
    expect(seen[0]!.url).toBe('https://fatoora.test/e-invoicing/core/invoices/clearance/single')
    expect(seen[0]!.headers['Accept-Version']).toBe('V2')
    expect(seen[0]!.headers['Clearance-Status']).toBe('1')
    expect(seen[0]!.headers.Authorization).toBe(`Basic ${Buffer.from('VE9LRU4=:s3cret').toString('base64')}`)
    expect(seen[0]!.body).toEqual({ invoiceHash: doc.invoiceHash, uuid: doc.uuid, invoice: Buffer.from(doc.xml).toString('base64') })
  })

  it('reporting sends Clearance-Status 0; the compliance CSID request sends the OTP header and no Authorization', async () => {
    const seen: Seen[] = []
    const client = createFatooraClient({
      baseUrl: 'https://fatoora.test',
      timeoutMs: 1000,
      fetch: fake(200, { requestID: 42, binarySecurityToken: 'dG9r', secret: 'shh', dispositionMessage: 'ISSUED', reportingStatus: 'REPORTED' }, seen),
    })
    await client.reporting(creds, doc)
    expect(seen[0]!.headers['Clearance-Status']).toBe('0')
    const csid = await client.complianceCsid('Q1NS', '123345')
    expect(seen[1]!.url).toBe('https://fatoora.test/compliance')
    expect(seen[1]!.headers.OTP).toBe('123345')
    expect(seen[1]!.headers.Authorization).toBeUndefined()
    expect(seen[1]!.body).toEqual({ csr: 'Q1NS' })
    expect(csid.requestId).toBe('42')
    /* The secret arrives sealed: it does not print. */
    expect(JSON.stringify(csid)).not.toContain('shh')
  })

  it('a refused CSID request throws, naming the status and not the secret', async () => {
    const client = createFatooraClient({ baseUrl: 'https://fatoora.test', timeoutMs: 1000, fetch: fake(400, { errors: ['Invalid OTP'] }) })
    await expect(client.complianceCsid('Q1NS', '000000')).rejects.toThrow(/refused \(HTTP 400\)/)
  })
})

describe('retry backoff', () => {
  it('doubles from 30 s and caps at an hour', () => {
    expect([1, 2, 3, 4].map(backoffMs)).toEqual([30_000, 60_000, 120_000, 240_000])
    expect(backoffMs(20)).toBe(3_600_000)
  })
})
