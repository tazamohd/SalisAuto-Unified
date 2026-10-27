/** The document store's own boundary (`src/storage/documents.ts`).
 *
 *  Three things this file proves without a database, because they are the
 *  store's job and not the route's:
 *
 *  - **The configured directory resolves the way the API means it.** A
 *    relative `DOCUMENT_STORAGE_DIR` is relative to the `server/` package, the
 *    same base `env.ts` and the backup run use. The resolution used to go
 *    through `URL.pathname`, which on Windows yields `/C:/…` and turned
 *    `var/documents` into `C:\C:\…` — an uncreatable path, so every upload
 *    failed with ENOENT off Linux while the route suites (which set an
 *    absolute temp dir) stayed green.
 *  - **A key is this store's own and this tenant's, or nothing is read.** The
 *    row a key came from was already resolved under row-level security; the
 *    store refuses a foreign prefix, a traversal and an absolute path anyway.
 *  - **A missing file is a 404, not a 500.** A restored database without the
 *    media directory is the ordinary way a row outlives its bytes.
 *
 *  The route-level guarantees (permission, RLS, 404 for a deleted row,
 *  403 for a role without `admin:c`) are pinned by
 *  `tests/admin-remainder.test.ts`; they need PostgreSQL and are not repeated
 *  here.
 */
import { existsSync } from 'node:fs'
import { mkdtemp, readdir, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DOCUMENT_MAX_BYTES } from '@salis/contract'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createLocalDocumentStore, verifyDocumentBytes } from '../src/storage/documents'

const PDF = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.from('1 0 obj << >> endobj\n%%EOF\n')])
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13])
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0])
const ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0, 0, 0])

const ORG = '01JORG0000000000000000000A'
const OTHER_ORG = '01JORG0000000000000000000B'
const SERVER_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

async function drain(stream: AsyncIterable<Buffer | string>): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  return Buffer.concat(chunks)
}

function pathOf(root: string, storageKey: string): string {
  return join(root, ...storageKey.split('/'))
}

let root: string

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'salis-documents-'))
})

afterAll(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('the configured directory', () => {
  it('resolves a relative DOCUMENT_STORAGE_DIR under the server package, as env.ts and the backup run do', async () => {
    const relativeDir = `var/.mvp21-documents-${Date.now()}`
    const store = createLocalDocumentStore(relativeDir)
    try {
      const saved = await store.save({ orgId: ORG, declaredMime: 'application/pdf', bytes: PDF })
      const onDisk = pathOf(join(SERVER_ROOT, relativeDir), saved.storageKey)
      expect(existsSync(onDisk), onDisk).toBe(true)
      expect(await drain(await store.read(saved.storageKey, ORG))).toEqual(PDF)
    } finally {
      await rm(join(SERVER_ROOT, relativeDir), { recursive: true, force: true })
    }
  })

  it('accepts an absolute directory unchanged', async () => {
    const store = createLocalDocumentStore(root)
    const saved = await store.save({ orgId: ORG, declaredMime: 'application/pdf', bytes: PDF })
    expect(existsSync(pathOf(root, saved.storageKey))).toBe(true)
  })
})

describe('key shape and tenant boundary', () => {
  it('writes <orgId>/<ulid>.<ext>, keeps the key server-side and reads the same bytes back', async () => {
    const store = createLocalDocumentStore(root)
    const saved = await store.save({ orgId: ORG, declaredMime: 'application/pdf', bytes: PDF })

    expect(saved.storageKey).toMatch(/^[0-9A-Z]{26}\/[0-9A-Z]{26}\.pdf$/)
    expect(saved.storageKey.startsWith(`${ORG}/`)).toBe(true)
    expect(saved.mimeType).toBe('application/pdf')
    expect(saved.sizeBytes).toBe(PDF.byteLength)
    expect(saved.sha256).toMatch(/^[0-9a-f]{64}$/)
    expect(await drain(await store.read(saved.storageKey, ORG))).toEqual(PDF)

    if (process.platform !== 'win32') {
      expect((await stat(pathOf(root, saved.storageKey))).mode & 0o777).toBe(0o600)
    }
  })

  it('refuses another tenant’s key before touching the file', async () => {
    const store = createLocalDocumentStore(root)
    const saved = await store.save({ orgId: ORG, declaredMime: 'application/pdf', bytes: PDF })

    await expect(store.read(saved.storageKey, OTHER_ORG)).rejects.toMatchObject({ status: 400, code: 'bad_request' })
  })

  it('refuses traversal, absolute and foreign-shaped keys', async () => {
    const store = createLocalDocumentStore(root)
    const foreignShaped = `${OTHER_ORG}/01JFILE000000000000000000B.pdf`

    for (const key of ['../../etc/passwd', `${ORG}/../../secret.pdf`, '/etc/passwd', 'C:\\Windows\\win.ini', foreignShaped]) {
      await expect(store.read(key, ORG), key).rejects.toMatchObject({ status: 400, code: 'bad_request' })
    }
  })

  it('answers 404 for a key of the right shape whose file is gone, and after remove', async () => {
    const store = createLocalDocumentStore(root)
    const saved = await store.save({ orgId: ORG, declaredMime: 'application/pdf', bytes: PDF })

    await store.remove(saved.storageKey)
    await expect(store.read(saved.storageKey, ORG)).rejects.toMatchObject({ status: 404, code: 'not_found' })

    const neverWritten = `${ORG}/01JFILE000000000000000000C.pdf`
    await expect(store.read(neverWritten, ORG)).rejects.toMatchObject({ status: 404, code: 'not_found' })

    /* Best-effort, as the route's cleanup path relies on: removing a file that
     * is not there is not an error. */
    await expect(store.remove(neverWritten)).resolves.toBeUndefined()
  })
})

describe('type and size allow-list', () => {
  it('proves the type from the bytes and refuses a claim that disagrees', () => {
    expect(verifyDocumentBytes('application/pdf', PDF)).toBe('application/pdf')
    expect(verifyDocumentBytes('image/png', PNG)).toBe('image/png')
    expect(verifyDocumentBytes('image/jpg', JPEG)).toBe('image/jpeg')
    expect(verifyDocumentBytes('application/pdf; charset=binary', PDF)).toBe('application/pdf')
    /* A browser with no idea of the type still gets the signature checked. */
    expect(verifyDocumentBytes('application/octet-stream', PDF)).toBe('application/pdf')

    expect(() => verifyDocumentBytes('application/pdf', PNG)).toThrow(/contents are image\/png/)
    expect(() => verifyDocumentBytes('image/png', PDF)).toThrow(/contents are application\/pdf/)
    expect(() => verifyDocumentBytes('application/pdf', ZIP)).toThrow(/none of them/)
    expect(() => verifyDocumentBytes('application/pdf', Buffer.from('MZ\x90\x00 not a document'))).toThrow(/none of them/)
    expect(() => verifyDocumentBytes('application/pdf', Buffer.alloc(0))).toThrow(/empty/)
  })

  it('refuses an oversized document', () => {
    const big = Buffer.concat([PDF, Buffer.alloc(DOCUMENT_MAX_BYTES)])
    expect(() => verifyDocumentBytes('application/pdf', big)).toThrow(/10 MB/)
  })

  it('refuses a refused upload before anything reaches the disk', async () => {
    const store = createLocalDocumentStore(root)
    const emptyOrg = '01JORG0000000000000000000C'

    await expect(store.save({ orgId: emptyOrg, declaredMime: 'application/pdf', bytes: PNG })).rejects.toMatchObject({ status: 400 })
    await expect(readdir(join(root, emptyOrg))).rejects.toMatchObject({ code: 'ENOENT' })
  })
})
