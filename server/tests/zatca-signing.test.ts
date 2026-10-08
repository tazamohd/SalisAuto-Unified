/** ZATCA Phase 2 — the pure pipeline: UBL generation, schema validity,
 *  halala-exact totals, canonicalisation, the CSR, XAdES signing and the QR.
 *
 *  Every signed document here is checked twice: by the production verifier
 *  (`verifySignedXml`) and by `tests/zatca/independent-verifier.ts`, which
 *  shares no code with `src/zatca` (xmldom + libxml2 C14N + xml-crypto). The
 *  CSR and the mock CA's certificate are checked by the OpenSSL CLI. */
import { execFileSync, execSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { X509Certificate, randomBytes, randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  buildCsr,
  certificateFacts,
  generateEgsKeyPair,
  parseKek,
  privateKeyFrom,
  seal,
  unseal,
  Sealed,
  type CsrSubject,
} from '../src/zatca/keys'
import { MockCa, parseCsr } from '../src/zatca/mock/ca'
import {
  INITIAL_PIH,
  ZatcaTotalsError,
  buildInvoiceTree,
  quantityText,
  sar,
  ublTotals,
  type ZatcaDocument,
} from '../src/zatca/ubl'
import { decodeQr, invoiceHash, signDocument, verifySignedXml } from '../src/zatca/xades'
import { canonicalize, parseXml, serializeDocument, XmlParseError } from '../src/zatca/xml'
import { validateUblInvoice } from '../src/zatca/xsd'
import { computeInvoiceTotals } from '@salis/contract/rules'
import { verifyIndependently } from './zatca/independent-verifier'

const SUBJECT: CsrSubject = {
  commonName: 'SalisAuto-EGS-1',
  organization: 'Salis Auto Workshop',
  organizationalUnit: 'Riyadh Main',
  egsSerialNumber: '1-SalisAuto|2-Server|3-0f3c2a1b',
  vatNumber: '310122393500003',
  invoiceType: '1100',
  location: 'Riyadh',
  industry: 'Automotive',
  environment: 'sandbox',
}

const SELLER = {
  name: 'Salis Auto Workshop',
  vatNumber: '310122393500003',
  crNumber: '1010010000',
  address: { street: 'King Fahd Road', buildingNumber: '1234', district: 'Olaya', city: 'Riyadh', postalCode: '12345' },
}
const BUYER = {
  name: 'Fleet Logistics Co',
  vatNumber: '300000000000003',
  address: { street: 'Tahlia Street', buildingNumber: '4321', district: 'Rawdah', city: 'Jeddah', postalCode: '23433' },
}

function makeDoc(overrides: Partial<ZatcaDocument> = {}): ZatcaDocument {
  const lines = overrides.lines ?? [
    { name: 'Engine oil 5W-30', qty: 5, unitPriceHalalas: 4_500 },
    { name: 'Labour — oil service', qty: 1.5, unitPriceHalalas: 12_000 },
  ]
  const totals = computeInvoiceTotals(lines, overrides.header?.discountHalalas ?? 1_000)
  return {
    kind: 'invoice',
    profile: 'standard',
    code: 'INV-2026-0001',
    uuid: randomUUID(),
    issuedAt: new Date('2026-09-26T08:30:05.000Z'),
    icv: 1,
    pih: INITIAL_PIH,
    seller: SELLER,
    buyer: BUYER,
    lines,
    header: totals,
    ...overrides,
  }
}

const ca = new MockCa()
const { privateKeyPem } = generateEgsKeyPair()
const egsKey = privateKeyFrom(privateKeyPem)
const csr = buildCsr(SUBJECT, egsKey)
const certificate = ca.issue(parseCsr(csr.der))
const signer = { privateKey: egsKey, certificate }

function hasOpenssl(): boolean {
  try {
    execSync('openssl version', { stdio: ['ignore', 'ignore', 'ignore'] })
    return true
  } catch {
    return false
  }
}
const HAS_OPENSSL = hasOpenssl()

function openssl(args: string[], files: Record<string, string | Buffer>): string {
  const dir = mkdtempSync(join(tmpdir(), 'zatca-'))
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content)
  return execFileSync('openssl', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
}

describe('money printing', () => {
  it('prints halalas with integer arithmetic', () => {
    expect(sar(0)).toBe('0.00')
    expect(sar(5)).toBe('0.05')
    expect(sar(123_456)).toBe('1234.56')
    expect(sar(Number.MAX_SAFE_INTEGER)).toBe('90071992547409.91')
    expect(() => sar(1.5)).toThrow(ZatcaTotalsError)
    expect(quantityText(0.7)).toBe('0.7')
    expect(quantityText(2)).toBe('2')
    expect(quantityText(1.125)).toBe('1.125')
  })
})

describe('UBL totals reconcile to the stored header, to the halala', () => {
  it('uses the stored figures when the lines round cleanly', () => {
    const doc = makeDoc()
    const t = ublTotals(doc)
    expect(t.lineExtensionHalalas).toBe(doc.header.subtotalHalalas)
    expect(t.roundingAdjustmentHalalas).toBe(0)
    expect(t.taxExclusiveHalalas).toBe(doc.header.subtotalHalalas - doc.header.discountHalalas)
    expect(t.taxHalalas).toBe(doc.header.taxHalalas)
    expect(t.payableHalalas).toBe(doc.header.totalHalalas)
    expect(t.warnings).toEqual([])
  })

  it('carries per-line rounding as a document allowance, keeping VAT and total exact', () => {
    /* 3 × (0.7 × 45) = 94.5 → subtotal 95 (rounded once); each line 31.5 →
     * 32, so the UBL lines sum to 96: one halala of allowance reconciles. */
    const lines = [0, 1, 2].map(() => ({ name: 'Coolant', qty: 0.7, unitPriceHalalas: 45 }))
    const doc = makeDoc({ lines, header: computeInvoiceTotals(lines, 0) })
    const t = ublTotals(doc)
    expect(doc.header.subtotalHalalas).toBe(95)
    expect(t.lineExtensionHalalas).toBe(96)
    expect(t.roundingAdjustmentHalalas).toBe(1)
    expect(t.allowanceTotalHalalas).toBe(1)
    expect(t.taxExclusiveHalalas).toBe(95)
    expect(t.taxHalalas).toBe(doc.header.taxHalalas)
    expect(t.payableHalalas).toBe(doc.header.totalHalalas)
    expect(t.warnings.join(' ')).toMatch(/Rounding allowance/i)
  })

  it('carries a downward line rounding as a document charge', () => {
    /* 0.333 × 100 = 33.3 → 33, three times = 99; subtotal round(99.9) = 100. */
    const lines = [0, 1, 2].map(() => ({ name: 'Rag', qty: 0.333, unitPriceHalalas: 100 }))
    const doc = makeDoc({ lines, header: computeInvoiceTotals(lines, 0) })
    const t = ublTotals(doc)
    expect(t.roundingAdjustmentHalalas).toBe(-1)
    expect(t.chargeTotalHalalas).toBe(1)
    expect(t.taxExclusiveHalalas).toBe(100)
    expect(t.payableHalalas).toBe(doc.header.totalHalalas)
  })

  it('refuses a header that does not reconcile, or lines that are not its lines', () => {
    const doc = makeDoc()
    expect(() => ublTotals({ ...doc, header: { ...doc.header, totalHalalas: doc.header.totalHalalas + 1 } })).toThrow(
      /does not reconcile/,
    )
    expect(() =>
      ublTotals({ ...doc, header: { ...doc.header, subtotalHalalas: doc.header.subtotalHalalas + 500, totalHalalas: doc.header.totalHalalas + 500 } }),
    ).toThrow(/not the same document/)
  })

  it('prints a ledger VAT that differs from taxable × rate as it is, with a warning', () => {
    const doc = makeDoc()
    const header = { ...doc.header, taxHalalas: doc.header.taxHalalas - 1, totalHalalas: doc.header.totalHalalas - 1 }
    const t = ublTotals({ ...doc, header })
    expect(t.taxHalalas).toBe(header.taxHalalas)
    expect(t.warnings.join(' ')).toMatch(/stored \(ledger\) amount/)
  })
})

describe('schema validity against the vendored UBL 2.1 XSDs', () => {
  const cases: [string, Partial<ZatcaDocument>][] = [
    ['standard tax invoice (388)', {}],
    ['simplified tax invoice (388)', { profile: 'simplified', buyer: { name: null, vatNumber: null, address: null } }],
    [
      'standard credit note (381)',
      { kind: 'credit', code: 'CN-2026-0001', billingReference: { code: 'INV-2026-0001', issuedAt: null }, reason: 'Returned part' },
    ],
    [
      'simplified debit note (383)',
      {
        kind: 'debit',
        profile: 'simplified',
        code: 'DN-2026-0001',
        buyer: { name: 'Walk-in', vatNumber: null, address: null },
        billingReference: { code: 'INV-2026-0002', issuedAt: null },
        reason: 'Additional labour',
      },
    ],
  ]

  for (const [label, overrides] of cases) {
    it(`${label}: unsigned and signed documents are schema-valid, and both verifiers accept the signature`, async () => {
      const doc = makeDoc(overrides)
      const unsigned = serializeDocument(buildInvoiceTree(doc))
      expect(await validateUblInvoice(unsigned)).toEqual({ valid: true, errors: [] })

      const signed = signDocument(doc, signer)
      const xsd = await validateUblInvoice(signed.xml)
      expect(xsd.errors).toEqual([])
      expect(xsd.valid).toBe(true)

      const own = verifySignedXml(signed.xml)
      expect(own.problems).toEqual([])
      expect(own.icv).toBe(doc.icv)
      expect(own.pih).toBe(doc.pih)
      expect(own.uuid).toBe(doc.uuid)
      expect(own.code).toBe(doc.code)

      const independent = await verifyIndependently(signed.xml)
      expect(independent.problems).toEqual([])
      expect(independent.invoiceHash).toBe(signed.invoiceHash)
      expect(independent.icv).toBe(doc.icv)
    })
  }

  it('a schema violation is reported, not passed', async () => {
    const xml = serializeDocument(buildInvoiceTree(makeDoc())).replace('<cbc:ProfileID>', '<cbc:Bogus>x</cbc:Bogus><cbc:ProfileID>')
    const result = await validateUblInvoice(xml)
    expect(result.valid).toBe(false)
    expect(result.errors.join(' ')).toMatch(/Bogus/)
  })
})

describe('the invoice hash and the signature', () => {
  it('the hash excludes exactly the signature, the cac:Signature and the QR', () => {
    const doc = makeDoc()
    const signed = signDocument(doc, signer)
    expect(invoiceHash(parseXml(signed.xml))).toBe(signed.invoiceHash)
    expect(invoiceHash(buildInvoiceTree(doc))).toBe(signed.invoiceHash)
  })

  it('any change to a signed figure breaks both verifiers', async () => {
    const signed = signDocument(makeDoc(), signer)
    const tampered = signed.xml.replace(/<cbc:PayableAmount currencyID="SAR">([\d.]+)</, '<cbc:PayableAmount currencyID="SAR">1.00<')
    expect(tampered).not.toBe(signed.xml)
    expect(verifySignedXml(tampered).problems).toContain('the invoice digest does not match the document')
    expect((await verifyIndependently(tampered)).problems).toContain('invoice digest mismatch')
  })

  it('a signature from another key is refused', async () => {
    const other = privateKeyFrom(generateEgsKeyPair().privateKeyPem)
    const forged = signDocument(makeDoc(), { privateKey: other, certificate })
    expect(verifySignedXml(forged.xml).problems).toContain(
      'the ECDSA signature does not verify against the certificate key',
    )
    expect((await verifyIndependently(forged.xml)).problems).toContain('ECDSA signature does not verify')
  })

  it('canonical output is what is stored: parse → canonicalise is the identity on our documents', () => {
    const signed = signDocument(makeDoc({ lines: [{ name: 'فلتر زيت & <gasket> "OEM"', qty: 1, unitPriceHalalas: 2_500 }], header: computeInvoiceTotals([{ qty: 1, unitPriceHalalas: 2_500 }], 0) }), signer)
    const body = signed.xml.slice(signed.xml.indexOf('\n') + 1)
    expect(canonicalize(parseXml(signed.xml), 'inclusive')).toBe(body)
  })
})

describe('the Phase-2 QR', () => {
  it('carries tags 1–9 for a simplified invoice, 1–8 for a standard one', () => {
    const simplified = signDocument(makeDoc({ profile: 'simplified', buyer: { name: null, vatNumber: null, address: null } }), signer)
    const tags = decodeQr(simplified.qr)
    expect([...tags.keys()]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(tags.get(1)?.toString()).toBe(SELLER.name)
    expect(tags.get(2)?.toString()).toBe(SELLER.vatNumber)
    expect(tags.get(3)?.toString()).toBe('2026-09-26T11:30:05')
    expect(tags.get(6)?.toString()).toBe(simplified.invoiceHash)
    expect(tags.get(9)?.equals(certificateFacts(certificate).signature)).toBe(true)

    const standard = signDocument(makeDoc(), signer)
    expect([...decodeQr(standard.qr).keys()]).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })
})

describe('the XML parser is hardened', () => {
  it('refuses a DOCTYPE, undeclared entities and processing instructions in content', () => {
    expect(() => parseXml('<!DOCTYPE x [<!ENTITY a "b">]><x>&a;</x>')).toThrow(XmlParseError)
    expect(() => parseXml('<x>&nbsp;</x>')).toThrow(/undeclared entity/)
    expect(() => parseXml('<x><?php echo 1 ?></x>')).toThrow(/processing instructions/)
    expect(textOfRoot('<x a="1&#x9;2">&lt;&#65;<![CDATA[<b>]]></x>')).toBe('<A<b>')
  })
})

function textOfRoot(xml: string): string {
  return parseXml(xml).children.join('')
}

describe('the CSR and the certificate', () => {
  it('OpenSSL verifies the CSR and reads ZATCA subject and extensions from it', () => {
    if (!HAS_OPENSSL) return
    const out = openssl(['req', '-in', 'csr.pem', '-noout', '-verify', '-text'], { 'csr.pem': csr.pem })
    expect(out).toMatch(/C\s*=\s*SA, OU\s*=\s*Riyadh Main, O\s*=\s*Salis Auto Workshop, CN\s*=\s*SalisAuto-EGS-1/)
    expect(out).toMatch(/ASN1 OID: secp256k1/)
    expect(out).toMatch(/TSTZATCA-Code-Signing/)
    expect(out).toMatch(/SN\s*=\s*1-SalisAuto\|2-Server\|3-0f3c2a1b/)
    expect(out).toMatch(/UID\s*=\s*310122393500003/)
    expect(out).toMatch(/title\s*=\s*1100/)
    expect(out).toMatch(/ecdsa-with-SHA256/)
    expect(Buffer.from(csr.fatoora, 'base64').toString()).toBe(csr.pem)
  })

  it('refuses a malformed subject before signing anything', () => {
    expect(() => buildCsr({ ...SUBJECT, vatNumber: '123' }, egsKey)).toThrow(/vatNumber/)
    expect(() => buildCsr({ ...SUBJECT, egsSerialNumber: 'serial' }, egsKey)).toThrow(/egsSerialNumber/)
  })

  it('the mock CA issues a certificate OpenSSL parses and that verifies under the CA key', () => {
    if (!HAS_OPENSSL) return
    const x509 = new X509Certificate(Buffer.from(certificate, 'base64'))
    expect(x509.verify(ca.publicKey)).toBe(true)
    const pem = `-----BEGIN CERTIFICATE-----\n${certificate.replace(/.{1,64}/g, '$&\n')}-----END CERTIFICATE-----\n`
    const out = openssl(['x509', '-in', 'c.pem', '-noout', '-text'], { 'c.pem': pem })
    expect(out).toMatch(/Issuer: DC\s*=\s*local, DC\s*=\s*gov, DC\s*=\s*extgazt, CN\s*=\s*MOCK-FATOORA-SubCA-1/)
    expect(certificateFacts(certificate).issuerName).toBe('CN=MOCK-FATOORA-SubCA-1, DC=extgazt, DC=gov, DC=local')
  })
})

describe('keys never print, and a sealed key belongs to one org and one purpose', () => {
  const kek = parseKek(randomBytes(32).toString('base64'))

  it('round-trips, and refuses another org, another purpose or another KEK', () => {
    const stored = seal(kek, 'ORG-A', 'egs-private-key', privateKeyPem.reveal())
    expect(stored).not.toContain('PRIVATE KEY')
    expect(unseal(kek, 'ORG-A', 'egs-private-key', stored).reveal()).toBe(privateKeyPem.reveal())
    expect(() => unseal(kek, 'ORG-B', 'egs-private-key', stored)).toThrow(/failed to decrypt/)
    expect(() => unseal(kek, 'ORG-A', 'production-secret', stored)).toThrow(/failed to decrypt/)
    expect(() => unseal(randomBytes(32), 'ORG-A', 'egs-private-key', stored)).toThrow(/failed to decrypt/)
  })

  it('a Sealed value serialises to [redacted] in JSON, string and inspect form', async () => {
    const secret = new Sealed('super-secret')
    expect(JSON.stringify({ secret })).toBe('{"secret":"[redacted]"}')
    expect(`${secret}`).toBe('[redacted]')
    const { inspect } = await import('node:util')
    expect(inspect({ secret })).not.toContain('super-secret')
    expect(JSON.stringify({ egsKey })).toBe('{"egsKey":{}}')
  })

  it('refuses a KEK that is not 32 bytes without echoing it', () => {
    expect(() => parseKek('c2hvcnQ=')).toThrow(/32 bytes/)
    try {
      parseKek('c2hvcnQ=')
    } catch (err) {
      expect((err as Error).message).not.toContain('c2hvcnQ=')
    }
  })
})
