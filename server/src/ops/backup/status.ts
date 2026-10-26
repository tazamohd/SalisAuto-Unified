/** The one file an alert can read: what the last backup run did, when it last
 *  succeeded, and how long ago that was.
 *
 *  A scheduled job that fails silently is the classic backup failure: cron
 *  mails nobody, `pg_dump` exits 1, and the first evidence is a restore that
 *  cannot happen. So every run writes this record — success or failure — and
 *  `npm run ops:backup -- check` turns it into an exit code and a Prometheus
 *  textfile. The check is the monitorable surface; the record is the evidence.
 *
 *  The record is deliberately **not** a database table. It is written by the
 *  backup host, which may not be the API host, and it must be writable when
 *  the database is the thing that is broken. It contains no row data, no
 *  credential and no unredacted URL, so it can be attached to an incident.
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { evaluateFreshness, rpoAssessment, type BackupPolicy, type Freshness } from './policy'

export interface WalObservation {
  /** `archive_mode` on and a non-empty `archive_command`. */
  enabled: boolean
  lastArchivedAt: string | null
  failedAttempts: number
  detail: string
}

export interface ArtifactRecord {
  key: string
  /** The authenticated label the object was encrypted with. Needed to decrypt
   *  it, never secret, and the reason a restore can refuse the wrong object. */
  aad: string
  /** Bytes of the plaintext (the dump or the archive). */
  bytes: number
  /** sha256 of the plaintext — what a restore compares after decryption. */
  sha256: string
  /** sha256 of the encrypted object exactly as stored. */
  encryptedSha256: string
  keyFingerprint: string
  /** The object was decrypted again from its stored copy and matched. */
  verified: boolean
}

export interface BackupRunRecord {
  schemaVersion: 1
  ranAt: string
  finishedAt: string
  outcome: 'success' | 'failure'
  /** `os.hostname()` — a record must say which machine produced it. */
  host: string
  /** The commit the running release reports, when the operator supplies it.
   *  A backup is only restorable *with* a known application version. */
  releaseSha: string | null
  /** The person or schedule that ran it, as recorded by the operator. Not an
   *  authorization and never a substitute for one. */
  operator: string | null
  database: {
    /** Redacted `user@host:port/database`, never a password. */
    source: string
    serverVersion: number | null
    dump: ArtifactRecord | null
  }
  media: {
    /** Directory basenames only; an absolute path leaks host layout. */
    roots: string[]
    files: number
    sourceBytes: number
    archive: ArtifactRecord | null
  } | null
  manifestKey: string | null
  encryption: { alg: 'aes-256-gcm'; keyFingerprint: string } | null
  retention: {
    policy: BackupPolicy
    pruned: number
    kept: number
    warnings: string[]
  }
  wal: WalObservation | null
  rpo: ReturnType<typeof rpoAssessment>
  checks: {
    dumpListOk: boolean
    encryptionOk: boolean
    mediaArchiveOk: boolean
    uploadOk: boolean
    retentionApplied: boolean
  }
  failures: string[]
}

export interface BackupStatusFile {
  schemaVersion: 1
  lastRun: BackupRunRecord | null
  lastSuccess: { finishedAt: string; databaseKey: string; dumpBytes: number } | null
}

export const EMPTY_STATUS: BackupStatusFile = { schemaVersion: 1, lastRun: null, lastSuccess: null }

export class BackupStatusError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BackupStatusError'
  }
}

export function updateStatus(existing: BackupStatusFile | null, record: BackupRunRecord): BackupStatusFile {
  const previous = existing ?? EMPTY_STATUS
  return {
    schemaVersion: 1,
    lastRun: record,
    lastSuccess:
      record.outcome === 'success' && record.database.dump
        ? { finishedAt: record.finishedAt, databaseKey: record.database.dump.key, dumpBytes: record.database.dump.bytes }
        : previous.lastSuccess,
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/** Reads and validates the status file. An unreadable or malformed file is an
 *  error, not "no backup yet": treating corruption as absence would hide the
 *  very failure this file exists to surface. */
export async function readStatus(file: string): Promise<{ exists: boolean; status: BackupStatusFile | null; error: string | null }> {
  let raw: string
  try {
    raw = await readFile(file, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { exists: false, status: null, error: null }
    return { exists: false, status: null, error: `could not read ${file}: ${(error as Error).message}` }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { exists: true, status: null, error: `${file} is not valid JSON` }
  }
  if (!isObject(parsed) || parsed.schemaVersion !== 1 || !('lastRun' in parsed) || !('lastSuccess' in parsed)) {
    return { exists: true, status: null, error: `${file} is not a backup status record (schemaVersion 1)` }
  }
  return { exists: true, status: parsed as unknown as BackupStatusFile, error: null }
}

export async function writeStatus(file: string, status: BackupStatusFile, mode = 0o600): Promise<void> {
  await mkdir(dirname(file), { recursive: true })
  const partial = `${file}.partial`
  await writeFile(partial, `${JSON.stringify(status, null, 2)}\n`, { mode })
  await rename(partial, file)
}

export interface StatusEvaluation {
  freshness: Freshness
  /** One line for the operator and the alert body. */
  summary: string
  ok: boolean
  /** Facts a monitoring system can chart, derived from the record. */
  metrics: {
    lastSuccessUnix: number | null
    lastRunAgeSeconds: number | null
    dumpBytes: number | null
    prunedObjects: number
    rpoSeconds: number
  }
}

export function evaluateStatus(
  loaded: { exists: boolean; status: BackupStatusFile | null; error: string | null },
  now: Date,
  policy: BackupPolicy,
): StatusEvaluation {
  if (loaded.error) {
    return {
      freshness: { state: 'failed', ageMs: null, limitMs: 0, detail: loaded.error },
      summary: loaded.error,
      ok: false,
      metrics: { lastSuccessUnix: null, lastRunAgeSeconds: null, dumpBytes: null, prunedObjects: 0, rpoSeconds: policy.intervalHours * 3600 },
    }
  }
  if (!loaded.exists || !loaded.status) {
    const freshness = evaluateFreshness({ lastSuccessAt: null, lastFinishedAt: null, lastOutcome: null }, now, policy)
    return {
      freshness,
      summary: freshness.detail,
      ok: false,
      metrics: { lastSuccessUnix: null, lastRunAgeSeconds: null, dumpBytes: null, prunedObjects: 0, rpoSeconds: policy.intervalHours * 3600 },
    }
  }
  const run = loaded.status.lastRun
  const freshness = evaluateFreshness(
    {
      lastSuccessAt: loaded.status.lastSuccess?.finishedAt ?? null,
      lastFinishedAt: run?.finishedAt ?? null,
      lastOutcome: run?.outcome ?? null,
    },
    now,
    policy,
  )
  const lastSuccessUnix = loaded.status.lastSuccess ? Math.floor(Date.parse(loaded.status.lastSuccess.finishedAt) / 1000) : null
  return {
    freshness,
    summary:
      run === null
        ? freshness.detail
        : `Last run ${run.outcome} at ${run.finishedAt}${run.failures.length > 0 ? `: ${run.failures[0]}` : ''}. ${freshness.detail}`,
    ok: freshness.state === 'ok',
    metrics: {
      lastSuccessUnix,
      lastRunAgeSeconds: freshness.ageMs === null ? null : Math.round(freshness.ageMs / 1000),
      dumpBytes: loaded.status.lastSuccess?.dumpBytes ?? null,
      prunedObjects: run?.retention.pruned ?? 0,
      rpoSeconds: policy.intervalHours * 3600,
    },
  }
}

/** Prometheus text format 0.0.4, read by node_exporter's textfile collector.
 *  Kept to six series: an alert needs "when did it last succeed" and "did the
 *  last run fail", not a dashboard. */
export function renderPrometheus(evaluation: StatusEvaluation, policy: BackupPolicy): string {
  const lines: string[] = []
  const metric = (name: string, help: string, type: 'gauge' | 'counter', value: number | null, extra = '') => {
    lines.push(`# HELP ${name} ${help}`, `# TYPE ${name} ${type}`)
    if (value !== null) lines.push(`${name}${extra} ${value}`)
  }
  metric(
    'salis_backup_last_success_timestamp_seconds',
    'Unix time of the last successful backup run on this host.',
    'gauge',
    evaluation.metrics.lastSuccessUnix,
  )
  metric(
    'salis_backup_last_run_success',
    '1 when the last recorded run succeeded and is inside its RPO window, 0 otherwise.',
    'gauge',
    evaluation.ok ? 1 : 0,
  )
  metric(
    'salis_backup_last_run_age_seconds',
    'Age of the last successful backup in seconds.',
    'gauge',
    evaluation.metrics.lastRunAgeSeconds,
  )
  metric('salis_backup_last_dump_bytes', 'Plaintext size of the last successful database dump.', 'gauge', evaluation.metrics.dumpBytes)
  metric('salis_backup_pruned_objects_total', 'Objects removed by retention during the last run.', 'counter', evaluation.metrics.prunedObjects)
  metric(
    'salis_backup_rpo_seconds',
    'Recovery point this schedule achieves (the dump interval), for comparison with the committed RPO.',
    'gauge',
    evaluation.metrics.rpoSeconds,
  )
  lines.push(`# HELP salis_backup_policy_info Configured retention in days.`, `# TYPE salis_backup_policy_info gauge`)
  lines.push(`salis_backup_policy_info{dump_days="${policy.dumpDays}",media_days="${policy.mediaDays}"} 1`)
  return `${lines.join('\n')}\n`
}

/** Atomic replace: node_exporter must never read a half-written file. */
export async function writePrometheusFile(file: string, text: string): Promise<void> {
  await mkdir(dirname(file), { recursive: true })
  const partial = `${file}.partial`
  await writeFile(partial, text, { mode: 0o644 })
  await rename(partial, file)
}

export function sha256OfText(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}
