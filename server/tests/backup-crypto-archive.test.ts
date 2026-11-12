/** The encrypted envelope (`src/ops/backup/crypto.ts`) and the media archive
 *  (`src/ops/backup/archive.ts`).
 *
 *  Both are formats this repository owns, and both are the last line between a
 *  backup and a silent loss: a tag that does not verify, or a hash that does
 *  not match, must be an error and never a "close enough". The negative cases
 *  are the point of the file.
 */
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { decryptFile, decryptToDigest, encryptFile, inspectEnvelope, parseBackupKey, BackupCryptoError } from '../src/ops/backup/crypto'
import { ArchiveError, safeEntryPath, verifyArchive, walkFiles, writeArchive } from '../src/ops/backup/archive'

const KEY = parseBackupKey(Buffer.alloc(32, 7).toString('base64'))
const OTHER_KEY = parseBackupKey(Buffer.alloc(32, 9).toString('base64'))
const AAD = 'database:salis_auto:2026-10-25T12:00:00.000Z'

let dir: string
let plainFile: string

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'salis-backup-crypto-'))
  plainFile = join(dir, 'plain.dump')
  await writeFile(plainFile, Buffer.concat([Buffer.from('PGDMP fake archive\n'), Buffer.alloc(4096, 3)]))
})

afterAll(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('key parsing', () => {
  it('accepts 32 bytes as hex or base64 and refuses anything else by variable name', () => {
    expect(parseBackupKey('11'.repeat(32)).bytes).toHaveLength(32)
    expect(parseBackupKey(Buffer.alloc(32, 1).toString('base64')).bytes).toHaveLength(32)
    expect(() => parseBackupKey(undefined)).toThrow(/BACKUP_ENCRYPTION_KEY is not set/)
    expect(() => parseBackupKey('short')).toThrow(/must be 32 bytes/)
    expect(() => parseBackupKey('not-base64-!!!')).toThrow(BackupCryptoError)
  })

  it('fingerprints the key without revealing it, deterministically', () => {
    const a = parseBackupKey('22'.repeat(32))
    const b = parseBackupKey('22'.repeat(32))
    expect(a.fingerprint).toBe(b.fingerprint)
    expect(a.fingerprint).toHaveLength(16)
    expect(a.fingerprint).not.toContain('22'.repeat(4))
  })
})

describe('the envelope', () => {
  it('round-trips to exactly the same bytes', async () => {
    const encrypted = join(dir, 'plain.dump.enc')
    const restored = join(dir, 'restored.dump')
    const written = await encryptFile({ inFile: plainFile, outFile: encrypted, key: KEY, aad: AAD })
    expect(written.bytes).toBeGreaterThan(4096)
    const info = await inspectEnvelope(encrypted)
    expect(info.keyFingerprint).toBe(KEY.fingerprint)
    expect(info.aad).toBe(AAD)

    await decryptFile({ inFile: encrypted, outFile: restored, key: KEY, aad: AAD })
    const [before, after] = await Promise.all([readFile(plainFile), readFile(restored)])
    expect(after.equals(before)).toBe(true)
  })

  it('hashes the plaintext without writing it, and matches the source', async () => {
    const encrypted = join(dir, 'digest.dump.enc')
    await encryptFile({ inFile: plainFile, outFile: encrypted, key: KEY, aad: AAD })
    const digest = await decryptToDigest({ inFile: encrypted, key: KEY, aad: AAD })
    const expected = createHash('sha256').update(await readFile(plainFile)).digest('hex')
    expect(digest.sha256).toBe(expected)
    expect(digest.bytes).toBe((await readFile(plainFile)).byteLength)
  })

  it('refuses a file altered in storage, naming authentication', async () => {
    const encrypted = join(dir, 'tampered.dump.enc')
    await encryptFile({ inFile: plainFile, outFile: encrypted, key: KEY, aad: AAD })
    const bytes = await readFile(encrypted)
    bytes[bytes.length - 40] ^= 0xff
    await writeFile(encrypted, bytes)
    await expect(decryptFile({ inFile: encrypted, outFile: join(dir, 'nope'), key: KEY, aad: AAD })).rejects.toThrow(
      /failed authentication/,
    )
    expect(existsSync(join(dir, 'nope'))).toBe(false)
  })

  it('refuses the wrong key before decrypting anything', async () => {
    const encrypted = join(dir, 'otherkey.dump.enc')
    await encryptFile({ inFile: plainFile, outFile: encrypted, key: KEY, aad: AAD })
    await expect(decryptFile({ inFile: encrypted, outFile: join(dir, 'nope2'), key: OTHER_KEY, aad: AAD })).rejects.toThrow(
      new RegExp(`encrypted with key ${KEY.fingerprint}`),
    )
  })

  it('refuses a different label (an object moved between dumps)', async () => {
    const encrypted = join(dir, 'aad.dump.enc')
    await encryptFile({ inFile: plainFile, outFile: encrypted, key: KEY, aad: AAD })
    await expect(decryptFile({ inFile: encrypted, outFile: join(dir, 'nope3'), key: KEY, aad: 'database:other:stamp' })).rejects.toThrow(
      /carries label/,
    )
  })

  it('refuses a file that is not an envelope at all', async () => {
    const fake = join(dir, 'fake.bin')
    await writeFile(fake, 'this is not encrypted, it just looks like a file')
    await expect(inspectEnvelope(fake)).rejects.toThrow(/bad magic/)
  })
})

describe('media archive', () => {
  let root: string
  let archive: string

  beforeAll(async () => {
    root = join(dir, 'media')
    await mkdir(join(root, 'org-a'), { recursive: true })
    await mkdir(join(root, 'org-b', 'nested'), { recursive: true })
    await writeFile(join(root, 'org-a', 'photo.jpg'), Buffer.from('photo-bytes'))
    await writeFile(join(root, 'org-b', 'nested', 'document.pdf'), Buffer.from('%PDF-1.7 document'))
    archive = join(dir, 'media.archive')
  })

  it('walks files in a stable order and refuses nothing ordinary', async () => {
    const files = await walkFiles(root)
    expect(files.map((f) => f.path)).toEqual(['org-a/photo.jpg', 'org-b/nested/document.pdf'])
  })

  it('round-trips every file with its hash, and extracts to a new tree', async () => {
    const written = await writeArchive({ roots: [root], outFile: archive })
    expect(written.header.entries).toHaveLength(2)
    const target = join(dir, 'restored-media')
    const verified = await verifyArchive({ file: archive, extractTo: target })
    expect(verified.failures).toEqual([])
    expect(verified.ok).toBe(true)
    expect(verified.bytes).toBe(written.sourceBytes)
    expect(await readFile(join(target, 'media', 'org-a', 'photo.jpg'), 'utf8')).toBe('photo-bytes')
    expect(await readFile(join(target, 'media', 'org-b', 'nested', 'document.pdf'), 'utf8')).toBe('%PDF-1.7 document')
    expect((await readdir(target)).sort()).toEqual(['media'])
  })

  it('detects a flipped byte inside one entry and names it', async () => {
    const broken = join(dir, 'broken.archive')
    await writeArchive({ roots: [root], outFile: broken })
    const bytes = await readFile(broken)
    bytes[bytes.length - 3] ^= 0xff
    await writeFile(broken, bytes)
    const verified = await verifyArchive({ file: broken })
    expect(verified.ok).toBe(false)
    expect(verified.failures.join(' ')).toMatch(/org-b\/nested\/document\.pdf|not a readable gzip entry|sha256/)
  })

  it('refuses an empty archive as no evidence at all', async () => {
    const emptyRoot = join(dir, 'empty')
    await mkdir(emptyRoot, { recursive: true })
    const emptyArchive = join(dir, 'empty.archive')
    await writeArchive({ roots: [emptyRoot], outFile: emptyArchive })
    const verified = await verifyArchive({ file: emptyArchive })
    expect(verified.ok).toBe(false)
    expect(verified.failures).toContain('archive holds no files')
  })

  it('refuses a crafted entry that escapes the restore directory', async () => {
    const payload = Buffer.from('evil')
    const header = {
      v: 1,
      createdAt: '2026-10-25T12:00:00.000Z',
      roots: ['media'],
      entries: [
        {
          path: '../evil.txt',
          bytes: payload.byteLength,
          sha256: createHash('sha256').update(payload).digest('hex'),
          mode: 0o600,
          mtime: '2026-10-25T12:00:00.000Z',
        },
      ],
    }
    const headerBytes = Buffer.from(JSON.stringify(header), 'utf8')
    const length = Buffer.alloc(4)
    length.writeUInt32BE(headerBytes.byteLength)
    const compressed = gzipSync(payload)
    const compLength = Buffer.alloc(8)
    compLength.writeBigUInt64BE(BigInt(compressed.byteLength))
    const crafted = join(dir, 'crafted.archive')
    await writeFile(crafted, Buffer.concat([Buffer.from('SALISAR1', 'ascii'), length, headerBytes, compLength, compressed]))

    expect(() => safeEntryPath(join(dir, 'target'), '../evil.txt')).toThrow(ArchiveError)
    expect(() => safeEntryPath(join(dir, 'target'), 'C:\\evil.txt')).toThrow(ArchiveError)
    expect(() => safeEntryPath(join(dir, 'target'), 'a\\b.txt')).toThrow(ArchiveError)
    const verified = await verifyArchive({ file: crafted, extractTo: join(dir, 'target') })
    expect(verified.ok).toBe(false)
    expect(verified.failures.join(' ')).toMatch(/escapes the restore directory/)
    expect(existsSync(join(dir, 'evil.txt'))).toBe(false)
  })
})
