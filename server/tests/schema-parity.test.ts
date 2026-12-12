/** `src/db/schema/` against the database the migrations actually build.
 *
 *  Migrations here are written by hand — RLS policies, triggers and CHECKs are
 *  SQL drizzle-kit does not model — and `src/db/schema/` is written beside them, so
 *  the two can disagree without anything erroring: a column the migration
 *  forgot is a runtime `42703` on the first query that names it, and a column
 *  the migration added but `src/db/schema/` lacks is data no code can reach.
 *  `check-migrations` proves `src/db/schema/` matches the recorded snapshot; this
 *  proves the snapshot's source matches the migrated database, table by table
 *  and column by column: name, type, nullability. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import * as schema from '../src/db/schema'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { resetDatabase } from './harness'

let env: Env
let admin: DbHandle

interface DbColumn {
  table_name: string
  column_name: string
  type: string
  not_null: boolean
  generated: boolean
}

/** drizzle's spelling of a type → PostgreSQL's `format_type` spelling. */
function normalise(type: string): string {
  return type
    .replace(/^varchar\b/, 'character varying')
    .replace(/^char\b/, 'character')
    .replace(/^timestamp(\(\d+\))? with time zone$/, 'timestamp$1 with time zone')
    .replace(/^timestamp$/, 'timestamp without time zone')
    .replace(/^time$/, 'time without time zone')
    .replace(/^serial$/, 'integer')
    .replace(/^bigserial$/, 'bigint')
    .replace(/\s*,\s*/g, ',')
}

const tables = Object.values(schema as Record<string, unknown>).filter((value): value is PgTable => value instanceof PgTable)

beforeAll(async () => {
  env = await resetDatabase()
  admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)
})

afterAll(async () => {
  await admin?.close()
})

async function databaseColumns(): Promise<DbColumn[]> {
  const rows = await admin.db.execute(sql`
    select c.relname as table_name,
           a.attname as column_name,
           format_type(a.atttypid, a.atttypmod) as type,
           a.attnotnull as not_null,
           a.attgenerated <> '' as generated
      from pg_attribute a
      join pg_class c on c.oid = a.attrelid
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped
  `)
  return rows as unknown as DbColumn[]
}

describe('schema.ts matches the migrated database', () => {
  it('declares every table the migrations create, and no table they do not', async () => {
    /* `*_ns_retired` (drizzle/0064) are the retired NS3-NS6 tables: kept for
     * whatever rows they hold, served by nothing, and deliberately not
     * modelled in src/db/schema/. */
    const inDb = new Set((await databaseColumns()).map((c) => c.table_name).filter((t) => !t.endsWith('_ns_retired')))
    const inSchema = new Set(tables.map((t) => getTableConfig(t).name))
    expect([...inSchema].filter((t) => !inDb.has(t)).sort()).toEqual([])
    expect([...inDb].filter((t) => !inSchema.has(t)).sort()).toEqual([])
  })

  it('agrees on every column: name, type and nullability', async () => {
    const byTable = new Map<string, Map<string, DbColumn>>()
    for (const column of await databaseColumns()) {
      if (!byTable.has(column.table_name)) byTable.set(column.table_name, new Map())
      byTable.get(column.table_name)!.set(column.column_name, column)
    }

    const drift: string[] = []
    for (const table of tables) {
      const config = getTableConfig(table)
      const actual = byTable.get(config.name)
      if (!actual) continue // reported by the test above
      const declared = new Set<string>()
      for (const column of config.columns) {
        declared.add(column.name)
        const found = actual.get(column.name)
        if (!found) {
          drift.push(`${config.name}.${column.name}: in src/db/schema/, not in the database`)
          continue
        }
        const want = normalise(column.getSQLType())
        if (want !== found.type) drift.push(`${config.name}.${column.name}: src/db/schema/ ${want}, database ${found.type}`)
        const wantNotNull = column.notNull || column.primary
        if (wantNotNull !== found.not_null) {
          drift.push(
            `${config.name}.${column.name}: src/db/schema/ ${wantNotNull ? 'NOT NULL' : 'nullable'}, ` +
              `database ${found.not_null ? 'NOT NULL' : 'nullable'}`,
          )
        }
      }
      for (const [name, column] of actual) {
        /* A stored generated column no code writes can stay out of src/db/schema/:
         * `staff_schedules.starts_at`/`ends_at` exist only so the exclusion
         * constraint can index a tsrange, and drizzle never sees them. */
        if (!declared.has(name) && !column.generated) drift.push(`${config.name}.${name}: in the database, not in src/db/schema/`)
      }
    }
    expect(drift).toEqual([])
  })
})
