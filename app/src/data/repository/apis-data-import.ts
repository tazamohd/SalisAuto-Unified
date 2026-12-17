/** Bulk CSV import shapes (`POST /data-import/:entity`), split from
 *  `apis-customer.ts`, which holds the transport. The column lists and row
 *  limit are read from the contract (`IMPORT_SPECS`, `IMPORT_MAX_ROWS`), so the
 *  screen cannot drift from what the server accepts. */
import { GENERIC_IMPORT_ENTITIES, IMPORT_MAX_ROWS, IMPORT_SPECS, type GenericImportEntity, type OdooImportEntity, type OdooImportResult } from '@contract'

export type ImportEntityKey = GenericImportEntity
export type OdooImportEntityKey = OdooImportEntity
export type { OdooImportResult }

/** The columns each entity's import accepts — the contract create schema's
 *  field names (plus its lookup columns), not the export's presented keys.
 *  Read from `IMPORT_SPECS`, so the screen cannot drift from the server. */
export const IMPORT_COLUMNS = Object.fromEntries(
  GENERIC_IMPORT_ENTITIES.map((entity) => [entity, IMPORT_SPECS[entity].columns.map((c) => c.name)]),
) as unknown as Readonly<Record<ImportEntityKey, readonly string[]>>

/** `IMPORT_MAX_ROWS` in the contract. */
export const IMPORT_ROW_LIMIT = IMPORT_MAX_ROWS

export interface ImportRowErrorView {
  line: number
  column: string | null
  message: string
}

export interface ImportResultView {
  entity: ImportEntityKey
  dryRun: boolean
  rows: number
  valid: number
  created: number
  errors: ImportRowErrorView[]
}

/** The export path each importable entity already has (`GET /{path}/export`,
 *  gated on the `x` grant and audited server-side). */
export const IMPORT_EXPORT_PATHS: Readonly<Record<ImportEntityKey, string>> = {
  customers: 'customers',
  vehicles: 'vehicles',
  parts: 'inventory',
  suppliers: 'procurement/suppliers',
  warehouseZones: 'warehouse-zones',
  departments: 'admin/departments',
  employees: 'employees',
  fleets: 'fleets',
  leads: 'crm/leads',
  towProviders: 'towing/providers',
}
