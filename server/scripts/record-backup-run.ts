/** Ops tooling: records one backup or restore drill in `backup_runs`.
 *
 *  Nothing in this application takes a backup — `docs/BACKUP_RESTORE.md` says
 *  the automation is platform-side — so the Backup and Data Backup screens can
 *  only ever show what the operators' own tooling reports. This is how it
 *  reports: the backup job (or the person running the restore drill of
 *  BACKUP_RESTORE.md §4, whose step 9 is "record the date, the operator, the
 *  dump identifier, the elapsed time and the outcome") calls this once per run.
 *
 *      npm run ops:record-backup -- --kind backup --outcome succeeded \
 *        --started 2026-09-26T01:00:00Z --completed 2026-09-26T01:18:00Z \
 *        --dump s3://bucket/salis-2026-09-26.dump --size 4521000000 --operator "cron@db-1"
 *
 *      npm run ops:record-backup -- --kind restore_drill --outcome succeeded \
 *        --started … --completed … --dump salis-2026-09-26.dump --operator "A. Ops" \
 *        --notes "restored to staging; GET /ready ok; rbac-lab ok"
 *
 *  It writes with the platform scope, which `backup_runs`' RLS requires for any
 *  write — that is why this lives in `scripts/` and not in `src/`: no request
 *  path may set that scope by hand (`tests/isolation.test.ts` fences `src/`).
 *  Uses `DATABASE_ADMIN_URL` when set, as the migration and seed scripts do.
 */
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { backupRunRecord, type BackupRunRecord } from '@salis/contract'
import { createDb, type Database } from '../src/db/client'
import { backupRuns } from '../src/db/schema'
import { loadDotEnvFile, loadEnv } from '../src/env'

/** Validates and inserts one run; returns its id. */
export async function recordBackupRun(db: Database, input: BackupRunRecord): Promise<string> {
  const run = backupRunRecord.parse(input)
  if (Date.parse(run.completedAt) < Date.parse(run.startedAt)) {
    throw new Error('completedAt is before startedAt')
  }
  const id = ulid()
  await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    await tx.insert(backupRuns).values({
      id,
      kind: run.kind,
      outcome: run.outcome,
      startedAt: new Date(run.startedAt),
      completedAt: new Date(run.completedAt),
      dumpIdentifier: run.dumpIdentifier,
      sizeBytes: run.sizeBytes ?? null,
      operator: run.operator,
      notes: run.notes ?? null,
    })
  })
  return id
}

function argsOf(argv: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i]!
    if (!flag.startsWith('--')) continue
    out[flag.slice(2)] = argv[i + 1] ?? ''
    i++
  }
  return out
}

async function main(): Promise<void> {
  loadDotEnvFile()
  const env = loadEnv()
  const a = argsOf(process.argv.slice(2))
  const input = {
    kind: a.kind,
    outcome: a.outcome,
    startedAt: a.started,
    completedAt: a.completed,
    dumpIdentifier: a.dump,
    sizeBytes: a.size ? Number(a.size) : undefined,
    operator: a.operator,
    notes: a.notes || undefined,
  } as BackupRunRecord
  const handle = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)
  try {
    const id = await recordBackupRun(handle.db, input)
    process.stdout.write(`recorded ${input.kind} ${input.outcome} as ${id}\n`)
  } finally {
    await handle.close()
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main().catch((error: unknown) => {
    process.stderr.write(`record-backup-run: ${error instanceof Error ? error.message : String(error)}\n`)
    process.exit(1)
  })
}
