/** Bulk CSV import shapes (`POST /data-import/:entity`), split from
 *  `apis-customer.ts`, which holds the transport.
 *
 *  The column lists and row limit are transcribed from the contract
 *  (`IMPORT_SPECS`, `IMPORT_MAX_ROWS`) rather than read from it: this module
 *  ships in the entry chunk, and reading `IMPORT_SPECS` at load would pull every
 *  create schema into the first paint. `customer-app-contract-parity.test.ts`
 *  fails on any drift, so the screen still cannot offer a column the server
 *  refuses. */
import type { GenericImportEntity, OdooImportEntity, OdooImportResult } from '@contract'

/* Service packages (canned-jobs): one row is one line of a package, not a
 * record, so it is not a generic import entity but the route accepts it. */
export type ImportEntityKey = GenericImportEntity | 'canned-jobs'
export type OdooImportEntityKey = OdooImportEntity
export type { OdooImportResult }

/** The columns each entity's import accepts — the contract create schema's
 *  field names (plus its lookup columns), not the export's presented keys. */
export const IMPORT_COLUMNS: Readonly<Record<ImportEntityKey, readonly string[]>> = {
  customers: ['name', 'phone', 'email', 'type', 'notes'],
  vehicles: ['plate', 'makeModel', 'vehicleBrand', 'vehicleModel', 'vehicleYear', 'customerPhone', 'customerId', 'ownerName', 'vin', 'mileageKm', 'tankCapacityLitres', 'status'],
  parts: ['name', 'sku', 'priceHalalas', 'costHalalas', 'reorderLevel', 'backorderable', 'openingStock', 'zoneCode'],
  suppliers: ['code', 'name', 'nameAr', 'contactName', 'contactPhone', 'contactEmail', 'status', 'notes'],
  warehouseZones: ['code', 'name', 'nameAr', 'kind', 'capacityUnits', 'status', 'notes'],
  departments: ['name', 'head', 'headcount', 'costCenter', 'branchLabel'],
  employees: ['employeeNumber', 'name', 'nameAr', 'title', 'hireDate', 'status', 'salaryHalalas'],
  fleets: ['name', 'contractStatus', 'contractType', 'contractValueHalalas', 'contractStartDate', 'contractEndDate', 'renewalDate', 'contactName', 'contactPhone', 'contactEmail'],
  leads: ['name', 'company', 'valueHalalas', 'source', 'stage', 'leadDate', 'score'],
  towProviders: ['name', 'phone', 'status', 'notes'],
  'canned-jobs': [
    'name',
    'nameAr',
    'category',
    'description',
    'service',
    'standardMinutes',
    'lineDescription',
    'lineDescriptionAr',
    'lineKind',
    'qty',
    'unitPriceHalalas',
    'partSku',
  ],
}

/** `IMPORT_MAX_ROWS` in the contract. */
export const IMPORT_ROW_LIMIT = 1000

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
  'canned-jobs': 'canned-jobs',
}
