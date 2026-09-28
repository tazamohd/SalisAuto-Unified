/** The local Fatoora mock's certificate authority.
 *
 *  Real CSIDs are X.509 certificates ZATCA's sub-CA issues for the EGS key a
 *  CSR carries. The mock does the same with a throwaway secp256k1 CA key made
 *  when the mock starts, so a test (or a developer running `npm run
 *  zatca:mock`) exercises the whole path — CSR → certificate → XAdES
 *  `X509Certificate`, issuer/serial and certificate digest → QR tag 9 — with
 *  a certificate OpenSSL accepts as well-formed. Nothing here is trusted by
 *  anything but the mock itself. */
import { createPublicKey, generateKeyPairSync, randomBytes, sign, verify, type KeyObject } from 'node:crypto'
import * as der from '../der'
import { OID } from '../keys'

export interface ParsedCsr {
  subject: der.Node
  spki: Buffer
  publicKey: KeyObject
  /** The raw extensions SEQUENCE from the extensionRequest attribute. */
  extensions: der.Node | null
  /** SAN directoryName attributes by OID (UID → VAT number, title → type …). */
  san: Record<string, string>
  templateName: string | null
}

/** Parses a CSR (DER, PEM, or Fatoora's base64-of-PEM) and verifies its
 *  self-signature. Throws on anything malformed. */
export function parseCsr(input: string | Buffer): ParsedCsr {
  let bytes: Buffer
  if (Buffer.isBuffer(input)) bytes = input
  else {
    const text = input.includes('BEGIN') ? input : Buffer.from(input, 'base64').toString('utf8')
    const body = text.replace(/-----(BEGIN|END) CERTIFICATE REQUEST-----/g, '').replace(/\s+/g, '')
    bytes = Buffer.from(body, 'base64')
  }
  const root = der.parse(bytes)
  const info = der.child(root, 0)
  const spkiNode = der.child(info, 2)
  const publicKey = createPublicKey({ key: spkiNode.raw, format: 'der', type: 'spki' })
  const signature = der.child(root, 2).content.subarray(1)
  if (!verify('sha256', info.raw, publicKey, signature)) throw new Error('CSR: the self-signature does not verify')

  let extensions: der.Node | null = null
  const san: Record<string, string> = {}
  let templateName: string | null = null
  const attrs = info.children[3]
  for (const attr of attrs?.children ?? []) {
    if (der.readOid(der.child(attr, 0)) !== OID.extensionRequest) continue
    extensions = der.child(der.child(attr, 1), 0)
    for (const ext of extensions.children) {
      const id = der.readOid(der.child(ext, 0))
      const value = der.parse(ext.children[ext.children.length - 1]?.content as Buffer)
      if (id === OID.certificateTemplateName) templateName = der.readString(value)
      if (id === OID.subjectAltName) {
        const dirName = der.child(der.child(value, 0), 0)
        for (const set of dirName.children) {
          const atv = der.child(set, 0)
          san[der.readOid(der.child(atv, 0))] = der.readString(der.child(atv, 1))
        }
      }
    }
  }
  return { subject: der.child(info, 1), spki: spkiNode.raw, publicKey, extensions, san, templateName }
}

export class MockCa {
  readonly #key: KeyObject
  readonly name: Buffer
  #serial = BigInt(`0x${randomBytes(8).toString('hex')}`)

  constructor() {
    this.#key = generateKeyPairSync('ec', { namedCurve: 'secp256k1' }).privateKey
    const rdn = (type: string, value: Buffer) => der.set(der.seq(der.oid(type), value))
    this.name = der.seq(
      rdn(OID.domainComponent, der.utf8('local')),
      rdn(OID.domainComponent, der.utf8('gov')),
      rdn(OID.domainComponent, der.utf8('extgazt')),
      rdn(OID.commonName, der.utf8('MOCK-FATOORA-SubCA-1')),
    )
  }

  get publicKey(): KeyObject {
    return createPublicKey(this.#key)
  }

  /** Issues a certificate for the CSR's key and subject, carrying the CSR's
   *  requested extensions. Returns base64 DER. */
  issue(csr: ParsedCsr, validDays = 365): string {
    this.#serial += 1n
    const now = new Date()
    const notAfter = new Date(now.getTime() + validDays * 86_400_000)
    const extensions = csr.extensions ? der.explicit(3, csr.extensions.raw) : Buffer.alloc(0)
    const tbs = der.seq(
      der.explicit(0, der.integer(2)),
      der.integer(this.#serial),
      der.seq(der.oid(OID.ecdsaWithSha256)),
      this.name,
      der.seq(der.time(now), der.time(notAfter)),
      csr.subject.raw,
      csr.spki,
      extensions,
    )
    const signature = sign('sha256', tbs, this.#key)
    return der.seq(tbs, der.seq(der.oid(OID.ecdsaWithSha256)), der.bits(signature)).toString('base64')
  }
}
