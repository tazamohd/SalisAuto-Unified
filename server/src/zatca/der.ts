/** The slice of ASN.1 DER the ZATCA onboarding needs: enough to *write* a
 *  PKCS#10 certification request (and, for the local Fatoora mock, an X.509
 *  certificate), and to *read* a certificate or CSR back into its parts.
 *
 *  No general ASN.1 library: the structures are fixed and few, and a
 *  hand-rolled encoder this small is easier to audit than a dependency. The
 *  output is checked by OpenSSL itself in `tests/zatca-crypto.test.ts`
 *  (`openssl req -verify`, `openssl x509`). */

export const TAG = {
  BOOLEAN: 0x01,
  INTEGER: 0x02,
  BIT_STRING: 0x03,
  OCTET_STRING: 0x04,
  NULL: 0x05,
  OID: 0x06,
  UTF8_STRING: 0x0c,
  PRINTABLE_STRING: 0x13,
  IA5_STRING: 0x16,
  UTC_TIME: 0x17,
  GENERALIZED_TIME: 0x18,
  SEQUENCE: 0x30,
  SET: 0x31,
} as const

function lengthBytes(length: number): Buffer {
  if (length < 0x80) return Buffer.from([length])
  const bytes: number[] = []
  let n = length
  while (n > 0) {
    bytes.unshift(n & 0xff)
    n = Math.floor(n / 256)
  }
  return Buffer.from([0x80 | bytes.length, ...bytes])
}

export function tlv(tag: number, content: Buffer): Buffer {
  return Buffer.concat([Buffer.from([tag]), lengthBytes(content.length), content])
}

export const seq = (...items: Buffer[]): Buffer => tlv(TAG.SEQUENCE, Buffer.concat(items))
/** A SET OF, with its members sorted as DER requires. */
export const set = (...items: Buffer[]): Buffer => tlv(TAG.SET, Buffer.concat([...items].sort(Buffer.compare)))
export const octets = (content: Buffer): Buffer => tlv(TAG.OCTET_STRING, content)
export const nul = (): Buffer => Buffer.from([TAG.NULL, 0])
export const bool = (value: boolean): Buffer => tlv(TAG.BOOLEAN, Buffer.from([value ? 0xff : 0]))
export const utf8 = (value: string): Buffer => tlv(TAG.UTF8_STRING, Buffer.from(value, 'utf8'))
export const printable = (value: string): Buffer => {
  if (!/^[A-Za-z0-9 '()+,\-./:=?]*$/.test(value)) {
    throw new Error(`"${value}" is not a PrintableString`)
  }
  return tlv(TAG.PRINTABLE_STRING, Buffer.from(value, 'ascii'))
}
/** Context-specific constructed tag `[n]`. */
export const explicit = (n: number, content: Buffer): Buffer => tlv(0xa0 | n, content)
/** A BIT STRING with no unused bits. */
export const bits = (content: Buffer): Buffer => tlv(TAG.BIT_STRING, Buffer.concat([Buffer.from([0]), content]))

export function integer(value: bigint | number): Buffer {
  let n = BigInt(value)
  if (n < 0n) throw new Error('negative INTEGER is not needed here')
  const bytes: number[] = []
  do {
    bytes.unshift(Number(n & 0xffn))
    n >>= 8n
  } while (n > 0n)
  if ((bytes[0] as number) & 0x80) bytes.unshift(0)
  return tlv(TAG.INTEGER, Buffer.from(bytes))
}

export function oid(dotted: string): Buffer {
  const parts = dotted.split('.').map((p) => BigInt(p))
  if (parts.length < 2) throw new Error(`bad OID ${dotted}`)
  const out: number[] = [Number((parts[0] as bigint) * 40n + (parts[1] as bigint))]
  for (const part of parts.slice(2)) {
    const chunk: number[] = []
    let n = part
    do {
      chunk.unshift(Number(n & 0x7fn))
      n >>= 7n
    } while (n > 0n)
    for (let i = 0; i < chunk.length - 1; i++) chunk[i] = (chunk[i] as number) | 0x80
    out.push(...chunk)
  }
  return tlv(TAG.OID, Buffer.from(out))
}

function twoDigits(n: number): string {
  return String(n).padStart(2, '0')
}
/** UTCTime for years 1950–2049, GeneralizedTime otherwise (RFC 5280 §4.1.2.5). */
export function time(at: Date): Buffer {
  const y = at.getUTCFullYear()
  const rest = `${twoDigits(at.getUTCMonth() + 1)}${twoDigits(at.getUTCDate())}${twoDigits(at.getUTCHours())}${twoDigits(at.getUTCMinutes())}${twoDigits(at.getUTCSeconds())}Z`
  return y >= 1950 && y < 2050
    ? tlv(TAG.UTC_TIME, Buffer.from(`${twoDigits(y % 100)}${rest}`, 'ascii'))
    : tlv(TAG.GENERALIZED_TIME, Buffer.from(`${y}${rest}`, 'ascii'))
}

/* ----------------------------------------------------------------- reader */

export interface Node {
  tag: number
  /** The whole encoding, header included. */
  raw: Buffer
  /** The content octets. */
  content: Buffer
  children: Node[]
}

function readOne(buf: Buffer, offset: number): { node: Node; next: number } {
  const tag = buf[offset]
  if (tag === undefined) throw new Error('DER: unexpected end of input')
  let length = buf[offset + 1]
  if (length === undefined) throw new Error('DER: missing length')
  let header = 2
  if (length & 0x80) {
    const n = length & 0x7f
    if (n === 0 || n > 4) throw new Error('DER: unsupported length form')
    length = 0
    for (let i = 0; i < n; i++) length = length * 256 + (buf[offset + 2 + i] as number)
    header = 2 + n
  }
  const end = offset + header + length
  if (end > buf.length) throw new Error('DER: length runs past the input')
  const content = buf.subarray(offset + header, end)
  const constructed = (tag & 0x20) !== 0
  const children: Node[] = []
  if (constructed) {
    let at = 0
    while (at < content.length) {
      const { node, next } = readOne(content, at)
      children.push(node)
      at = next
    }
  }
  return { node: { tag, raw: buf.subarray(offset, end), content, children }, next: end }
}

export function parse(buf: Buffer): Node {
  const { node, next } = readOne(buf, 0)
  if (next !== buf.length) throw new Error('DER: trailing bytes after the top-level value')
  return node
}

/** Decodes an OID node back to dotted form. */
export function readOid(node: Node): string {
  if (node.tag !== TAG.OID) throw new Error('DER: expected an OID')
  const b = node.content
  const first = b[0] as number
  const parts: bigint[] = [BigInt(Math.floor(first / 40)), BigInt(first % 40)]
  let acc = 0n
  for (let i = 1; i < b.length; i++) {
    const byte = b[i] as number
    acc = (acc << 7n) | BigInt(byte & 0x7f)
    if ((byte & 0x80) === 0) {
      parts.push(acc)
      acc = 0n
    }
  }
  return parts.join('.')
}

export function readString(node: Node): string {
  return node.content.toString(node.tag === TAG.PRINTABLE_STRING || node.tag === TAG.IA5_STRING ? 'ascii' : 'utf8')
}

export function readInteger(node: Node): bigint {
  if (node.tag !== TAG.INTEGER) throw new Error('DER: expected an INTEGER')
  let n = 0n
  for (const byte of node.content) n = (n << 8n) | BigInt(byte)
  return n
}

export function child(node: Node, index: number): Node {
  const found = node.children[index]
  if (!found) throw new Error(`DER: missing child ${index}`)
  return found
}
