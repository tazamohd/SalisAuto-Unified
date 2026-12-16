/** One scheduled backup, start to finish, with every step's result kept.
 *
 *  Sequence — each step is a fact the rest of the system depends on:
 *
 *    1. dump          `pg_dump` custom format, inside the caller's snapshot
 *    2. list          `pg_restore --list` reads the archive; a dump that cannot
 *                     be listed is not a backup
 *    3. encrypt       AES-256-GCM to a second file, then decrypt it again and
 *                     compare the plaintext hash — encryption that has never
 *                     been reversed is an assumption
 *    4. archive       media and documents, hashed per file
 *    5. upload        database, media, then the manifest **last**, so a listing
 *                     never advertises a manifest whose objects are missing
 *    6. confirm       every uploaded key is present in a fresh listing
 *    7. retain        prune per `policy.ts`, never the newest of a class
 *    8. record        status file for the alert to read, with the real RPO
 *
 *  A media failure does not discard the database backup: the dump is still
 *  uploaded and the run is recorded as a failure naming what is missing. A
 *  database failure aborts before anything is uploaded, because a manifest
 *  without a dump is a restore that cannot happen.
 *
 *  No step reports success it did not observe. The injected dependencies are
 *  the only way this module touches PostgreSQL or an object store, so the
 *  ordering and the failure semantics are testable without either.
 */
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { hostname, tmpdir } from 'node:os'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { verifyArchive, writeArchive } from './archive'
import { decryptToDigest, encryptFile, parseBackupKey } from './crypto'
import { backupKey, writeJsonFile, type OffHostStore } from './offhost'
import { backupPolicyFrom, prunePlan, rpoAssessment, type BackupPolicy } from './policy'
import { readStatus, updateStatus, writeStatus, type ArtifactRecord, type BackupRunRecord, type BackupStatusFile, type WalObservation } from './status'

export interface BackupDeps {
  /** Writes a custom-format dump to `file`. Returns the database name, the
   *  already-redacted source and the server's major version. */
  dumpDatabase: (args: { file: string }) => Promise<{ database: string; source: string; serverVersion: number | null }>
  /** `pg_restore --list`; throws when the archive is unreadable. */
  checkDump: (file: string) => Promise<void>
  sha256File: (file: string) => Promise<string>
  /** Whether WAL archiving is on, observed on the source server. `null` when
   *  it could not be observed, which is different from "off". */
  observeWal: () => Promise<WalObservation | null>
  store: OffHostStore
  /** Optional. Refreshes the media directories from where the API writes
   *  them, called after the dump and before step 4 reads them. A host whose
   *  media sits in a container volume copies it out here (deploy/stack's
   *  backup.sh). The order is the point: a file copied before the dump can
   *  miss an upload whose row the dump then contains, and the backup would
   *  restore a document with no bytes. A file copied after the dump can only
   *  be extra, which a restore ignores. When it throws, the database backup
   *  still goes ahead and the media step is recorded as failed. */
  snapshotMedia?: () => Promise<void>
}

export interface RunBackupOptions {
  env: NodeJS.ProcessEnv
  deps: BackupDeps
  now?: Date
  log?: (line: string) => void
}

export interface RunBackupResult {
  record: BackupRunRecord
  status: BackupStatusFile
  statusFile: string
}

/** Redacts a password embedded in a connection URL. Every message that reaches
 *  the record goes through this: an error string is the most likely place for
 *  a DSN to appear. */
export function scrubCredentials(text: string): string {
  return text
    .replace(/(postgres(?:ql)?:\/\/[^:\s/@]+:)[^@\s/]+@/gi, '$1***@')
    .replace(/(password=)[^\s;]+/gi, '$1***')
}

export async function sha256File(file: string): Promise<string> {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk as Buffer)
  return hash.digest('hex')
}

function envList(value: string | undefined): string[] {
  return (value ?? '')
    .split(/[,;]/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
}

/** `server/` — the base the environment's relative storage paths are resolved
 *  against, matching `src/env.ts`. A backup run from a cron job in another
 *  directory must archive the same files the API writes. */
export function serverRoot(): string {
  return resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
}

function absoluteFromServer(path: string): string {
  return isAbsolute(path) ? path : resolve(serverRoot(), path)
}

/** The directories whose bytes travel with the dump. `BACKUP_MEDIA_DIRS`
 *  overrides; the defaults are the two storage settings the API already uses. */
export function mediaRootsFrom(env: NodeJS.ProcessEnv): string[] {
  const configured = envList(env.BACKUP_MEDIA_DIRS)
  const roots =
    configured.length > 0
      ? configured
      : [env.MEDIA_STORAGE_DIR ?? 'var/inspection-media', env.DOCUMENT_STORAGE_DIR ?? 'var/documents']
  return roots.map((entry) => absoluteFromServer(entry.trim()))
}

/** Whether a configured media root is there to archive.
 *
 *  Only a path that does not exist is "nothing to archive": a host that never
 *  stored a document has no `var/documents`. Anything else — permission
 *  denied, an I/O error — throws, because a directory the backup cannot read
 *  is media the backup would otherwise silently leave out while reporting
 *  success. */
async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory()
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false
    throw error
  }
}

function blankRecord(args: {
  startedAt: Date
  policy: BackupPolicy
  wal: WalObservation | null
  host: string
  operator: string | null
  releaseSha: string | null
}): BackupRunRecord {
  return {
    schemaVersion: 1,
    ranAt: args.startedAt.toISOString(),
    finishedAt: args.startedAt.toISOString(),
    outcome: 'failure',
    host: args.host,
    operator: args.operator,
    database: { source: '<unset>', serverVersion: null, dump: null },
    media: null,
    manifestKey: null,
    encryption: null,
    releaseSha: args.releaseSha,
    retention: { policy: args.policy, pruned: 0, kept: 0, warnings: [...args.policy.warnings] },
    wal: args.wal,
    rpo: rpoAssessment(args.policy),
    checks: { dumpListOk: false, encryptionOk: false, mediaArchiveOk: false, uploadOk: false, retentionApplied: false },
    failures: [],
  }
}

export async function runBackup(options: RunBackupOptions): Promise<RunBackupResult> {
  const env = options.env
  const log = options.log ?? (() => {})
  const startedAt = options.now ?? new Date()
  const policy = backupPolicyFrom(env)
  const key = parseBackupKey(env.BACKUP_ENCRYPTION_KEY)
  const statusFile = env.BACKUP_STATUS_FILE?.trim() || join(serverRoot(), 'var', 'backups', 'status.json')
  const stamp = startedAt.toISOString()

  for (const warning of policy.warnings) log(`warning: ${warning}`)

  const wal = await options.deps.observeWal().catch((error: unknown) => {
    log(`warning: WAL archiving could not be observed: ${scrubCredentials((error as Error).message)}`)
    return null
  })
  const record = blankRecord({
    startedAt,
    policy,
    wal,
    host: hostname(),
    operator: env.BACKUP_OPERATOR?.trim() || null,
    releaseSha: env.BACKUP_RELEASE_SHA?.trim() || env.RELEASE_SHA?.trim() || null,
  })
  record.encryption = { alg: 'aes-256-gcm', keyFingerprint: key.fingerprint }

  const workRoot = await mkdtemp(join(env.BACKUP_WORK_DIR?.trim() || tmpdir(), 'salis-backup-'))
  const workDir = await mkdtemp(join(workRoot, 'run-')).catch(() => workRoot)
  const store = options.deps.store

  const cleanup = async (): Promise<void> => {
    if (env.BACKUP_KEEP_LOCAL === 'true') {
      log(`kept local work files in ${workRoot}`)
      return
    }
    await rm(workRoot, { recursive: true, force: true }).catch(() => {})
  }

  try {
    /* 1 — dump */
    const dumpFile = join(workDir, 'database.dump')
    const dumped = await options.deps.dumpDatabase({ file: dumpFile })
    record.database.source = dumped.source
    record.database.serverVersion = dumped.serverVersion
    const plainBytes = (await stat(dumpFile)).size
    if (plainBytes === 0) throw new Error('pg_dump produced an empty archive')
    const plainSha = await options.deps.sha256File(dumpFile)
    log(`dump        ${plainBytes} bytes from ${dumped.source}`)

    /* Media is captured only now, after the dump: see `snapshotMedia`. */
    let snapshotFailed = false
    if (options.deps.snapshotMedia) {
      try {
        await options.deps.snapshotMedia()
        log('snapshot    media copied after the dump')
      } catch (error) {
        snapshotFailed = true
        const reason = scrubCredentials((error as Error).message)
        record.failures.push(`media: snapshot failed: ${reason}`)
        log(`snapshot    FAILED: ${reason}`)
      }
    }

    /* 2 — the archive is readable by the tool that would restore it */
    await options.deps.checkDump(dumpFile)
    record.checks.dumpListOk = true
    log('list        pg_restore --list read the archive')

    /* 3 — encrypt, then prove the copy decrypts to the same bytes */
    const dbKey = backupKey({ kind: 'database-dump', at: startedAt, database: dumped.database })
    const dbAad = `database:${dumped.database}:${stamp}`
    const dbEncFile = join(workDir, 'database.dump.enc')
    const dbEnvelope = await encryptFile({ inFile: dumpFile, outFile: dbEncFile, key, aad: dbAad, createdAt: startedAt })
    const dbRoundTrip = await decryptToDigest({ inFile: dbEncFile, key, aad: dbAad })
    if (dbRoundTrip.sha256 !== plainSha) {
      throw new Error('the encrypted dump round-tripped to different bytes; refusing to upload it')
    }
    const dbArtifact: ArtifactRecord = {
      key: dbKey,
      aad: dbAad,
      bytes: plainBytes,
      sha256: plainSha,
      encryptedSha256: await options.deps.sha256File(dbEncFile),
      keyFingerprint: dbEnvelope.header.keyFingerprint,
      verified: true,
    }
    record.database.dump = dbArtifact
    record.checks.encryptionOk = true
    log(`encrypt     ${dbEnvelope.header.keyFingerprint}, round-trip sha256 matches`)

    /* 4 — media and documents */
    /* A failed snapshot leaves the directories empty or half-copied, so none
     * of them is archived: a partial archive that verifies would read as a
     * good one. */
    const roots = snapshotFailed ? [] : mediaRootsFrom(env)
    const existing: string[] = []
    let unreadableRoot = false
    for (const root of roots) {
      try {
        if (await isDirectory(root)) existing.push(root)
        else log(`media       ${root} does not exist on this host; nothing to archive there`)
      } catch (error) {
        unreadableRoot = true
        const reason = scrubCredentials((error as Error).message)
        record.failures.push(`media: cannot read ${basename(root)}: ${reason}`)
        log(`media       FAILED: cannot read ${root}: ${reason}`)
      }
    }
    let mediaArtifact: ArtifactRecord | null = null
    let mediaFiles = 0
    let mediaBytes = 0
    if (existing.length > 0) {
      try {
        const archiveFile = join(workDir, 'media.archive')
        const written = await writeArchive({ roots: existing, outFile: archiveFile, createdAt: startedAt })
        mediaFiles = written.header.entries.length
        mediaBytes = written.sourceBytes
        if (written.header.entries.length === 0) {
          log('media       the configured directories hold no files; no archive written')
          record.checks.mediaArchiveOk = true
        } else {
          const verified = await verifyArchive({ file: archiveFile })
          if (!verified.ok) throw new Error(`media archive failed verification: ${verified.failures.slice(0, 5).join('; ')}`)
          const mediaKey = backupKey({ kind: 'media-archive', at: startedAt })
          const mediaAad = `media:${stamp}`
          const mediaEncFile = join(workDir, 'media.archive.enc')
          const mediaEnvelope = await encryptFile({ inFile: archiveFile, outFile: mediaEncFile, key, aad: mediaAad, createdAt: startedAt })
          const mediaRoundTrip = await decryptToDigest({ inFile: mediaEncFile, key, aad: mediaAad })
          const archiveSha = await sha256File(archiveFile)
          if (mediaRoundTrip.sha256 !== archiveSha) throw new Error('the encrypted media archive round-tripped to different bytes')
          mediaArtifact = {
            key: mediaKey,
            aad: mediaAad,
            bytes: written.sourceBytes,
            sha256: archiveSha,
            encryptedSha256: await sha256File(mediaEncFile),
            keyFingerprint: mediaEnvelope.header.keyFingerprint,
            verified: true,
          }
          record.checks.mediaArchiveOk = true
          log(`media       ${mediaFiles} files, ${mediaBytes} bytes, verified and encrypted`)
          await options.deps.store.put(mediaKey, mediaEncFile, 'application/octet-stream')
        }
      } catch (error) {
        record.failures.push(`media: ${scrubCredentials((error as Error).message)}`)
        record.checks.mediaArchiveOk = false
        log(`media       FAILED: ${scrubCredentials((error as Error).message)}`)
      }
    } else {
      record.checks.mediaArchiveOk = !unreadableRoot
    }
    if (unreadableRoot || snapshotFailed) record.checks.mediaArchiveOk = false
    record.media = { roots: existing.map((root) => basename(root)), files: mediaFiles, sourceBytes: mediaBytes, archive: mediaArtifact }

    /* 5 — upload the database, then the manifest that names it */
    const dbStored = await store.put(dbKey, dbEncFile, 'application/octet-stream')
    const encryptedDbBytes = (await stat(dbEncFile)).size
    if (dbStored.bytes !== encryptedDbBytes) {
      throw new Error(`the object store reported ${dbStored.bytes} bytes for a ${encryptedDbBytes}-byte object`)
    }
    log(`upload      ${dbKey} (${dbStored.bytes} bytes)`)

    const manifestKey = backupKey({ kind: 'manifest', at: startedAt })
    const manifestFile = join(workDir, 'manifest.json')
    await writeJsonFile(manifestFile, {
      schemaVersion: 1,
      kind: 'salis-backup-manifest',
      ranAt: record.ranAt,
      host: record.host,
      operator: record.operator,
      releaseSha: record.releaseSha,
      database: record.database.dump,
      media: record.media?.archive ?? null,
      policy: { dumpDays: policy.dumpDays, mediaDays: policy.mediaDays, intervalHours: policy.intervalHours },
      rpo: record.rpo,
      wal: record.wal,
    })
    await store.put(manifestKey, manifestFile, 'application/json')
    record.manifestKey = manifestKey

    /* 6 — confirm by listing, not by trusting the put's return value */
    const listed = [...(await store.list('db/')), ...(await store.list('media/')), ...(await store.list('manifest/'))]
    const byKey = new Map(listed.map((object) => [object.key, object]))
    const required = [dbKey, manifestKey, ...(mediaArtifact ? [mediaArtifact.key] : [])]
    const missing = required.filter((key) => !byKey.has(key))
    if (missing.length > 0) throw new Error(`uploaded objects are absent from a fresh listing: ${missing.join(', ')}`)
    record.checks.uploadOk = true
    log('confirm     all uploaded objects are listed')

    /* 7 — retention */
    const plan = prunePlan(listed, startedAt, policy)
    let pruned = 0
    for (const object of plan.prune) {
      await store.remove(object.key)
      pruned += 1
    }
    record.retention.pruned = pruned
    record.retention.kept = plan.keep.length
    record.checks.retentionApplied = true
    if (plan.unknown.length > 0) {
      record.retention.warnings.push(`${plan.unknown.length} objects had an unreadable timestamp and were kept`)
    }
    log(`retention   pruned ${pruned}, kept ${plan.keep.length}`)

    record.outcome =
      record.checks.dumpListOk &&
      record.checks.encryptionOk &&
      record.checks.mediaArchiveOk &&
      record.checks.uploadOk &&
      record.checks.retentionApplied &&
      record.failures.length === 0
        ? 'success'
        : 'failure'
  } catch (error) {
    record.failures.push(scrubCredentials((error as Error).message))
    /* Nothing may reference an object whose manifest was never written: drop
     * a media archive that was uploaded before the database failed. */
    if (record.media?.archive && !record.checks.uploadOk) {
      await store.remove(record.media.archive.key).catch(() => {})
    }
  } finally {
    record.finishedAt = new Date().toISOString()
    if (record.failures.length > 0) record.outcome = 'failure'
    await cleanup()
  }

  const loaded = await readStatus(statusFile)
  if (loaded.error) {
    record.retention.warnings.push(`the previous status file could not be read (${loaded.error}); lastSuccess was rebuilt from this run`)
    log(`warning: ${record.retention.warnings[record.retention.warnings.length - 1]}`)
  }
  const status = updateStatus(loaded.status, record)
  await writeStatus(statusFile, status)
  return { record, status, statusFile }
}
