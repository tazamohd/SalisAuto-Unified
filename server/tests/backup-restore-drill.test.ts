/** The backup and restore drill (scripts/backup-restore-drill.ts, RB-12).
 *
 *  A drill that always passes is worse than none, so most of this file is the
 *  negative half: the scratch copy is tampered with through the test-only
 *  `afterRestore` seam, once per check, and each check must be the one that
 *  fails. Tampering happens only inside the drill's own scratch database —
 *  never on the shared cluster roles, which parallel suites also use.
 *
 *  The policy case is the one that matters most. Replacing the tenant policy
 *  on `customers` with `USING (true)` keeps every catalog flag the same — RLS
 *  enabled, FORCE on, same policy count — so the catalog check stays green and
 *  only the application-role probe can notice. It must.
 */
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  compareCounts,
  parsePgMajor,
  redactUrl,
  resolvePgBinary,
  runDrill,
  scratchDatabaseName,
  serverMajor,
  toolVersion,
  type DrillOptions,
} from '../scripts/backup-restore-drill'
import { resetDatabase } from './harness'
import type { Env } from '../src/env'

const TIMEOUT = 120_000

let env: Env
let outDir: string
let workDir: string

beforeAll(async () => {
  env = await resetDatabase()
  outDir = await mkdtemp(join(tmpdir(), 'salis-drill-test-out-'))
  workDir = await mkdtemp(join(tmpdir(), 'salis-drill-test-work-'))
  // Last, so afterAll still has both directories to remove when it throws.
  await assertClientMatchesServer(env.DATABASE_ADMIN_URL as string)
})

afterAll(async () => {
  await rm(outDir, { recursive: true, force: true })
  await rm(workDir, { recursive: true, force: true })
})

/** The client major must equal the server major before anything below runs.
 *
 *  `resolvePgBinary` falls back to PATH when PG_BIN is unset, which is right
 *  for a workstation and wrong for an unattended runner: the drill refuses a
 *  cross-version restore (correctly — that is one of the properties it
 *  exists to protect), so with a skewed client every expectation in this file
 *  is made against that refusal instead of against a real drill. That is not
 *  hypothetical. When `ubuntu-latest` rolled to Ubuntu 26.04 its PATH client
 *  became PostgreSQL 18 while the service container stayed 16, and the seven
 *  cases below failed with messages that all read as drill bugs
 *  ("expected 'pg_dump 18 is newer than the restore target 16 …' to match
 *  /public\.customers/") rather than as a build-environment problem.
 *
 *  So the skew is named here, once, before the first drill: which binary was
 *  picked, which major each side is, and the PG_BIN that fixes it. The drill
 *  itself is left alone — it must keep refusing. */
async function assertClientMatchesServer(adminConnectionUrl: string): Promise<void> {
  const sql = postgres(adminConnectionUrl, { max: 1, onnotice: () => {} })
  let server: number
  try {
    server = await serverMajor(sql)
  } finally {
    await sql.end({ timeout: 5 })
  }
  for (const name of ['pg_dump', 'pg_restore'] as const) {
    const bin = resolvePgBinary(name)
    const client = parsePgMajor(await toolVersion(bin))
    if (client !== server) {
      throw new Error(
        `${name} is PostgreSQL ${client} but the test server is ${server} (resolved to "${bin}"). ` +
          'The drill refuses a cross-version restore, so this suite would assert against that refusal ' +
          `instead of a real drill. Point PG_BIN at a ${server} client, e.g. ` +
          `PG_BIN=/usr/lib/postgresql/${server}/bin.`,
      )
    }
  }
}

function adminUrl(): string {
  return env.DATABASE_ADMIN_URL as string
}

async function databaseExists(name: string): Promise<boolean> {
  const url = new URL(adminUrl())
  url.pathname = '/postgres'
  const sql = postgres(url.toString(), { max: 1, onnotice: () => {} })
  try {
    const rows = await sql`select 1 from pg_database where datname = ${name}`
    return rows.length > 0
  } finally {
    await sql.end({ timeout: 5 })
  }
}

/** Databases on the cluster whose name marks them as this source's scratch. */
async function scratchDatabases(): Promise<string[]> {
  const url = new URL(adminUrl())
  const source = url.pathname.replace(/^\//, '')
  url.pathname = '/postgres'
  const sql = postgres(url.toString(), { max: 1, onnotice: () => {} })
  try {
    const rows = await sql<{ datname: string }[]>`
      select datname from pg_database where datname like ${`${source}_drill_%`}`
    return rows.map((r) => r.datname)
  } finally {
    await sql.end({ timeout: 5 })
  }
}

let counter = 0
function drill(extra: Partial<DrillOptions> = {}) {
  counter += 1
  return runDrill({
    sourceUrl: adminUrl(),
    appUrl: env.DATABASE_URL,
    outFile: join(outDir, `drill-${counter}.json`),
    workDir,
    ...extra,
  })
}

/** An afterRestore that runs SQL as the admin on the scratch database. */
function tamper(statement: string): DrillOptions['afterRestore'] {
  return async (restoredAdminUrl) => {
    const sql = postgres(restoredAdminUrl, { max: 1, onnotice: () => {} })
    try {
      await sql.unsafe(statement)
    } finally {
      await sql.end({ timeout: 5 })
    }
  }
}

describe('drill helpers', () => {
  it('parses the major version out of pg_dump --version', () => {
    expect(parsePgMajor('pg_dump (PostgreSQL) 16.13 (Ubuntu 16.13-0ubuntu0.24.04.1)')).toBe(16)
    expect(parsePgMajor('pg_restore (PostgreSQL) 17.2')).toBe(17)
    expect(() => parsePgMajor('nothing here')).toThrow()
  })

  it('resolves binaries through PG_BIN, and never falls back silently when it is wrong', () => {
    expect(() => resolvePgBinary('pg_dump', { PG_BIN: '/nonexistent' })).toThrow(/PG_BIN=\/nonexistent/)
    expect(resolvePgBinary('pg_dump', {})).toBe('pg_dump')
    expect(resolvePgBinary('pg_restore', { PG_BIN: '  ' })).toBe('pg_restore')
  })

  it('redacts the password out of a URL', () => {
    const redacted = redactUrl('postgresql://owner:s3cret%21@db.example:6543/salis?sslmode=require')
    expect(redacted).toBe('owner@db.example:6543/salis')
    expect(redacted).not.toContain('s3cret')
  })

  it('names the scratch database safely and never after the source', () => {
    const long = 'Salis-Prod.DB'.repeat(10)
    const name = scratchDatabaseName(long, new Date('2026-09-25T10:11:12Z'), 4242)
    expect(name.length).toBeLessThanOrEqual(63)
    expect(name).toMatch(/^[a-z0-9_]+$/)
    expect(name).not.toBe(long)
    expect(name.endsWith('_drill_20260925101112_4242')).toBe(true)
    const short = scratchDatabaseName('salis', new Date('2026-09-25T10:11:12Z'), 1)
    expect(short).toBe('salis_drill_20260925101112_1')
  })

  it('counts a table present on only one side as a mismatch', () => {
    const result = compareCounts(
      new Map([
        ['public.a', 1],
        ['public.b', 2],
      ]),
      new Map([
        ['public.a', 1],
        ['public.c', 0],
      ]),
    )
    expect(result.match).toBe(false)
    expect(result.mismatches.map((m) => m.table).sort()).toEqual(['public.b', 'public.c'])
    expect(result.mismatches.find((m) => m.table === 'public.b')).toMatchObject({ source: 2, restored: null })
  })
})

describe('the drill against a migrated, seeded database', () => {
  it(
    'passes, writes a redacted record, and cleans up after itself',
    async () => {
      const outFile = join(outDir, 'happy.json')
      const before = Date.now()
      const record = await drill({ outFile })
      expect(record.failures).toEqual([])
      expect(record.passed).toBe(true)
      expect(record.rowCountsMatch).toBe(true)
      expect(record.rlsForced).toBe(true)
      expect(record.rlsEnforced).toBe(true)
      expect(record.journalIntact).toBe(true)
      expect(record.evidence.consistentSnapshot).toBe(true)
      expect(record.evidence.dumpBytes).toBeGreaterThan(0)
      expect(record.evidence.probe?.observed).toBe(true)
      expect(record.evidence.probe?.foreignRowsVisible).toBe(0)
      expect(record.evidence.probe?.syntheticRowsVisible).toBe(0)
      expect(record.evidence.probe?.superuser).toBe(false)
      expect(record.evidence.probe?.bypassRls).toBe(false)
      expect(record.evidence.journal?.matchesRepo).toBe(true)

      const customers = record.tables.find((t) => t.table === 'public.customers')
      expect(customers?.source).toBeGreaterThan(0)
      expect(customers?.match).toBe(true)
      expect(record.tables.some((t) => t.table === 'drizzle.__drizzle_migrations')).toBe(true)
      expect(record.tableCount).toBe(record.tables.length)

      const text = await readFile(outFile, 'utf8')
      const parsed = JSON.parse(text)
      expect(parsed.passed).toBe(true)
      expect(Date.parse(parsed.ranAt)).toBeGreaterThanOrEqual(before - 1000)
      expect(Date.now() - Date.parse(parsed.ranAt)).toBeLessThan(60_000)
      expect(text.endsWith('\n')).toBe(true)
      expect(text).not.toContain(':salis@')
      expect(text).not.toContain(':salis_app@')
      expect(text).not.toContain('postgresql://')

      expect(record.target).toBeTruthy()
      const scratch = (record.target as string).split('/').pop() as string
      expect(await databaseExists(scratch)).toBe(false)
      expect(await scratchDatabases()).toEqual([])
      // The dump lived under workDir/salis-drill-*; nothing may remain.
      const { readdir } = await import('node:fs/promises')
      expect(await readdir(workDir)).toEqual([])
    },
    TIMEOUT,
  )

  it(
    'fails rowCountsMatch when the restored copy lost a row',
    async () => {
      const record = await drill({
        /* Replica mode skips the foreign-key triggers, so the row can go
         * without first unpicking its vehicles and job cards; the scratch
         * copy is thrown away afterwards anyway. */
        afterRestore: tamper(`
          set session_replication_role = replica;
          delete from customers where id = (select id from customers limit 1);`),
      })
      expect(record.passed).toBe(false)
      expect(record.rowCountsMatch).toBe(false)
      expect(record.failures.join('\n')).toMatch(/public\.customers/)
      expect(record.rlsForced).toBe(true)
      expect(record.journalIntact).toBe(true)
      expect(await scratchDatabases()).toEqual([])
    },
    TIMEOUT,
  )

  it(
    'fails rlsForced when a tenant table lost FORCE ROW LEVEL SECURITY',
    async () => {
      const record = await drill({ afterRestore: tamper('alter table invoices no force row level security') })
      expect(record.passed).toBe(false)
      expect(record.rlsForced).toBe(false)
      expect(record.evidence.rls?.notForced.join('\n')).toMatch(/public\.invoices/)
      expect(record.rowCountsMatch).toBe(true)
      expect(await scratchDatabases()).toEqual([])
    },
    TIMEOUT,
  )

  it(
    'fails rlsEnforced — and only that — when a policy leaks while the catalog looks identical',
    async () => {
      const record = await drill({
        afterRestore: tamper(`
          drop policy p_tenant on customers;
          create policy p_tenant on customers as permissive for all using (true) with check (true);`),
      })
      expect(record.passed).toBe(false)
      // Same flags, same policy count: the catalog check cannot see this.
      expect(record.rlsForced).toBe(true)
      expect(record.rlsEnforced).toBe(false)
      expect(record.evidence.probe?.foreignRowsVisible).toBeGreaterThan(0)
      expect(record.rowCountsMatch).toBe(true)
      expect(await scratchDatabases()).toEqual([])
    },
    TIMEOUT,
  )

  it(
    'also fails rlsForced when an extra policy appears (policy counts are compared)',
    async () => {
      const record = await drill({
        afterRestore: tamper('create policy drill_leak on customers as permissive for select using (true)'),
      })
      expect(record.passed).toBe(false)
      expect(record.rlsForced).toBe(false)
      expect(record.evidence.rls?.policyMismatches.join('\n')).toMatch(/public\.customers/)
      expect(record.rlsEnforced).toBe(false)
    },
    TIMEOUT,
  )

  it(
    'fails journalIntact when the migration journal lost an entry',
    async () => {
      const record = await drill({
        afterRestore: tamper(
          'delete from drizzle.__drizzle_migrations where id = (select max(id) from drizzle.__drizzle_migrations)',
        ),
      })
      expect(record.passed).toBe(false)
      expect(record.journalIntact).toBe(false)
      expect(record.evidence.journal?.restoredEntries).toBe((record.evidence.journal?.sourceEntries ?? 0) - 1)
      expect(await scratchDatabases()).toEqual([])
    },
    TIMEOUT,
  )

  it(
    'refuses a dump role that cannot bypass RLS, before creating anything',
    async () => {
      const outFile = join(outDir, 'refused.json')
      const record = await drill({ sourceUrl: env.DATABASE_URL, outFile })
      expect(record.passed).toBe(false)
      expect(record.failures.join('\n')).toMatch(/BYPASSRLS/)
      expect(record.target).toBeNull()
      expect(await scratchDatabases()).toEqual([])
      // The failure is still recorded, so RB-12 reads FAIL rather than nothing.
      expect(existsSync(outFile)).toBe(true)
      const parsed = JSON.parse(await readFile(outFile, 'utf8'))
      expect(parsed.passed).toBe(false)
      expect(JSON.stringify(parsed)).not.toContain(':salis_app@')
    },
    TIMEOUT,
  )
})
