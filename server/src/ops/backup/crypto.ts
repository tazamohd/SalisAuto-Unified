/** The envelope every backup artifact is written in: AES-256-GCM, one key from
 *  the environment, an authenticated header, and a tag that makes a silent
 *  edit impossible.
 *
 *  The dump is encrypted **before** it leaves the host. Off-host storage is
 *  someone else's disk (a bucket, a NAS, a courier's drive), and a database
 *  backup here contains password hashes, phone numbers and invoice data. The
 *  S3 adapter additionally asks for server-side encryption, but that is the
 *  bucket's promise, not ours; this layer is the one that holds when the
 *  bucket is misconfigured or the object is copied somewhere else.
 *
 *  Format (all integers network byte order):
 *
 *      "SALISBK1"            8 bytes   magic + format version
 *      header length         4 bytes   uint32
 *      header                N bytes   UTF-8 JSON, **authenticated as AAD**
 *      ciphertext            M bytes
 *      auth tag             16 bytes   GCM tag, at the end so writing streams
 *
 *  The header carries the algorithm, the IV, a key **fingerprint** (a hash of
 *  the key, never the key) and the caller's `aad` label. Because the header is
 *  the GCM additional data, an attacker cannot re-label a backup, swap its IV
 *  or move a tag between files; and because a tag sits at the end, truncation
 *  is detected rather than producing a shorter restore.
 *
 *  What this does **not** do: key management. The key comes from
 *  `BACKUP_ENCRYPTION_KEY` on the host; rotating it, storing the old one for
 *  restores, and restricting who can read it are operator duties, written down
 *  in `docs/29_OPERATIONS_DEVOPS/BACKUP_SCHEDULE.md` §4.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { open, rename, rm, stat } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { Writable } from 'node:stream'

const MAGIC = Buffer.from('SALISBK1', 'ascii')
const ALG = 'aes-256-gcm'
const VERSION = 1
const IV_BYTES = 12
const TAG_BYTES = 16
const MAX_HEADER_BYTES = 64 * 1024

export class BackupCryptoError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BackupCryptoError'
  }
}

export interface BackupKey {
  bytes: Buffer
  /** `sha256(key)` truncated — safe to log, and the only way an operator can
   *  tell *which* key encrypted an object after a rotation. */
  fingerprint: string
}

/** Parses `BACKUP_ENCRYPTION_KEY`. Accepts 64 hex characters or standard
 *  base64 that decodes to exactly 32 bytes; refuses anything else by name,
 *  never echoing the value. */
export function parseBackupKey(raw: string | undefined, variable = 'BACKUP_ENCRYPTION_KEY'): BackupKey {
  const value = raw?.trim()
  if (!value) {
    throw new BackupCryptoError(
      `${variable} is not set. Generate one with \`openssl rand -base64 32\` and keep it in the backup host's environment, not in the repository.`,
    )
  }
  let bytes: Buffer
  if (/^[0-9a-fA-F]{64}$/.test(value)) {
    bytes = Buffer.from(value, 'hex')
  } else {
    bytes = Buffer.from(value, 'base64')
  }
  if (bytes.length !== 32) {
    throw new BackupCryptoError(
      `${variable} must be 32 bytes (64 hex characters or base64 for 32 bytes); this value decodes to ${bytes.length}.`,
    )
  }
  return { bytes, fingerprint: keyFingerprint(bytes) }
}

export function keyFingerprint(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex').slice(0, 16)
}

export interface EnvelopeHeader {
  v: 1
  alg: 'aes-256-gcm'
  iv: string
  keyFingerprint: string
  aad: string
  createdAt: string
}

export interface EnvelopeInfo extends EnvelopeHeader {
  headerBytes: number
  payloadBytes: number
  totalBytes: number
}

async function readEnvelope(file: string): Promise<EnvelopeInfo> {
  const handle = await open(file, 'r')
  try {
    const { size } = await handle.stat()
    if (size < MAGIC.length + 4 + TAG_BYTES) throw new BackupCryptoError(`${file} is too short to be an encrypted backup`)
    const prefix = Buffer.alloc(MAGIC.length + 4)
    await handle.read(prefix, 0, prefix.length, 0)
    if (!prefix.subarray(0, MAGIC.length).equals(MAGIC)) {
      throw new BackupCryptoError(`${file} is not a SALIS backup envelope (bad magic)`)
    }
    const headerLength = prefix.readUInt32BE(MAGIC.length)
    if (headerLength === 0 || headerLength > MAX_HEADER_BYTES) {
      throw new BackupCryptoError(`${file} has an implausible header length (${headerLength})`)
    }
    const payloadStart = MAGIC.length + 4 + headerLength
    if (payloadStart + TAG_BYTES > size) throw new BackupCryptoError(`${file} is truncated`)
    const headerBytes = Buffer.alloc(headerLength)
    await handle.read(headerBytes, 0, headerLength, MAGIC.length + 4)
    let parsed: EnvelopeHeader
    try {
      parsed = JSON.parse(headerBytes.toString('utf8')) as EnvelopeHeader
    } catch {
      throw new BackupCryptoError(`${file} has an unreadable header`)
    }
    if (parsed.v !== VERSION || parsed.alg !== ALG) {
      throw new BackupCryptoError(`${file} uses format v${String(parsed.v)}/${String(parsed.alg)}; this build writes v${VERSION}/${ALG}`)
    }
    if (typeof parsed.iv !== 'string' || Buffer.from(parsed.iv, 'base64').length !== IV_BYTES) {
      throw new BackupCryptoError(`${file} has an invalid IV`)
    }
    if (typeof parsed.aad !== 'string' || typeof parsed.keyFingerprint !== 'string' || typeof parsed.createdAt !== 'string') {
      throw new BackupCryptoError(`${file} has an incomplete header`)
    }
    return {
      ...parsed,
      headerBytes: headerLength,
      payloadBytes: size - payloadStart - TAG_BYTES,
      totalBytes: size,
    }
  } finally {
    await handle.close()
  }
}

/** Header facts without decrypting — the one operation a monitoring check can
 *  do cheaply on a remote object it has downloaded. */
export async function inspectEnvelope(file: string): Promise<EnvelopeInfo> {
  return readEnvelope(file)
}

export interface EncryptOptions {
  inFile: string
  outFile: string
  key: BackupKey
  /** A label that is authenticated with the ciphertext, e.g.
   *  `database:salis_auto:2026-10-25T12:00:00Z`. A restore that supplies a
   *  different label is refused. */
  aad: string
  createdAt?: Date
}

export async function encryptFile(options: EncryptOptions): Promise<{ bytes: number; header: EnvelopeHeader }> {
  const iv = randomBytes(IV_BYTES)
  const header: EnvelopeHeader = {
    v: VERSION,
    alg: ALG,
    iv: iv.toString('base64'),
    keyFingerprint: options.key.fingerprint,
    aad: options.aad,
    createdAt: (options.createdAt ?? new Date()).toISOString(),
  }
  const headerBytes = Buffer.from(JSON.stringify(header), 'utf8')
  if (headerBytes.length > MAX_HEADER_BYTES) throw new BackupCryptoError('backup header is too large')
  const length = Buffer.alloc(4)
  length.writeUInt32BE(headerBytes.length)

  const cipher = createCipheriv(ALG, options.key.bytes, iv)
  cipher.setAAD(headerBytes)
  const partial = `${options.outFile}.partial`
  const out = createWriteStream(partial, { mode: 0o600 })
  out.write(MAGIC)
  out.write(length)
  out.write(headerBytes)
  try {
    await pipeline(createReadStream(options.inFile), cipher, out, { end: false })
  } catch (error) {
    out.destroy()
    await rm(partial, { force: true })
    throw new BackupCryptoError(`could not encrypt ${options.inFile}: ${(error as Error).message}`)
  }
  const tag = cipher.getAuthTag()
  try {
    await new Promise<void>((resolve, reject) => {
      out.once('finish', resolve)
      out.once('error', reject)
      out.end(tag)
    })
  } catch (error) {
    await rm(partial, { force: true })
    throw new BackupCryptoError(`could not finish encrypting ${options.inFile}: ${(error as Error).message}`)
  }
  await rename(partial, options.outFile)
  const { size } = await stat(options.outFile)
  return { bytes: size, header }
}

export interface DecryptOptions {
  inFile: string
  outFile: string
  key: BackupKey
  /** The label the caller expects. Mismatch is refused before any byte is
   *  written. */
  aad: string
}

export async function decryptFile(options: DecryptOptions): Promise<{ bytes: number; header: EnvelopeHeader }> {
  const info = await readEnvelope(options.inFile)
  if (info.keyFingerprint !== options.key.fingerprint) {
    throw new BackupCryptoError(
      `${options.inFile} was encrypted with key ${info.keyFingerprint}, but ${options.key.fingerprint} was supplied. Restore needs the key that was in use when the object was written.`,
    )
  }
  if (info.aad !== options.aad) {
    throw new BackupCryptoError(`${options.inFile} carries label "${info.aad}", not "${options.aad}"`)
  }
  const handle = await open(options.inFile, 'r')
  try {
    const headerBytes = Buffer.alloc(info.headerBytes)
    await handle.read(headerBytes, 0, info.headerBytes, MAGIC.length + 4)
    const tag = Buffer.alloc(TAG_BYTES)
    await handle.read(tag, 0, TAG_BYTES, info.totalBytes - TAG_BYTES)
    const decipher = createDecipheriv(ALG, options.key.bytes, Buffer.from(info.iv, 'base64'))
    decipher.setAAD(headerBytes)
    decipher.setAuthTag(tag)
    /* Decrypt beside the target and rename at the end: an authentication
     * failure must leave no plaintext behind, not even a partial file that a
     * shell glob or an operator could mistake for a restored dump. */
    const partial = `${options.outFile}.partial`
    const out = createWriteStream(partial, { mode: 0o600 })
    try {
      await pipeline(
        createReadStream(options.inFile, {
          start: MAGIC.length + 4 + info.headerBytes,
          end: info.totalBytes - TAG_BYTES - 1,
        }),
        decipher,
        out,
      )
    } catch (error) {
      await rm(partial, { force: true })
      throw new BackupCryptoError(
        `${options.inFile} failed authentication: it was altered in storage, truncated, or encrypted with a different key (${(error as Error).message})`,
      )
    }
    await rename(partial, options.outFile)
    return { bytes: info.payloadBytes, header: info }
  } finally {
    await handle.close()
  }
}

/** Decrypts and hashes without leaving plaintext on disk — the check a restore
 *  drill runs before trusting an object. */
export async function decryptToDigest(options: { inFile: string; key: BackupKey; aad: string }): Promise<{ sha256: string; bytes: number }> {
  const info = await readEnvelope(options.inFile)
  if (info.keyFingerprint !== options.key.fingerprint) {
    throw new BackupCryptoError(
      `${options.inFile} was encrypted with key ${info.keyFingerprint}, but ${options.key.fingerprint} was supplied.`,
    )
  }
  if (info.aad !== options.aad) {
    throw new BackupCryptoError(`${options.inFile} carries label "${info.aad}", not "${options.aad}"`)
  }
  const handle = await open(options.inFile, 'r')
  try {
    const headerBytes = Buffer.alloc(info.headerBytes)
    await handle.read(headerBytes, 0, info.headerBytes, MAGIC.length + 4)
    const tag = Buffer.alloc(TAG_BYTES)
    await handle.read(tag, 0, TAG_BYTES, info.totalBytes - TAG_BYTES)
    const decipher = createDecipheriv(ALG, options.key.bytes, Buffer.from(info.iv, 'base64'))
    decipher.setAAD(headerBytes)
    decipher.setAuthTag(tag)
    const hash = createHash('sha256')
    let bytes = 0
    const sink = new Writable({
      write(chunk: Buffer, _encoding, callback) {
        hash.update(chunk)
        bytes += chunk.byteLength
        callback()
      },
    })
    try {
      await pipeline(
        createReadStream(options.inFile, {
          start: MAGIC.length + 4 + info.headerBytes,
          end: info.totalBytes - TAG_BYTES - 1,
        }),
        decipher,
        sink,
      )
    } catch (error) {
      throw new BackupCryptoError(`${options.inFile} failed authentication: ${(error as Error).message}`)
    }
    return { sha256: hash.digest('hex'), bytes }
  } finally {
    await handle.close()
  }
}
