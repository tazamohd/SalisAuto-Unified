/** `npm run ops:backup -- <run|check|verify-latest>`
 *
 *      cd server
 *      npm run ops:backup -- run            # dump, encrypt, archive, upload, prune
 *      npm run ops:backup -- check          # exit 1 when the last good backup is late
 *      npm run ops:backup -- check --textfile /var/lib/node_exporter/salis-backup.prom
 *      npm run ops:backup -- verify-latest  # download what is stored and verify it
 *
 *  `run` is what the timer executes. `check` is what an alert executes: it
 *  never touches the network or the database, so it still answers when the
 *  backup host's storage is the broken thing. `verify-latest` is the read-only
 *  proof that the object in the bucket is the object that was produced — the
 *  restore drill (`ops:restore-drill`) proves the whole path separately.
 *
 *  Credentials come from the environment only. `BACKUP_DATABASE_URL` should be
 *  a dedicated LOGIN BYPASSRLS role (`docs/29_OPERATIONS_DEVOPS/BACKUP_SCHEDULE.md`
 *  §3); under FORCE RLS a plain owner cannot dump tenant tables, and this
 *  script refuses by name rather than producing a partial backup.
 */
import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, open, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import type { Sql } from 'postgres'
import { loadDotEnvFile } from '../src/env'
import { decryptFile, parseBackupKey } from '../src/ops/backup/crypto'
import { verifyArchive } from '../src/ops/backup/archive'
import { offHostStoreFrom, writeJsonFile, type OffHostStore } from '../src/ops/backup/offhost'
import { backupPolicyFrom } from '../src/ops/backup/policy'
import {
  runBackup,
  scrubCredentials,
  sha256File,
  serverRoot,
  type BackupDeps,
} from '../src/ops/backup/run'
import {
  evaluateStatus,
  readStatus,
  renderPrometheus,
  writePrometheusFile,
  type BackupRunRecord,
  type WalObservation,
} from '../src/ops/backup/status'
import {
  assertCanBypassRls,
  connect,
  databaseOf,
  parsePgMajor,
  pgDump,
  pgRestoreList,
  redactUrl,
  resolvePgBinary,
  serverMajor,
  toolVersion,
} from './backup-restore-drill'

const execFileAsync = promisify(execFile)

type Mode = 'run' | 'check' | 'verify-latest'

export interface CliArgs {
  mode: Mode
  textfile: string | null
  out: string | null
}

export const USAGE = `usage: npm run ops:backup -- <run|check|verify-latest> [--textfile <path>] [--out <path>]`

export function parseBackupArgs(argv: string[]): CliArgs {
  const mode = argv[0]
  if (mode !== 'run' && mode !== 'check' && mode !== 'verify-latest') {
    throw new Error(mode ? `unknown command "${mode}"` : 'a command is required')
  }
  let textfile: string | null = null
  let out: string | null = null
  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i]
    const value = argv[i + 1]
    if (arg === '--textfile') {
      if (!value || value.startsWith('--')) throw new Error('--textfile needs a path')
      textfile = resolve(value)
      i += 1
    } else if (arg === '--out') {
      if (!value || value.startsWith('--')) throw new Error('--out needs a path')
      out = resolve(value)
      i += 1
    } else {
      throw new Error(`unknown argument ${arg}`)
    }
  }
  return { mode, textfile, out }
}

/** Reads `pg_stat_archiver` and the archive settings. Any failure is reported
 *  as "not observed", never as "enabled": the point of this field is to keep
 *  the run record from implying a PITR capability nobody verified. */
export async function observeWalArchiving(sql: Sql): Promise<WalObservation> {
  try {
    const [settings] = await sql<{ mode: string; command: string }[]>`
      select current_setting('archive_mode') as mode, current_setting('archive_command') as command`
    const [archiver] = await sql<{ last: string | null; failed: string; archived: string }[]>`
      select last_archived_time::text as last, failed_count::text as failed, archived_count::text as archived
      from pg_stat_archiver`
    const enabled = (settings?.mode === 'on' || settings?.mode === 'always') && (settings?.command ?? '').trim() !== ''
    const failed = Number(archiver?.failed ?? 0)
    const detail = enabled
      ? `archive_mode=${settings?.mode}; ${archiver?.archived ?? '0'} segments archived, ${failed} failed, last ${archiver?.last ?? 'never'}`
      : `archive_mode=${settings?.mode ?? 'unknown'} with ${(settings?.command ?? '').trim() === '' ? 'an empty' : 'a'} archive_command; point-in-time recovery is not configured`
    return { enabled, lastArchivedAt: archiver?.last ?? null, failedAttempts: failed, detail }
  } catch (error) {
    return {
      enabled: false,
      lastArchivedAt: null,
      failedAttempts: 0,
      detail: `WAL archiving could not be observed (${scrubCredentials((error as Error).message)}); treat PITR as unverified`,
    }
  }
}

function sourceUrl(env: NodeJS.ProcessEnv): string {
  const url = env.BACKUP_DATABASE_URL?.trim() || env.DATABASE_ADMIN_URL?.trim() || env.DATABASE_URL?.trim()
  if (!url) {
    throw new Error('no database to back up: set BACKUP_DATABASE_URL (preferred) or DATABASE_ADMIN_URL')
  }
  return url
}

/** `BACKUP_MEDIA_SNAPSHOT`: an executable that refreshes the media
 *  directories, run after the dump (`BackupDeps.snapshotMedia`). Run as a
 *  file with no shell and no arguments, with this process's environment.
 *  deploy/stack/backup.sh sets it; unset, the directories are read as they are. */
function mediaSnapshotFrom(env: NodeJS.ProcessEnv): BackupDeps['snapshotMedia'] {
  const file = env.BACKUP_MEDIA_SNAPSHOT?.trim()
  if (!file) return undefined
  return async () => {
    try {
      await execFileAsync(file, [], { env, maxBuffer: 1024 * 1024 })
    } catch (error) {
      const stderr = String((error as { stderr?: unknown }).stderr ?? '').trim().split('\n').slice(-3).join(' ')
      throw new Error(`${file} failed${stderr ? `: ${stderr}` : ''}`)
    }
  }
}

/** The real dependencies for `run`, wiring the drill's reviewed pg helpers. */
function realDeps(env: NodeJS.ProcessEnv): BackupDeps {
  const url = sourceUrl(env)
  let observed: WalObservation | null = null
  return {
    dumpDatabase: async ({ file }) => {
      const sql = connect(url)
      try {
        await assertCanBypassRls(sql, 'scheduled backup')
        const major = await serverMajor(sql)
        const dumpMajor = parsePgMajor(await toolVersion(resolvePgBinary('pg_dump', env)))
        if (dumpMajor !== major) {
          throw new Error(`pg_dump ${dumpMajor} does not match the server's ${major}; set PG_BIN to the server's client`)
        }
        observed = await observeWalArchiving(sql)
        await mkdir(dirname(file), { recursive: true })
        await pgDump({ url, file, env })
        return { database: databaseOf(url), source: redactUrl(url), serverVersion: major }
      } finally {
        await sql.end({ timeout: 5 }).catch(() => {})
      }
    },
    checkDump: (file) => pgRestoreList(file, env),
    sha256File,
    observeWal: async () => observed,
    store: offHostStoreFrom(env),
    snapshotMedia: mediaSnapshotFrom(env),
  }
}

async function withLock<T>(file: string, run: () => Promise<T>): Promise<T> {
  await mkdir(dirname(file), { recursive: true })
  let handle: Awaited<ReturnType<typeof open>>
  try {
    handle = await open(file, 'wx', 0o600)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
      const contents = await readFile(file, 'utf8').catch(() => '')
      throw new Error(
        `another backup run holds ${file}${contents ? ` (${contents.trim()})` : ''}. ` +
          'A run that crashed may leave the lock behind; confirm no backup process is running, then delete it.',
      )
    }
    throw error
  }
  try {
    await handle.write(`${new Date().toISOString()} pid ${process.pid}\n`)
    return await run()
  } finally {
    await handle.close().catch(() => {})
    await rm(file, { force: true }).catch(() => {})
  }
}

async function commandRun(env: NodeJS.ProcessEnv): Promise<number> {
  const lockFile = env.BACKUP_LOCK_FILE?.trim() || join(serverRoot(), 'var', 'backups', '.lock')
  const log = (line: string) => process.stdout.write(`${line}\n`)
  let record: BackupRunRecord | null = null
  await withLock(lockFile, async () => {
    const result = await runBackup({ env, deps: realDeps(env), log })
    record = result.record
    log(`status      ${result.statusFile}`)
  })
  if (!record) throw new Error('the backup run produced no record')
  const finished: BackupRunRecord = record
  log(
    [
      '',
      `outcome     ${finished.outcome}`,
      `database    ${finished.database.source}`,
      `dump        ${finished.database.dump?.bytes ?? 0} bytes, sha256 ${finished.database.dump?.sha256.slice(0, 12) ?? '—'}…`,
      `media       ${finished.media ? `${finished.media.files} files archived` : 'none'}`,
      `rpo         ${Math.round(finished.rpo.achievedRpoMs / 3_600_000)} hours achieved; commitment ${Math.round(finished.rpo.committedRpoMs / 3_600_000)} hour — ${finished.rpo.meetsCommitment ? 'met' : 'NOT met by dumps alone'}`,
      `wal         ${finished.wal?.enabled ? finished.wal.detail : 'PITR not observed as enabled'}`,
      ...finished.failures.map((failure) => `FAILED      ${failure}`),
      '',
    ].join('\n'),
  )
  return finished.outcome === 'success' ? 0 : 1
}

async function commandCheck(env: NodeJS.ProcessEnv, args: CliArgs): Promise<number> {
  const policy = backupPolicyFrom(env)
  const statusFile = env.BACKUP_STATUS_FILE?.trim() || join(serverRoot(), 'var', 'backups', 'status.json')
  const loaded = await readStatus(statusFile)
  const evaluation = evaluateStatus(loaded, new Date(), policy)
  if (args.textfile) {
    await writePrometheusFile(args.textfile, renderPrometheus(evaluation, policy))
    process.stdout.write(`textfile    ${args.textfile}\n`)
  }
  process.stdout.write(
    `${evaluation.ok ? 'ok' : 'ALERT'}        ${evaluation.freshness.state}: ${evaluation.summary}\n` +
      `status      ${statusFile}${loaded.exists ? '' : ' (absent)'}\n`,
  )
  return evaluation.ok ? 0 : 1
}

interface VerifyRecord {
  schemaVersion: 1
  ranAt: string
  mode: 'fixture' | 'live'
  manifestKey: string
  database: { key: string; sha256: string; bytes: number; restoredBytes: number; sha256Matches: boolean; pgRestoreList: boolean }
  media: { key: string; files: number; sha256Matches: boolean } | null
  passed: boolean
  failures: string[]
}

async function commandVerifyLatest(env: NodeJS.ProcessEnv, args: CliArgs): Promise<number> {
  const store: OffHostStore = offHostStoreFrom(env)
  const key = parseBackupKey(env.BACKUP_ENCRYPTION_KEY)
  const policy = backupPolicyFrom(env)
  const work = await mkdtemp(join(env.BACKUP_WORK_DIR?.trim() || tmpdir(), 'salis-backup-verify-'))
  const failures: string[] = []
  const record: VerifyRecord = {
    schemaVersion: 1,
    ranAt: new Date().toISOString(),
    mode: env.BACKUP_MODE === 'live' ? 'live' : 'fixture',
    manifestKey: '',
    database: { key: '', sha256: '', bytes: 0, restoredBytes: 0, sha256Matches: false, pgRestoreList: false },
    media: null,
    passed: false,
    failures,
  }
  try {
    const manifests = await store.list('manifest/')
    const latest = manifests[manifests.length - 1]
    if (!latest) throw new Error('no manifest is stored; there is nothing to verify')
    record.manifestKey = latest.key
    const manifestFile = join(work, 'manifest.json')
    await store.get(latest.key, manifestFile)
    const manifest = JSON.parse(await readFile(manifestFile, 'utf8')) as {
      schemaVersion?: number
      kind?: string
      database?: { key: string; aad: string; sha256: string; bytes: number }
      media?: { key: string; aad: string; sha256: string } | null
      policy?: { dumpDays?: number }
    }
    if (manifest.schemaVersion !== 1 || manifest.kind !== 'salis-backup-manifest' || !manifest.database) {
      throw new Error(`${latest.key} is not a backup manifest this build understands`)
    }
    if (typeof manifest.policy?.dumpDays === 'number' && manifest.policy.dumpDays < policy.dumpDays) {
      failures.push(`the manifest was written under a ${manifest.policy.dumpDays}-day policy; this host uses ${policy.dumpDays}`)
    }

    const dbEnc = join(work, 'database.enc')
    const dbPlain = join(work, 'database.dump')
    await store.get(manifest.database.key, dbEnc)
    await decryptFile({ inFile: dbEnc, outFile: dbPlain, key, aad: manifest.database.aad })
    const restoredBytes = (await stat(dbPlain)).size
    const digest = await sha256File(dbPlain)
    record.database = {
      key: manifest.database.key,
      sha256: manifest.database.sha256,
      bytes: manifest.database.bytes,
      restoredBytes,
      sha256Matches: digest === manifest.database.sha256 && restoredBytes === manifest.database.bytes,
      pgRestoreList: false,
    }
    if (!record.database.sha256Matches) {
      failures.push(`database: the stored object restored to ${restoredBytes} bytes / ${digest.slice(0, 12)}…, not the manifest's ${manifest.database.bytes} / ${manifest.database.sha256.slice(0, 12)}…`)
    }
    try {
      await pgRestoreList(dbPlain, env)
      record.database.pgRestoreList = true
    } catch (error) {
      failures.push(`database: pg_restore could not list the restored dump (${scrubCredentials((error as Error).message)})`)
    }

    if (manifest.media) {
      const mediaEnc = join(work, 'media.enc')
      const mediaPlain = join(work, 'media.archive')
      await store.get(manifest.media.key, mediaEnc)
      await decryptFile({ inFile: mediaEnc, outFile: mediaPlain, key, aad: manifest.media.aad })
      const archive = await verifyArchive({ file: mediaPlain })
      const mediaDigest = await sha256File(mediaPlain)
      const sha256Matches = mediaDigest === manifest.media.sha256
      record.media = { key: manifest.media.key, files: archive.entries, sha256Matches }
      if (!archive.ok) failures.push(`media: ${archive.failures.slice(0, 5).join('; ')}`)
      if (!sha256Matches) failures.push('media: the archive does not match the manifest hash')
    }

    record.passed = failures.length === 0
    process.stdout.write(
      [
        `manifest    ${record.manifestKey}`,
        `database    ${record.database.key} — ${record.database.sha256Matches ? 'sha256 matches' : 'sha256 MISMATCH'}, ${
          record.database.pgRestoreList ? 'pg_restore listed' : 'pg_restore FAILED'
        }`,
        record.media ? `media       ${record.media.key} — ${record.media.files} files, ${record.media.sha256Matches ? 'sha256 matches' : 'sha256 MISMATCH'}` : 'media       none in this manifest',
        ...failures.map((failure) => `FAILED      ${failure}`),
        `${record.passed ? 'VERIFIED' : 'NOT VERIFIED'}`,
        '',
      ].join('\n'),
    )
    if (args.out) await writeJsonFile(args.out, record)
    return record.passed ? 0 : 1
  } catch (error) {
    failures.push(scrubCredentials((error as Error).message))
    record.passed = false
    process.stderr.write(`verify-latest: ${failures[failures.length - 1]}\n`)
    if (args.out) await writeJsonFile(args.out, record)
    return 1
  } finally {
    await rm(work, { recursive: true, force: true }).catch(() => {})
  }
}

async function main(): Promise<void> {
  loadDotEnvFile()
  let args: CliArgs
  try {
    args = parseBackupArgs(process.argv.slice(2))
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n${USAGE}\n`)
    process.exitCode = 2
    return
  }
  try {
    const code =
      args.mode === 'run'
        ? await commandRun(process.env)
        : args.mode === 'check'
          ? await commandCheck(process.env, args)
          : await commandVerifyLatest(process.env, args)
    process.exitCode = code
  } catch (error) {
    process.stderr.write(`ops:backup ${args.mode}: ${scrubCredentials((error as Error).stack ?? String(error))}\n`)
    process.exitCode = 1
  }
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
if (invokedDirectly) void main()
