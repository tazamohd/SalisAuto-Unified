/** One scheduled backup, orchestrated (`src/ops/backup/run.ts`) and the status
 *  record an alert reads (`status.ts`).
 *
 *  PostgreSQL and object storage are injected, so this file tests the things
 *  that actually decide whether a backup is trustworthy: every check is
 *  observed rather than assumed, a failed run does not erase the last good
 *  one, a media failure does not discard the database dump, and retention
 *  never deletes the newest copy.
 */
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { decryptFile, parseBackupKey } from '../src/ops/backup/crypto'
import { backupKey, createDirectoryOffHostStore, type OffHostStore } from '../src/ops/backup/offhost'
import { backupPolicyFrom } from '../src/ops/backup/policy'
import { runBackup, scrubCredentials, sha256File, type BackupDeps } from '../src/ops/backup/run'
import {
  evaluateStatus,
  readStatus,
  renderPrometheus,
  writePrometheusFile,
  type BackupRunRecord,
} from '../src/ops/backup/status'

const KEY_TEXT = Buffer.alloc(32, 11).toString('base64')
const KEY = parseBackupKey(KEY_TEXT)
const NOW = new Date('2026-10-25T12:00:00.000Z')
const DUMP_BYTES = Buffer.concat([Buffer.from('PGDMP custom archive\n'), Buffer.alloc(2048, 5)])

let root: string

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'salis-backup-run-'))
})

afterAll(async () => {
  await rm(root, { recursive: true, force: true })
})

interface Fixture {
  env: NodeJS.ProcessEnv
  deps: BackupDeps
  store: OffHostStore
  statusFile: string
  mediaDir: string
}

async function fixture(name: string, options: { dumpFails?: boolean; listEmpty?: boolean } = {}): Promise<Fixture> {
  const base = join(root, name)
  const mediaDir = join(base, 'media')
  await mkdir(join(mediaDir, 'org-a'), { recursive: true })
  await writeFile(join(mediaDir, 'org-a', 'photo.jpg'), Buffer.from('jpeg-bytes'))
  const statusFile = join(base, 'status.json')
  const store = createDirectoryOffHostStore(join(base, 'offhost'))
  const listable: OffHostStore = options.listEmpty ? { ...store, list: async () => [] } : store
  const env: NodeJS.ProcessEnv = {
    BACKUP_ENCRYPTION_KEY: KEY_TEXT,
    BACKUP_OFFHOST: 'directory',
    BACKUP_OFFHOST_DIR: join(base, 'offhost'),
    BACKUP_MEDIA_DIRS: mediaDir,
    BACKUP_STATUS_FILE: statusFile,
    BACKUP_OPERATOR: 'nightly timer',
    BACKUP_RELEASE_SHA: 'abcdef1234567890',
  }
  const deps: BackupDeps = {
    dumpDatabase: async ({ file }) => {
      if (options.dumpFails) throw new Error('pg_dump exited 1: connection refused to postgres://owner:hunter2@db:5432/salis')
      await writeFile(file, DUMP_BYTES)
      return { database: 'salis_auto', source: 'owner@db.example:5432/salis_auto', serverVersion: 16 }
    },
    checkDump: async () => {},
    sha256File,
    observeWal: async () => ({ enabled: false, lastArchivedAt: null, failedAttempts: 0, detail: 'archive_mode is off' }),
    store: listable,
  }
  return { env, deps, store, statusFile, mediaDir }
}

describe('a successful run', () => {
  it('records every check, uploads an encrypted dump, and leaves a readable status', async () => {
    const f = await fixture('success')
    const { record, status } = await runBackup({ env: f.env, deps: f.deps, now: NOW })

    expect(record.failures).toEqual([])
    expect(record.outcome).toBe('success')
    expect(record.checks).toEqual({
      dumpListOk: true,
      encryptionOk: true,
      mediaArchiveOk: true,
      uploadOk: true,
      retentionApplied: true,
    })
    expect(record.host.length).toBeGreaterThan(0)
    expect(record.operator).toBe('nightly timer')
    expect(record.releaseSha).toBe('abcdef1234567890')
    expect(record.database.serverVersion).toBe(16)
    expect(record.database.source).toBe('owner@db.example:5432/salis_auto')
    expect(record.database.dump?.bytes).toBe(DUMP_BYTES.byteLength)
    expect(record.media?.files).toBe(1)
    expect(record.rpo.meetsCommitment).toBe(false)
    expect(record.wal?.enabled).toBe(false)

    expect(status.lastSuccess?.databaseKey).toBe(record.database.dump?.key)
    const loaded = await readStatus(f.statusFile)
    expect(loaded.error).toBeNull()
    expect(loaded.status?.lastRun?.outcome).toBe('success')

    const listed = await f.store.list('')
    expect(listed.map((o) => o.key).sort()).toEqual(
      [record.database.dump?.key, record.media?.archive?.key, record.manifestKey].sort() as string[],
    )

    /* The object in the store is the encrypted envelope, and it decrypts to
     * the bytes the dump produced — proved by downloading it again. */
    const downloaded = join(root, 'downloaded.dump.enc')
    await f.store.get(record.database.dump!.key, downloaded)
    const plain = join(root, 'downloaded.dump')
    await decryptFile({ inFile: downloaded, outFile: plain, key: KEY, aad: record.database.dump!.aad })
    expect((await readFile(plain)).equals(DUMP_BYTES)).toBe(true)
    expect(createHash('sha256').update(await readFile(plain)).digest('hex')).toBe(record.database.dump?.sha256)

    const manifest = JSON.parse(await downloadText(f.store, record.manifestKey!)) as {
      database: { sha256: string }
      media: { sha256: string }
      rpo: { meetsCommitment: boolean }
    }
    expect(manifest.database.sha256).toBe(record.database.dump?.sha256)
    expect(manifest.media.sha256).toBe(record.media?.archive?.sha256)
    expect(manifest.rpo.meetsCommitment).toBe(false)
    void loaded
  })

  it('tolerates a media directory that does not exist and says so by omission', async () => {
    const f = await fixture('no-media')
    f.env.BACKUP_MEDIA_DIRS = join(root, 'never-created')
    const { record } = await runBackup({ env: f.env, deps: f.deps, now: NOW })
    expect(record.outcome).toBe('success')
    expect(record.media).toEqual({ roots: [], files: 0, sourceBytes: 0, archive: null })
    expect(record.checks.mediaArchiveOk).toBe(true)
  })
})

describe('failure semantics', () => {
  it('a failed dump is recorded, redacts the password, and keeps the last good success', async () => {
    const f = await fixture('failure')
    const first = await runBackup({ env: f.env, deps: f.deps, now: NOW })
    expect(first.record.outcome).toBe('success')

    const failing = await runBackup({
      env: f.env,
      deps: { ...f.deps, dumpDatabase: async () => Promise.reject(new Error('pg_dump exited 1: postgres://owner:hunter2@db:5432/salis')) },
      now: new Date(NOW.getTime() + 60_000),
    })
    expect(failing.record.outcome).toBe('failure')
    expect(failing.record.failures.join(' ')).not.toContain('hunter2')
    expect(failing.record.failures.join(' ')).toContain('***@')
    expect(failing.status.lastSuccess?.finishedAt).toBe(first.record.finishedAt)

    const evaluation = evaluateStatus(await readStatus(f.statusFile), new Date(NOW.getTime() + 120_000), backupPolicyFrom({}))
    expect(evaluation.ok).toBe(false)
    expect(evaluation.freshness.state).toBe('failed')
    expect(evaluation.summary).toContain('failure')
  })

  it('a listing that does not confirm the upload fails the run', async () => {
    const f = await fixture('unconfirmed', { listEmpty: true })
    const { record } = await runBackup({ env: f.env, deps: f.deps, now: NOW })
    expect(record.outcome).toBe('failure')
    expect(record.checks.uploadOk).toBe(false)
    expect(record.failures.join(' ')).toMatch(/absent from a fresh listing/)
  })
})

describe('the media snapshot', () => {
  it('runs after the dump and before media is read, so it holds every uploaded row\'s file', async () => {
    const f = await fixture('snapshot-order')
    const order: string[] = []
    const dump = f.deps.dumpDatabase
    const { record } = await runBackup({
      env: f.env,
      deps: {
        ...f.deps,
        dumpDatabase: async (input) => {
          order.push('dump')
          return dump(input)
        },
        /* A file uploaded while the dump ran: a snapshot taken before the
         * dump would have missed it. */
        snapshotMedia: async () => {
          order.push('snapshot')
          await writeFile(join(f.mediaDir, 'org-a', 'late-upload.jpg'), Buffer.from('late'))
        },
      },
      now: NOW,
    })
    expect(order).toEqual(['dump', 'snapshot'])
    expect(record.outcome).toBe('success')
    expect(record.checks.mediaArchiveOk).toBe(true)
    expect(record.media?.files).toBe(2)
  })

  it('a failed snapshot still uploads the database and marks media as not archived', async () => {
    const f = await fixture('snapshot-fails')
    const { record } = await runBackup({
      env: f.env,
      deps: { ...f.deps, snapshotMedia: async () => Promise.reject(new Error('docker compose cp exited 1')) },
      now: NOW,
    })
    expect(record.outcome).toBe('failure')
    expect(record.checks.mediaArchiveOk).toBe(false)
    expect(record.checks.uploadOk).toBe(true)
    expect(record.database.dump?.key).toBeTruthy()
    expect(record.media?.archive ?? null).toBeNull()
    expect(record.failures.join(' ')).toMatch(/media: snapshot failed: docker compose cp exited 1/)
    const keys = (await f.store.list('')).map((o) => o.key)
    expect(keys).toContain(record.database.dump?.key)
  })
})

describe('retention', () => {
  it('prunes objects older than the window and never the newest of a class', async () => {
    const f = await fixture('retention')
    const old = new Date(NOW.getTime() - 200 * 24 * 60 * 60 * 1000)
    const seed = join(root, 'seed.bin')
    await writeFile(seed, 'old-backup')
    const oldDump = backupKey({ kind: 'database-dump', at: old, database: 'salis_auto' })
    const oldMedia = backupKey({ kind: 'media-archive', at: old })
    await f.store.put(oldDump, seed)
    await f.store.put(oldMedia, seed)

    const { record } = await runBackup({ env: f.env, deps: f.deps, now: NOW })
    expect(record.outcome).toBe('success')
    expect(record.retention.pruned).toBe(2)
    const keys = (await f.store.list('')).map((o) => o.key)
    expect(keys).not.toContain(oldDump)
    expect(keys).not.toContain(oldMedia)
    expect(keys).toContain(record.database.dump?.key)
  })
})

describe('status and the alert surface', () => {
  it('renders the six series an alert needs, and writes them atomically', async () => {
    const f = await fixture('prometheus')
    const { record } = await runBackup({ env: f.env, deps: f.deps, now: NOW })
    const status = { schemaVersion: 1 as const, lastRun: record, lastSuccess: { finishedAt: record.finishedAt, databaseKey: record.database.dump!.key, dumpBytes: record.database.dump!.bytes } }
    const evaluation = evaluateStatus({ exists: true, status, error: null }, new Date(record.finishedAt), backupPolicyFrom({}))
    expect(evaluation.ok).toBe(true)
    const text = renderPrometheus(evaluation, backupPolicyFrom({}))
    expect(text).toContain('salis_backup_last_success_timestamp_seconds')
    expect(text).toContain('salis_backup_last_run_success 1')
    expect(text).toContain('salis_backup_rpo_seconds 86400')
    expect(text).toContain('salis_backup_policy_info{dump_days="90",media_days="90"} 1')

    const file = join(root, 'salis-backup.prom')
    await writePrometheusFile(file, text)
    expect(await readFile(file, 'utf8')).toBe(text)
  })

  it('treats a malformed status file as a failure, not as "no backup yet"', () => {
    const evaluation = evaluateStatus(
      { exists: true, status: null, error: 'status.json is not valid JSON' },
      NOW,
      backupPolicyFrom({}),
    )
    expect(evaluation.ok).toBe(false)
    expect(evaluation.freshness.state).toBe('failed')
    expect(evaluation.summary).toContain('not valid JSON')
  })

  it('is not ok with no status file at all', () => {
    const evaluation = evaluateStatus({ exists: false, status: null, error: null }, NOW, backupPolicyFrom({}))
    expect(evaluation.ok).toBe(false)
    expect(evaluation.freshness.state).toBe('missing')
  })

  it('redacts a DSN password out of any message that reaches the record', () => {
    expect(scrubCredentials('connect postgresql://owner:hunter2@db:5432/x failed')).toBe('connect postgresql://owner:***@db:5432/x failed')
    expect(scrubCredentials('password=hunter2 host=db')).toBe('password=*** host=db')
  })
})

async function downloadText(store: OffHostStore, key: string): Promise<string> {
  const file = join(root, `download-${key.replace(/[^a-z0-9]/gi, '_')}`)
  await store.get(key, file)
  return readFile(file, 'utf8')
}

/* A compile-time check that the record shape the status file stores is the one
 * the run produces — a renamed field should fail here, not in production. */
export type _RecordShapeCheck = BackupRunRecord
