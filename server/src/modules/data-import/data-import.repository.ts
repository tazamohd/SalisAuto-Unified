/** Data import: every query behind a bulk CSV import — the unique-key lookups
 *  that turn a would-be constraint failure into a per-row error, and the
 *  insert of one imported row into its entity's table.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The Odoo files are
 *  written by `odoo-import/`, not here.
 */
import { inArray } from 'drizzle-orm'
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core'
import type { GenericImportEntity } from '@salis/contract'
import { customers, employees, parts, vehicles } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export interface UniqueKey {
  field: string
  column: PgColumn
  table: PgTable
}

/** The columns a record must be unique on, per entity, and where to look. */
export const UNIQUE_KEYS: Record<GenericImportEntity, UniqueKey[]> = {
  customers: [{ field: 'phone', column: customers.phone, table: customers }],
  vehicles: [
    { field: 'plate', column: vehicles.plate, table: vehicles },
    { field: 'vin', column: vehicles.vin, table: vehicles },
  ],
  parts: [{ field: 'sku', column: parts.sku, table: parts }],
  employees: [{ field: 'employeeNumber', column: employees.employeeNumber, table: employees }],
}

/** The values of `key` among `values` that a visible record already holds. */
export async function findExistingValues(tx: Tx, key: UniqueKey, values: string[]): Promise<{ value: string | null }[]> {
  return (await tx
    .select({ value: key.column })
    .from(key.table)
    .where(inArray(key.column, values))) as { value: string | null }[]
}

/** Inserts one imported row into `table` and returns it as stored. */
export async function insertImportedRow(
  tx: Tx,
  table: PgTable,
  values: Record<string, unknown>,
): Promise<Record<string, unknown> | undefined> {
  const [inserted] = (await tx
    .insert(table)
    .values(values as never)
    .returning()) as unknown as Record<string, unknown>[]
  return inserted
}
