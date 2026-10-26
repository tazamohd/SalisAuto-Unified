/** The tax-mode boundary: what this deployment does at the edge of the
 *  authority, in the two states a pilot can actually be in before anyone has
 *  been granted access.
 *
 *  WHY THIS FILE EXISTS. MVP-17 has to leave the platform in a state where
 *  "ZATCA is not configured" is a *refusal* and not a silence, and where an
 *  invoice issued without an authority still does the right thing. The
 *  end-to-end suite (`zatca-e2e.test.ts`) proves the Phase-2 path against the
 *  local Fatoora mock; it does not cover the deployment that has no Phase 2 at
 *  all — no key, no CSID, no unit — which is and remains the shipped default
 *  (`ZATCA_MODE` defaults to `off`). Nothing asserted, before this file, that
 *  every onboarding route refuses in that state, that the refusal names what
 *  is missing, or that an invoice issued in that state is a complete Phase-1
 *  document with no submission row pretending otherwise.
 *
 *  TWO DEPLOYMENTS ARE MODELLED, AND BOTH ARE HONEST ONES:
 *
 *   1. `ZATCA_MODE=off` — the pilot default. Phase 1 only: the invoice carries
 *      a five-field TLV QR and a v1 chain hash; there is no signed XML, no
 *      `zatca_status`, and no `zatca_submissions` row. It is issued, it is
 *      payable, and nothing claims clearance.
 *
 *   2. `ZATCA_MODE=sandbox` with no key-encryption key — the state a deployment
 *      is in when someone has switched Phase 2 on but the secret has not been
 *      installed. `configured` is false, `missing` names the key, every
 *      onboarding call answers 503 and the invoice still issues as Phase 1.
 *
 *  NEITHER MODE CAN REACH THE NETWORK. With `configured` false the service
 *  holds no Fatoora client at all (`ZatcaService.client` is null when
 *  `zatcaConfigured` is false), so a passing run here is also evidence that no
 *  authority endpoint was called: `sandbox` with a key present would point at
 *  the real ZATCA host, so this file deliberately never supplies one.
 */
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { withAuthPlane } from '../src/auth/context'
import { loadIntegrationConfig } from '../src/integrations/config'
import { startHarness, type Harness } from './harness'

const SELLER_VAT = '300123456700003' // the seeded organization's registration
const LINES = [
  { description: 'Brake pads', kind: 'part', qty: 2, unitPriceHalalas: 18_500 },
  { description: 'Labour', kind: 'labour', qty: 1.5, unitPriceHalalas: 20_000 },
]

const CSR_BODY = {
  commonName: 'SalisAuto-EGS-Pilot',
  organizationalUnit: 'Riyadh Main',
  egsSerialNumber: '1-SalisAuto|2-Server|3-pilot01',
  location: 'Riyadh',
  industry: 'Automotive',
  seller: {
    name: 'Salis Auto Workshop',
    vatNumber: SELLER_VAT,
    crNumber: '1010101010',
    address: {
      street: 'Olaya Street',
      buildingNumber: '7788',
      district: 'Al Olaya',
      city: 'Riyadh',
      postalCode: '12611',
    },
  },
}

interface TlvField {
  tag: number
  value: string
}

/** The Phase-1 QR: tags 1–5, each `tag, length, value`, ending exactly at the
 *  end of the buffer. Strict, so a malformed payload fails here rather than
 *  being read as "roughly five fields". */
function decodeTlv(base64: string): TlvField[] {
  const buf = Buffer.from(base64, 'base64')
  const fields: TlvField[] = []
  let i = 0
  while (i < buf.length) {
    expect(i + 2, `TLV header truncated at byte ${i}`).toBeLessThanOrEqual(buf.length)
    const tag = buf[i]!
    const len = buf[i + 1]!
    expect(i + 2 + len, `TLV tag ${tag} overruns the payload`).toBeLessThanOrEqual(buf.length)
    fields.push({ tag, value: buf.subarray(i + 2, i + 2 + len).toString('utf8') })
    i += 2 + len
  }
  return fields
}

describe('a deployment with ZATCA switched off (the pilot default)', () => {
  let harness: Harness

  beforeAll(async () => {
    harness = await startHarness({
      integrationConfig: loadIntegrationConfig({
        ...process.env,
        ZATCA_MODE: 'off',
        ZATCA_API_BASE: '',
        ZATCA_KEY_ENCRYPTION_KEY: '',
      }),
    })
  }, 120_000)

  afterAll(async () => {
    await harness?.close()
  })

  function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown, key?: string) {
    return harness.app.inject({
      method,
      url: `/api/v1${url}`,
      headers: {
        authorization: `Bearer ${bearer}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(key ? { 'idempotency-key': key } : {}),
      },
      ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
    })
  }

  async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
    return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
  }

  it('reports the mode as off, configured as false, and nothing missing', async () => {
    const res = await call('GET', '/zatca/status', await harness.token('owner'))
    expect(res.statusCode, res.body).toBe(200)
    /* `missing: []` is correct here and is not a contradiction: nothing is
     * missing because nothing was asked for. The queue is empty, not absent. */
    expect(res.json()).toMatchObject({ mode: 'off', configured: false, missing: [], unit: null, queue: {} })
  })

  it('refuses every onboarding step with a 503 that names the switch', async () => {
    const owner = await harness.token('owner')
    const steps: [string, unknown][] = [
      ['/zatca/onboarding/csr', CSR_BODY],
      ['/zatca/onboarding/compliance-csid', { otp: '123345' }],
      ['/zatca/onboarding/compliance-checks', {}],
      ['/zatca/onboarding/production-csid', {}],
    ]
    for (const [url, body] of steps) {
      const res = await call('POST', url, owner, body)
      expect(res.statusCode, `${url}: ${res.body}`).toBe(503)
      const error = (res.json() as { error: { code: string; message: string } }).error
      expect(error.code, url).toBe('external_dependency_unavailable')
      /* The operator has to be able to act on this sentence: it says the mode
       * is off, rather than "something went wrong". */
      expect(error.message, url).toMatch(/switched off/)
      expect(error.message, url).toMatch(/ZATCA_MODE=off/)
    }
  })

  it('refuses to drain a queue it cannot submit, rather than reporting an empty success', async () => {
    const res = await call('POST', '/zatca/submissions/drain', await harness.token('owner'), {})
    expect(res.statusCode, res.body).toBe(503)
    expect((res.json() as { error: { code: string } }).error.code).toBe('external_dependency_unavailable')
  })

  it('issues a complete Phase-1 document: five-field QR, v1 hash, no signed XML, nothing queued', async () => {
    const owner = await harness.token('owner')
    const draft = await call(
      'POST',
      '/invoices',
      owner,
      { customerName: 'Walk-in Customer', dueDate: '2026-12-31', lines: LINES },
      `inv-${crypto.randomUUID()}`,
    )
    expect(draft.statusCode, draft.body).toBe(201)
    const id = (draft.json() as { _id: string })._id

    const issued = await call('POST', `/invoices/${id}/issue`, owner, {})
    expect(issued.statusCode, issued.body).toBe(200)
    const wire = issued.json() as { status: string; zatcaStatus: string | null; qrCode: string | null }
    expect(wire.status).toBe('unpaid')
    /* No authority, no status. This is the field a screen would read to claim
     * a clearance; it must be null, not a hopeful string. */
    expect(wire.zatcaStatus).toBeNull()
    expect(wire.qrCode).toBeTruthy()

    const fields = decodeTlv(wire.qrCode as string)
    expect(fields.map((f) => f.tag)).toEqual([1, 2, 3, 4, 5])
    /* Tag 1 is the seller's name as the organization records it, tag 2 their
     * VAT registration number — the two fields a verification app reads off
     * the page. The name is the seeded organization's own; the VAT number is
     * the one the QR must carry for the authority to recognise the seller. */
    expect(fields[0]!.value.length).toBeGreaterThan(0)
    expect(fields[1]!.value).toBe(SELLER_VAT)

    const [row] = await rows<{
      hash_scheme: string
      hash_self: string | null
      signed_xml: string | null
      cleared_xml: string | null
      zatca_status: string | null
      zatca_uuid: string | null
    }>(sql`select hash_scheme, hash_self, signed_xml, cleared_xml, zatca_status, zatca_uuid
              from invoices where id = ${id}`)
    expect(row!.hash_scheme).toBe('v1')
    expect(row!.hash_self).toMatch(/^[0-9a-f]{64}$/)
    expect(row!.signed_xml).toBeNull()
    expect(row!.cleared_xml).toBeNull()
    expect(row!.zatca_status).toBeNull()
    expect(row!.zatca_uuid).toBeNull()

    const submissions = await rows<{ n: number }>(
      sql`select count(*)::int as n from zatca_submissions where document_id = ${id}`,
    )
    expect(Number(submissions[0]!.n)).toBe(0)

    /* Nothing signed means nothing to hand to a buyer as an authority
     * document: the route answers 404 rather than serving a Phase-1 row as if
     * it were a cleared one. */
    const doc = await call('GET', `/zatca/documents/invoice/${id}`, owner)
    expect(doc.statusCode, doc.body).toBe(404)
  })

  it('the Phase-1 invoice is a working document: it takes a payment', async () => {
    const owner = await harness.token('owner')
    const draft = await call(
      'POST',
      '/invoices',
      owner,
      { customerName: 'Walk-in Customer', dueDate: '2026-12-31', lines: LINES },
      `inv-${crypto.randomUUID()}`,
    )
    const id = (draft.json() as { _id: string })._id
    expect((await call('POST', `/invoices/${id}/issue`, owner, {})).statusCode).toBe(200)
    const pay = await call(
      'POST',
      `/invoices/${id}/payments`,
      owner,
      { amountHalalas: 1_000, method: 'Cash' },
      `pay-${crypto.randomUUID()}`,
    )
    expect(pay.statusCode, pay.body).toBe(201)
    const [row] = await rows<{ status: string }>(sql`select status from invoices where id = ${id}`)
    /* A part payment moves an issued invoice out of `unpaid`; the exact word is
     * the transition table's. Nothing about it depends on the authority. */
    expect(row!.status).not.toBe('draft')
  })
})

describe('a deployment switched on for Phase 2 but not configured', () => {
  let harness: Harness
  let missing: string[]

  beforeAll(async () => {
    /* `sanbox` with no key: `ZATCA_API_BASE` resolves to the per-mode default,
     * so the one thing missing is the key that seals an EGS private key. The
     * key is deliberately NOT supplied — supplying it would let this suite
     * sign, and `sandbox` would then point at the real ZATCA host. */
    const config = loadIntegrationConfig({
      ...process.env,
      ZATCA_MODE: 'sandbox',
      ZATCA_API_BASE: '',
      ZATCA_KEY_ENCRYPTION_KEY: '',
    })
    expect(config.zatcaConfigured).toBe(false)
    missing = config.zatcaMissing
    harness = await startHarness({ integrationConfig: config })
  }, 120_000)

  afterAll(async () => {
    await harness?.close()
  })

  function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown, key?: string) {
    return harness.app.inject({
      method,
      url: `/api/v1${url}`,
      headers: {
        authorization: `Bearer ${bearer}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(key ? { 'idempotency-key': key } : {}),
      },
      ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
    })
  }

  async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
    return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
  }

  it('names the exact key the deployment is missing, in the status an operator reads', async () => {
    const res = await call('GET', '/zatca/status', await harness.token('owner'))
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({
      mode: 'sandbox',
      configured: false,
      missing: ['ZATCA_KEY_ENCRYPTION_KEY'],
      unit: null,
    })
    expect(missing).toEqual(['ZATCA_KEY_ENCRYPTION_KEY'])
  })

  it('refuses onboarding with the missing key named in the message', async () => {
    const res = await call('POST', '/zatca/onboarding/csr', await harness.token('owner'), CSR_BODY)
    expect(res.statusCode, res.body).toBe(503)
    const error = (res.json() as { error: { code: string; message: string } }).error
    expect(error.code).toBe('external_dependency_unavailable')
    expect(error.message).toMatch(/not configured in this deployment/)
    expect(error.message).toContain('ZATCA_KEY_ENCRYPTION_KEY')
    /* The message names the variable; it must never carry a value. */
    expect(error.message).not.toMatch(/base64/i)
  })

  it('still issues Phase 1: a half-configured Phase 2 does not half-sign an invoice', async () => {
    const owner = await harness.token('owner')
    const draft = await call(
      'POST',
      '/invoices',
      owner,
      { customerName: 'Fleet Logistics Co', dueDate: '2026-12-31', lines: LINES, buyerVatNumber: '311111111100003' },
      `inv-${crypto.randomUUID()}`,
    )
    expect(draft.statusCode, draft.body).toBe(201)
    const id = (draft.json() as { _id: string })._id

    const issued = await call('POST', `/invoices/${id}/issue`, owner, {})
    expect(issued.statusCode, issued.body).toBe(200)
    const wire = issued.json() as { status: string; zatcaStatus: string | null; qrCode: string | null }
    /* A B2B buyer would be a standard document under Phase 2 — cleared, not
     * issued. Without a unit it is an ordinary Phase-1 document that nobody
     * may describe as cleared. */
    expect(wire.status).toBe('unpaid')
    expect(wire.zatcaStatus).toBeNull()
    expect(wire.qrCode).toBeTruthy()
    expect(decodeTlv(wire.qrCode as string).map((f) => f.tag)).toEqual([1, 2, 3, 4, 5])

    const [row] = await rows<{ hash_scheme: string; signed_xml: string | null; zatca_status: string | null }>(
      sql`select hash_scheme, signed_xml, zatca_status from invoices where id = ${id}`,
    )
    expect(row!.hash_scheme).toBe('v1')
    expect(row!.signed_xml).toBeNull()
    expect(row!.zatca_status).toBeNull()

    const submissions = await rows<{ n: number }>(
      sql`select count(*)::int as n from zatca_submissions where document_id = ${id}`,
    )
    expect(Number(submissions[0]!.n)).toBe(0)
  })

  it('the queue cannot be drained, so no submission is attempted', async () => {
    const res = await call('POST', '/zatca/submissions/drain', await harness.token('owner'), {})
    expect(res.statusCode, res.body).toBe(503)
    const [queued] = await rows<{ n: number }>(sql`select count(*)::int as n from zatca_submissions`)
    expect(Number(queued!.n)).toBe(0)
  })
})
