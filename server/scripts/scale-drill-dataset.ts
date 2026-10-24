/** Grows a drill database to a production-like size (RC3, Batch 12 S14-T4).
 *
 *      cd server && DRILL_SCALE_URL=postgresql://<superuser>@host/salis_drill_scale \
 *        npx tsx scripts/scale-drill-dataset.ts [--factor 1] [--dry-run]
 *
 *  The restore drill (`backup-restore-drill.ts`) proves a backup restores. On
 *  the seed database it does so in seconds, which says nothing about how long
 *  a restore takes when it matters. This fills a *dedicated* drill database
 *  with synthetic volume so the drill's timings become RTO evidence.
 *
 *  How: every high-volume table is multiplied from the rows already in it —
 *  the seed's own synthetic fixtures — by `INSERT … SELECT … CROSS JOIN
 *  generate_series`. Each copy gets a fresh primary key; every column in a
 *  non-primary unique index gets a per-row suffix (text), a fresh UUID, the
 *  next free integer, or NULL (a unique foreign key, or anything else whose
 *  index is partial); other foreign keys keep pointing at the original parent
 *  rows, which exist. No new personal-looking data is
 *  invented: copies of synthetic seed rows stay synthetic.
 *
 *  Triggers are bypassed (`session_replication_role = replica`) because
 *  several tables are append-only or post-on-insert by design, and copying
 *  posted journal lines must not post again. That is why this needs a
 *  superuser, and why it refuses any database whose name does not end in
 *  `_drill_scale`: the bypass is only acceptable on a database that exists to
 *  be dumped, restored and dropped. It also refuses NODE_ENV=production.
 *
 *  The target sizes model one 10-branch workshop group over about three years
 *  of operation. That sizing is a **[D] proposal**: there is no production
 *  database to measure yet. `--factor` scales every target together.
 */
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import postgres from 'postgres'

type Sql = postgres.Sql

/** Target row counts at `--factor 1`. Ordered parents first, for readability
 *  only — foreign keys point at original rows, so order does not matter. */
export const TARGETS: ReadonlyArray<{ table: string; rows: number }> = [
  { table: 'customers', rows: 50_000 },
  { table: 'vehicles', rows: 75_000 },
  { table: 'appointments', rows: 150_000 },
  { table: 'estimates', rows: 150_000 },
  { table: 'invoices', rows: 150_000 },
  { table: 'invoice_lines', rows: 450_000 },
  { table: 'payments', rows: 150_000 },
  { table: 'journal_entries', rows: 300_000 },
  { table: 'audit_log', rows: 1_500_000 },
]

interface Column {
  name: string
  dataType: string
  maxLength: number | null
  nullable: boolean
}

export function assertScaleTarget(url: string, nodeEnv: string | undefined): string {
  if (nodeEnv === 'production') throw new Error('scale-drill-dataset refuses NODE_ENV=production.')
  const database = decodeURIComponent(new URL(url).pathname.replace(/^\//, ''))
  if (!database.endsWith('_drill_scale')) {
    throw new Error(`Refusing ${database}: the scale target must be a dedicated database named *_drill_scale.`)
  }
  return database
}

const ident = (name: string) => `"${name.replace(/"/g, '""')}"`

/** The SELECT list that turns one row, its copy number `g` and its global
 *  ordinal `n` into a new row. */
export function copyExpression(
  column: Column,
  primaryKey: Set<string>,
  unique: Set<string>,
  table?: string,
  foreignKeys?: Set<string>,
): string {
  const name = ident(column.name)
  if (primaryKey.has(column.name)) {
    const length = column.maxLength ?? 26
    return `upper(substr(md5(random()::text || clock_timestamp()::text || g::text), 1, ${Math.min(length, 32)}))`
  }
  if (unique.has(column.name)) {
    /* A unique foreign key (an invoice's estimate_id: one invoice per
     * estimate) cannot be made distinct without dangling — and pg_restore
     * re-validates every foreign key — so the copy simply has none. */
    if (foreignKeys?.has(column.name)) {
      if (column.nullable) return 'NULL'
      throw new Error(`cannot copy non-null unique foreign key ${column.name}`)
    }
    if (/char|text/.test(column.dataType)) {
      /* n, not g: two source rows sharing a prefix must not collide on the
       * same copy number, so the suffix numbers every inserted row. */
      const suffix = `'~' || lpad(n::text, 7, '0')`
      const base = column.maxLength ? `left(${name}, ${Math.max(0, column.maxLength - 8)})` : name
      return `case when ${name} is null then null else ${base} || ${suffix} end`
    }
    if (column.dataType === 'uuid') return `case when ${name} is null then null else gen_random_uuid() end`
    if (/integer|bigint|smallint/.test(column.dataType) && table) {
      return `case when ${name} is null then null else (select coalesce(max(${name}), 0) from ${ident(table)}) + n end`
    }
    if (column.nullable) return 'NULL'
    throw new Error(`cannot make non-text, non-null unique column ${column.name} distinct`)
  }
  return name
}

async function columnsOf(sql: Sql, table: string): Promise<Column[]> {
  const rows = await sql<{ name: string; data_type: string; max_length: number | null; nullable: string }[]>`
    select column_name as name, data_type, character_maximum_length as max_length, is_nullable as nullable
      from information_schema.columns
     where table_schema = 'public' and table_name = ${table}
       and is_generated = 'NEVER' and identity_generation is null
     order by ordinal_position`
  return rows.map((row) => ({ name: row.name, dataType: row.data_type, maxLength: row.max_length, nullable: row.nullable === 'YES' }))
}

/** Columns in the primary key, and columns in any other unique index. */
async function foreignKeysOf(sql: Sql, table: string): Promise<Set<string>> {
  const rows = await sql<{ column: string }[]>`
    select a.attname as column
      from pg_constraint k
      join pg_class c on c.oid = k.conrelid
      join pg_namespace n on n.oid = c.relnamespace
      join pg_attribute a on a.attrelid = c.oid and a.attnum = any(k.conkey)
     where n.nspname = 'public' and c.relname = ${table} and k.contype = 'f'`
  return new Set(rows.map((row) => row.column))
}

async function keysOf(sql: Sql, table: string): Promise<{ primaryKey: Set<string>; unique: Set<string> }> {
  const rows = await sql<{ column: string; primary: boolean }[]>`
    select a.attname as column, i.indisprimary as primary
      from pg_index i
      join pg_class c on c.oid = i.indrelid
      join pg_namespace n on n.oid = c.relnamespace
      join pg_attribute a on a.attrelid = c.oid and a.attnum = any(i.indkey)
     where n.nspname = 'public' and c.relname = ${table} and i.indisunique`
  const primaryKey = new Set(rows.filter((row) => row.primary).map((row) => row.column))
  const unique = new Set(rows.filter((row) => !row.primary && row.column !== 'org_id').map((row) => row.column))
  for (const column of primaryKey) unique.delete(column)
  return { primaryKey, unique }
}

export async function scale(sql: Sql, options: { factor: number; dryRun: boolean; log: (line: string) => void }) {
  const report: Array<{ table: string; before: number; copies: number; after: number }> = []
  await sql.begin(async (tx) => {
    await tx`set local session_replication_role = replica`
    await tx`set local row_security = off`
    for (const target of TARGETS) {
      const [{ n: before } = { n: 0 }] = await tx<{ n: number }[]>`select count(*)::int as n from ${tx(target.table)}`
      const want = Math.round(target.rows * options.factor)
      if (before === 0 || before >= want) {
        report.push({ table: target.table, before, copies: 0, after: before })
        options.log(`${target.table}: ${before} rows, nothing to add`)
        continue
      }
      const copies = Math.ceil((want - before) / before)
      const columns = await columnsOf(tx as unknown as Sql, target.table)
      const { primaryKey, unique } = await keysOf(tx as unknown as Sql, target.table)
      const foreignKeys = await foreignKeysOf(tx as unknown as Sql, target.table)
      const list = columns.map((column) => ident(column.name)).join(', ')
      const select = columns.map((column) => copyExpression(column, primaryKey, unique, target.table, foreignKeys)).join(', ')
      const statement =
        `insert into ${ident(target.table)} (${list}) select ${select} from ` +
        `(select t.*, g, row_number() over () as n from ${ident(target.table)} t cross join generate_series(1, ${copies}) as g) as src`
      if (options.dryRun) {
        options.log(`${target.table}: would add ${before * copies} rows (${copies} copies of ${before})`)
        report.push({ table: target.table, before, copies, after: before * (copies + 1) })
        continue
      }
      const started = Date.now()
      await tx.unsafe(statement)
      const [{ n: after } = { n: 0 }] = await tx<{ n: number }[]>`select count(*)::int as n from ${tx(target.table)}`
      report.push({ table: target.table, before, copies, after })
      options.log(`${target.table}: ${before} → ${after} rows in ${Date.now() - started} ms`)
    }
    /* The copies above skipped every trigger, including the ones that keep
     * `invoice_summary_rollup` (drizzle/0129) equal to the invoices. Without
     * this the scaled database would answer /invoices/summary from the
     * pre-scale totals, and a load test would time a correct-looking wrong
     * figure. Recomputed inside the same transaction, so it commits with the
     * copies. */
    if (!options.dryRun) {
      const started = Date.now()
      await tx`select invoice_summary_rebuild()`
      options.log(`invoice_summary_rollup: rebuilt from invoices in ${Date.now() - started} ms`)
    }
  })
  if (!options.dryRun) await sql.unsafe('analyze')
  return report
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2)
  const url = process.env.DRILL_SCALE_URL
  if (!url) throw new Error('Set DRILL_SCALE_URL to a superuser connection to a *_drill_scale database.')
  assertScaleTarget(url, process.env.NODE_ENV)
  const factorIndex = argv.indexOf('--factor')
  const factor = factorIndex >= 0 ? Number(argv[factorIndex + 1]) : 1
  if (!(factor > 0)) throw new Error('--factor must be a positive number')
  const sql = postgres(url, { max: 1, onnotice: () => {} })
  try {
    const [role] = await sql<{ superuser: boolean }[]>`select rolsuper as superuser from pg_roles where rolname = current_user`
    if (!role?.superuser) throw new Error('scale-drill-dataset needs a superuser (it bypasses triggers on a throwaway database).')
    const started = Date.now()
    await scale(sql, { factor, dryRun: argv.includes('--dry-run'), log: (line) => process.stdout.write(`${line}\n`) })
    const [size] = await sql<{ size: string }[]>`select pg_size_pretty(pg_database_size(current_database())) as size`
    process.stdout.write(`Done in ${Math.round((Date.now() - started) / 1000)} s; database is ${size?.size}.\n`)
  } finally {
    await sql.end({ timeout: 5 })
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    process.stderr.write(`${(error as Error).message}\n`)
    process.exit(1)
  })
}
