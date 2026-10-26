/** The off-host port (`src/ops/backup/offhost.ts`).
 *
 *  The directory driver is exercised for real — put, list, get, delete and a
 *  key that tries to escape. The S3 driver's configuration and refusals are
 *  tested without a network: a backup that silently falls back to local disk
 *  when a bucket is misconfigured is the failure this file exists to prevent.
 */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  BackupStoreNotConfigured,
  assertSafeKey,
  backupKey,
  createDirectoryOffHostStore,
  normalizePrefix,
  offHostStoreFrom,
  s3BackupConfigFrom,
} from '../src/ops/backup/offhost'

let dir: string

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'salis-backup-offhost-'))
})

afterAll(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('keys', () => {
  it('partitions by kind, database and UTC date', () => {
    const at = new Date('2026-10-25T12:34:56.000Z')
    expect(backupKey({ kind: 'database-dump', at, database: 'salis_auto' })).toBe('db/salis_auto/2026/10/20261025T123456Z.dump.enc')
    expect(backupKey({ kind: 'media-archive', at })).toBe('media/2026/10/20261025T123456Z.media.enc')
    expect(backupKey({ kind: 'manifest', at })).toBe('manifest/2026/10/20261025T123456Z.json')
  })

  it('keeps a database name from becoming a path', () => {
    const key = backupKey({ kind: 'database-dump', at: new Date('2026-01-02T03:04:05Z'), database: '../../etc/passwd' })
    expect(key.startsWith('db/')).toBe(true)
    expect(key).not.toContain('..')
    expect(key.split('/')).toHaveLength(5)
  })

  it('refuses a key that escapes the prefix', () => {
    for (const key of ['../x', '/etc/passwd', 'C:\\x', 'a\\b', 'a//b', '']) {
      expect(() => assertSafeKey(key)).toThrow()
    }
  })
})

describe('directory driver', () => {
  it('stores, lists, reads and removes an object with 0600 content', async () => {
    const store = createDirectoryOffHostStore(join(dir, 'store'))
    const source = join(dir, 'source.bin')
    await writeFile(source, 'backup-bytes')
    const stored = await store.put('db/salis/2026/10/a.dump.enc', source)
    expect(stored.bytes).toBe(12)

    const listed = await store.list('db/')
    expect(listed.map((o) => o.key)).toEqual(['db/salis/2026/10/a.dump.enc'])
    expect(listed[0]?.bytes).toBe(12)

    const destination = join(dir, 'read-back.bin')
    await store.get('db/salis/2026/10/a.dump.enc', destination)
    expect(await readFile(destination, 'utf8')).toBe('backup-bytes')

    await store.remove('db/salis/2026/10/a.dump.enc')
    expect(await store.list('db/')).toEqual([])
  })

  it('does not list an object under a prefix it does not belong to', async () => {
    const store = createDirectoryOffHostStore(join(dir, 'prefix-store'))
    await store.put('media/2026/10/a.media.enc', await fileOf(dir, 'm', 'media'))
    expect(await store.list('db/')).toEqual([])
    expect((await store.list('media/')).map((o) => o.key)).toEqual(['media/2026/10/a.media.enc'])
  })

  it('refuses a key that climbs out of its root', async () => {
    const store = createDirectoryOffHostStore(join(dir, 'contained'))
    await expect(store.put('../outside', join(dir, 'source.bin'))).rejects.toThrow(/escapes the backup/)
  })
})

async function fileOf(base: string, name: string, content: string): Promise<string> {
  const path = join(base, `${name}.bin`)
  await writeFile(path, content)
  return path
}

describe('configuration', () => {
  it('refuses with no off-host target at all rather than defaulting to local disk', () => {
    expect(() => offHostStoreFrom({})).toThrow(BackupStoreNotConfigured)
    expect(() => offHostStoreFrom({})).toThrow(/BACKUP_OFFHOST=s3/)
  })

  it('refuses a directory driver with no directory', () => {
    expect(() => offHostStoreFrom({ BACKUP_OFFHOST: 'directory' })).toThrow(/BACKUP_OFFHOST_DIR is not set/)
  })

  it('refuses s3 without a bucket or credentials, naming every missing key', () => {
    expect(() => offHostStoreFrom({ BACKUP_OFFHOST: 's3' })).toThrow(/BACKUP_S3_BUCKET/)
    expect(() => offHostStoreFrom({ BACKUP_OFFHOST: 's3', BACKUP_S3_BUCKET: 'b' })).toThrow(/BACKUP_S3_ACCESS_KEY_ID/)
  })

  it('refuses an unknown driver', () => {
    expect(() => offHostStoreFrom({ BACKUP_OFFHOST: 'ftp' })).toThrow(/not a driver/)
  })

  it('selects the directory driver when configured, and describes it without secrets', () => {
    const store = offHostStoreFrom({ BACKUP_OFFHOST: 'directory', BACKUP_OFFHOST_DIR: join(dir, 'described') })
    expect(store.driver).toBe('directory')
    expect(store.describe()).toContain('mounted volume')
  })

  it('falls back to the media store S3 credentials, and normalises the prefix', () => {
    const { config, missing } = s3BackupConfigFrom({
      BACKUP_S3_BUCKET: 'offhost',
      S3_ACCESS_KEY_ID: 'key',
      S3_SECRET_ACCESS_KEY: 'secret',
      S3_REGION: 'me-central-1',
      BACKUP_S3_PREFIX: 'nightly',
    })
    expect(missing).toEqual([])
    expect(config).toMatchObject({ bucket: 'offhost', prefix: 'nightly/', region: 'me-central-1', serverSideEncryption: 'AES256' })
    expect(normalizePrefix('/a/b')).toBe('a/b/')
    expect(normalizePrefix('')).toBe('')
  })

  it('describes an s3 target without its credentials', () => {
    const store = offHostStoreFrom({
      BACKUP_OFFHOST: 's3',
      BACKUP_S3_BUCKET: 'offhost',
      BACKUP_S3_ACCESS_KEY_ID: 'AKIA-super-secret',
      BACKUP_S3_SECRET_ACCESS_KEY: 'super-secret-value',
    })
    const description = store.describe()
    expect(description).toContain('offhost')
    expect(description).not.toContain('AKIA-super-secret')
    expect(description).not.toContain('super-secret-value')
  })
})
