/** Local-disk storage for uploaded documents (BLK-013, Document Management).
 *
 *  A sibling of `media.ts`, not an edit of it. `MediaStore` is the inspection
 *  evidence store and its allowlist is photos and videos; a PDF is not
 *  evidence of a vehicle's condition and has no business widening that list
 *  for every caller of it. So this module keeps the *same disk discipline* —
 *  `<dir>/<orgId>/<ulid>.<ext>`, a server-generated key that is never sent to
 *  a client, a resolved-path check against escape, files written mode 0600 —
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
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { ulid } from 'ulid'
import { DOCUMENT_MAX_BYTES, sniffDocumentType, type DocumentMimeType } from '@salis/contract'
import { badRequest } from '../http/errors'

const EXTENSION_FOR_MIME: Readonly<Record<DocumentMimeType, string>> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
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
  read(storageKey: string): Promise<ReadStream>
  /** Best-effort. A row is the fact; the file is what it points to. */
  remove(storageKey: string): Promise<void>
}

function resolveDir(configuredDir: string): string {
  const here = new URL('.', import.meta.url).pathname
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

    async read(storageKey) {
      const path = safePath(root, storageKey)
      await stat(path)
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
