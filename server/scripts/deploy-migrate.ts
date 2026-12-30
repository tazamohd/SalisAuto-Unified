/** Production migration: back up, migrate as the owner, then prove the
 *  application role is still fenced by row-level security.
 *
 *      cd server && npm run db:migrate:deploy
 *
 *  `scripts/migrate.ts` is the development tool: it falls back to DATABASE_URL
 *  when DATABASE_ADMIN_URL is absent, silently skips every grant and revoke
 *  when both URLs name the same role, and has a `--reset` that drops the
 *  schema. Each of those is reasonable on a laptop and a disaster on the
 *  production database, so this wrapper refuses all three *before it opens a
 *  connection*:
 *
 *    - no DATABASE_ADMIN_URL                → refuse (migrations run as the owner)
 *    - admin user == DATABASE_URL user       → refuse (the app role would own the
 *                                              tables, and the OTP / audit revokes
 *                                              in migrate.ts would never happen)
 *    - any `--reset…` argument               → refuse (there is no reset path here)
 *
 *  Then, in order, stopping at the first failure with a non-zero exit:
 *
 *    1. `pg_try_advisory_lock` on a held admin connection, so two deploys
 *       cannot interleave (drizzle's migrator takes no lock of its own).
 *    2. A pg_dump backup — always, even with nothing pending, and with no skip
 *       flag. Custom format, directory 0700, file 0600 (it holds password
 *       hashes and personal data), validated with `pg_restore --list`. The dump
 *       role (BACKUP_DATABASE_URL, default DATABASE_ADMIN_URL) must be a
 *       superuser or BYPASSRLS; under FORCE RLS nothing else can read every row.
 *    3. `runMigrations()` from migrate.ts, never with reset. On failure the
 *       backup path and the restore command are printed before the error. An
 *       upgrade is one transaction, so a failed one changes nothing; a first
 *       install is one per migration, and running this again resumes it.
 *    4. Verification: the journal table holds every committed migration, every
 *       tenant table is still ENABLE + FORCE row level security, and the
 *       application role is neither superuser nor BYPASSRLS and reads zero rows
 *       across tenants. An empty database (nothing to probe) is a warning, not
 *       a failure: a first deploy has no tenants yet.
 *
 *  The backup stays on this host. Copying it off-host and retaining it is the
 *  operator's job; docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md §7 says
 *  so, and nothing here pretends otherwise.
 */
import { readFileSync } from 'node:fs'
import { chmod, mkdir, stat } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnv } from '../src/env'
import { runMigrations } from './migrate'
import { installUnfinished, journalMigrations, pendingMigrations, recordedMigrations } from './migration-journal'
import {
  REPO_JOURNAL,
  assertCanBypassRls,
  checkForcedRls,
  connect,
  databaseOf,
  pgDump,
  pgRestoreList,
  probeAppRoleIsolation,
  redactUrl,
  scrubUrls,
  userOf,
  type ProbeResult,
} from './backup-restore-drill'

const here = dirname(fileURLToPath(import.meta.url))
export const DEFAULT_BACKUP_DIR = resolve(here, '..', 'var', 'backups')
const LOCK_KEY = 'salis:deploy-migrate'

export interface BackupResult {
  file: string
  bytes: number
}

export interface VerifyResult {
  journalRows: number
  journalEntries: number
  forcedTables: number
  probe: ProbeResult
  warnings: string[]
}

export interface DeployDeps {
  backup?: (ctx: { url: string; dir: string; env: NodeJS.ProcessEnv; log: (s: string) => void }) => Promise<BackupResult>
  migrate?: () => Promise<void>
  verify?: (ctx: { adminUrl: string; appUrl: string; log: (s: string) => void }) => Promise<VerifyResult>
}

export interface DeployResult {
  backupFile: string
  backupBytes: number
  pendingBefore: string[]
  appliedAfter: number
  verify: VerifyResult
}

function journalEntries(path: string = REPO_JOURNAL): { tag: string; when: number }[] {
  return (JSON.parse(readFileSync(path, 'utf8')) as { entries: { tag: string; when: number }[] }).entries
}

function compactStamp(now: Date = new Date()): string {
  return now.toISOString().replace(/[-:.]/g, '')
}

/** The pre-migration backup. Refuses a dump role that cannot bypass RLS before
 *  anything is written. */
export async function takeBackup(ctx: {
  url: string
  dir: string
  env?: NodeJS.ProcessEnv
  log?: (s: string) => void
}): Promise<BackupResult> {
  const log = ctx.log ?? (() => {})
  const sql = connect(ctx.url)
  try {
    await assertCanBypassRls(sql, 'pre-migrate backup')
  } finally {
    await sql.end({ timeout: 5 })
  }
  const created = await mkdir(ctx.dir, { recursive: true, mode: 0o700 })
  if (created) {
    await chmod(ctx.dir, 0o700)
  } else if (((await stat(ctx.dir)).mode & 0o077) !== 0) {
    log(`warning: backup directory ${ctx.dir} is readable by group or others; backups inside are 0600 regardless`)
  }
  const file = join(ctx.dir, `${databaseOf(ctx.url)}-pre-migrate-${compactStamp()}.dump`)
  await pgDump({ url: ctx.url, file, env: ctx.env })
  const bytes = (await stat(file)).size
  if (bytes <= 0) throw new Error(`backup ${file} is empty`)
  await pgRestoreList(file, ctx.env)
  return { file, bytes }
}

/** Post-migration verification. Throws on any failure; returns warnings for
 *  things worth saying but not worth failing a deploy over. */
export async function verifyDeployment(ctx: {
  adminUrl: string
  appUrl: string
  log?: (s: string) => void
  journalPath?: string
}): Promise<VerifyResult> {
  const log = ctx.log ?? (() => {})
  const admin = connect(ctx.adminUrl)
  try {
    const expected = journalEntries(ctx.journalPath).length
    const [row] = await admin<{ n: string }[]>`select count(*)::bigint as n from drizzle.__drizzle_migrations`
    const journalRows = Number(row?.n ?? 0)
    const failures: string[] = []
    if (journalRows !== expected) {
      failures.push(`drizzle.__drizzle_migrations has ${journalRows} rows; the committed journal has ${expected}`)
    }
    const forced = await checkForcedRls(admin)
    if (!forced.ok) failures.push(`tenant tables without FORCE ROW LEVEL SECURITY: ${forced.notForced.join(', ')}`)
    const probe = await probeAppRoleIsolation({ appUrl: ctx.appUrl, adminSql: admin, requireObservation: false })
    if (!probe.rlsEnforced) failures.push(`isolation probe: ${probe.reason ?? 'failed'}`)
    if (failures.length > 0) throw new Error(`post-migration verification failed: ${failures.join('; ')}`)
    const warnings: string[] = []
    if (!probe.observed) {
      warnings.push('isolation probe found no tenant rows: enforcement is unobserved (expected on a first deploy)')
      log(`warning: ${warnings[0]}`)
    }
    return { journalRows, journalEntries: expected, forcedTables: forced.required, probe, warnings }
  } finally {
    await admin.end({ timeout: 5 })
  }
}

export async function deployMigrate(
  opts: {
    argv?: string[]
    env?: NodeJS.ProcessEnv
    backupDir?: string
    log?: (s: string) => void
    deps?: DeployDeps
  } = {},
): Promise<DeployResult> {
  const argv = opts.argv ?? []
  const env = opts.env ?? process.env
  const log = opts.log ?? ((s: string) => process.stdout.write(`${s}\n`))
  const deps = opts.deps ?? {}

  /* ── refusals, all before any connection ─────────────────────────────── */
  for (const arg of argv) {
    if (arg === '--reset' || arg.startsWith('--reset')) {
      throw new Error('deploy-migrate never resets; use migrate.ts --reset only on a disposable database')
    }
    throw new Error(`deploy-migrate: unknown argument ${arg}`)
  }
  const config = loadEnv(env)
  const adminUrl = config.DATABASE_ADMIN_URL?.trim()
  if (!adminUrl) {
    throw new Error(
      'deploy-migrate refuses to run without DATABASE_ADMIN_URL (migrations must run as the owner, never the application role)',
    )
  }
  const appUrl = config.DATABASE_URL
  if (userOf(adminUrl) === userOf(appUrl)) {
    throw new Error(
      `deploy-migrate refuses: DATABASE_ADMIN_URL and DATABASE_URL are the same role "${userOf(appUrl)}". ` +
        'The application role would own the schema, RLS FORCE would be its only fence, and the grant/revoke ' +
        'step in migrate.ts would be skipped entirely.',
    )
  }
  /* runMigrations() reads process.env itself; an env override without a
   * matching migrate would back up one database and migrate another. */
  if (env !== process.env && !deps.migrate) {
    throw new Error('deploy-migrate: an env override requires deps.migrate (runMigrations reads process.env)')
  }

  const lock = connect(adminUrl)
  let locked = false
  try {
    const [got] = await lock<{ ok: boolean }[]>`select pg_try_advisory_lock(hashtext(${LOCK_KEY})) as ok`
    if (!got?.ok) throw new Error('another deploy-migrate is running (advisory lock held)')
    locked = true

    /* ── pending ───────────────────────────────────────────────────────── */
    /* Read through the journal's hashes, as runMigrations() will reconcile
     * them before drizzle compares timestamps (scripts/migration-journal.ts). */
    const pendingBefore = pendingMigrations(journalMigrations(), await recordedMigrations(lock)).map((e) => e.tag)
    const installing = await installUnfinished(lock)
    log(`database    ${redactUrl(adminUrl)}`)
    log(`pending     ${pendingBefore.length === 0 ? 'none' : pendingBefore.join(', ')}`)

    /* ── backup (always) ───────────────────────────────────────────────── */
    const backupUrl = env.BACKUP_DATABASE_URL?.trim() || adminUrl
    const backupDir = opts.backupDir ?? (env.DEPLOY_BACKUP_DIR?.trim() || DEFAULT_BACKUP_DIR)
    const backup = await (deps.backup ?? takeBackup)({ url: backupUrl, dir: backupDir, env, log })
    log(`backup      ${backup.file} (${backup.bytes} bytes, mode 0600)`)

    /* ── migrate ───────────────────────────────────────────────────────── */
    try {
      await (deps.migrate ?? (() => runMigrations()))()
    } catch (error) {
      log(`migration FAILED. The pre-migration backup is ${backup.file}`)
      log(
        'restore (application stopped): pg_restore --clean --if-exists --single-transaction --exit-on-error ' +
          `-d <database> ${backup.file}  (docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md §8)`,
      )
      /* An install into an empty database commits one migration at a time
       * (scripts/migration-journal.ts), and its backup holds nothing to put
       * back, so the restore above would undo nothing. */
      if (installing) {
        log(
          'this database was never fully installed: there is nothing to restore. The migrations that ' +
            'finished are recorded; fix the cause and run this again to carry on from there',
        )
      }
      throw error
    }

    /* ── verify ────────────────────────────────────────────────────────── */
    const verify = await (deps.verify ?? verifyDeployment)({ adminUrl, appUrl, log })
    log(
      `verified    ${verify.journalRows} migrations recorded, ${verify.forcedTables} tenant tables forced, ` +
        `app role ${verify.probe.appRole} saw ${verify.probe.foreignRowsVisible} cross-tenant rows`,
    )
    return {
      backupFile: backup.file,
      backupBytes: backup.bytes,
      pendingBefore,
      appliedAfter: verify.journalRows,
      verify,
    }
  } finally {
    if (locked) await lock`select pg_advisory_unlock(hashtext(${LOCK_KEY}))`.catch(() => {})
    await lock.end({ timeout: 5 })
  }
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
if (invokedDirectly) {
  deployMigrate({ argv: process.argv.slice(2) })
    .then(() => {
      process.stdout.write('deploy-migrate: done\n')
    })
    .catch((error: unknown) => {
      process.stderr.write(`deploy-migrate: ${scrubUrls((error as Error).stack ?? String(error))}\n`)
      process.exitCode = 1
    })
}
