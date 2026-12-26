/** Storage for uploaded evidence — inspection photos/videos and delivery
 *  signatures — behind one `MediaStore` interface with two drivers:
 *
 *  - **`local`** (default): a real directory on disk (`MEDIA_STORAGE_DIR`).
 *    A genuine, working implementation — a file saved here is a file a
 *    technician's browser retrieves — and honestly scoped: a single disk does
 *    not survive losing that disk, which is why the directory is a setting a
 *    deployment points at a mounted, backed-up volume.
 *  - **`s3`**: any S3-compatible object store (AWS S3, MinIO, Cloudflare R2,
 *    Wasabi…), selected with `STORAGE_DRIVER=s3` and live only with the bucket
 *    and credentials present. Selected with one missing, uploads *refuse* with
 *    503 naming the keys — they never fall back to the local disk, where the
 *    files would quietly be lost on the next deploy.
 *
 *  Rules both drivers keep:
 *
 *  - **Per-tenant prefix.** Every object lives under `<orgId>/<ulid>.<ext>`,
 *    and every read, delete and signed URL checks that the key it is handed
 *    starts with the caller's org — belt-and-braces on top of RLS having
 *    already resolved the row the key came from.
 *  - **Allow-list.** Only the DVHC photo/video types
 *    (`INSPECTION_MEDIA_MIME_TYPES`), each within its size ceiling
 *    (`INSPECTION_MEDIA_MAX_BYTES`), are accepted — re-checked here, not only
 *    in the route, so a future caller cannot store an HTML file by forgetting.
 *  - **Keys are server-generated and never shown.** Clients get a gated API
 *    path, or a short-lived signed URL for exactly one object.
 */
import { createReadStream } from 'node:fs'
import { mkdir, rm, stat, unlink, writeFile } from 'node:fs/promises'
import nodePath, { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Readable } from 'node:stream'
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { ulid } from 'ulid'
import { INSPECTION_MEDIA_MAX_BYTES, INSPECTION_MEDIA_MIME_TYPES, type InspectionMediaKind } from '@salis/contract'
import { ApiError, badRequest, notFound } from '../http/errors'
import { S3_KEYS, type IntegrationConfig } from '../integrations/config'
import type { IntegrationStatus } from '../integrations/config'

const EXTENSION_FOR_MIME: Readonly<Record<string, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
}

/** `<orgId>/<ulid>.<ext>` — the only key shape any store writes or accepts. */
const KEY_SHAPE = /^[0-9A-Z]{26}\/[0-9A-Z]{26}\.(jpg|png|webp|mp4|mov|webm)$/

/** Which DVHC media kind a mime type belongs to, or throws — the allowlist in
 *  `INSPECTION_MEDIA_MIME_TYPES` is the whole set this store accepts. */
export function mediaKindForMimeType(mimeType: string): InspectionMediaKind {
  for (const [kind, types] of Object.entries(INSPECTION_MEDIA_MIME_TYPES) as [InspectionMediaKind, readonly string[]][]) {
    if (types.includes(mimeType)) return kind
  }
  throw badRequest(`"${mimeType}" is not an accepted photo or video type.`, 'file')
}

export function maxBytesFor(kind: InspectionMediaKind): number {
  return INSPECTION_MEDIA_MAX_BYTES[kind]
}

/** The allow-list, enforced at the store: type known, size within its kind's
 *  ceiling, not empty. Returns the file extension. */
function admit(mimeType: string, bytes: Buffer): string {
  const extension = EXTENSION_FOR_MIME[mimeType]
  if (!extension) throw badRequest(`"${mimeType}" is not an accepted photo or video type.`, 'file')
  const kind = mediaKindForMimeType(mimeType)
  if (bytes.byteLength === 0) throw badRequest('The uploaded file is empty.', 'file')
  if (bytes.byteLength > maxBytesFor(kind)) {
    throw badRequest(`A ${kind} may not exceed ${Math.round(maxBytesFor(kind) / (1024 * 1024))} MB.`, 'file')
  }
  return extension
}

/** Refuses a key that is not ours or not this tenant's. */
function assertKey(storageKey: string, orgId: string): void {
  if (!KEY_SHAPE.test(storageKey) || !storageKey.startsWith(`${orgId}/`)) {
    throw badRequest('Invalid storage key.', 'storageKey')
  }
}

/** How long `purge` waits for a store that accepts the call and never answers. */
const PURGE_TIMEOUT_MS = 10_000

export interface SignedMediaUrl {
  url: string
  /** Null for a gated API path, which does not expire on its own. */
  expiresAt: string | null
}

export interface MediaStore {
  readonly driver: 'local' | 's3' | 'unconfigured'
  /** Writes `bytes` and returns the key a row should keep — never a path a
   *  client sees. */
  save(args: { orgId: string; mimeType: string; bytes: Buffer }): Promise<{ storageKey: string; sizeBytes: number }>
  /** A stream of the file's bytes, for `reply.send(stream)`. */
  read(storageKey: string, orgId: string): Promise<Readable>
  /** Best-effort; a row is the fact, the file is what it points to. Never
   *  called in a way whose failure blocks a response. */
  remove(storageKey: string, orgId: string): Promise<void>
  /** Deletes the file and throws if it could not, for an erasure that must know
   *  the file is really gone. A file already missing is a success. */
  purge(storageKey: string, orgId: string): Promise<void>
  /** A short-lived URL for exactly this object, or null when the driver has
   *  none (local disk — the caller serves the gated API path instead). */
  signedUrl(storageKey: string, orgId: string, mimeType: string): Promise<SignedMediaUrl | null>
}

/** Resolves a configured `MEDIA_STORAGE_DIR` (relative or absolute) against
 *  the server package root, the same way `env.ts` resolves `.env`. */
function resolveDir(configuredDir: string): string {
  /* `fileURLToPath`, not `URL.pathname`. On Windows the latter yields
   * `/C:/Users/…`, which `resolve` then reads as a relative segment and turns
   * into `C:\C:\Users\…` — every upload failed with ENOENT and every
   * inspection-media test 500'd, on Windows only. `env.ts` and
   * `scripts/migrate.ts` already spell it this way. */
  const here = dirname(fileURLToPath(import.meta.url))
  const packageRoot = resolve(here, '..', '..')
  return isAbsolute(configuredDir) ? configuredDir : resolve(packageRoot, configuredDir)
}

export function createLocalMediaStore(configuredDir: string): MediaStore {
  const root = resolveDir(configuredDir)

  return {
    driver: 'local',
    async save({ orgId, mimeType, bytes }) {
      const extension = admit(mimeType, bytes)
      const dir = join(root, orgId)
      await mkdir(dir, { recursive: true })
      const filename = `${ulid()}.${extension}`
      await writeFile(join(dir, filename), bytes, { mode: 0o600 })
      return { storageKey: `${orgId}/${filename}`, sizeBytes: bytes.byteLength }
    },

    async read(storageKey, orgId) {
      assertKey(storageKey, orgId)
      const path = safePath(root, storageKey)
      try {
        await stat(path)
      } catch {
        throw notFound('File')
      }
      return createReadStream(path)
    },

    async remove(storageKey, orgId) {
      try {
        assertKey(storageKey, orgId)
        await unlink(safePath(root, storageKey))
      } catch {
        /* Already gone, or never written — the row being deleted is the fact
         * that matters; a missing file underneath it is not an error here. */
      }
    },

    async purge(storageKey, orgId) {
      assertKey(storageKey, orgId)
      await rm(safePath(root, storageKey), { force: true })
    },

    async signedUrl() {
      return null
    },
  }
}

/** The slice of `node:path` containment needs, so a test can hand in
 *  `path.win32` and exercise the Windows separator on any host. */
export type PathFlavour = Pick<typeof nodePath, 'resolve' | 'relative' | 'isAbsolute' | 'sep'>

/** Refuses a `storageKey` that tries to escape `root` — defence in depth
 *  alongside the key-shape check and the fact that `storageKey` is
 *  server-generated and never taken from a request. */
export function safePath(root: string, storageKey: string, flavour: PathFlavour = nodePath): string {
  const resolved = flavour.resolve(root, storageKey)
  /* Containment is asked of `path`, not of string concatenation. A
   * `${root}/` prefix test assumes the separator is a forward slash, so on
   * Windows — where `resolve` returns `C:\…\media\org\file.jpg` against a
   * root of `C:\…\media` — every legitimate key looked like an escape
   * attempt and every read 400'd. `relative` answers the actual question:
   * does getting from root to resolved require climbing out of it? The `..`
   * test is on a whole segment, so a name that merely starts with two dots is
   * not mistaken for an escape. Mirrors `storage/documents.ts` (GAP-002). */
  const offset = flavour.relative(root, resolved)
  if (offset !== '' && (flavour.isAbsolute(offset) || offset === '..' || offset.startsWith(`..${flavour.sep}`))) {
    throw badRequest('Invalid storage key.', 'storageKey')
  }
  return resolved
}

/** Any S3-compatible object store. `S3_KEY_PREFIX` namespaces this
 *  deployment's objects inside a shared bucket; the org id is the tenant
 *  prefix under it. */
export function createS3MediaStore(config: IntegrationConfig, client?: S3Client): MediaStore {
  const s3 =
    client ??
    new S3Client({
      region: config.S3_REGION,
      ...(config.S3_ENDPOINT ? { endpoint: config.S3_ENDPOINT } : {}),
      forcePathStyle: config.S3_FORCE_PATH_STYLE === 'true',
      credentials: { accessKeyId: config.S3_ACCESS_KEY_ID, secretAccessKey: config.S3_SECRET_ACCESS_KEY },
      /* Checksums only where S3 itself requires them: several S3-compatible
       * stores reject the SDK's default CRC32 trailers. */
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    })
  const bucket = config.S3_BUCKET
  const objectKey = (storageKey: string) => `${config.S3_KEY_PREFIX}${storageKey}`

  const failure = (what: string, error: unknown): never => {
    const name = (error as { name?: string })?.name
    if (name === 'NoSuchKey' || name === 'NotFound') throw notFound('File')
    throw new ApiError('external_dependency_unavailable', `Object storage could not ${what} the file.`, {
      detail: { provider: 's3', upstream: error instanceof Error ? error.message : String(error) },
    })
  }

  return {
    driver: 's3',
    async save({ orgId, mimeType, bytes }) {
      const extension = admit(mimeType, bytes)
      const storageKey = `${orgId}/${ulid()}.${extension}`
      try {
        await s3.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: objectKey(storageKey),
            Body: bytes,
            ContentType: mimeType,
            ContentLength: bytes.byteLength,
            ...(config.S3_SERVER_SIDE_ENCRYPTION
              ? { ServerSideEncryption: config.S3_SERVER_SIDE_ENCRYPTION as 'AES256' | 'aws:kms' }
              : {}),
          }),
        )
      } catch (error) {
        failure('store', error)
      }
      return { storageKey, sizeBytes: bytes.byteLength }
    },

    async read(storageKey, orgId) {
      assertKey(storageKey, orgId)
      try {
        const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: objectKey(storageKey) }))
        if (!object.Body) throw notFound('File')
        return object.Body as Readable
      } catch (error) {
        if (error instanceof ApiError) throw error
        return failure('read', error)
      }
    },

    async remove(storageKey, orgId) {
      try {
        assertKey(storageKey, orgId)
        await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: objectKey(storageKey) }))
      } catch {
        /* Best-effort, as with the local driver. */
      }
    },

    async purge(storageKey, orgId) {
      assertKey(storageKey, orgId)
      try {
        await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: objectKey(storageKey) }), {
          abortSignal: AbortSignal.timeout(PURGE_TIMEOUT_MS),
        })
      } catch (error) {
        failure('delete', error)
      }
    },

    async signedUrl(storageKey, orgId, mimeType) {
      assertKey(storageKey, orgId)
      const expiresIn = config.S3_SIGNED_URL_TTL_SECONDS
      const url = await getSignedUrl(
        s3,
        new GetObjectCommand({
          Bucket: bucket,
          Key: objectKey(storageKey),
          ResponseContentType: mimeType,
          ResponseContentDisposition: 'inline',
        }),
        { expiresIn },
      )
      return { url, expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString() }
    },
  }
}

export class StorageUnavailable extends ApiError {
  constructor(requires: readonly string[]) {
    super(
      'external_dependency_unavailable',
      `Object storage is selected (STORAGE_DRIVER=s3) but not configured: set ${requires.join(', ')} and restart the API. ` +
        'Nothing was stored.',
    )
    this.name = 'StorageUnavailable'
  }
}

/** `STORAGE_DRIVER=s3` with a credential missing. Refuses everything rather
 *  than writing to a local disk the operator did not choose. */
export function unconfiguredMediaStore(requires: readonly string[] = S3_KEYS): MediaStore {
  const refuse = async (): Promise<never> => {
    throw new StorageUnavailable(requires)
  }
  return { driver: 'unconfigured', save: refuse, read: refuse, remove: async () => {}, purge: refuse, signedUrl: refuse }
}

export function mediaStoreFor(config: IntegrationConfig, localDir: string): MediaStore {
  if (config.STORAGE_DRIVER === 'local') return createLocalMediaStore(localDir)
  return config.s3Configured ? createS3MediaStore(config) : unconfiguredMediaStore(config.missing.s3)
}

export function storageStatus(config: IntegrationConfig, store: MediaStore): IntegrationStatus {
  return {
    id: 'storage',
    configured: store.driver !== 'unconfigured',
    requires: config.STORAGE_DRIVER === 's3' ? S3_KEYS : ['MEDIA_STORAGE_DIR'],
    state:
      store.driver === 's3'
        ? `live: S3-compatible bucket ${config.S3_BUCKET}; signed URLs valid ${config.S3_SIGNED_URL_TTL_SECONDS}s`
        : store.driver === 'local'
          ? 'local disk: files are stored under MEDIA_STORAGE_DIR on this host'
          : `unconfigured: STORAGE_DRIVER=s3 but ${config.missing.s3.join(', ')} missing; uploads refuse with 503`,
    dependency: 'object storage (S3-compatible)',
  }
}
