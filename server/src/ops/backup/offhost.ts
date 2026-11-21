/** Where a finished backup goes, and the only interface the rest of the
 *  subsystem knows about.
 *
 *  "Off-host" is the property that matters: a dump on the same disk as the
 *  database survives neither the disk nor the host. Two drivers implement the
 *  port:
 *
 *    - **`s3`** — any S3-compatible object store, using the SDK the media
 *      store already depends on. Client-side encryption happens before the
 *      put (see `crypto.ts`), so the bucket is a second defence, not the first.
 *    - **`directory`** — a mounted volume that is genuinely another failure
 *      domain (a NAS, a second host's export). It exists because not every
 *      installation will have a bucket, and because it is the driver the
 *      tests and the local drill exercise for real.
 *
 *  An unconfigured off-host target **refuses** rather than falling back to a
 *  local directory: a backup that silently lands on the host it is meant to
 *  survive is worse than no backup, because it looks like one.
 *
 *  Keys carry the database name, a date partition and a UTC timestamp, so a
 *  listing is readable in a bucket console and retention needs no index:
 *
 *      <prefix>db/<database>/<yyyy>/<mm>/<stamp>.dump.enc
 *      <prefix>media/<yyyy>/<mm>/<stamp>.media.enc
 *      <prefix>manifest/<yyyy>/<mm>/<stamp>.json
 *
 *  Nothing here deletes anything except an explicit key the caller computed
 *  from a retention plan.
 */
import { createReadStream, createWriteStream } from 'node:fs'
import { copyFile, mkdir, open, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
  type ListObjectsV2CommandOutput,
} from '@aws-sdk/client-s3'

export interface OffHostObject {
  key: string
  bytes: number
  lastModified: string
}

export interface OffHostStore {
  readonly driver: 's3' | 'directory'
  /** A sentence safe to log: no credential, no signed URL. */
  describe(): string
  put(key: string, file: string, contentType?: string): Promise<OffHostObject>
  get(key: string, destFile: string): Promise<void>
  list(prefix: string): Promise<OffHostObject[]>
  remove(key: string): Promise<void>
}

export class BackupStoreNotConfigured extends Error {
  readonly requires: string[]
  constructor(message: string, requires: string[]) {
    super(message)
    this.name = 'BackupStoreNotConfigured'
    this.requires = requires
  }
}

export class BackupStoreError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BackupStoreError'
  }
}

export type BackupArtifactKind = 'database-dump' | 'media-archive' | 'manifest'

function stampOf(at: Date): string {
  return at.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function safeSegment(value: string): string {
  return value
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '_')
    .replace(/^\./, '_')
}

/** The object key for one artifact. `database` is required for a dump because
 *  one bucket may hold several environments' backups. */
export function backupKey(args: { kind: BackupArtifactKind; at: Date; database?: string }): string {
  const at = args.at
  const year = String(at.getUTCFullYear())
  const month = String(at.getUTCMonth() + 1).padStart(2, '0')
  const stamp = stampOf(at)
  if (args.kind === 'database-dump') {
    if (!args.database) throw new BackupStoreError('a database dump key needs the database name')
    return `db/${safeSegment(args.database)}/${year}/${month}/${stamp}.dump.enc`
  }
  if (args.kind === 'media-archive') return `media/${year}/${month}/${stamp}.media.enc`
  return `manifest/${year}/${month}/${stamp}.json`
}

/** Refuses a key that is absolute, climbs out, or uses a Windows separator —
 *  the same containment rule the storage modules apply. */
export function assertSafeKey(key: string): void {
  if (key.length === 0 || key.includes('\\') || key.includes('\0') || /^[A-Za-z]:/.test(key) || key.startsWith('/')) {
    throw new BackupStoreError(`refusing backup key "${key}": not a relative POSIX path`)
  }
  const parts = key.split('/')
  if (parts.some((part) => part === '..' || part === '')) {
    throw new BackupStoreError(`refusing backup key "${key}": it escapes the backup prefix`)
  }
}

async function dismiss(value: Promise<unknown>): Promise<void> {
  await value.catch(() => {})
}

export function createDirectoryOffHostStore(rootDir: string): OffHostStore {
  const root = resolve(rootDir)

  async function ensureRoot(): Promise<void> {
    await mkdir(root, { recursive: true, mode: 0o700 })
  }

  function pathOf(key: string): string {
    assertSafeKey(key)
    const resolved = resolve(root, key)
    const rel = relative(root, resolved)
    if (rel === '' || isAbsolute(rel) || rel === '..' || rel.startsWith(`..${sep}`)) {
      throw new BackupStoreError(`refusing backup key "${key}": it escapes the backup directory`)
    }
    return resolved
  }

  async function walk(directory: string): Promise<OffHostObject[]> {
    const objects: OffHostObject[] = []
    const entries = await readdir(directory, { withFileTypes: true }).catch(() => [])
    for (const entry of entries) {
      const absolute = join(directory, entry.name)
      if (entry.isDirectory()) {
        objects.push(...(await walk(absolute)))
        continue
      }
      if (!entry.isFile()) continue
      const info = await stat(absolute)
      objects.push({
        key: relative(root, absolute).split(sep).join('/'),
        bytes: info.size,
        lastModified: info.mtime.toISOString(),
      })
    }
    return objects
  }

  return {
    driver: 'directory',
    describe() {
      return `directory: ${root} (must be a mounted volume on another failure domain)`
    },
    async put(key, file) {
      const target = pathOf(key)
      await ensureRoot()
      await mkdir(dirname(target), { recursive: true, mode: 0o700 })
      /* Write beside the target and rename, so a killed run never leaves a
       * half-written object under the name a restore would find. */
      const partial = `${target}.partial`
      await copyFile(file, partial)
      const handle = await open(partial, 'r+')
      try {
        await handle.chmod(0o600)
      } finally {
        await handle.close()
      }
      await rename(partial, target)
      const info = await stat(target)
      return { key, bytes: info.size, lastModified: info.mtime.toISOString() }
    },
    async get(key, destFile) {
      const source = pathOf(key)
      await mkdir(dirname(destFile), { recursive: true, mode: 0o700 })
      await copyFile(source, destFile)
    },
    async list(prefix) {
      await ensureRoot()
      const all = await walk(root)
      return all.filter((object) => object.key.startsWith(prefix)).sort((a, b) => a.key.localeCompare(b.key))
    },
    async remove(key) {
      await dismiss(unlink(pathOf(key)))
    },
  }
}

export interface S3BackupConfig {
  bucket: string
  prefix: string
  region: string
  endpoint: string
  forcePathStyle: boolean
  accessKeyId: string
  secretAccessKey: string
  serverSideEncryption: '' | 'AES256' | 'aws:kms'
}

export const S3_BACKUP_REQUIRES = ['BACKUP_S3_BUCKET', 'BACKUP_S3_ACCESS_KEY_ID', 'BACKUP_S3_SECRET_ACCESS_KEY'] as const

export function s3BackupConfigFrom(env: NodeJS.ProcessEnv): { config: S3BackupConfig | null; missing: string[] } {
  const bucket = (env.BACKUP_S3_BUCKET ?? '').trim()
  const accessKeyId = (env.BACKUP_S3_ACCESS_KEY_ID ?? env.S3_ACCESS_KEY_ID ?? '').trim()
  const secretAccessKey = (env.BACKUP_S3_SECRET_ACCESS_KEY ?? env.S3_SECRET_ACCESS_KEY ?? '').trim()
  const missing: string[] = []
  if (!bucket) missing.push('BACKUP_S3_BUCKET')
  if (!accessKeyId) missing.push('BACKUP_S3_ACCESS_KEY_ID or S3_ACCESS_KEY_ID')
  if (!secretAccessKey) missing.push('BACKUP_S3_SECRET_ACCESS_KEY or S3_SECRET_ACCESS_KEY')
  if (missing.length > 0) return { config: null, missing }
  const encryption = (env.BACKUP_S3_SERVER_SIDE_ENCRYPTION ?? 'AES256').trim()
  return {
    config: {
      bucket,
      prefix: normalizePrefix(env.BACKUP_S3_PREFIX ?? 'backups/'),
      region: (env.BACKUP_S3_REGION ?? env.S3_REGION ?? 'us-east-1').trim(),
      endpoint: (env.BACKUP_S3_ENDPOINT ?? env.S3_ENDPOINT ?? '').trim(),
      forcePathStyle: (env.BACKUP_S3_FORCE_PATH_STYLE ?? 'true') === 'true',
      accessKeyId,
      secretAccessKey,
      serverSideEncryption: encryption === 'AES256' || encryption === 'aws:kms' ? encryption : '',
    },
    missing,
  }
}

export function normalizePrefix(prefix: string): string {
  const trimmed = prefix.trim().replace(/^\/+/, '')
  if (trimmed === '') return ''
  return trimmed.endsWith('/') ? trimmed : `${trimmed}/`
}

/** Any S3-compatible object store. The client is injectable so a test can put
 *  a fake one in; production wiring never passes it. */
export function createS3OffHostStore(config: S3BackupConfig, client?: S3Client): OffHostStore {
  const s3 =
    client ??
    new S3Client({
      region: config.region,
      ...(config.endpoint ? { endpoint: config.endpoint } : {}),
      forcePathStyle: config.forcePathStyle,
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
      /* Several S3-compatible stores reject the SDK's default CRC32 trailers;
       * checksums are only sent where S3 itself requires them. */
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    })
  const objectKey = (key: string) => `${config.prefix}${key}`

  const failure = (what: string, error: unknown): never => {
    const name = (error as { name?: string })?.name
    const message = error instanceof Error ? error.message : String(error)
    throw new BackupStoreError(`object storage could not ${what} ${config.bucket} (${name ?? 'error'}): ${message}`)
  }

  return {
    driver: 's3',
    describe() {
      return `s3: bucket ${config.bucket}, prefix ${config.prefix || '(root)'}, ${config.endpoint || `region ${config.region}`}`
    },
    async put(key, file, contentType) {
      assertSafeKey(key)
      const info = await stat(file)
      try {
        await s3.send(
          new PutObjectCommand({
            Bucket: config.bucket,
            Key: objectKey(key),
            Body: createReadStream(file),
            ContentLength: info.size,
            ...(contentType ? { ContentType: contentType } : {}),
            ...(config.serverSideEncryption
              ? { ServerSideEncryption: config.serverSideEncryption as 'AES256' | 'aws:kms' }
              : {}),
          }),
        )
      } catch (error) {
        failure('store', error)
      }
      return { key, bytes: info.size, lastModified: new Date().toISOString() }
    },
    async get(key, destFile) {
      assertSafeKey(key)
      await mkdir(dirname(destFile), { recursive: true, mode: 0o700 })
      try {
        const object = await s3.send(new GetObjectCommand({ Bucket: config.bucket, Key: objectKey(key) }))
        if (!object.Body) throw new Error('empty body')
        await pipeline(object.Body as Readable, createWriteStream(destFile, { mode: 0o600 }))
      } catch (error) {
        if (error instanceof BackupStoreError) throw error
        failure('read', error)
      }
    },
    async list(prefix) {
      const objects: OffHostObject[] = []
      let token: string | undefined
      do {
        let page: ListObjectsV2CommandOutput | undefined
        try {
          page = await s3.send(
            new ListObjectsV2Command({
              Bucket: config.bucket,
              Prefix: `${config.prefix}${prefix}`,
              ContinuationToken: token,
            }),
          )
        } catch (error) {
          failure('list', error)
        }
        for (const item of page?.Contents ?? []) {
          if (!item.Key || typeof item.Size !== 'number') continue
          objects.push({
            key: item.Key.slice(config.prefix.length),
            bytes: item.Size,
            lastModified: (item.LastModified ?? new Date(0)).toISOString(),
          })
        }
        token = page?.IsTruncated ? page.NextContinuationToken : undefined
      } while (token)
      return objects.sort((a, b) => a.key.localeCompare(b.key))
    },
    async remove(key) {
      assertSafeKey(key)
      try {
        await s3.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: objectKey(key) }))
      } catch (error) {
        failure('delete', error)
      }
    },
  }
}

/**
 * The store the environment selects, or an explicit refusal.
 *
 *  Deliberately no default: `BACKUP_OFFHOST` must say `s3` or `directory`. A
 *  silent default is how a backup ends up on the disk it was supposed to
 *  survive.
 */
export function offHostStoreFrom(env: NodeJS.ProcessEnv): OffHostStore {
  const driver = (env.BACKUP_OFFHOST ?? '').trim().toLowerCase()
  if (driver === '') {
    throw new BackupStoreNotConfigured(
      'No off-host backup target is configured: set BACKUP_OFFHOST=s3 (with BACKUP_S3_BUCKET and credentials) or BACKUP_OFFHOST=directory (with BACKUP_OFFHOST_DIR). ' +
        'Nothing was backed up.',
      ['BACKUP_OFFHOST'],
    )
  }
  if (driver === 'directory') {
    const dir = (env.BACKUP_OFFHOST_DIR ?? '').trim()
    if (!dir) {
      throw new BackupStoreNotConfigured(
        'BACKUP_OFFHOST=directory but BACKUP_OFFHOST_DIR is not set. Nothing was backed up.',
        ['BACKUP_OFFHOST_DIR'],
      )
    }
    return createDirectoryOffHostStore(dir)
  }
  if (driver === 's3') {
    const { config, missing } = s3BackupConfigFrom(env)
    if (!config) {
      throw new BackupStoreNotConfigured(
        `BACKUP_OFFHOST=s3 but the bucket is not configured: set ${missing.join(', ')}. Nothing was backed up.`,
        missing,
      )
    }
    return createS3OffHostStore(config)
  }
  throw new BackupStoreNotConfigured(
    `BACKUP_OFFHOST="${driver}" is not a driver. Use s3 or directory. Nothing was backed up.`,
    ['BACKUP_OFFHOST'],
  )
}

/** A manifest is small, already public-shape (no rows), and written as JSON so
 *  a restore can check an object's expected hash before downloading it. */
export async function writeJsonFile(file: string, value: unknown): Promise<void> {
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 })
}
