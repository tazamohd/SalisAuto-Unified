/** 7.1.3 — the compliance checks, proved against the local Fatoora mock.
 *
 *  ZATCA's compliance checks are three documents — a tax invoice, a credit
 *  note and a debit note — signed with the **compliance** CSID and submitted
 *  to the authority before the production CSID is asked for. They are what
 *  the authority reads to decide whether this solution's documents are
 *  acceptable, so they are the one place where a defect in our own samples
 *  would cost the owner a real onboarding.
 *
 *  WHAT IS PROVED HERE:
 *
 *   - the samples are exactly the three document types, for each profile the
 *     CSR's invoice-type flag enables, each valid UBL 2.1;
 *   - every credit note and debit note corrects **the invoice that was
 *     issued before it in the same chain** — the rule the authority checks
 *     (BG-3), and the one the samples used to get wrong for the second
 *     profile;
 *   - against the local mock all six samples pass: six accepted, none
 *     rejected, no errors — and the counts are per document type;
 *   - a sample that fails leaves the unit where it was and the production
 *     CSID is refused, so a failing check cannot be talked past;
 *   - the samples are not the organization's invoices: they never enter the
 *     ledger, the chain or the submission queue.
 *
 *  WHAT IS NOT PROVED HERE: that ZATCA accepts them. The mock applies no
 *  BR-KSA business rules — it checks the schema, the signature, the QR, the
 *  declared hash and UUID, and the signing certificate. Only the owner can
 *  run the real checks; see `docs/gov-access/zatca-sandbox-onboarding.md`. */
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { withAuthPlane } from '../src/auth/context'
import { loadIntegrationConfig } from '../src/integrations/config'
import { buildCsr, generateEgsKeyPair, privateKeyFrom } from '../src/zatca/keys'
import { MockCa, parseCsr } from '../src/zatca/mock/ca'
import { MockFatoora } from '../src/zatca/mock/fatoora'
import { complianceSamples } from '../src/zatca/samples'
import type { ZatcaSeller } from '../src/zatca/ubl'
import { validateUblInvoice } from '../src/zatca/xsd'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
const mock = new MockFatoora()
let mockBase = ''
/** What the organization's own ledger held before the samples were signed. */
let baseline = { invoices: 0, submissions: 0, creditNotes: 0, debitNotes: 0 }

const SELLER: ZatcaSeller = {
  name: 'Salis Auto Workshop',
  vatNumber: '300123456700003',
  crNumber: '1010010000',
  address: {
    street: 'King Fahd Road',
    buildingNumber: '1234',
    district: 'Olaya',
    city: 'Riyadh',
    postalCode: '12345',
  },
}

/* The buyer the standard-profile samples name. A simplified document names
 * the seller and no buyer, so neither of these may appear in one. */
const BUYER_VAT = '300000000000003'
const BUYER_NAME = 'Compliance Check Buyer Co'

const CSR_BODY = {
  commonName: 'SalisAuto-EGS-1',
  organizationalUnit: 'Riyadh Main',
  egsSerialNumber: '1-SalisAuto|2-Server|3-checks01',
  location: 'Riyadh',
  industry: 'Automotive',
  seller: {
    address: {
      street: 'King Fahd Road',
      buildingNumber: '1234',
      district: 'Olaya',
      city: 'Riyadh',
      postalCode: '12345',
    },
  },
}

/** The document's own number — the first `cbc:ID` in the document body.
 *  A signed document opens with the signature's own extension block, and
 *  that block carries an `urn:oasis:` identifier of its own, so it is set
 *  aside before the document's number is read. */
function idOf(xml: string): string | undefined {
  const body = xml.replace(/<ext:UBLExtensions>[\s\S]*?<\/ext:UBLExtensions>/, '')
  return /<cbc:ID>([^<]+)<\/cbc:ID>/.exec(body)?.[1]
}

/** The number of the document a credit or debit note corrects (BG-3). */
function billingIdOf(xml: string): string | undefined {
  return /<cac:BillingReference>[\s\S]*?<cbc:ID>([^<]+)<\/cbc:ID>/.exec(xml)?.[1]
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

/** What the organization's own ledger holds: its invoices, its notes and the
 *  queue of documents waiting to be submitted. */
async function ledgerCounts() {
  const [invoices] = await rows<{ n: number }>(
    sql`select count(*)::int as n from invoices where org_id = ${SEED.orgId}`,
  )
  const [submissions] = await rows<{ n: number }>(
    sql`select count(*)::int as n from zatca_submissions where org_id = ${SEED.orgId}`,
  )
  const [notes] = await rows<{ n: number }>(
    sql`select count(*)::int as n from credit_notes where org_id = ${SEED.orgId}`,
  )
  const [debits] = await rows<{ n: number }>(
    sql`select count(*)::int as n from debit_notes where org_id = ${SEED.orgId}`,
  )
  return {
    invoices: Number(invoices!.n),
    submissions: Number(submissions!.n),
    creditNotes: Number(notes!.n),
    debitNotes: Number(debits!.n),
  }
}

function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

beforeAll(async () => {
  mockBase = await mock.start()
  const integrationConfig = loadIntegrationConfig({
    ...process.env,
    ZATCA_MODE: 'mock',
    ZATCA_API_BASE: mockBase,
    ZATCA_KEY_ENCRYPTION_KEY: Buffer.from(
      '0123456789abcdef0123456789abcdef',
      'utf8',
    ).toString('base64'),
    ZATCA_HTTP_TIMEOUT_MS: '5000',
  })
  expect(integrationConfig.zatcaConfigured).toBe(true)
  harness = await startHarness({ integrationConfig })
  /* Onboarding reads the seller identity from the organization's own record;
   * the seed records no CR number, so the test does, as an admin would. */
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`update organizations set cr_number = '1010010000' where id = ${SEED.orgId}`),
  )
  baseline = await ledgerCounts()
}, 120_000)

afterAll(async () => {
  await harness?.close()
  await mock.stop()
})

describe('the compliance samples', () => {
  /** A signer the mock's own CA can issue a certificate for, so the samples
   *  are real signed documents rather than unsigned trees. */
  function signer() {
    const { privateKeyPem } = generateEgsKeyPair()
    const key = privateKeyFrom(privateKeyPem)
    const csr = buildCsr(
      {
        commonName: 'SalisAuto-Sample',
        organization: SELLER.name,
        organizationalUnit: 'Riyadh Main',
        egsSerialNumber: '1-SalisAuto|2-Server|3-sample01',
        vatNumber: SELLER.vatNumber,
        invoiceType: '1100',
        location: 'Riyadh',
        industry: 'Automotive',
        environment: 'sandbox',
      },
      key,
    )
    const certificate = new MockCa().issue(parseCsr(csr.fatoora))
    return { privateKey: key, certificate }
  }

  it('are a tax invoice, a credit note and a debit note for each enabled profile', () => {
    const samples = complianceSamples(SELLER, '1100', signer())
    expect(samples.map((s) => s.label)).toEqual([
      'standard invoice',
      'standard credit',
      'standard debit',
      'simplified invoice',
      'simplified credit',
      'simplified debit',
    ])
    expect(samples.map((s) => s.kind)).toEqual([
      'invoice',
      'credit',
      'debit',
      'invoice',
      'credit',
      'debit',
    ])
    expect(samples.map((s) => s.profile)).toEqual([
      'standard',
      'standard',
      'standard',
      'simplified',
      'simplified',
      'simplified',
    ])
  })

  it('carry the right document type, and are valid UBL 2.1', async () => {
    const samples = complianceSamples(SELLER, '1100', signer())
    const expected: [string, string][] = [
      ['<cbc:InvoiceTypeCode name="0100000">388</cbc:InvoiceTypeCode>', 'standard invoice'],
      ['<cbc:InvoiceTypeCode name="0100000">381</cbc:InvoiceTypeCode>', 'standard credit'],
      ['<cbc:InvoiceTypeCode name="0100000">383</cbc:InvoiceTypeCode>', 'standard debit'],
      ['<cbc:InvoiceTypeCode name="0200000">388</cbc:InvoiceTypeCode>', 'simplified invoice'],
      ['<cbc:InvoiceTypeCode name="0200000">381</cbc:InvoiceTypeCode>', 'simplified credit'],
      ['<cbc:InvoiceTypeCode name="0200000">383</cbc:InvoiceTypeCode>', 'simplified debit'],
    ]
    for (const [marker, label] of expected) {
      const sample = samples.find((s) => s.label === label)!
      expect(sample.signed.xml, label).toContain(marker)
      const xsd = await validateUblInvoice(sample.signed.xml)
      expect(xsd.errors, label).toEqual([])
      expect(xsd.valid, label).toBe(true)
    }
  })

  it('each note corrects the invoice that was issued before it in the same chain', () => {
    const samples = complianceSamples(SELLER, '1100', signer())
    /* Every code the chain contains, in the order the chain issued it. */
    const codes = samples.map((s) => idOf(s.signed.xml))
    expect(codes).toEqual([
      'SME-S-0001',
      'SMC-S-0002',
      'SMD-S-0003',
      'SME-B-0004',
      'SMC-B-0005',
      'SMD-B-0006',
    ])

    for (const sample of samples) {
      if (sample.kind === 'invoice') {
        expect(billingIdOf(sample.signed.xml), sample.label).toBeUndefined()
        continue
      }
      const reference = billingIdOf(sample.signed.xml)
      expect(reference, sample.label).toBeTruthy()
      /* The document the note corrects is in the chain, and it was issued
       * before the note. */
      const at = codes.indexOf(reference!)
      expect(at, `${sample.label} corrects ${reference}`).toBeGreaterThanOrEqual(0)
      expect(at, `${sample.label} corrects ${reference}`).toBeLessThan(
        codes.indexOf(idOf(sample.signed.xml) as string),
      )
      /* And it is an invoice: a credit note does not correct another note. */
      const corrected = samples[at]!
      expect(corrected.kind, `${sample.label} corrects ${reference}`).toBe('invoice')
      expect(corrected.profile, `${sample.label} corrects ${reference}`).toBe(sample.profile)
    }
  })

  it('carry the seller the unit signs as, and no buyer on a simplified document', () => {
    const samples = complianceSamples(SELLER, '1100', signer())
    for (const sample of samples) {
      expect(sample.signed.xml, sample.label).toContain(`<cbc:CompanyID>${SELLER.vatNumber}</cbc:CompanyID>`)
      expect(sample.signed.xml, sample.label).toContain(`<cbc:ID schemeID="CRN">${SELLER.crNumber}</cbc:ID>`)
    }
    /* A simplified document names the seller and no buyer: the only
     * CompanyID in it is the seller's own registration number. */
    const simplified = samples.find((s) => s.label === 'simplified invoice')!
    expect(simplified.signed.xml.match(/<cbc:CompanyID>/g)).toHaveLength(1)
    expect(simplified.signed.xml).not.toContain(BUYER_VAT)
    expect(simplified.signed.xml).not.toContain(BUYER_NAME)
  })
})

describe('the compliance checks against the local Fatoora mock', () => {
  let owner = ''

  it('onboards the unit, and a failing sample stops the production CSID', async () => {
    owner = await harness.token('owner')
    const csr = await call('POST', '/zatca/onboarding/csr', owner, CSR_BODY)
    expect(csr.statusCode, csr.body).toBe(201)
    const csid = await call('POST', '/zatca/onboarding/compliance-csid', owner, { otp: '123345' })
    expect(csid.statusCode, csid.body).toBe(200)
    expect(csid.json().unit.status).toBe('compliance_issued')

    /* One sample the authority refuses. The mock answers 400 with a
     * validation error, which is what a refusal looks like on the wire. */
    mock.failNext('/compliance/invoices', {
      status: 400,
      body: {
        validationResults: {
          status: 'ERROR',
          errorMessages: [{ type: 'ERROR', code: 'BR-KSA-99', category: 'BR-KSA', message: 'sample refused' }],
        },
      },
    })
    const checks = await call('POST', '/zatca/onboarding/compliance-checks', owner, {})
    expect(checks.statusCode, checks.body).toBe(200)
    const failed = checks.json() as {
      passed: boolean
      results: { sample: string; outcome: string; status: string; errors: string[] }[]
    }
    expect(failed.passed).toBe(false)
    /* The fault answers the first sample only: one rejected, five accepted. */
    expect(failed.results.filter((r) => r.outcome === 'rejected')).toHaveLength(1)
    expect(failed.results.filter((r) => r.outcome === 'accepted')).toHaveLength(5)
    expect(failed.results[0].errors.join(' ')).toMatch(/sample refused/)

    /* The unit stays where it was, and the production CSID is refused: a
     * failing check cannot be talked past. */
    const status = await call('GET', '/zatca/status', owner)
    expect(status.json().unit.status).toBe('compliance_issued')
    const production = await call('POST', '/zatca/onboarding/production-csid', owner, {})
    expect(production.statusCode, production.body).toBe(422)
  })

  it('passes every sample: six accepted, none rejected, no errors', async () => {
    const checks = await call('POST', '/zatca/onboarding/compliance-checks', owner, {})
    expect(checks.statusCode, checks.body).toBe(200)
    const result = checks.json() as {
      passed: boolean
      results: { sample: string; outcome: string; status: string; warnings: string[]; errors: string[] }[]
    }
    expect(result.passed).toBe(true)
    expect(result.results).toHaveLength(6)
    expect(result.results.map((r) => r.sample)).toEqual([
      'standard invoice',
      'standard credit',
      'standard debit',
      'simplified invoice',
      'simplified credit',
      'simplified debit',
    ])
    expect(result.results.filter((r) => r.outcome === 'accepted')).toHaveLength(6)
    expect(result.results.filter((r) => r.outcome === 'rejected')).toHaveLength(0)
    expect(result.results.flatMap((r) => r.errors)).toEqual([])
    expect(result.results.flatMap((r) => r.warnings)).toEqual([])

    /* Per document type: one standard and one simplified of each. */
    const byType = (kind: string) =>
      result.results.filter((r) => r.sample.endsWith(kind)).map((r) => r.outcome)
    expect(byType('invoice')).toEqual(['accepted', 'accepted'])
    expect(byType('credit')).toEqual(['accepted', 'accepted'])
    expect(byType('debit')).toEqual(['accepted', 'accepted'])

    /* And now the production CSID is available. */
    const status = await call('GET', '/zatca/status', owner)
    expect(status.json().unit.status).toBe('compliance_checked')
    const production = await call('POST', '/zatca/onboarding/production-csid', owner, {})
    expect(production.statusCode, production.body).toBe(200)
    expect(production.json().unit.status).toBe('active')
  })

  it('the samples are not the organization\'s invoices: no ledger, no chain, no queue', async () => {
    /* The organization's ledger is exactly what it was before the samples
     * were signed: the samples are its documents in nobody's book. */
    expect(await ledgerCounts()).toEqual(baseline)
    /* The chain is the organization's own, and it is empty: the samples
     * carry their own chain from the initial PIH and never touch this one. */
    const chain = await call('GET', '/zatca/chain/verify', owner)
    expect(chain.statusCode, chain.body).toBe(200)
    const report = chain.json() as { ok: boolean; length: number; problems: unknown[] }
    expect(report.problems).toEqual([])
    expect(report.length).toBe(0)
  })
})
