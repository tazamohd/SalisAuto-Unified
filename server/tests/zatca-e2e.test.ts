/** ZATCA Phase 2, end to end, over HTTP against PostgreSQL and the local
 *  Fatoora mock (a real HTTP server — `src/zatca/mock/fatoora.ts`).
 *
 *  issue → sign → clear / report → QR decode → chain verify, plus the parts
 *  that make it safe to run for real: admin-only audited onboarding, the
 *  "not shareable until cleared" gate, the durable retry queue under injected
 *  faults, a rejection, clearance switched off, credit notes in the chain, the
 *  legacy (v1) chain migrated forward, tenant isolation, and secrets that
 *  never reach a response or the audit log.
 *
 *  Every signed document is also checked by the independent verifier
 *  (`tests/zatca/independent-verifier.ts`) and against the UBL XSDs. */
import { randomBytes } from 'node:crypto'
import postgres from 'postgres'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { withAuthPlane } from '../src/auth/context'
import { loadIntegrationConfig } from '../src/integrations/config'
import { MockFatoora } from '../src/zatca/mock/fatoora'
import { INITIAL_PIH } from '../src/zatca/ubl'
import { validateUblInvoice } from '../src/zatca/xsd'
import { SEED, startHarness, type Harness } from './harness'
import { verifyIndependently } from './zatca/independent-verifier'

let harness: Harness
const mock = new MockFatoora()

beforeAll(async () => {
  const base = await mock.start()
  const integrationConfig = loadIntegrationConfig({
    ...process.env,
    ZATCA_MODE: 'mock',
    ZATCA_API_BASE: base,
    ZATCA_KEY_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
    ZATCA_HTTP_TIMEOUT_MS: '5000',
  })
  expect(integrationConfig.zatcaConfigured).toBe(true)
  harness = await startHarness({ integrationConfig })
  /* Onboarding reads the seller CR number from the organization's record;
   * the seed records none, so the test does, as an admin would in Settings. */
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`update organizations set cr_number = '1010010000' where id = ${SEED.orgId}`),
  )
}, 120_000)

afterAll(async () => {
  await harness?.close()
  await mock.stop()
})

const SELLER_VAT = '300123456700003' // the seeded org's registration
const BUYER = {
  vat: '311111111100003',
  address: { street: 'Olaya Street', buildingNumber: '7788', district: 'Al Olaya', city: 'Riyadh', postalCode: '12611' },
}
const LINES = [
  { description: 'Brake pads', kind: 'part', qty: 2, unitPriceHalalas: 18_500 },
  { description: 'Labour', kind: 'labour', qty: 1.5, unitPriceHalalas: 20_000 },
]

function call(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown, key?: string) {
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

interface InvoiceWire {
  _id: string
  id: string
  status: string
  qrCode: string | null
  zatcaStatus: string | null
  zatcaProfile: string | null
  icv: number | null
  totalHalalas: number
}

async function draft(
  opts: { b2b?: boolean; address?: boolean; lines?: unknown[]; discountHalalas?: number; customerId?: string; dueDate?: string } = {},
): Promise<InvoiceWire> {
  const owner = await harness.token('owner')
  const res = await call(
    'POST',
    '/invoices',
    owner,
    {
      customerName: opts.b2b ? 'Fleet Logistics Co' : 'Walk-in Customer',
      ...(opts.customerId ? { customerId: opts.customerId } : {}),
      dueDate: opts.dueDate ?? '2026-12-31',
      lines: opts.lines ?? LINES,
      discountHalalas: opts.discountHalalas ?? 1_000,
      ...(opts.b2b ? { buyerVatNumber: BUYER.vat } : {}),
      ...(opts.b2b && opts.address !== false ? { buyerAddress: BUYER.address } : {}),
    },
    `inv-${crypto.randomUUID()}`,
  )
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as InvoiceWire
}

async function issue(id: string) {
  return call('POST', `/invoices/${id}/issue`, await harness.token('owner'), {})
}

async function invoiceDb(id: string) {
  const [row] = await rows<{
    status: string
    zatca_status: string | null
    icv: string | null
    hash_prev: string | null
    hash_self: string | null
    hash_scheme: string | null
    signed_xml: string | null
    cleared_xml: string | null
    qr_code: string | null
    zatca_uuid: string | null
  }>(sql`select status, zatca_status, icv, hash_prev, hash_self, hash_scheme, signed_xml, cleared_xml, qr_code, zatca_uuid from invoices where id = ${id}`)
  return row!
}

async function submissionFor(documentId: string) {
  const [row] = await rows<{ id: string; status: string; attempts: number; last_error: string | null; mode: string }>(
    sql`select id, status, attempts, last_error, mode from zatca_submissions where document_id = ${documentId}`,
  )
  return row!
}

async function makeDue(documentId: string) {
  await rows(sql`update zatca_submissions set next_attempt_at = now() where document_id = ${documentId} and status = 'pending'`)
}

async function journalCount(invoiceId: string): Promise<number> {
  const [row] = await rows<{ n: number }>(
    sql`select count(*)::int as n from journal_entries where source = 'invoice' and source_id = ${invoiceId}`,
  )
  return Number(row?.n ?? 0)
}

const legacy: { id: string; hash: string }[] = []

describe('before onboarding', () => {
  it('reports the deployment configured and the org not onboarded', async () => {
    const res = await call('GET', '/zatca/status', await harness.token('owner'))
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ mode: 'mock', configured: true, missing: [], unit: null })
  })

  it('issues Phase-1 invoices on the v1 chain, with an ICV', async () => {
    for (let i = 0; i < 2; i++) {
      const inv = await draft()
      const res = await issue(inv._id)
      expect(res.statusCode, res.body).toBe(200)
      expect(res.json()).toMatchObject({ status: 'unpaid', zatcaStatus: null })
      const row = await invoiceDb(inv._id)
      expect(row.hash_scheme).toBe('v1')
      expect(Number(row.icv)).toBe(i + 1)
      expect(row.hash_self).toMatch(/^[0-9a-f]{64}$/)
      legacy.push({ id: inv._id, hash: row.hash_self as string })
    }
  })
})

describe('onboarding is admin-only, stepwise and audited', () => {
  const body = {
    commonName: 'SalisAuto-EGS-1',
    organizationalUnit: 'Riyadh Main',
    egsSerialNumber: '1-SalisAuto|2-Server|3-e2e0001',
    location: 'Riyadh',
    industry: 'Automotive',
    seller: {
      name: 'Salis Auto Workshop',
      vatNumber: SELLER_VAT,
      crNumber: '1010010000',
      address: { street: 'King Fahd Road', buildingNumber: '1234', district: 'Olaya', city: 'Riyadh', postalCode: '12345' },
    },
  }

  it('refuses every non-admin role', async () => {
    for (const role of ['manager', 'accountant', 'advisor'] as const) {
      const res = await call('POST', '/zatca/onboarding/csr', await harness.token(role), body)
      expect(res.statusCode, `${role}: ${res.body}`).toBe(403)
    }
  })

  it('refuses a seller VAT number that is not the org’s', async () => {
    const res = await call('POST', '/zatca/onboarding/csr', await harness.token('owner'), {
      ...body,
      seller: { ...body.seller, vatNumber: '399999999900003' },
    })
    expect(res.statusCode, res.body).toBe(422)
  })

  it('generates the key and CSR, sealing the key', async () => {
    const res = await call('POST', '/zatca/onboarding/csr', await harness.token('owner'), body)
    expect(res.statusCode, res.body).toBe(201)
    const json = res.json() as { unit: { status: string }; csr: string }
    expect(json.unit.status).toBe('csr_generated')
    expect(json.csr).toMatch(/BEGIN CERTIFICATE REQUEST/)
    expect(res.body).not.toMatch(/PRIVATE KEY|sealed/i)
    const [unit] = await rows<{ private_key_sealed: string }>(sql`select private_key_sealed from zatca_egs_units where org_id = ${SEED.orgId} and status <> 'revoked'`)
    expect(unit!.private_key_sealed).toMatch(/^v1:/)
    expect(unit!.private_key_sealed).not.toMatch(/PRIVATE KEY/)
  })

  it('will not skip a step', async () => {
    const owner = await harness.token('owner')
    expect((await call('POST', '/zatca/onboarding/production-csid', owner, {})).statusCode).toBe(422)
    expect((await call('POST', '/zatca/onboarding/compliance-checks', owner, {})).statusCode).toBe(422)
  })

  it('an OTP the authority refuses leaves the unit where it was', async () => {
    const owner = await harness.token('owner')
    const res = await call('POST', '/zatca/onboarding/compliance-csid', owner, { otp: '000000' })
    expect(res.statusCode, res.body).toBe(503)
    const status = await call('GET', '/zatca/status', owner)
    expect(status.json().unit.status).toBe('csr_generated')
  })

  it('compliance CSID → compliance checks → production CSID', async () => {
    const owner = await harness.token('owner')
    const compliance = await call('POST', '/zatca/onboarding/compliance-csid', owner, { otp: '123345' })
    expect(compliance.statusCode, compliance.body).toBe(200)
    expect(compliance.json().unit.status).toBe('compliance_issued')

    const checks = await call('POST', '/zatca/onboarding/compliance-checks', owner, {})
    expect(checks.statusCode, checks.body).toBe(200)
    const result = checks.json() as { passed: boolean; results: { sample: string; outcome: string; errors: string[] }[] }
    expect(result.results.map((r) => r.sample)).toEqual([
      'standard invoice',
      'standard credit',
      'standard debit',
      'simplified invoice',
      'simplified credit',
      'simplified debit',
    ])
    expect(result.results.flatMap((r) => r.errors)).toEqual([])
    expect(result.passed).toBe(true)

    const production = await call('POST', '/zatca/onboarding/production-csid', owner, {})
    expect(production.statusCode, production.body).toBe(200)
    const unit = production.json().unit
    expect(unit.status).toBe('active')
    expect(unit.certificate.issuer).toBe('CN=MOCK-FATOORA-SubCA-1, DC=extgazt, DC=gov, DC=local')
    expect(production.body).not.toMatch(/secret|token"/i)
  })

  it('audited every step, and no secret, token, key or OTP reached the audit log', async () => {
    const audit = await rows<{ action: string; after: unknown; reason: string }>(
      sql`select action, after, reason from audit_log where entity = 'zatca_egs_unit' and org_id = ${SEED.orgId} order by ts`,
    )
    expect(audit.map((a) => a.reason)).toEqual([
      'ZATCA onboarding: key and CSR generated',
      'ZATCA onboarding: compliance CSID issued',
      'ZATCA onboarding: compliance checks passed',
      'ZATCA onboarding: production CSID issued; the unit signs from now on',
    ])
    const text = JSON.stringify(audit)
    expect(text).not.toMatch(/PRIVATE KEY|v1:[A-Za-z0-9+/]{20}|123345|binarySecurityToken/)
  })
})

describe('issue → sign → clear (standard, B2B)', () => {
  let invoiceId = ''

  it('refuses a B2B invoice with no buyer address, before touching the chain', async () => {
    const inv = await draft({ b2b: true, address: false })
    const res = await issue(inv._id)
    expect(res.statusCode, res.body).toBe(422)
    expect((await invoiceDb(inv._id)).status).toBe('draft')
  })

  it('clears synchronously, continuing the v1 chain', async () => {
    const inv = await draft({ b2b: true })
    invoiceId = inv._id
    const res = await issue(inv._id)
    expect(res.statusCode, res.body).toBe(200)
    const wire = res.json() as InvoiceWire
    expect(wire).toMatchObject({ status: 'unpaid', zatcaStatus: 'cleared', zatcaProfile: 'standard', icv: 3 })
    expect(wire.qrCode).toBeTruthy()

    const row = await invoiceDb(inv._id)
    expect(row.hash_scheme).toBe('zatca')
    expect(row.hash_prev).toBe(legacy[1]!.hash)
    const verified = await verifyIndependently(row.signed_xml as string)
    expect(verified.problems).toEqual([])
    expect(verified.icv).toBe(3)
    /* The bridge: the first Phase-2 PIH is the last v1 hash's 32 bytes, in base64. */
    expect(verified.pih).toBe(Buffer.from(legacy[1]!.hash, 'hex').toString('base64'))
    expect(verified.pih).not.toBe(INITIAL_PIH)
    expect(verified.invoiceHash).toBe(row.hash_self)
    expect(row.cleared_xml).toBeTruthy()
    expect((await validateUblInvoice(row.signed_xml as string)).valid).toBe(true)

    /* QR decode: a standard document carries tags 1–8. */
    expect([...verified.qrTags.keys()]).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(verified.qrTags.get(2)?.toString()).toBe(SELLER_VAT)
    expect(verified.qrTags.get(4)?.toString()).toBe((wire.totalHalalas / 100).toFixed(2))
  })

  it('posted the receivable when it cleared, once, on the invoice’s branch and dated at its tax point', async () => {
    expect(await journalCount(invoiceId)).toBe(1)
    const [je] = await rows<{ branch_id: string | null; entry_date: string; issued_on: string; invoice_branch: string | null }>(
      sql`select je.branch_id, je.entry_date::text, (i.issued_at at time zone 'Asia/Riyadh')::date::text as issued_on, i.branch_id as invoice_branch
            from journal_entries je join invoices i on i.id = je.source_id
           where je.source = 'invoice' and je.source_id = ${invoiceId}`,
    )
    expect(je!.branch_id).toBe(je!.invoice_branch)
    expect(je!.branch_id).not.toBeNull()
    expect(je!.entry_date).toBe(je!.issued_on)
  })

  it('a clearance after midnight in Riyadh posts on the day the document’s IssueDate names', async () => {
    /* 22:00 UTC: already the next day in the workshop. */
    const utcDay = new Date().toISOString().slice(0, 10)
    const riyadhDay = new Date(Date.parse(`${utcDay}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${utcDay}T22:00:00Z`) })
    try {
      const inv = await draft({ b2b: true })
      const res = await issue(inv._id)
      expect(res.json(), res.body).toMatchObject({ status: 'unpaid', zatcaStatus: 'cleared' })
      expect((await invoiceDb(inv._id)).signed_xml).toContain(`<cbc:IssueDate>${riyadhDay}</cbc:IssueDate>`)
      const [je] = await rows<{ entry_date: string }>(
        sql`select entry_date::text from journal_entries where source = 'invoice' and source_id = ${inv._id}`,
      )
      expect(je!.entry_date).toBe(riyadhDay)
    } finally {
      vi.useRealTimers()
    }
  })

  it('posts the due date the invoice carries: a typed one over the customer’s term, else the term’s', async () => {
    const owner = await harness.token('owner')
    const customer = await call('POST', '/customers', owner, { name: 'Fleet On Terms', phone: '+966 50 733 0001' })
    expect(customer.statusCode, customer.body).toBe(201)
    const { _id: customerId, partnerId } = customer.json() as { _id: string; partnerId: string }
    const terms = await call('GET', '/accounting/payment-terms?pageSize=200', owner)
    const net30 = (terms.json() as { rows: { _id: string; name: string }[] }).rows.find((term) => term.name === '30 Days')!
    const patched = await call('PATCH', `/partners/${partnerId}`, owner, { paymentTermId: net30._id })
    expect(patched.statusCode, patched.body).toBe(200)

    const offered = await call('GET', `/invoices/default-due-date?customerId=${customerId}`, owner)
    const { invoiceDate, dueDate: fromTerm } = offered.json() as { invoiceDate: string; dueDate: string }
    const dayAfter = (days: number) => new Date(Date.parse(invoiceDate) + days * 86_400_000).toISOString().slice(0, 10)
    expect(fromTerm).toBe(dayAfter(30))
    for (const dueDate of [dayAfter(75), fromTerm]) {
      const inv = await draft({ b2b: true, customerId, dueDate })
      const res = await issue(inv._id)
      expect(res.json(), res.body).toMatchObject({ status: 'unpaid', zatcaStatus: 'cleared' })
      const booked = await rows<{ entry: string; receivable: string }>(
        sql`select e.invoice_date_due::text as entry, l.date_maturity::text as receivable
              from journal_entries e
              join journal_lines l on l.journal_entry_id = e.id and l.debit_halalas = ${inv.totalHalalas}
             where e.source = 'invoice' and e.source_id = ${inv._id}`,
      )
      expect(booked).toEqual([{ entry: dueDate, receivable: dueDate }])
    }
  })

  it('the cleared document is downloadable, and takes a payment', async () => {
    const owner = await harness.token('owner')
    const doc = await call('GET', `/zatca/documents/invoice/${invoiceId}`, owner)
    expect(doc.statusCode, doc.body).toBe(200)
    expect(doc.headers['content-type']).toMatch(/application\/xml/)
    const pay = await call('POST', `/invoices/${invoiceId}/payments`, owner, { amountHalalas: 1_000, method: 'Cash' }, `pay-${crypto.randomUUID()}`)
    expect(pay.statusCode, pay.body).toBe(201)
  })
})

describe('the durable queue: an unreachable authority, then a retry', () => {
  let invoiceId = ''

  it('a 503 leaves the invoice pending clearance — not shareable, not payable, not posted, not on the VAT return', async () => {
    const vat = async () =>
      ((await call('GET', '/accounting/tax/return', await harness.token('owner'))).json() as { outputVatHalalas: number }).outputVatHalalas
    const vatBefore = await vat()
    mock.failNext('/invoices/clearance/single', { status: 503 })
    const inv = await draft({ b2b: true })
    invoiceId = inv._id
    const res = await issue(inv._id)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ status: 'pending_clearance', zatcaStatus: 'pending_clearance', qrCode: null })

    const sub = await submissionFor(inv._id)
    expect(sub).toMatchObject({ status: 'pending', attempts: 1, mode: 'clearance' })
    expect(sub.last_error).toMatch(/503/)

    const owner = await harness.token('owner')
    const pay = await call('POST', `/invoices/${inv._id}/payments`, owner, { amountHalalas: 100, method: 'Cash' }, `pay-${crypto.randomUUID()}`)
    expect(pay.statusCode, pay.body).toBe(422)
    expect(pay.json().error.message).toMatch(/awaiting ZATCA clearance/)
    expect((await call('GET', `/zatca/documents/invoice/${inv._id}`, owner)).statusCode).toBe(409)
    expect(await journalCount(inv._id)).toBe(0)
    expect(await vat()).toBe(vatBefore)
  })

  it('a dropped connection is a retry too', async () => {
    mock.failNext('/invoices/clearance/single', 'drop')
    await makeDue(invoiceId)
    const drain = await call('POST', '/zatca/submissions/drain', await harness.token('accountant'), {})
    expect(drain.statusCode, drain.body).toBe(200)
    expect(drain.json().results[0]).toMatchObject({ outcome: 'retry' })
    expect((await submissionFor(invoiceId)).attempts).toBe(2)
  })

  it('a row that is not due is not sent', async () => {
    const before = mock.submissions.length
    const drain = await call('POST', '/zatca/submissions/drain', await harness.token('owner'), {})
    expect(drain.json().results).toEqual([])
    expect(mock.submissions.length).toBe(before)
  })

  it('the retry clears it: now unpaid, shareable, posted', async () => {
    await makeDue(invoiceId)
    const drain = await call('POST', '/zatca/submissions/drain', await harness.token('owner'), {})
    expect(drain.json().results[0]).toMatchObject({ outcome: 'accepted', status: 'CLEARED' })
    const row = await invoiceDb(invoiceId)
    expect(row).toMatchObject({ status: 'unpaid', zatca_status: 'cleared' })
    expect(await journalCount(invoiceId)).toBe(1)
    expect((await submissionFor(invoiceId)).status).toBe('done')
    /* Sent exactly once successfully, whatever the retries. */
    const uuid = row.zatca_uuid
    expect(mock.submissions.filter((s) => s.uuid === uuid && s.httpStatus === 200)).toHaveLength(1)
  })
})

describe('a rejection', () => {
  it('moves the invoice to rejected; it is cancelled, never shared, never posted', async () => {
    mock.failNext('/invoices/clearance/single', {
      status: 400,
      body: {
        clearanceStatus: 'NOT_CLEARED',
        validationResults: { status: 'ERROR', errorMessages: [{ code: 'BR-KSA-17', message: 'seller address incomplete' }] },
      },
    })
    const inv = await draft({ b2b: true })
    const res = await issue(inv._id)
    expect(res.json()).toMatchObject({ status: 'rejected', zatcaStatus: 'rejected', qrCode: null })
    const owner = await harness.token('owner')
    expect((await call('GET', `/zatca/documents/invoice/${inv._id}`, owner)).statusCode).toBe(409)
    expect((await submissionFor(inv._id)).status).toBe('rejected')
    expect(await journalCount(inv._id)).toBe(0)

    /* A PATCH cannot touch it; the dedicated action cancels it. */
    expect((await call('PATCH', `/invoices/${inv._id}`, owner, { status: 'cancelled' })).statusCode).toBe(409)
    const cancel = await call('POST', `/zatca/invoices/${inv._id}/cancel`, owner, { reason: 'Rejected by ZATCA: BR-KSA-17' })
    expect(cancel.statusCode, cancel.body).toBe(200)
    expect(cancel.json()).toMatchObject({ status: 'cancelled', zatcaStatus: 'rejected' })
  })
})

describe('clearance switched off (HTTP 303)', () => {
  it('reports the standard invoice instead', async () => {
    mock.clearanceOff = true
    try {
      const inv = await draft({ b2b: true })
      const res = await issue(inv._id)
      expect(res.json(), res.body).toMatchObject({ status: "unpaid", zatcaStatus: "reported" })
      expect((await submissionFor(inv._id)).mode).toBe('reporting')
    } finally {
      mock.clearanceOff = false
    }
  })
})

describe('issue → sign → report (simplified, B2C)', () => {
  it('is shareable at once, and reported in the background', async () => {
    const inv = await draft()
    const res = await issue(inv._id)
    expect(res.statusCode, res.body).toBe(200)
    const wire = res.json() as InvoiceWire
    expect(wire).toMatchObject({ status: 'unpaid', zatcaStatus: 'pending_reporting', zatcaProfile: 'simplified' })
    expect(wire.qrCode).toBeTruthy()
    expect(await journalCount(inv._id)).toBe(1)

    await vi.waitFor(
      async () => {
        expect((await invoiceDb(inv._id)).zatca_status).toBe('reported')
      },
      { timeout: 10_000, interval: 100 },
    )
    const row = await invoiceDb(inv._id)
    const verified = await verifyIndependently(row.signed_xml as string)
    expect(verified.problems).toEqual([])
    /* A simplified document carries all nine tags. */
    expect([...verified.qrTags.keys()]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(row.qr_code).toBe(wire.qrCode)
  })

  it('rounds per line and still reproduces the stored totals to the halala', async () => {
    const lines = [0, 1, 2].map(() => ({ description: 'Coolant (0.7 L)', kind: 'part', qty: 0.7, unitPriceHalalas: 45 }))
    const inv = await draft({ lines, discountHalalas: 0 })
    const res = await issue(inv._id)
    expect(res.statusCode, res.body).toBe(200)
    const row = await invoiceDb(inv._id)
    const xml = row.signed_xml as string
    expect(xml).toContain('<cbc:AllowanceChargeReason>Rounding adjustment</cbc:AllowanceChargeReason>')
    expect(xml).toContain(`<cbc:PayableAmount currencyID="SAR">${((res.json() as InvoiceWire).totalHalalas / 100).toFixed(2)}</cbc:PayableAmount>`)
    expect((await validateUblInvoice(xml)).valid).toBe(true)
    expect((await verifyIndependently(xml)).problems).toEqual([])
  })
})

describe('credit notes join the chain', () => {
  it('a credit note against a cleared B2B invoice is signed (381), chained and cleared', async () => {
    const owner = await harness.token('owner')
    const inv = await draft({ b2b: true })
    await issue(inv._id)
    const created = await call('POST', `/invoices/${inv._id}/credit-notes`, owner, { reasonCode: 'returned', reason: 'One brake pad returned' })
    expect(created.statusCode, created.body).toBe(201)
    const note = created.json() as { id: string }
    const issued = await call('POST', `/credit-notes/${note.id}/issue`, owner, {})
    expect(issued.statusCode, issued.body).toBe(200)
    const body = issued.json() as { zatca: { status: string; profile: string; icv: number; qrCode: string | null } }
    expect(body.zatca).toMatchObject({ status: 'cleared', profile: 'standard' })
    expect(body.zatca.qrCode).toBeTruthy()

    const [row] = await rows<{ signed_xml: string; icv: string; hash_prev: string }>(
      sql`select signed_xml, icv, hash_prev from credit_notes where code = ${note.id}`,
    )
    const [prev] = await rows<{ hash_self: string }>(
      sql`select hash_self from invoices where org_id = ${SEED.orgId} and icv = ${Number(row!.icv) - 1}
          union all select hash_self from credit_notes where org_id = ${SEED.orgId} and icv = ${Number(row!.icv) - 1}`,
    )
    expect(row!.hash_prev).toBe(prev!.hash_self)
    expect(row!.signed_xml).toContain('<cbc:InvoiceTypeCode name="0100000">381</cbc:InvoiceTypeCode>')
    expect(row!.signed_xml).toContain('<cac:BillingReference>')
    expect(row!.signed_xml).toContain('<cbc:InstructionNote>One brake pad returned</cbc:InstructionNote>')
    expect((await verifyIndependently(row!.signed_xml)).problems).toEqual([])
    expect((await validateUblInvoice(row!.signed_xml)).valid).toBe(true)
  })
})

describe('a standard credit note posts at clearance, not at issue', () => {
  async function invoiceState(id: string) {
    const [row] = await rows<{ status: string; credited_halalas: string; credit_applied_halalas: string; paid_halalas: string; total_halalas: string }>(
      sql`select status, credited_halalas, credit_applied_halalas, paid_halalas, total_halalas from invoices where id = ${id}`,
    )
    return row!
  }
  async function noteState(code: string) {
    const [row] = await rows<{ id: string; zatca_status: string; applied_to_receivable_halalas: string; refundable_halalas: string; total_halalas: string }>(
      sql`select id, zatca_status, applied_to_receivable_halalas, refundable_halalas, total_halalas from credit_notes where code = ${code}`,
    )
    return row!
  }
  async function creditPostings(noteId: string): Promise<number> {
    const [row] = await rows<{ n: number }>(sql`select count(*)::int as n from journal_entries where source = 'credit_note' and source_id = ${noteId}`)
    return row!.n
  }

  it('moves nothing while pending; on clearance it applies, splitting against the payments made meanwhile', async () => {
    const owner = await harness.token('owner')
    const inv = await draft({ b2b: true })
    await issue(inv._id)
    const before = await invoiceState(inv._id)

    const note = (await call('POST', `/invoices/${inv._id}/credit-notes`, owner, { reasonCode: 'cancellation', reason: 'Job cancelled' })).json() as { id: string }
    mock.failNext('/invoices/clearance/single', { status: 503 })
    const issued = await call('POST', `/credit-notes/${note.id}/issue`, owner, {})
    expect(issued.statusCode, issued.body).toBe(200)
    expect(issued.json()).toMatchObject({ status: 'issued', zatca: { status: 'pending_clearance', qrCode: null }, appliedToReceivableHalalas: 0, refundableHalalas: 0 })

    const pending = await noteState(note.id)
    expect(await invoiceState(inv._id)).toEqual(before)
    expect(await creditPostings(pending.id)).toBe(0)

    /* The customer pays the invoice in full while the credit awaits clearance. */
    const pay = await call('POST', `/invoices/${inv._id}/payments`, owner, { amountHalalas: Number(before.total_halalas), method: 'Cash' }, `pay-${crypto.randomUUID()}`)
    expect(pay.statusCode, pay.body).toBe(201)

    await makeDue(pending.id)
    const drain = await call('POST', '/zatca/submissions/drain', owner, {})
    expect(drain.json().results[0], drain.body).toMatchObject({ outcome: 'accepted', status: 'CLEARED' })

    const cleared = await noteState(note.id)
    expect(cleared.zatca_status).toBe('cleared')
    /* Already paid, so the whole credit is owed back rather than applied. */
    expect(Number(cleared.applied_to_receivable_halalas)).toBe(0)
    expect(Number(cleared.refundable_halalas)).toBe(Number(cleared.total_halalas))
    const after = await invoiceState(inv._id)
    expect(after.status).toBe('paid')
    expect(Number(after.credited_halalas)).toBe(Number(cleared.total_halalas))
    expect(await creditPostings(cleared.id)).toBe(1)

    /* And the refund it now owes can be paid. */
    const refund = await call('POST', `/credit-notes/${note.id}/refund`, owner, { method: 'Cash' }, `ref-${crypto.randomUUID()}`)
    expect(refund.statusCode, refund.body).toBe(201)
  })

  it('a rejected note never applies, and its quantities can be credited again', async () => {
    const owner = await harness.token('owner')
    const inv = await draft({ b2b: true })
    await issue(inv._id)
    const before = await invoiceState(inv._id)
    const note = (await call('POST', `/invoices/${inv._id}/credit-notes`, owner, { reasonCode: 'cancellation', reason: 'Job cancelled' })).json() as { id: string }
    mock.failNext('/invoices/clearance/single', {
      status: 400,
      body: { clearanceStatus: 'NOT_CLEARED', validationResults: { status: 'ERROR', errorMessages: [{ code: 'BR-KSA-56', message: 'billing reference' }] } },
    })
    const issued = await call('POST', `/credit-notes/${note.id}/issue`, owner, {})
    expect(issued.json()).toMatchObject({ zatca: { status: 'rejected', qrCode: null } })
    const rejected = await noteState(note.id)
    expect(await invoiceState(inv._id)).toEqual(before)
    expect(await creditPostings(rejected.id)).toBe(0)

    const again = await call('POST', `/invoices/${inv._id}/credit-notes`, owner, { reasonCode: 'cancellation', reason: 'Job cancelled (resubmitted)' })
    expect(again.statusCode, again.body).toBe(201)
    const reissued = await call('POST', `/credit-notes/${(again.json() as { id: string }).id}/issue`, owner, {})
    expect(reissued.json()).toMatchObject({ zatca: { status: 'cleared' } })
    expect((await invoiceState(inv._id)).status).toBe('credited')
  })
})

describe('debit notes join the chain', () => {
  const extra = {
    reasonCode: 'additional_supply',
    reason: 'Wheel alignment done on the same visit',
    lines: [{ description: 'Wheel alignment', kind: 'labour', qty: 1, unitPriceHalalas: 15_000 }],
  }

  it('a debit note on a cleared B2B invoice is signed (383), chained, cleared and then payable', async () => {
    const owner = await harness.token('owner')
    const inv = await draft({ b2b: true })
    await issue(inv._id)
    const created = await call('POST', `/invoices/${inv._id}/debit-notes`, owner, extra)
    expect(created.statusCode, created.body).toBe(201)
    const note = created.json() as { id: string; _id: string; totalHalalas: number }
    const issued = await call('POST', `/debit-notes/${note.id}/issue`, owner, {})
    expect(issued.statusCode, issued.body).toBe(200)
    expect(issued.json()).toMatchObject({ status: 'issued', zatca: { status: 'cleared', profile: 'standard' } })

    const [row] = await rows<{ signed_xml: string; icv: string; hash_prev: string }>(
      sql`select signed_xml, icv, hash_prev from debit_notes where id = ${note._id}`,
    )
    expect(row!.signed_xml).toContain('<cbc:InvoiceTypeCode name="0100000">383</cbc:InvoiceTypeCode>')
    expect(row!.signed_xml).toContain('<cbc:InstructionNote>Wheel alignment done on the same visit</cbc:InstructionNote>')
    expect((await verifyIndependently(row!.signed_xml)).problems).toEqual([])
    expect((await validateUblInvoice(row!.signed_xml)).valid).toBe(true)
    /* Posted on clearance, once. */
    const [je] = await rows<{ n: number }>(sql`select count(*)::int as n from journal_entries where source = 'debit_note' and source_id = ${note._id}`)
    expect(je!.n).toBe(1)
    const pay = await call('POST', `/debit-notes/${note.id}/payments`, owner, { method: 'Cash' }, `dn-${crypto.randomUUID()}`)
    expect(pay.statusCode, pay.body).toBe(201)
  })

  it('while its clearance is pending it takes no payment and is not posted', async () => {
    const owner = await harness.token('owner')
    const inv = await draft({ b2b: true })
    await issue(inv._id)
    const note = (await call('POST', `/invoices/${inv._id}/debit-notes`, owner, extra)).json() as { id: string; _id: string }
    mock.failNext('/invoices/clearance/single', { status: 503 })
    const outputVat = async () => ((await call('GET', '/accounting/tax/return', owner)).json() as { outputVatHalalas: number }).outputVatHalalas
    const vatBefore = await outputVat()
    const issued = await call('POST', `/debit-notes/${note.id}/issue`, owner, {})
    expect(issued.json()).toMatchObject({ zatca: { status: 'pending_clearance', qrCode: null } })
    expect(await outputVat()).toBe(vatBefore)
    const pay = await call('POST', `/debit-notes/${note.id}/payments`, owner, { method: 'Cash' }, `dn-${crypto.randomUUID()}`)
    expect(pay.statusCode, pay.body).toBe(422)
    const [je] = await rows<{ n: number }>(sql`select count(*)::int as n from journal_entries where source = 'debit_note' and source_id = ${note._id}`)
    expect(je!.n).toBe(0)
    /* The queue settles it, and posts it then. */
    await makeDue(note._id)
    const drain = await call('POST', '/zatca/submissions/drain', owner, {})
    expect(drain.json().results[0], drain.body).toMatchObject({ outcome: 'accepted' })
    const [after] = await rows<{ n: number }>(sql`select count(*)::int as n from journal_entries where source = 'debit_note' and source_id = ${note._id}`)
    expect(after!.n).toBe(1)
    expect(await outputVat()).toBe(vatBefore + (issued.json() as { taxHalalas: number }).taxHalalas)
  })
})

describe('a debit note is reversed by a credit note that references it', () => {
  const extra = {
    reasonCode: 'additional_supply',
    reason: 'Cabin filter fitted on the same visit',
    lines: [{ description: 'Cabin filter', kind: 'part', qty: 1, unitPriceHalalas: 8_000 }],
  }
  async function clearedDebitNote() {
    const owner = await harness.token('owner')
    const inv = await draft({ b2b: true })
    await issue(inv._id)
    const dn = (await call('POST', `/invoices/${inv._id}/debit-notes`, owner, extra)).json() as { id: string; _id: string; totalHalalas: number }
    const issued = await call('POST', `/debit-notes/${dn.id}/issue`, owner, {})
    expect(issued.json()).toMatchObject({ zatca: { status: 'cleared' } })
    return { inv, dn }
  }
  async function debitState(id: string) {
    const [row] = await rows<{ credited_halalas: string; credit_applied_halalas: string }>(
      sql`select credited_halalas, credit_applied_halalas from debit_notes where id = ${id}`,
    )
    return { credited: Number(row!.credited_halalas), applied: Number(row!.credit_applied_halalas) }
  }

  it('the 381 is signed, chained and cleared with the debit note as its billing reference', async () => {
    const owner = await harness.token('owner')
    const { dn } = await clearedDebitNote()
    const created = await call('POST', `/debit-notes/${dn.id}/credit-notes`, owner, { reasonCode: 'cancellation', reason: 'Filter not fitted' })
    expect(created.statusCode, created.body).toBe(201)
    const note = created.json() as { id: string; _id: string }
    const issued = await call('POST', `/credit-notes/${note.id}/issue`, owner, {})
    expect(issued.statusCode, issued.body).toBe(200)
    expect(issued.json()).toMatchObject({
      status: 'issued',
      appliedToReceivableHalalas: dn.totalHalalas,
      zatca: { status: 'cleared', profile: 'standard', billingReference: dn.id },
    })

    const [row] = await rows<{ signed_xml: string; icv: string; hash_prev: string }>(
      sql`select signed_xml, icv, hash_prev from credit_notes where id = ${note._id}`,
    )
    const [prev] = await rows<{ hash_self: string }>(sql`
      select hash_self from invoices where org_id = ${SEED.orgId} and icv = ${Number(row!.icv) - 1}
      union all select hash_self from credit_notes where org_id = ${SEED.orgId} and icv = ${Number(row!.icv) - 1}
      union all select hash_self from debit_notes where org_id = ${SEED.orgId} and icv = ${Number(row!.icv) - 1}`)
    expect(row!.hash_prev).toBe(prev!.hash_self)
    expect(row!.signed_xml).toContain('<cbc:InvoiceTypeCode name="0100000">381</cbc:InvoiceTypeCode>')
    const reference = /<cac:BillingReference>[\s\S]*?<\/cac:BillingReference>/.exec(row!.signed_xml)?.[0] ?? ''
    expect(reference).toContain(`<cbc:ID>${dn.id}</cbc:ID>`)
    expect((await verifyIndependently(row!.signed_xml)).problems).toEqual([])
    expect((await validateUblInvoice(row!.signed_xml)).valid).toBe(true)
    expect(await debitState(dn._id)).toEqual({ credited: dn.totalHalalas, applied: dn.totalHalalas })
  })

  it('while its clearance is pending it moves nothing; the queue applies it on clearance', async () => {
    const owner = await harness.token('owner')
    const { dn } = await clearedDebitNote()
    const note = (await call('POST', `/debit-notes/${dn.id}/credit-notes`, owner, { reasonCode: 'cancellation', reason: 'Filter not fitted' })).json() as {
      id: string
      _id: string
    }
    const outputVat = async () => ((await call('GET', '/accounting/tax/return', owner)).json() as { outputVatHalalas: number }).outputVatHalalas
    const vatBefore = await outputVat()
    mock.failNext('/invoices/clearance/single', { status: 503 })
    const issued = await call('POST', `/credit-notes/${note.id}/issue`, owner, {})
    expect(issued.json()).toMatchObject({ zatca: { status: 'pending_clearance', qrCode: null }, appliedToReceivableHalalas: 0, refundableHalalas: 0 })
    expect(await debitState(dn._id)).toEqual({ credited: 0, applied: 0 })
    /* Not a tax document yet, so not on the VAT return either. */
    expect(await outputVat()).toBe(vatBefore)
    const [je] = await rows<{ n: number }>(sql`select count(*)::int as n from journal_entries where source = 'credit_note' and source_id = ${note._id}`)
    expect(je!.n).toBe(0)
    /* The pending note reserves its quantity: nothing is left to reverse again. */
    expect((await call('POST', `/debit-notes/${dn.id}/credit-notes`, owner, { reasonCode: 'cancellation', reason: 'again' })).statusCode).toBe(422)

    /* The customer pays the debit note meanwhile: at clearance the credit is owed back. */
    const pay = await call('POST', `/debit-notes/${dn.id}/payments`, owner, { method: 'Cash' }, `dn-${crypto.randomUUID()}`)
    expect(pay.statusCode, pay.body).toBe(201)

    await makeDue(note._id)
    const drain = await call('POST', '/zatca/submissions/drain', owner, {})
    expect(drain.json().results[0], drain.body).toMatchObject({ outcome: 'accepted', status: 'CLEARED' })
    const [cn] = await rows<{ zatca_status: string; applied_to_receivable_halalas: string; refundable_halalas: string }>(
      sql`select zatca_status, applied_to_receivable_halalas, refundable_halalas from credit_notes where id = ${note._id}`,
    )
    expect(cn).toEqual({ zatca_status: 'cleared', applied_to_receivable_halalas: '0', refundable_halalas: String(dn.totalHalalas) })
    expect(await debitState(dn._id)).toEqual({ credited: dn.totalHalalas, applied: 0 })
    expect(await outputVat()).toBe(vatBefore - (issued.json() as { taxHalalas: number }).taxHalalas)
    const [after] = await rows<{ n: number }>(sql`select count(*)::int as n from journal_entries where source = 'credit_note' and source_id = ${note._id}`)
    expect(after!.n).toBe(1)
    const refund = await call('POST', `/credit-notes/${note.id}/refund`, owner, { method: 'Cash' }, `ref-${crypto.randomUUID()}`)
    expect(refund.statusCode, refund.body).toBe(201)
  })
})

describe('the chain verifies end to end, across both recipes', () => {
  it('walks every document in ICV order with no break', async () => {
    const res = await call('GET', '/zatca/chain/verify', await harness.token('owner'))
    expect(res.statusCode, res.body).toBe(200)
    const report = res.json() as {
      ok: boolean
      length: number
      firstSignedIcv: number
      links: { scheme: string; icv: number }[]
      problems: unknown[]
    }
    expect(report.problems).toEqual([])
    expect(report.ok).toBe(true)
    expect(report.firstSignedIcv).toBe(3)
    expect(report.links.slice(0, 3).map((l) => l.scheme)).toEqual(['v1', 'v1', 'zatca'])
    expect(report.links.map((l) => l.icv)).toEqual(report.links.map((_, i) => i + 1))
  })

  it('a branch-scoped role may not verify a chain it can only partly see', async () => {
    expect((await call('GET', '/zatca/chain/verify', await harness.token('manager'))).statusCode).toBe(403)
  })
})

describe('a pending document is submitted under the unit that signed it', () => {
  it('survives a revoke and re-onboard while it waits', async () => {
    const owner = await harness.token('owner')
    mock.failNext('/invoices/clearance/single', { status: 503 })
    const inv = await draft({ b2b: true })
    expect((await issue(inv._id)).json()).toMatchObject({ status: 'pending_clearance' })

    expect((await call('POST', '/zatca/onboarding/revoke', owner, { reason: 'key rotation drill' })).statusCode).toBe(200)
    const csr = await call('POST', '/zatca/onboarding/csr', owner, {
      commonName: 'SalisAuto-EGS-2',
      organizationalUnit: 'Riyadh Main',
      egsSerialNumber: '1-SalisAuto|2-Server|3-e2e0002',
      location: 'Riyadh',
      seller: {
        name: 'Salis Auto Workshop',
        vatNumber: SELLER_VAT,
        crNumber: '1010010000',
        address: { street: 'King Fahd Road', buildingNumber: '1234', district: 'Olaya', city: 'Riyadh', postalCode: '12345' },
      },
    })
    expect(csr.statusCode, csr.body).toBe(201)
    expect((await call('POST', '/zatca/onboarding/compliance-csid', owner, { otp: '123345' })).statusCode).toBe(200)
    expect((await call('POST', '/zatca/onboarding/compliance-checks', owner, {})).json().passed).toBe(true)
    expect((await call('POST', '/zatca/onboarding/production-csid', owner, {})).statusCode).toBe(200)

    await makeDue(inv._id)
    const drain = await call('POST', '/zatca/submissions/drain', owner, {})
    expect(drain.json().results[0], drain.body).toMatchObject({ outcome: 'accepted', status: 'CLEARED' })
    expect((await invoiceDb(inv._id)).zatca_status).toBe('cleared')
  })

  it('the queue is org-level: a branch-scoped role neither reads nor drains it', async () => {
    const manager = await harness.token('manager')
    expect((await call('GET', '/zatca/submissions', manager)).statusCode).toBe(403)
    expect((await call('POST', '/zatca/submissions/drain', manager, {})).statusCode).toBe(403)
  })
})

describe('tenancy', () => {
  it('another org sees no unit, and none of this org’s documents', async () => {
    const other = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: null })
    const status = await call('GET', '/zatca/status', other)
    expect(status.json().unit).toBeNull()
    const [one] = await rows<{ id: string }>(sql`select id from invoices where org_id = ${SEED.orgId} and zatca_status = 'cleared' limit 1`)
    expect((await call('GET', `/zatca/documents/invoice/${one!.id}`, other)).statusCode).toBe(404)
    const subs = await call('GET', '/zatca/submissions', other)
    expect(subs.json().rows).toEqual([])
  })
})

describe('a signed document is immutable, and tampering is detected', () => {
  it('the database refuses to rewrite a signed document or its chain position', async () => {
    const [target] = await rows<{ id: string }>(
      sql`select id from invoices where org_id = ${SEED.orgId} and hash_scheme = 'zatca' order by icv limit 1`,
    )
    await expect(rows(sql`update invoices set signed_xml = '<Invoice/>' where id = ${target!.id}`)).rejects.toThrow()
    await expect(rows(sql`update invoices set icv = 999 where id = ${target!.id}`)).rejects.toThrow()
    await expect(rows(sql`delete from zatca_egs_units where org_id = ${SEED.orgId}`)).rejects.toThrow()
  })

  it('an edit made around the guard (as the table owner) still breaks the chain report', async () => {
    const [target] = await rows<{ id: string; signed_xml: string }>(
      sql`select id, signed_xml from invoices where org_id = ${SEED.orgId} and hash_scheme = 'zatca' order by icv limit 1`,
    )
    const edited = target!.signed_xml.replace(/<cbc:PayableAmount currencyID="SAR">[\d.]+</, '<cbc:PayableAmount currencyID="SAR">0.01<')
    const owner = postgres(harness.env.DATABASE_ADMIN_URL as string, { max: 1, onnotice: () => {} })
    try {
      await owner.begin(async (tx) => {
        await tx.unsafe(`select set_config('app.scope', 'platform', true)`)
        await tx.unsafe('alter table invoices disable trigger invoices_zatca_immutable')
        await tx.unsafe('update invoices set signed_xml = $1 where id = $2', [edited, target!.id])
        await tx.unsafe('alter table invoices enable trigger invoices_zatca_immutable')
      })
    } finally {
      await owner.end({ timeout: 5 })
    }
    const res = await call('GET', '/zatca/chain/verify', await harness.token('owner'))
    const report = res.json() as { ok: boolean; problems: { problem: string }[] }
    expect(report.ok).toBe(false)
    expect(report.problems.map((p) => p.problem)).toContain('the invoice digest does not match the document')
    expect(report.problems.map((p) => p.problem)).toContain('hash_self is not the hash of the stored XML')
  })
})
