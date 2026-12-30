/** Local-disk storage for uploaded documents (BLK-013, Document Management).
 *
 *  A sibling of `media.ts`, not an edit of it. `MediaStore` is the inspection
 *  evidence store and its allowlist is photos and videos; a PDF is not
 *  evidence of a vehicle's condition and has no business widening that list
 *  for every caller of it. So this module keeps the *same disk discipline* —
 *  `<dir>/<orgId>/<ulid>.<ext>`, a server-generated key that is never sent to
 *  a client, a resolved-path check against escape, a prefix check that refuses
 *  another tenant's key before a file is opened, and files written mode 0600 —
 *  with its own allowlist: PDF, PNG, JPEG, WebP.
 *
 *  **The type is proved, not declared.** `save` takes the bytes and the mime
 *  type the upload *claims*, reads the file's own signature with the
 *  contract's `sniffDocumentType`, and refuses the file unless the signature
 *  is one of the four and agrees with the claim. A renamed executable, or a
 *  PNG labelled as a PDF, never reaches the disk.
 *
 *  Same honest scope as `media.ts`: a single-disk store does not survive
 *  losing that disk, which is why `DOCUMENT_STORAGE_DIR` is a setting — a
 *  deployment points it at a mounted, backed-up volume.
 */
import { createHash } from 'node:crypto'
import { createReadStream, type ReadStream } from 'node:fs'
import { mkdir, stat, unlink, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ulid } from 'ulid'
import { DOCUMENT_MAX_BYTES, sniffDocumentType, type DocumentMimeType } from '@salis/contract'
import { badRequest, notFound } from '../http/errors'

const EXTENSION_FOR_MIME: Readonly<Record<DocumentMimeType, string>> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}

/** `<orgId>/<ulid>.<ext>` — the only key shape this store writes or accepts. */
const KEY_SHAPE = /^[0-9A-Z]{26}\/[0-9A-Z]{26}\.(pdf|png|jpg|webp)$/

/** Refuses a key that is not this store's own shape or does not belong to the
 *  caller's organization. The row a key came from was already resolved under
 *  row-level security, so this is belt and braces — the same guard
 *  `media.ts` applies before touching a file. */
function assertKey(storageKey: string, orgId: string): void {
  if (!KEY_SHAPE.test(storageKey) || !storageKey.startsWith(`${orgId}/`)) {
    throw badRequest('Invalid storage key.', 'storageKey')
  }
}

/** The declared type, normalised the way browsers vary it (`image/jpg`,
 *  `application/pdf; charset=binary`). */
function normaliseMime(declared: string): string {
  const base = declared.split(';')[0]?.trim().toLowerCase() ?? ''
  return base === 'image/jpg' ? 'image/jpeg' : base
}

/** Proves the file's type from its bytes, or throws a 400 naming why. */
export function verifyDocumentBytes(declaredMime: string, bytes: Buffer): DocumentMimeType {
  if (bytes.byteLength === 0) throw badRequest('The uploaded file is empty.', 'file')
  if (bytes.byteLength > DOCUMENT_MAX_BYTES) {
    throw badRequest(`A document may not exceed ${Math.round(DOCUMENT_MAX_BYTES / (1024 * 1024))} MB.`, 'file')
  }
  const sniffed = sniffDocumentType(bytes)
  if (!sniffed) {
    throw badRequest('Only PDF, PNG, JPEG and WebP files are accepted, and this file is none of them.', 'file')
  }
  const declared = normaliseMime(declaredMime)
  /* `application/octet-stream` is what a browser sends when it has no idea;
   * the signature is then the only claim, and it has already been checked. */
  if (declared !== sniffed && declared !== 'application/octet-stream') {
    throw badRequest(`The file says it is ${declared || 'untyped'} but its contents are ${sniffed}.`, 'file')
  }
  return sniffed
}

export interface DocumentStore {
  /** Verifies and writes the bytes; returns the key a row keeps — never a
   *  path a client sees — and the proved type. */
  save(args: { orgId: string; declaredMime: string; bytes: Buffer }): Promise<{
    storageKey: string
    sizeBytes: number
    mimeType: DocumentMimeType
    sha256: string
  }>
  read(storageKey: string, orgId: string): Promise<ReadStream>
  /** Best-effort. A row is the fact; the file is what it points to. */
  remove(storageKey: string): Promise<void>
}

function resolveDir(configuredDir: string): string {
  /* `fileURLToPath`, not `URL.pathname`: on Windows the latter yields
   * `/C:/…`, which `resolve` then reads as a relative segment and turns into
   * `C:\C:\…` — so `DOCUMENT_STORAGE_DIR`'s default (`var/documents`,
   * relative) resolved to a path nothing could create, and every upload failed
   * with ENOENT, on Windows only. `media.ts`, `env.ts` and `scripts/migrate.ts`
   * already spell it this way. */
  const here = dirname(fileURLToPath(import.meta.url))
  const packageRoot = resolve(here, '..', '..')
  return isAbsolute(configuredDir) ? configuredDir : resolve(packageRoot, configuredDir)
}

/** Refuses a key that resolves outside `root` — defence in depth alongside the
 *  key being server-generated and never taken from a request.
 *
 *  Containment is asked of `relative`, not of a string prefix. The prefix form
 *  this replaced (`resolved.startsWith(`${root}/`)`) hardcoded the POSIX
 *  separator, so on Windows — where `resolve` returns `C:\…\documents\<org>` —
 *  it was false for every key, including the server's own freshly generated
 *  one, and `save` rejected every upload with "Invalid storage key" before a
 *  byte reached the disk. It failed closed, so nothing escaped `root`; it just
 *  made Document Management unusable off Linux (`admin-remainder.test.ts`,
 *  "stores a real PDF …" and the three cases that build on it).
 *
 *  A path inside `root` has a relative form that is neither absolute nor
 *  `..`-led; `''` is `root` itself. That holds on both separators, so the
 *  check no longer depends on which platform resolved the path. */
function safePath(root: string, storageKey: string): string {
  const resolved = resolve(root, storageKey)
  const rel = relative(root, resolved)
  if (rel !== '' && (isAbsolute(rel) || rel === '..' || rel.startsWith(`..${sep}`))) {
    throw badRequest('Invalid storage key.', 'storageKey')
  }
  return resolved
}

export function createLocalDocumentStore(configuredDir: string): DocumentStore {
  const root = resolveDir(configuredDir)

  return {
    async save({ orgId, declaredMime, bytes }) {
      const mimeType = verifyDocumentBytes(declaredMime, bytes)
      const dir = safePath(root, orgId)
      await mkdir(dir, { recursive: true })
      const filename = `${ulid()}.${EXTENSION_FOR_MIME[mimeType]}`
      await writeFile(join(dir, filename), bytes, { mode: 0o600 })
      return {
        storageKey: `${orgId}/${filename}`,
        sizeBytes: bytes.byteLength,
        mimeType,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      }
    },

    async read(storageKey, orgId) {
      assertKey(storageKey, orgId)
      const path = safePath(root, storageKey)
      /* A row can outlive its file — a restored database without the media
       * directory is the ordinary case. That is a missing file, not a server
       * fault: the caller gets the same 404 a missing row gives. */
      try {
        await stat(path)
      } catch {
        throw notFound('File')
      }
      return createReadStream(path)
    },

    async remove(storageKey) {
      try {
        await unlink(safePath(root, storageKey))
      } catch {
        /* Already gone, or never written. */
      }
    },
  }
}

/** A file name safe to echo in a header: the base name only, no path, no
 *  quotes or control characters, bounded. */
export function safeFileName(raw: string | undefined): string {
  const base = (raw ?? '').split(/[\\/]/).pop() ?? ''
  const cleaned = base.replace(/[\u0000-\u001f\u007f"]/g, '').trim().slice(0, 255)
  return cleaned || 'document'
}
