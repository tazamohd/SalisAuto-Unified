/** EGS-unit key material: the secp256k1 signing key, its encryption at rest,
 *  the ZATCA certification request, and what the XAdES signature needs to
 *  know about an issued certificate.
 *
 *  SECRETS. The only secret this process *reads* is the key-encryption key,
 *  `ZATCA_KEY_ENCRYPTION_KEY`, from the environment (`integrations/config.ts`
 *  — no default literal, unset means ZATCA refuses). Each organization's
 *  private key and CSID secrets are generated at onboarding and stored only
 *  as AES-256-GCM ciphertext bound to (org, purpose) as additional
 *  authenticated data, so a ciphertext copied into another org's row, or
 *  into another column, fails to decrypt rather than signing for the wrong
 *  taxpayer. Decryption yields a `KeyObject` (or a `Sealed` string wrapper)
 *  that serialises to "[redacted]" — a key that reaches a log line or an
 *  audit `after` blob by accident prints nothing. See design §7. */
import {
  X509Certificate,
  createCipheriv,
  createDecipheriv,
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  randomBytes,
  sign as signBytes,
  type KeyObject,
} from 'node:crypto'
import { inspect } from 'node:util'
import * as der from './der'

/* --------------------------------------------------------------- sealing */

/** A secret string that will not print. `reveal()` is the one way out, and
 *  every call site is a place a reviewer should look. */
export class Sealed {
  readonly #value: string
  constructor(value: string) {
    this.#value = value
  }
  reveal(): string {
    return this.#value
  }
  toJSON(): string {
    return '[redacted]'
  }
  toString(): string {
    return '[redacted]'
  }
  [inspect.custom](): string {
    return 'Sealed [redacted]'
  }
}

export type SealPurpose = 'egs-private-key' | 'compliance-secret' | 'production-secret'

const SEAL_VERSION = 'v1'

/** Parses the KEK: 32 bytes, base64. Throws a message that names the key but
 *  never echoes its value. */
export function parseKek(value: string): Buffer {
  const buf = Buffer.from(value.trim(), 'base64')
  if (buf.length !== 32) {
    throw new Error('ZATCA_KEY_ENCRYPTION_KEY must be 32 bytes, base64-encoded (openssl rand -base64 32).')
  }
  return buf
}

function aad(orgId: string, purpose: SealPurpose): Buffer {
  return Buffer.from(`zatca:${purpose}:${orgId}`, 'utf8')
}

export function seal(kek: Buffer, orgId: string, purpose: SealPurpose, plaintext: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', kek, iv)
  cipher.setAAD(aad(orgId, purpose))
  const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  return `${SEAL_VERSION}:${Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')}`
}

export function unseal(kek: Buffer, orgId: string, purpose: SealPurpose, stored: string): Sealed {
  const [version, payload] = stored.split(':', 2)
  if (version !== SEAL_VERSION || !payload) throw new Error('ZATCA: unknown sealed-secret format')
  const raw = Buffer.from(payload, 'base64')
  const decipher = createDecipheriv('aes-256-gcm', kek, raw.subarray(0, 12))
  decipher.setAAD(aad(orgId, purpose))
  decipher.setAuthTag(raw.subarray(12, 28))
  try {
    return new Sealed(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8'))
  } catch {
    /* Wrong KEK, wrong org, wrong column or a tampered row — deliberately
     * one message for all four. */
    throw new Error('ZATCA: a sealed secret failed to decrypt (wrong key, wrong owner, or tampered)')
  }
}

/* ------------------------------------------------------------------ keys */

/** A fresh secp256k1 key pair, as ZATCA's cryptographic stamp requires. The
 *  private half comes back as SEC1 PEM inside a `Sealed`, ready to encrypt. */
export function generateEgsKeyPair(): { privateKeyPem: Sealed; publicKey: KeyObject } {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'secp256k1' })
  return {
    privateKeyPem: new Sealed(privateKey.export({ format: 'pem', type: 'sec1' }).toString()),
    publicKey,
  }
}

export function privateKeyFrom(pem: Sealed): KeyObject {
  const key = createPrivateKey(pem.reveal())
  if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails?.namedCurve !== 'secp256k1') {
    throw new Error('ZATCA: the EGS key is not a secp256k1 EC key')
  }
  return key
}

/** DER SubjectPublicKeyInfo — QR tag 8. */
export function publicKeyDer(key: KeyObject): Buffer {
  const pub = key.type === 'private' ? createPublicKey(key) : key
  return pub.export({ format: 'der', type: 'spki' }) as Buffer
}

/* ------------------------------------------------------------------- CSR */

export const OID = {
  commonName: '2.5.4.3',
  surname: '2.5.4.4',
  country: '2.5.4.6',
  organization: '2.5.4.10',
  organizationalUnit: '2.5.4.11',
  title: '2.5.4.12',
  businessCategory: '2.5.4.15',
  registeredAddress: '2.5.4.26',
  userId: '0.9.2342.19200300.100.1.1',
  domainComponent: '0.9.2342.19200300.100.1.25',
  extensionRequest: '1.2.840.113549.1.9.14',
  subjectAltName: '2.5.29.17',
  certificateTemplateName: '1.3.6.1.4.1.311.20.2',
  ecdsaWithSha256: '1.2.840.10045.4.3.2',
} as const

/** The certificate template each Fatoora environment issues against. */
export const CERTIFICATE_TEMPLATE = {
  sandbox: 'TSTZATCA-Code-Signing',
  simulation: 'PREZATCA-Code-Signing',
  production: 'ZATCA-Code-Signing',
} as const
export type FatooraEnvironment = keyof typeof CERTIFICATE_TEMPLATE

export interface CsrSubject {
  /** CN — conventionally "<solution>-<EGS unit>". */
  commonName: string
  /** O — the taxpayer's name. */
  organization: string
  /** OU — the branch or organisational unit (for a VAT group, the TIN). */
  organizationalUnit: string
  /** SN in the SAN — "1-<solution>|2-<model/version>|3-<device serial>". */
  egsSerialNumber: string
  /** UID in the SAN — the 15-digit VAT registration number. */
  vatNumber: string
  /** title in the SAN — the four-digit invoice-type flag, "1100" for both
   *  standard and simplified. */
  invoiceType: string
  /** registeredAddress in the SAN — the branch location. */
  location: string
  /** businessCategory in the SAN — the industry. */
  industry: string
  environment: FatooraEnvironment
}

function rdn(type: string, value: Buffer): Buffer {
  return der.set(der.seq(der.oid(type), value))
}

export function validateCsrSubject(s: CsrSubject): string[] {
  const problems: string[] = []
  if (!/^3\d{13}3$/.test(s.vatNumber)) problems.push('vatNumber must be 15 digits beginning and ending with 3')
  if (!/^1-[^|]+\|2-[^|]+\|3-[^|]+$/.test(s.egsSerialNumber)) {
    problems.push('egsSerialNumber must read "1-<solution>|2-<model>|3-<serial>"')
  }
  if (!/^[01]{4}$/.test(s.invoiceType)) problems.push('invoiceType must be four 0/1 digits, e.g. 1100')
  for (const key of ['commonName', 'organization', 'organizationalUnit', 'location', 'industry'] as const) {
    if (!s[key].trim()) problems.push(`${key} is required`)
  }
  return problems
}

/** A PKCS#10 request carrying ZATCA's subject and extensions, signed
 *  ECDSA-SHA256 by the EGS key. Returns the DER and the base64-of-PEM form
 *  Fatoora's `/compliance` endpoint takes as `csr`. */
export function buildCsr(subject: CsrSubject, privateKey: KeyObject): { der: Buffer; pem: string; fatoora: string } {
  const problems = validateCsrSubject(subject)
  if (problems.length > 0) throw new Error(`ZATCA CSR: ${problems.join('; ')}`)

  const name = der.seq(
    rdn(OID.country, der.printable('SA')),
    rdn(OID.organizationalUnit, der.utf8(subject.organizationalUnit)),
    rdn(OID.organization, der.utf8(subject.organization)),
    rdn(OID.commonName, der.utf8(subject.commonName)),
  )
  const dirName = der.seq(
    rdn(OID.surname, der.utf8(subject.egsSerialNumber)),
    rdn(OID.userId, der.utf8(subject.vatNumber)),
    rdn(OID.title, der.utf8(subject.invoiceType)),
    rdn(OID.registeredAddress, der.utf8(subject.location)),
    rdn(OID.businessCategory, der.utf8(subject.industry)),
  )
  const extensions = der.seq(
    der.seq(
      der.oid(OID.certificateTemplateName),
      der.octets(der.printable(CERTIFICATE_TEMPLATE[subject.environment])),
    ),
    /* GeneralNames ::= SEQUENCE OF GeneralName; directoryName is [4],
     * explicitly tagged because Name is a CHOICE. */
    der.seq(der.oid(OID.subjectAltName), der.octets(der.seq(der.explicit(4, dirName)))),
  )
  const attributes = der.explicit(0, der.seq(der.oid(OID.extensionRequest), der.set(extensions)))
  const info = der.seq(der.integer(0), name, publicKeyDer(privateKey), attributes)
  const signature = signBytes('sha256', info, privateKey)
  const csr = der.seq(info, der.seq(der.oid(OID.ecdsaWithSha256)), der.bits(signature))

  const b64 = csr.toString('base64').replace(/.{1,64}/g, '$&\n')
  const pem = `-----BEGIN CERTIFICATE REQUEST-----\n${b64}-----END CERTIFICATE REQUEST-----\n`
  return { der: csr, pem, fatoora: Buffer.from(pem, 'utf8').toString('base64') }
}

/* ----------------------------------------------------------- certificates */

const SHORT_NAMES: Record<string, string> = {
  [OID.commonName]: 'CN',
  [OID.country]: 'C',
  [OID.organization]: 'O',
  [OID.organizationalUnit]: 'OU',
  [OID.domainComponent]: 'DC',
  '2.5.4.7': 'L',
  '2.5.4.8': 'ST',
  '2.5.4.5': 'SERIALNUMBER',
  '1.2.840.113549.1.9.1': 'E',
}

/** An X.500 Name in RFC 4514 order (last RDN first), ", "-separated —
 *  "CN=TSZEINVOICE-SubCA-1, DC=extgazt, DC=gov, DC=local". */
export function nameToString(name: der.Node): string {
  return name.children
    .map((set) =>
      set.children
        .map((atv) => {
          const type = der.readOid(der.child(atv, 0))
          return `${SHORT_NAMES[type] ?? type}=${der.readString(der.child(atv, 1))}`
        })
        .join('+'),
    )
    .reverse()
    .join(', ')
}

export interface CertificateFacts {
  /** The certificate body as ZATCA embeds it: base64 DER, one line. */
  base64: string
  der: Buffer
  issuerName: string
  /** Decimal, as `ds:X509SerialNumber` carries it. */
  serialNumber: string
  publicKey: KeyObject
  /** The issuer's signature over the certificate — QR tag 9. */
  signature: Buffer
  notAfter: Date
  /** ZATCA's certificate digest: base64 of the *hex* SHA-256 of the base64
   *  certificate text (not of the DER). Odd, but it is what the ZATCA SDK
   *  computes and validates; design §6.3. */
  digest: string
}

/** Accepts the certificate as base64 DER or as PEM. */
export function certificateFacts(certificate: string): CertificateFacts {
  const body = certificate
    .replace(/-----(BEGIN|END) CERTIFICATE-----/g, '')
    .replace(/\s+/g, '')
  const derBytes = Buffer.from(body, 'base64')
  const x509 = new X509Certificate(derBytes)
  const root = der.parse(derBytes)
  const tbs = der.child(root, 0)
  /* tbs: [0] version, serial, sigAlg, issuer, … — the version is optional. */
  const offset = (der.child(tbs, 0).tag & 0xe0) === 0xa0 ? 1 : 0
  const signatureBits = der.child(root, 2)
  return {
    base64: body,
    der: derBytes,
    issuerName: nameToString(der.child(tbs, offset + 2)),
    serialNumber: der.readInteger(der.child(tbs, offset)).toString(10),
    publicKey: x509.publicKey,
    signature: signatureBits.content.subarray(1),
    notAfter: new Date(x509.validTo),
    digest: Buffer.from(createHash('sha256').update(body, 'utf8').digest('hex'), 'utf8').toString('base64'),
  }
}

/** Fatoora's `binarySecurityToken` is base64 of the base64 certificate. */
export function certificateFromToken(binarySecurityToken: string): string {
  return Buffer.from(binarySecurityToken, 'base64').toString('utf8').trim()
}
