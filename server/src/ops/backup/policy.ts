/** How long a backup is kept, and when its absence is worth waking someone.
 *
 *  Two published documents state the schedule and disagree on one number, so
 *  this module does not invent a third:
 *
 *    - `docs/system/operations/backup-recovery.md` §3.2 — production full
 *      `pg_dump` daily, retained **90 days**; WAL archiving continuous,
 *      retained 30 days.
 *    - `docs/system/business-continuity.md` §4 — full database dump daily,
 *      retained **30 days**; WAL/PITR 7 days; a separate 7-year ZATCA invoice
 *      archive.
 *
 *  `docs/BACKUP_RESTORE.md` §5 already records that contradiction as an open
 *  business decision. Until an owner resolves it, the safe reading is the
 *  longer of the two stated periods (90 days) and a hard floor at the shorter
 *  one (30 days): a configured value below the floor is raised to it and a
 *  warning is recorded, so a mistyped `BACKUP_RETENTION_DAYS=3` cannot quietly
 *  discard the only copy of last month. Retention is a *minimum*, not a
 *  target — pruning is the only destructive thing this subsystem does, and it
 *  is the one place where guessing would be unrecoverable.
 *
 *  The 7-year ZATCA archive is deliberately **not** implemented here. It is an
 *  archive of issued documents, not an operational restore point, and treating
 *  a 90-day dump rotation as if it satisfied it would be a false claim. The
 *  open question is written down in
 *  `docs/29_OPERATIONS_DEVOPS/BACKUP_SCHEDULE.md` §7.
 *
 *  Nothing in this file reads the clock or the disk: every function takes the
 *  time and the object list from its caller, so the rules are testable without
 *  a backup ever running.
 */

/** Values the two published documents agree on, and the floor they impose. */
export const RETENTION_BASELINE = {
  /** Daily full dump, the longer stated period. */
  fullDumpDays: 90,
  /** The shorter stated period. Never prune inside it. */
  fullDumpFloorDays: 30,
  /** Media and documents have no stated period of their own. They follow the
   *  dump they were taken with, because a restored database whose photos are
   *  gone is not a restored workshop. */
  mediaDays: 90,
  mediaFloorDays: 30,
  /** WAL/PITR retention as stated (30 days in one document, 7 in the other).
   *  Recorded, not enforced: this subsystem does not manage WAL. */
  walDays: 30,
  /** `docs/system/business-continuity.md` §4.1. Informational only. */
  statutoryArchiveYears: 7,
  /** `docs/DISASTER_RECOVERY.md` §1: RPO 1 hour, RTO 4 hours. */
  committedRpoMs: 60 * 60 * 1000,
  committedRtoMs: 4 * 60 * 60 * 1000,
  /** A daily dump can never honour a one-hour RPO. The gap is reported, not
   *  hidden — see `rpoAssessment`. */
  scheduleHours: 24,
  /** How long after the expected slot a missing run becomes "late". */
  graceHours: 2,
} as const

export type BackupObjectClass = 'database-dump' | 'media-archive' | 'manifest' | 'other'

/** The minimum an object needs for retention maths. `lastModified` is an ISO
 *  string in the store's listing; a `Date` is accepted for tests. */
export interface RetainedObject {
  key: string
  lastModified: string | Date
}

export interface BackupPolicy {
  /** Days a database dump is kept. At least `RETENTION_BASELINE.fullDumpFloorDays`. */
  dumpDays: number
  /** Days a media/documents archive is kept. At least the media floor. */
  mediaDays: number
  /** Hours between scheduled runs. 24 unless an operator shortened it. */
  intervalHours: number
  /** Hours of tolerance after the slot before a missing run is late. */
  graceHours: number
  /** Raises of a configured value that was below its floor, and other
   *  non-fatal config problems. Empty when the configuration is sane. */
  warnings: string[]
}

export const BUILTIN_POLICY: BackupPolicy = {
  dumpDays: RETENTION_BASELINE.fullDumpDays,
  mediaDays: RETENTION_BASELINE.mediaDays,
  intervalHours: RETENTION_BASELINE.scheduleHours,
  graceHours: RETENTION_BASELINE.graceHours,
  warnings: [],
}

/** A positive integer out of an environment value, or the fallback. `0` is
 *  not a valid retention or interval: it would mean "prune everything" or
 *  "run continuously", neither of which is a schedule. */
export function positiveInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === '') return fallback
  const value = Number(raw.trim())
  if (!Number.isInteger(value) || value <= 0) return fallback
  return value
}

/** The configured policy, with floors applied and every raise recorded. */
export function backupPolicyFrom(env: NodeJS.ProcessEnv): BackupPolicy {
  const warnings: string[] = []
  const configuredDump = positiveInt(env.BACKUP_RETENTION_DAYS, RETENTION_BASELINE.fullDumpDays)
  const configuredMedia = positiveInt(env.BACKUP_MEDIA_RETENTION_DAYS, RETENTION_BASELINE.mediaDays)
  const dumpDays = Math.max(configuredDump, RETENTION_BASELINE.fullDumpFloorDays)
  const mediaDays = Math.max(configuredMedia, RETENTION_BASELINE.mediaFloorDays)
  if (dumpDays !== configuredDump) {
    warnings.push(
      `BACKUP_RETENTION_DAYS=${configuredDump} is below the ${RETENTION_BASELINE.fullDumpFloorDays}-day floor both backup documents state; using ${dumpDays}. ` +
        'Change the published policy first if a shorter window is intended.',
    )
  }
  if (mediaDays !== configuredMedia) {
    warnings.push(
      `BACKUP_MEDIA_RETENTION_DAYS=${configuredMedia} is below the ${RETENTION_BASELINE.mediaFloorDays}-day floor; using ${mediaDays}.`,
    )
  }
  const intervalHours = positiveInt(env.BACKUP_INTERVAL_HOURS, RETENTION_BASELINE.scheduleHours)
  const graceHours = positiveInt(env.BACKUP_GRACE_HOURS, RETENTION_BASELINE.graceHours)
  if (intervalHours > 24) {
    warnings.push(
      `BACKUP_INTERVAL_HOURS=${intervalHours} exceeds the daily schedule both documents state; the achieved RPO is ${intervalHours} hours.`,
    )
  }
  return { dumpDays, mediaDays, intervalHours, graceHours, warnings }
}

/** Which retention bucket an object belongs to, read from the key layout in
 *  `offhost.ts` (`<prefix>db/<database>/…`, `<prefix>media/…`,
 *  `<prefix>manifest/…`). Anything else is left alone for ever: an object this
 *  subsystem did not write is not its to delete. */
export function classifyKey(key: string): BackupObjectClass {
  const parts = key.split('/').filter((part) => part.length > 0)
  const marker = parts.findIndex((part) => part === 'db' || part === 'media' || part === 'manifest')
  if (marker === -1) return 'other'
  const kind = parts[marker]
  if (kind === 'db') return 'database-dump'
  if (kind === 'media') return 'media-archive'
  return 'manifest'
}

function timeOf(object: RetainedObject): number {
  /* The key is the authority: our layout embeds the UTC stamp of the run that
   * wrote the object, so retention does not depend on a bucket's `LastModified`
   * (which resets if an object is ever re-uploaded or copied). `lastModified`
   * is the fallback for an object written before this layout, or by an
   * operator by hand. */
  const stamped = /(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z/.exec(object.key)
  if (stamped) {
    const [, year, month, day, hour, minute, second] = stamped
    return Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second))
  }
  const value = object.lastModified instanceof Date ? object.lastModified.getTime() : Date.parse(object.lastModified)
  return Number.isFinite(value) ? value : Number.NaN
}

/**
 * What to delete, and what must survive regardless.
 *
 *  Three rules, in order:
 *   1. An object of a class this subsystem does not own is kept.
 *   2. The newest **database dump** is kept even when it is older than the
 *      retention window, so "the schedule stopped a year ago" does not become
 *      "there is no backup". Media archives and manifests get no such
 *      protection: they are only useful beside a dump, so keeping an ancient
 *      media archive whose dumps have all been pruned protects nothing.
 *   3. Everything else older than its class's window is pruned.
 *
 *  Age is read from the UTC stamp in the key (`…/20261025T120000Z.dump.enc`),
 *  which is what the object *is*; the store's last-modified time is only a
 *  fallback. A bucket that rewrites metadata, or an operator who copies an
 *  object, must not be able to make a 2019 backup look current.
 *
 *  An unreadable `lastModified` keeps the object: deleting on a parse failure
 *  would turn a listing bug into data loss.
 */
export function prunePlan(
  objects: readonly RetainedObject[],
  now: Date,
  policy: BackupPolicy,
): { prune: RetainedObject[]; keep: RetainedObject[]; unknown: RetainedObject[] } {
  const windows: Record<BackupObjectClass, number> = {
    'database-dump': policy.dumpDays,
    'media-archive': policy.mediaDays,
    manifest: policy.dumpDays,
    other: Number.POSITIVE_INFINITY,
  }
  const newestDump = new Map<string, string>()
  for (const object of objects) {
    if (classifyKey(object.key) !== 'database-dump') continue
    const current = newestDump.get('dump')
    const at = timeOf(object)
    if (current === undefined) {
      newestDump.set('dump', object.key)
      continue
    }
    const currentAt = timeOf(objects.find((candidate) => candidate.key === current) as RetainedObject)
    if (Number.isFinite(at) && (!Number.isFinite(currentAt) || at > currentAt)) newestDump.set('dump', object.key)
  }

  const prune: RetainedObject[] = []
  const keep: RetainedObject[] = []
  const unknown: RetainedObject[] = []
  for (const object of objects) {
    const kind = classifyKey(object.key)
    const at = timeOf(object)
    if (!Number.isFinite(at)) {
      unknown.push(object)
      keep.push(object)
      continue
    }
    if (kind === 'other' || (kind === 'database-dump' && newestDump.get('dump') === object.key)) {
      keep.push(object)
      continue
    }
    const cutoff = now.getTime() - windows[kind] * 24 * 60 * 60 * 1000
    if (at < cutoff) prune.push(object)
    else keep.push(object)
  }
  return { prune, keep, unknown }
}

export type FreshnessState = 'ok' | 'late' | 'failed' | 'missing'

export interface Freshness {
  state: FreshnessState
  ageMs: number | null
  limitMs: number
  /** One sentence an operator can act on, or the reason there is nothing to
   *  act on. */
  detail: string
}

/**
 * Whether the last run is recent enough to believe the business is covered.
 *
 *  `failed` outranks `late`: a run that finished and failed is known-broken
 *  now, while a late run might still be in progress. Both are non-zero exits
 *  from `npm run ops:backup -- check`, so the difference is for the operator,
 *  not for the alert.
 */
export function evaluateFreshness(
  last: { lastSuccessAt: string | null; lastFinishedAt: string | null; lastOutcome: 'success' | 'failure' | null },
  now: Date,
  policy: BackupPolicy,
): Freshness {
  const limitMs = (policy.intervalHours + policy.graceHours) * 60 * 60 * 1000
  const finished = last.lastFinishedAt ? Date.parse(last.lastFinishedAt) : Number.NaN
  const success = last.lastSuccessAt ? Date.parse(last.lastSuccessAt) : Number.NaN
  if (last.lastOutcome === 'failure' && Number.isFinite(finished) && (!Number.isFinite(success) || finished >= success)) {
    return {
      state: 'failed',
      ageMs: Number.isFinite(success) ? Math.max(0, now.getTime() - success) : null,
      limitMs,
      detail: `The last backup run finished at ${last.lastFinishedAt} and failed.`,
    }
  }
  if (!Number.isFinite(success)) {
    return {
      state: 'missing',
      ageMs: null,
      limitMs,
      detail: 'No successful backup is recorded on this host. Run `npm run ops:backup -- run`.',
    }
  }
  const ageMs = now.getTime() - success
  if (ageMs < 0) {
    return {
      state: 'late',
      ageMs,
      limitMs,
      detail: `The recorded success (${last.lastSuccessAt}) is in the future; the host clock or the status file is wrong.`,
    }
  }
  if (ageMs > limitMs) {
    return {
      state: 'late',
      ageMs,
      limitMs,
      detail: `The last successful backup is ${Math.round(ageMs / 3_600_000)} hours old; the schedule allows ${policy.intervalHours} + ${policy.graceHours} hours.`,
    }
  }
  return {
    state: 'ok',
    ageMs,
    limitMs,
    detail: `Last successful backup ${Math.round(ageMs / 60_000)} minutes ago.`,
  }
}

/**
 * The honest comparison between what this schedule achieves and what
 * `docs/DISASTER_RECOVERY.md` §1 commits to.
 *
 *  A daily `pg_dump` gives a recovery point up to 24 hours old, six times
 *  worse than the one-hour commitment. Continuous WAL archiving is what closes
 *  that gap, it is configured on the PostgreSQL server by the operator, and
 *  this tooling only *observes* whether it is running (`observedWalArchiving`
 *  in the run record). Until it is, the achieved RPO is the dump interval and
 *  saying otherwise would be a claim the repository cannot support.
 */
export function rpoAssessment(policy: BackupPolicy): { achievedRpoMs: number; committedRpoMs: number; meetsCommitment: boolean; detail: string } {
  const achievedRpoMs = policy.intervalHours * 60 * 60 * 1000
  const meetsCommitment = achievedRpoMs <= RETENTION_BASELINE.committedRpoMs
  return {
    achievedRpoMs,
    committedRpoMs: RETENTION_BASELINE.committedRpoMs,
    meetsCommitment,
    detail: meetsCommitment
      ? `A ${policy.intervalHours}-hour schedule meets the one-hour RPO without WAL archiving.`
      : `A ${policy.intervalHours}-hour dump schedule gives an RPO of up to ${policy.intervalHours} hours, which does not meet the one-hour commitment in docs/DISASTER_RECOVERY.md §1. Continuous WAL archiving (operator-configured) is what closes that gap; until it is running, the achieved RPO is the dump interval.`,
  }
}
