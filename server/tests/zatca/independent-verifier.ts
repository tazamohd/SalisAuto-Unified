/** An independent verifier for ZATCA signed documents — test-only.
 *
 *  "Independent" means it shares no code with `src/zatca`: a different XML
 *  parser (@xmldom/xmldom), libxml2's Canonical XML (xmllint-wasm's `--c14n`)
 *  for the invoice digest, xml-crypto's exclusive canonicaliser for the
 *  signed properties, and Node's own X.509 parser for the certificate. If the
 *  production signer and this verifier agree, they agree because both follow
 *  the ZATCA profile, not because one calls the other.
 *
 *  What it checks, each as a separate named problem:
 *   - the invoice digest (UBLExtensions, cac:Signature and the QR reference
 *     removed, C14N, SHA-256, base64) equals the signature's DigestValue;
 *   - the ECDSA-SHA256 signature over the digest bytes verifies against the
 *     key in the embedded certificate;
 *   - the SignedProperties digest (exclusive C14N, SHA-256, hex, base64);
 *   - the certificate digest, issuer name and serial number;
 *   - the QR: tags 1–5 match the document, 6 is the digest, 7 the signature,
 *     8 the certificate's key, 9 (simplified only) the certificate's own
 *     signature. */
import { DOMParser, XMLSerializer, type Document, type Element, type Node } from '@xmldom/xmldom'
import { ExclusiveCanonicalization, C14nCanonicalization } from 'xml-crypto'
import { validateXML } from 'xmllint-wasm'
import { X509Certificate, createHash, verify } from 'node:crypto'

const NS = {
  cac: 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2',
  cbc: 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2',
  ext: 'urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2',
  ds: 'http://www.w3.org/2000/09/xmldsig#',
  xades: 'http://uri.etsi.org/01903/v1.3.2#',
}

export interface IndependentResult {
  ok: boolean
  problems: string[]
  invoiceHash: string
  icv: number | null
  pih: string | null
  uuid: string | null
  qrTags: Map<number, Buffer>
}

function elements(root: Document | Element, ns: string, local: string): Element[] {
  return Array.from(root.getElementsByTagNameNS(ns, local)) as unknown as Element[]
}
function first(root: Document | Element, ns: string, local: string): Element | null {
  return elements(root, ns, local)[0] ?? null
}
function text(node: Element | null): string | null {
  return node ? (node.textContent ?? '') : null
}

function decodeTlv(b64: string): Map<number, Buffer> {
  const buf = Buffer.from(b64, 'base64')
  const out = new Map<number, Buffer>()
  for (let i = 0; i < buf.length; ) {
    const tag = buf.readUInt8(i)
    const len = buf.readUInt8(i + 1)
    out.set(tag, buf.subarray(i + 2, i + 2 + len))
    i += 2 + len
  }
  return out
}

function docRef(doc: Document, id: string): Element | null {
  return (
    elements(doc, NS.cac, 'AdditionalDocumentReference').find(
      (el) => text(first(el, NS.cbc, 'ID')) === id,
    ) ?? null
  )
}

/** libxml2 C14N of a serialized document. */
async function libxmlC14n(xml: string): Promise<string> {
  const result = await validateXML({ xml: { fileName: 'doc.xml', contents: xml }, normalization: 'c14n' })
  if (!result.normalized) throw new Error(`libxml2 could not canonicalise: ${result.rawOutput}`)
  return result.normalized
}

export async function verifyIndependently(xml: string): Promise<IndependentResult> {
  const problems: string[] = []
  const doc = new DOMParser().parseFromString(xml, 'text/xml') as unknown as Document

  /* ---- invoice digest, over a clone with the three parts removed ---- */
  const stripped = new DOMParser().parseFromString(xml, 'text/xml') as unknown as Document
  const doomed: Node[] = [
    ...elements(stripped, NS.ext, 'UBLExtensions'),
    ...elements(stripped, NS.cac, 'Signature'),
    ...(docRef(stripped, 'QR') ? [docRef(stripped, 'QR') as Element] : []),
  ]
  for (const node of doomed) node.parentNode?.removeChild(node)
  const strippedXml = new XMLSerializer().serializeToString(stripped as never)
  const canonicalLibxml = await libxmlC14n(strippedXml)
  const canonicalXmlCrypto = new C14nCanonicalization().process(stripped.documentElement as never, {}) as string
  if (canonicalLibxml.replace(/\n$/, '') !== canonicalXmlCrypto) {
    problems.push('libxml2 and xml-crypto disagree on the canonical form')
  }
  const invoiceHash = createHash('sha256').update(canonicalLibxml.replace(/\n$/, ''), 'utf8').digest('base64')

  const signature = first(doc, NS.ds, 'Signature')
  const result: IndependentResult = {
    ok: false,
    problems,
    invoiceHash,
    icv: Number(text(first(docRef(doc, 'ICV') ?? doc, NS.cbc, 'UUID')) ?? NaN) || null,
    pih: text(first(docRef(doc, 'PIH') ?? doc, NS.cbc, 'EmbeddedDocumentBinaryObject')),
    uuid: text(
      (Array.from(doc.documentElement!.childNodes) as unknown as Element[]).find(
        (n) => n.localName === 'UUID' && n.namespaceURI === NS.cbc,
      ) ?? null,
    ),
    qrTags: new Map(),
  }
  if (!signature) {
    problems.push('no ds:Signature')
    return result
  }

  const refs = elements(signature, NS.ds, 'Reference')
  const invoiceRef = refs.find((r) => r.getAttribute('URI') === '')
  const propsRef = refs.find((r) => r.getAttribute('URI') === '#xadesSignedProperties')
  if (text(first(invoiceRef as Element, NS.ds, 'DigestValue')) !== invoiceHash) {
    problems.push('invoice digest mismatch')
  }

  /* ---- certificate and signature ---- */
  const certB64 = (text(first(signature, NS.ds, 'X509Certificate')) ?? '').replace(/\s+/g, '')
  const cert = new X509Certificate(Buffer.from(certB64, 'base64'))
  const signatureValue = text(first(signature, NS.ds, 'SignatureValue')) ?? ''
  if (!verify('sha256', Buffer.from(invoiceHash, 'base64'), cert.publicKey, Buffer.from(signatureValue, 'base64'))) {
    problems.push('ECDSA signature does not verify')
  }

  /* ---- signed properties ---- */
  const props = first(signature, NS.xades, 'SignedProperties')
  if (!props) problems.push('no SignedProperties')
  else {
    const canonical = new ExclusiveCanonicalization().process(props as never, {}) as string
    const digest = Buffer.from(createHash('sha256').update(canonical, 'utf8').digest('hex')).toString('base64')
    if (text(first(propsRef as Element, NS.ds, 'DigestValue')) !== digest) {
      problems.push('signed-properties digest mismatch')
    }
    const certDigest = Buffer.from(createHash('sha256').update(certB64, 'utf8').digest('hex')).toString('base64')
    if (text(first(first(props, NS.xades, 'CertDigest') as Element, NS.ds, 'DigestValue')) !== certDigest) {
      problems.push('certificate digest mismatch')
    }
    if (text(first(props, NS.ds, 'X509SerialNumber')) !== BigInt(`0x${cert.serialNumber}`).toString(10)) {
      problems.push('certificate serial mismatch')
    }
    const issuer = cert.issuer.split('\n').reverse().join(', ')
    if (text(first(props, NS.ds, 'X509IssuerName')) !== issuer) problems.push('certificate issuer mismatch')
  }

  /* ---- QR ---- */
  const qr = text(first(docRef(doc, 'QR') ?? doc, NS.cbc, 'EmbeddedDocumentBinaryObject'))
  if (!qr) problems.push('no QR')
  else {
    const tags = decodeTlv(qr)
    result.qrTags = tags
    const seller = first(doc, NS.cac, 'AccountingSupplierParty') as Element
    const expect = (tag: number, value: string | null, what: string) => {
      if (tags.get(tag)?.toString('utf8') !== value) problems.push(`QR tag ${tag} (${what}) mismatch`)
    }
    expect(1, text(first(seller, NS.cbc, 'RegistrationName')), 'seller name')
    expect(2, text(first(seller, NS.cbc, 'CompanyID')), 'VAT number')
    expect(3, `${text(first(doc, NS.cbc, 'IssueDate'))}T${text(first(doc, NS.cbc, 'IssueTime'))}`, 'timestamp')
    const monetary = first(doc, NS.cac, 'LegalMonetaryTotal') as Element
    expect(4, text(first(monetary, NS.cbc, 'TaxInclusiveAmount')), 'total')
    expect(5, text(first(first(doc, NS.cac, 'TaxTotal') as Element, NS.cbc, 'TaxAmount')), 'VAT')
    expect(6, invoiceHash, 'hash')
    expect(7, signatureValue, 'signature')
    const spki = cert.publicKey.export({ type: 'spki', format: 'der' }) as Buffer
    if (!tags.get(8)?.equals(spki)) problems.push('QR tag 8 (public key) mismatch')
    const simplified = first(doc, NS.cbc, 'InvoiceTypeCode')?.getAttribute('name')?.startsWith('02')
    if (simplified) {
      const t9 = tags.get(9)
      if (!t9 || !cert.raw.subarray(cert.raw.length - t9.length).equals(t9)) {
        problems.push('QR tag 9 is not the certificate signature')
      }
    }
  }

  result.ok = problems.length === 0
  return result
}
