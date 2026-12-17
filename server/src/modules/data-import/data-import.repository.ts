/** Data import: every query behind a bulk CSV import — the unique-key lookups
 *  that turn a would-be constraint failure into a per-row error, and the
 *  insert of one imported row into its entity's table.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The Odoo files are
 *  written by `odoo-import/`, not here.
 */
import { and, inArray, isNull } from 'drizzle-orm'
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core'
import { phoneKey, plateKey, skuKey, type GenericImportEntity } from '@salis/contract'
import { customers, parts, vehicles } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export interface UniqueKey {
  field: string
  column: PgColumn
  table: PgTable
  key: (value: string) => string | null
  liveOnly?: { deletedAt: PgColumn; duplicateOfId: PgColumn }
}

/** The columns a record must be unique on, per entity, and where to look.
 *
 *  Phone, plate and SKU are unique on their *key* (drizzle/0182): `key` turns
 *  a cell into it, with the same rules the database's generated column uses,
 *  and `column` is that generated column — so `0551234567` in the file is
 *  caught against `+966 55 123 4567` on file, and `ruh 4821` against
 *  `RUH4821`. Those three indexes are partial on live rows of reference, hence
 *  `liveOnly`; the VIN index is not. */
export const UNIQUE_KEYS: Record<GenericImportEntity, UniqueKey[]> = {
  customers: [
    {
      field: 'phone',
      column: customers.phoneKey,
      table: customers,
      key: phoneKey,
      liveOnly: { deletedAt: customers.deletedAt, duplicateOfId: customers.duplicateOfId },
    },
  ],
  vehicles: [
    {
      field: 'plate',
      column: vehicles.plateKey,
      table: vehicles,
      key: plateKey,
      liveOnly: { deletedAt: vehicles.deletedAt, duplicateOfId: vehicles.duplicateOfId },
    },
    { field: 'vin', column: vehicles.vin, table: vehicles, key: (value) => value },
  ],
  parts: [
    {
      field: 'sku',
      column: parts.skuKey,
      table: parts,
      key: skuKey,
      liveOnly: { deletedAt: parts.deletedAt, duplicateOfId: parts.duplicateOfId },
    },
  ],
}

/** The values of `key` among `values` that a visible record already holds. */
export async function findExistingValues(tx: Tx, key: UniqueKey, values: string[]): Promise<{ value: string | null }[]> {
  return (await tx
    .select({ value: key.column })
    .from(key.table)
    .where(
      key.liveOnly
        ? and(inArray(key.column, values), isNull(key.liveOnly.deletedAt), isNull(key.liveOnly.duplicateOfId))
        : inArray(key.column, values),
    )) as { value: string | null }[]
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
