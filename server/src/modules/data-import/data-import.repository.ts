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
import type { GenericImportEntity } from '@salis/contract'
import { customers, employees, parts, suppliers, vehicles, warehouseZones } from '../../db/schema'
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
  suppliers: [{ field: 'code', column: suppliers.code, table: suppliers }],
  warehouseZones: [{ field: 'code', column: warehouseZones.code, table: warehouseZones }],
  employees: [{ field: 'employeeNumber', column: employees.employeeNumber, table: employees }],
  departments: [],
  fleets: [],
  leads: [],
  towProviders: [],
}

export interface ReferenceKey {
  field: string
  column: PgColumn
  table: PgTable
  deletedAt: PgColumn
  label: string
}

/** Columns that must name a live record that already exists in this tenant,
 *  checked on the dry run so the answer is a per-row error rather than the
 *  writer's `not_found` aborting the real run. A part's `zoneCode` is the one
 *  such column the writer would otherwise be first to refuse. */
export const REFERENCES: Partial<Record<GenericImportEntity, ReferenceKey[]>> = {
  parts: [
    { field: 'zoneCode', column: warehouseZones.code, table: warehouseZones, deletedAt: warehouseZones.deletedAt, label: 'warehouse zone code' },
  ],
}

/** The values of `key` among `values` that a visible record already holds. */
export async function findExistingValues(tx: Tx, key: UniqueKey, values: string[]): Promise<{ value: string | null }[]> {
  return (await tx
    .select({ value: key.column })
    .from(key.table)
    .where(inArray(key.column, values))) as { value: string | null }[]
}

/** The values of `ref` among `values` that a live (not deleted) record holds. */
export async function findLiveValues(tx: Tx, ref: ReferenceKey, values: string[]): Promise<{ value: string | null }[]> {
  return (await tx
    .select({ value: ref.column })
    .from(ref.table)
    .where(and(inArray(ref.column, values), isNull(ref.deletedAt)))) as { value: string | null }[]
}

/** The live customers, visible under RLS, whose phone is among `phones`. */
export async function findCustomersByPhone(tx: Tx, phones: string[]): Promise<{ id: string; phone: string; name: string }[]> {
  return (await tx
    .select({ id: customers.id, phone: customers.phone, name: customers.name })
    .from(customers)
    .where(and(inArray(customers.phone, phones), isNull(customers.deletedAt)))) as { id: string; phone: string; name: string }[]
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
