/** Data import: every query behind a bulk CSV import — the unique-key lookups
 *  that turn a would-be constraint failure into a per-row error, and the
 *  insert of one imported row into its entity's table.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The Odoo files are
 *  written by `odoo-import/`, not here.
 */
import { and, inArray, isNotNull, isNull, sql } from 'drizzle-orm'
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core'
import { phoneKey, plateKey, skuKey, type GenericImportEntity } from '@salis/contract'
import { cannedJobs, customers, employees, parts, suppliers, vehicles, warehouseZones } from '../../db/schema'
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
 *  Phone, plate and SKU are unique on their *key* (drizzle/0185): `key` turns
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
  suppliers: [{ field: 'code', column: suppliers.code, table: suppliers, key: (value) => value }],
  warehouseZones: [{ field: 'code', column: warehouseZones.code, table: warehouseZones, key: (value) => value }],
  employees: [{ field: 'employeeNumber', column: employees.employeeNumber, table: employees, key: (value) => value }],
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
    .where(
      key.liveOnly
        ? and(inArray(key.column, values), isNull(key.liveOnly.deletedAt), isNull(key.liveOnly.duplicateOfId))
        : inArray(key.column, values),
    )) as { value: string | null }[]
}

/** The values of `ref` among `values` that a live (not deleted) record holds. */
export async function findLiveValues(tx: Tx, ref: ReferenceKey, values: string[]): Promise<{ value: string | null }[]> {
  return (await tx
    .select({ value: ref.column })
    .from(ref.table)
    .where(and(inArray(ref.column, values), isNull(ref.deletedAt)))) as { value: string | null }[]
}

/** The live customers, visible under RLS, whose phone key matches one of
 *  `phones`. Each row carries the phone as the file gave it, so the caller can
 *  match it back: `0551234567` in the file finds `+966 55 123 4567` on file,
 *  the same way the unique check above does (drizzle/0185). */
export async function findCustomersByPhone(tx: Tx, phones: string[]): Promise<{ id: string; phone: string; name: string }[]> {
  const byKey = new Map<string, string[]>()
  for (const phone of phones) {
    const k = phoneKey(phone)
    if (k === null) continue
    byKey.set(k, [...(byKey.get(k) ?? []), phone])
  }
  if (byKey.size === 0) return []
  const rows = (await tx
    .select({ id: customers.id, key: customers.phoneKey, name: customers.name })
    .from(customers)
    .where(
      and(inArray(customers.phoneKey, [...byKey.keys()]), isNull(customers.deletedAt), isNull(customers.duplicateOfId)),
    )) as { id: string; key: string | null; name: string }[]
  return rows.flatMap((row) => (row.key === null ? [] : (byKey.get(row.key) ?? []).map((phone) => ({ id: row.id, phone, name: row.name }))))
}

/** The names of live service packages that match one of `names`, which are
 *  already lower-case, without regard to letter case. */
export async function findCannedJobNames(tx: Tx, names: string[]): Promise<string[]> {
  if (names.length === 0) return []
  const rows = await tx
    .select({ name: cannedJobs.name })
    .from(cannedJobs)
    .where(and(inArray(sql`lower(${cannedJobs.name})`, names), isNull(cannedJobs.deletedAt)))
  return rows.map((row) => row.name)
}

/** The services among `services` whose standard job time a live package
 *  already states (`canned_jobs_standard_service_idx` allows one each). */
export async function findStandardTimeServices(
  tx: Tx,
  services: NonNullable<(typeof cannedJobs.$inferSelect)['service']>[],
): Promise<string[]> {
  if (services.length === 0) return []
  const rows = await tx
    .select({ service: cannedJobs.service })
    .from(cannedJobs)
    .where(and(inArray(cannedJobs.service, services), isNotNull(cannedJobs.standardMinutes), isNull(cannedJobs.deletedAt)))
  return rows.flatMap((row) => (row.service === null ? [] : [row.service]))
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
