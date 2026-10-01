/** The ZATCA cryptographic stamp: invoice hash, XAdES-BES enveloped
 *  signature, and the Phase-2 QR (TLV tags 1–9).
 *
 *  THE INVOICE HASH (KSA-13's input, and the signature's first reference):
 *  SHA-256 over the Canonical XML 1.1 of the document with three node-sets
 *  removed — `ext:UBLExtensions`, `cac:Signature`, and the
 *  `cac:AdditionalDocumentReference` whose `cbc:ID` is `QR` — base64. The
 *  signature's own `ds:Transforms` say exactly that, so a verifier holding
 *  only the document can recompute it.
 *
 *  THE SIGNATURE VALUE is ECDSA-SHA256 by the EGS key over the 32 raw bytes
 *  of that hash. This is ZATCA's profile, not generic XML-DSig (which would
 *  sign the canonical `SignedInfo`); it is what the ZATCA SDK produces and
 *  what Fatoora validates. Design §6.2.
 *
 *  THE SIGNED PROPERTIES DIGEST is base64 of the *hex* SHA-256 of the
 *  exclusive canonical form of `xades:SignedProperties` — the hex step is,
 *  again, the ZATCA SDK's, and the exclusive form is what places the `ds`
 *  namespace declarations the way the SDK's template hashes them.
 *
 *  Documents are generated compact (no indentation text nodes), so removing
 *  the three node-sets leaves no whitespace behind and the hash is the same
 *  whichever conformant tool recomputes it. */
import { createHash, sign as signBytes, verify as verifyBytes, type KeyObject } from 'node:crypto'
import { certificateFacts, publicKeyDer, type CertificateFacts } from './keys'
import { NS, buildInvoiceTree, ksaDateTime, ublTotals, type ZatcaDocument } from './ubl'
import {
  canonicalize,
  el,
  findElement,
  isElement,
  matches,
  parseXml,
  removeElements,
  serializeDocument,
  textOf,
  type XElement,
} from './xml'

const C14N11 = 'http://www.w3.org/2006/12/xml-c14n11'
const XPATH = 'http://www.w3.org/TR/1999/REC-xpath-19991116'
const SHA256 = 'http://www.w3.org/2001/04/xmlenc#sha256'
const ECDSA_SHA256 = 'http://www.w3.org/2001/04/xmldsig-more#ecdsa-sha256'

type Scope = ReadonlyMap<string, string>

const isUblExtensions = (n: XElement, s: Scope) => matches(n, s, { ns: NS.ext, local: 'UBLExtensions' })
const isCacSignature = (n: XElement, s: Scope) => matches(n, s, { ns: NS.cac, local: 'Signature' })
const isQrReference = (n: XElement, s: Scope) =>
  matches(n, s, { ns: NS.cac, local: 'AdditionalDocumentReference' }) &&
  n.children.some(
    (c) =>
      isElement(c) &&
      matches(c, new Map([...s, ...scopeDecls(c)]), { ns: NS.cbc, local: 'ID' }) &&
      textOf(c) === 'QR',
  )

function scopeDecls(n: XElement): [string, string][] {
  return n.attrs
    .filter(([k]) => k === 'xmlns' || k.startsWith('xmlns:'))
    .map(([k, v]) => [k === 'xmlns' ? '' : k.slice(6), v])
}

/** The document with the signature parts removed — the node-set the invoice
 *  hash covers. */
export function hashedNodeSet(root: XElement): XElement {
  return removeElements(root, (n, s) => isUblExtensions(n, s) || isCacSignature(n, s) || isQrReference(n, s))
}

/** Base64 SHA-256 of the canonical hashed node-set. */
export function invoiceHash(root: XElement): string {
  return createHash('sha256').update(canonicalize(hashedNodeSet(root), 'inclusive'), 'utf8').digest('base64')
}

/* ------------------------------------------------------------------- QR */

/** One TLV entry. A value is at most 255 bytes: Phase-2 readers take a single
 *  length byte, as for Phase 1 (`routes/invoices.ts`). */
function tlvEntry(tag: number, value: string | Buffer): Buffer {
  const bytes = typeof value === 'string' ? Buffer.from(value, 'utf8') : value
  if (bytes.length > 255) throw new QrValueTooLong(tag, bytes.length)
  return Buffer.concat([Buffer.from([tag, bytes.length]), bytes])
}

export class QrValueTooLong extends Error {
  constructor(readonly tag: number, readonly length: number) {
    super(`ZATCA QR tag ${tag} is ${length} bytes; a TLV value holds at most 255`)
    this.name = 'QrValueTooLong'
  }
}

export interface Phase2QrFields {
  sellerName: string
  vatNumber: string
  /** "YYYY-MM-DDTHH:mm:ss", the document's IssueDate and IssueTime. */
  timestamp: string
  totalWithVat: string
  vatTotal: string
  invoiceHash: string
  signatureValue: string
  publicKey: Buffer
  /** Simplified documents only: the CA's signature over the stamp certificate. */
  certificateSignature?: Buffer | null
}

export function buildPhase2Qr(f: Phase2QrFields): string {
  const entries = [
    tlvEntry(1, f.sellerName),
    tlvEntry(2, f.vatNumber),
    tlvEntry(3, f.timestamp),
    tlvEntry(4, f.totalWithVat),
    tlvEntry(5, f.vatTotal),
    tlvEntry(6, f.invoiceHash),
    tlvEntry(7, f.signatureValue),
    tlvEntry(8, f.publicKey),
  ]
  if (f.certificateSignature) entries.push(tlvEntry(9, f.certificateSignature))
  return Buffer.concat(entries).toString('base64')
}

/** Tag → value bytes, refusing a truncated or repeated entry. */
export function decodeQr(base64: string): Map<number, Buffer> {
  const buf = Buffer.from(base64, 'base64')
  const out = new Map<number, Buffer>()
  let i = 0
  while (i < buf.length) {
    const tag = buf[i] as number
    const len = buf[i + 1]
    if (len === undefined || i + 2 + len > buf.length) throw new Error('QR: truncated TLV entry')
    if (out.has(tag)) throw new Error(`QR: tag ${tag} repeated`)
    out.set(tag, buf.subarray(i + 2, i + 2 + len))
    i += 2 + len
  }
  return out
}

/* --------------------------------------------------------------- signing */

export interface EgsSigner {
  privateKey: KeyObject
  /** The CSID certificate, base64 DER or PEM. */
  certificate: string
}

export interface SignedDocument {
  xml: string
  invoiceHash: string
  signatureValue: string
  qr: string
  /** Advisory notes from `ublTotals` (rounding adjustment, ledger VAT). */
  warnings: string[]
}

function signedProperties(cert: CertificateFacts, signingTime: string): XElement {
  return el(
    'xades:SignedProperties',
    { Id: 'xadesSignedProperties' },
    el(
      'xades:SignedSignatureProperties',
      null,
      el('xades:SigningTime', null, signingTime),
      el(
        'xades:SigningCertificate',
        null,
        el(
          'xades:Cert',
          null,
          el(
            'xades:CertDigest',
            null,
            el('ds:DigestMethod', { Algorithm: SHA256 }),
            el('ds:DigestValue', null, cert.digest),
          ),
          el(
            'xades:IssuerSerial',
            null,
            el('ds:X509IssuerName', null, cert.issuerName),
            el('ds:X509SerialNumber', null, cert.serialNumber),
          ),
        ),
      ),
    ),
  )
}

function transform(xpath: string): XElement {
  return el('ds:Transform', { Algorithm: XPATH }, el('ds:XPath', null, xpath))
}

function ublExtensions(args: {
  invoiceHash: string
  signedPropertiesDigest: string
  signatureValue: string
  certificate: string
  signedProperties: XElement
}): XElement {
  return el(
    'ext:UBLExtensions',
    null,
    el(
      'ext:UBLExtension',
      null,
      el('ext:ExtensionURI', null, 'urn:oasis:names:specification:ubl:dsig:enveloped:xades'),
      el(
        'ext:ExtensionContent',
        null,
        el(
          'sig:UBLDocumentSignatures',
          { 'xmlns:sig': NS.sig, 'xmlns:sac': NS.sac, 'xmlns:sbc': NS.sbc },
          el(
            'sac:SignatureInformation',
            null,
            el('cbc:ID', null, 'urn:oasis:names:specification:ubl:signature:1'),
            el('sbc:ReferencedSignatureID', null, 'urn:oasis:names:specification:ubl:signature:Invoice'),
            el(
              'ds:Signature',
              { 'xmlns:ds': NS.ds, Id: 'signature' },
              el(
                'ds:SignedInfo',
                null,
                el('ds:CanonicalizationMethod', { Algorithm: C14N11 }),
                el('ds:SignatureMethod', { Algorithm: ECDSA_SHA256 }),
                el(
                  'ds:Reference',
                  { Id: 'invoiceSignedData', URI: '' },
                  el(
                    'ds:Transforms',
                    null,
                    transform('not(//ancestor-or-self::ext:UBLExtensions)'),
                    transform('not(//ancestor-or-self::cac:Signature)'),
                    transform("not(//ancestor-or-self::cac:AdditionalDocumentReference[cbc:ID='QR'])"),
                    el('ds:Transform', { Algorithm: C14N11 }),
                  ),
                  el('ds:DigestMethod', { Algorithm: SHA256 }),
                  el('ds:DigestValue', null, args.invoiceHash),
                ),
                el(
                  'ds:Reference',
                  { Type: 'http://www.w3.org/2000/09/xmldsig#SignatureProperties', URI: '#xadesSignedProperties' },
                  el('ds:DigestMethod', { Algorithm: SHA256 }),
                  el('ds:DigestValue', null, args.signedPropertiesDigest),
                ),
              ),
              el('ds:SignatureValue', null, args.signatureValue),
              el('ds:KeyInfo', null, el('ds:X509Data', null, el('ds:X509Certificate', null, args.certificate))),
              el(
                'ds:Object',
                null,
                el(
                  'xades:QualifyingProperties',
                  { 'xmlns:xades': NS.xades, Target: 'signature' },
                  args.signedProperties,
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  )
}

/** Exclusive C14N of `xades:SignedProperties` as it sits in `root`, hashed
 *  the ZATCA way: base64(hex(sha256)). */
export function signedPropertiesDigest(root: XElement): string {
  const hit = findElement(root, (n, s) => matches(n, s, { ns: NS.xades, local: 'SignedProperties' }))
  if (!hit) throw new Error('XAdES: no xades:SignedProperties in the document')
  const canonical = canonicalize(hit.node, 'exclusive', hit.outer)
  return Buffer.from(createHash('sha256').update(canonical, 'utf8').digest('hex'), 'utf8').toString('base64')
}

/** Signs `doc` as its EGS unit. Pure given its inputs: the UUID, ICV, PIH and
 *  tax point are on `doc`, the signing time is passed (defaults to the tax
 *  point), and ECDSA's randomness is the only varying part. */
export function signDocument(doc: ZatcaDocument, signer: EgsSigner, signingTime?: Date): SignedDocument {
  const cert = certificateFacts(signer.certificate)
  const totals = ublTotals(doc)

  const unsigned = buildInvoiceTree(doc, { signed: true })
  const hash = invoiceHash(unsigned)
  const signatureValue = signBytes('sha256', Buffer.from(hash, 'base64'), signer.privateKey).toString('base64')

  const { date, time } = ksaDateTime(signingTime ?? doc.issuedAt)
  const properties = signedProperties(cert, `${date}T${time}`)
  const placeholder = ublExtensions({
    invoiceHash: hash,
    signedPropertiesDigest: '',
    signatureValue,
    certificate: cert.base64,
    signedProperties: properties,
  })
  /* The digest is taken with the properties in their final place, so the
   * namespace context it is canonicalised in is the real one. */
  const spDigest = signedPropertiesDigest(buildInvoiceTree(doc, { signed: true, extensions: placeholder }))

  const issue = ksaDateTime(doc.issuedAt)
  const qr = buildPhase2Qr({
    sellerName: doc.seller.name,
    vatNumber: doc.seller.vatNumber,
    timestamp: `${issue.date}T${issue.time}`,
    totalWithVat: sarText(totals.taxInclusiveHalalas),
    vatTotal: sarText(totals.taxHalalas),
    invoiceHash: hash,
    signatureValue,
    publicKey: publicKeyDer(signer.privateKey),
    certificateSignature: doc.profile === 'simplified' ? cert.signature : null,
  })

  const root = buildInvoiceTree(doc, {
    signed: true,
    qr,
    extensions: ublExtensions({
      invoiceHash: hash,
      signedPropertiesDigest: spDigest,
      signatureValue,
      certificate: cert.base64,
      signedProperties: properties,
    }),
  })
  return { xml: serializeDocument(root), invoiceHash: hash, signatureValue, qr, warnings: totals.warnings }
}

function sarText(h: number): string {
  return `${Math.trunc(h / 100)}.${String(h % 100).padStart(2, '0')}`
}

/* ----------------------------------------------------------- verification */

export interface VerifiedDocument {
  ok: boolean
  problems: string[]
  invoiceHash: string
  uuid: string | null
  code: string | null
  icv: number | null
  pih: string | null
  typeCode: string | null
  profileName: string | null
  qr: string | null
  certificate: CertificateFacts | null
}

type Hit = { node: XElement; outer: Scope }

/** Text of the first descendant (or self) named (ns, local), resolved in the
 *  namespace scope the searched element sits in. */
function childText(hit: Hit, ns: string, local: string): string | null {
  const found = findElement(hit.node, (n, s) => matches(n, s, { ns, local }), hit.outer)
  return found ? textOf(found.node) : null
}

function find(hit: Hit, ns: string, local: string): Hit | null {
  const found = findElement(hit.node, (n, s) => matches(n, s, { ns, local }), hit.outer)
  return found ? { node: found.node, outer: found.outer } : null
}

/** The text of a direct child of the root — `cbc:ID` and `cbc:UUID` also
 *  occur deeper (in references), so a document-order search is not enough. */
function directChildText(root: XElement, ns: string, local: string): string | null {
  const rootScope = new Map(scopeDecls(root))
  for (const c of root.children) {
    if (isElement(c) && matches(c, new Map([...rootScope, ...scopeDecls(c)]), { ns, local })) return textOf(c)
  }
  return null
}

function documentReference(root: XElement, id: string): Hit | null {
  const hit = findElement(
    root,
    (n, s) =>
      matches(n, s, { ns: NS.cac, local: 'AdditionalDocumentReference' }) &&
      n.children.some(
        (c) => isElement(c) && matches(c, new Map([...s, ...scopeDecls(c)]), { ns: NS.cbc, local: 'ID' }) && textOf(c) === id,
      ),
  )
  return hit ? { node: hit.node, outer: hit.outer } : null
}

/** Verifies a signed document on its own terms: the invoice digest, the
 *  ECDSA signature against the embedded certificate's key, the signed
 *  properties digest, the certificate digest and the QR's hash, signature
 *  and key tags. It does not decide chain position (`chain.ts`) or trust the
 *  certificate's issuer (Fatoora does that at clearance). */
export function verifySignedXml(xml: string): VerifiedDocument {
  const problems: string[] = []
  const root = parseXml(xml)
  const hash = invoiceHash(root)

  const icvRef = documentReference(root, 'ICV')
  const pihRef = documentReference(root, 'PIH')
  const qrRef = documentReference(root, 'QR')
  const icvText = icvRef ? childText(icvRef, NS.cbc, 'UUID') : null
  const doc: Hit = { node: root, outer: new Map() }
  const typeHit = find(doc, NS.cbc, 'InvoiceTypeCode')
  const result: VerifiedDocument = {
    ok: false,
    problems,
    invoiceHash: hash,
    uuid: directChildText(root, NS.cbc, 'UUID'),
    code: directChildText(root, NS.cbc, 'ID'),
    icv: icvText && /^\d+$/.test(icvText) ? Number(icvText) : null,
    pih: pihRef ? childText(pihRef, NS.cbc, 'EmbeddedDocumentBinaryObject') : null,
    typeCode: typeHit ? textOf(typeHit.node) : null,
    profileName: typeHit?.node.attrs.find(([k]) => k === 'name')?.[1] ?? null,
    qr: qrRef ? childText(qrRef, NS.cbc, 'EmbeddedDocumentBinaryObject') : null,
    certificate: null,
  }

  const sigHit = find(doc, NS.ds, 'Signature')
  if (!sigHit) {
    problems.push('no ds:Signature')
    return result
  }
  const references = sigHit.node.children
    .filter(isElement)
    .flatMap((c) => (c.name.endsWith('SignedInfo') ? c.children.filter(isElement) : []))
    .filter((c) => c.name.endsWith('Reference'))
  const invoiceRef = references.find((r) => r.attrs.some(([k, v]) => k === 'URI' && v === ''))
  const propsRef = references.find((r) => r.attrs.some(([k, v]) => k === 'URI' && v === '#xadesSignedProperties'))
  const digestOf = (r: XElement | undefined) =>
    r ? textOf(r.children.find((c) => isElement(c) && c.name.endsWith('DigestValue')) ?? '') : ''

  if (digestOf(invoiceRef) !== hash) problems.push('the invoice digest does not match the document')

  const certText = childText(sigHit, NS.ds, 'X509Certificate')
  const signatureValue = childText(sigHit, NS.ds, 'SignatureValue') ?? ''
  if (!certText) {
    problems.push('no signing certificate')
    return result
  }
  let cert: CertificateFacts
  try {
    cert = certificateFacts(certText)
    result.certificate = cert
  } catch {
    problems.push('the signing certificate does not parse')
    return result
  }

  const signatureOk = verifyBytes(
    'sha256',
    Buffer.from(hash, 'base64'),
    cert.publicKey,
    Buffer.from(signatureValue, 'base64'),
  )
  if (!signatureOk) problems.push('the ECDSA signature does not verify against the certificate key')

  try {
    if (digestOf(propsRef) !== signedPropertiesDigest(root)) problems.push('the signed-properties digest does not match')
  } catch (err) {
    problems.push((err as Error).message)
  }
  const certDigest = find(sigHit, NS.xades, 'CertDigest')
  const certDigestValue = certDigest ? childText(certDigest, NS.ds, 'DigestValue') : null
  if (certDigestValue !== cert.digest) problems.push('the certificate digest does not match the embedded certificate')

  if (!result.qr) {
    problems.push('no QR')
  } else {
    try {
      const tags = decodeQr(result.qr)
      if (tags.get(6)?.toString('utf8') !== hash) problems.push('QR tag 6 is not the invoice hash')
      if (tags.get(7)?.toString('utf8') !== signatureValue) problems.push('QR tag 7 is not the signature value')
      if (!tags.get(8)?.equals(publicKeyDer(cert.publicKey))) problems.push('QR tag 8 is not the signing key')
    } catch (err) {
      problems.push((err as Error).message)
    }
  }

  result.ok = problems.length === 0
  return result
}
