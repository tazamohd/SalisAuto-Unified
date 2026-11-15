/** Operational orphan reporting and VALIDATE for the reviewed tenant keys.
 *
 * Validation is deliberately all-or-stop: any missing/mis-shaped constraint or
 * orphan row prevents every VALIDATE statement. Identifiers are read back from
 * PostgreSQL's catalogs and quoted here, never accepted as command input. */
import { sql } from 'drizzle-orm'
import type { Database } from './client'
import { TENANT_REFERENCE_CONSTRAINTS } from './tenant-references'

interface ConstraintRow {
  conname: string
  convalidated: boolean
  source_schema: string
  source_table: string
  target_schema: string
  target_table: string
  source_columns: string[]
  target_columns: string[]
}

export interface TenantReferenceOrphan {
  constraint: string
  table: string
  rowId: string
  orgId: string
  referenceId: string
  /** Total matching rows before the per-constraint 100-row report cap. */
  total: number
}

export interface TenantReferenceReport {
  constraints: number
  alreadyValidated: number
  orphans: TenantReferenceOrphan[]
}

export class TenantReferenceOrphanError extends Error {
  constructor(readonly report: TenantReferenceReport) {
    super(`tenant reference validation stopped: ${report.orphans.length} orphan rows reported; no constraint was validated`)
    this.name = 'TenantReferenceOrphanError'
  }
}

const identifier = (value: string): string => `"${value.replace(/"/g, '""')}"`
const qualified = (schema: string, table: string): string => `${identifier(schema)}.${identifier(table)}`

async function constraintRows(db: Database): Promise<ConstraintRow[]> {
  const result = await db.execute(sql`
    select c.conname, c.convalidated,
           source_ns.nspname as source_schema, source.relname as source_table,
           target_ns.nspname as target_schema, target.relname as target_table,
           (select array_agg(attribute.attname order by key.ord)
              from unnest(c.conkey) with ordinality as key(attnum, ord)
              join pg_attribute attribute
                on attribute.attrelid = c.conrelid and attribute.attnum = key.attnum) as source_columns,
           (select array_agg(attribute.attname order by key.ord)
              from unnest(c.confkey) with ordinality as key(attnum, ord)
              join pg_attribute attribute
                on attribute.attrelid = c.confrelid and attribute.attnum = key.attnum) as target_columns
      from pg_constraint c
      join pg_class source on source.oid = c.conrelid
      join pg_namespace source_ns on source_ns.oid = source.relnamespace
      join pg_class target on target.oid = c.confrelid
      join pg_namespace target_ns on target_ns.oid = target.relnamespace
     where c.contype = 'f'
       and c.conname in (select value from jsonb_array_elements_text(${JSON.stringify(TENANT_REFERENCE_CONSTRAINTS)}))
     order by c.conname`)
  const rows = result as unknown as ConstraintRow[]
  const byName = new Map(rows.map((row) => [row.conname, row]))
  const missing = TENANT_REFERENCE_CONSTRAINTS.filter((name) => !byName.has(name))
  if (missing.length > 0) throw new Error(`reviewed tenant constraints are missing: ${missing.join(', ')}`)
  for (const row of rows) {
    const valid = row.source_schema === 'public' && row.target_schema === 'public' &&
      row.source_columns.length === 2 && row.source_columns[0] === 'org_id' &&
      row.target_columns.length === 2 && row.target_columns[0] === 'org_id' && row.target_columns[1] === 'id'
    if (!valid) throw new Error(`tenant constraint ${row.conname} is not the reviewed composite (org_id, reference) shape`)
  }
  return TENANT_REFERENCE_CONSTRAINTS.map((name) => byName.get(name)!)
}

export async function reportTenantReferenceOrphans(db: Database): Promise<TenantReferenceReport> {
  const constraints = await constraintRows(db)
  const orphans: TenantReferenceOrphan[] = []
  for (const constraint of constraints) {
    const source = qualified(constraint.source_schema, constraint.source_table)
    const target = qualified(constraint.target_schema, constraint.target_table)
    const reference = identifier(constraint.source_columns[1]!)
    const result = await db.execute(sql.raw(`
      select source.id::text as row_id, source."org_id"::text as org_id,
             source.${reference}::text as reference_id, count(*) over()::int as total_count
        from ${source} as source
        left join ${target} as target
          on target."org_id" = source."org_id" and target."id" = source.${reference}
       where source.${reference} is not null and target."id" is null
       limit 100`))
    for (const row of result as unknown as { row_id: string; org_id: string; reference_id: string; total_count: number }[]) {
      orphans.push({
        constraint: constraint.conname,
        table: constraint.source_table,
        rowId: row.row_id,
        orgId: row.org_id,
        referenceId: row.reference_id,
        total: row.total_count,
      })
    }
  }
  return {
    constraints: constraints.length,
    alreadyValidated: constraints.filter((constraint) => constraint.convalidated).length,
    orphans,
  }
}

export async function validateTenantReferences(db: Database): Promise<TenantReferenceReport> {
  const report = await reportTenantReferenceOrphans(db)
  if (report.orphans.length > 0) throw new TenantReferenceOrphanError(report)
  const constraints = await constraintRows(db)
  for (const constraint of constraints) {
    await db.execute(sql.raw(
      `alter table ${qualified(constraint.source_schema, constraint.source_table)} validate constraint ${identifier(constraint.conname)}`,
    ))
  }
  return report
}
