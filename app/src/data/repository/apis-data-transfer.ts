import { RepositoryError } from './types'
import { accessToken, type ErrorBody, request } from './http'
import { API_URL } from './active'
import type { OdooImportEntity, OdooImportResult } from '@contract'

/* One slice of `../repository.ts`: bulk CSV import and export (BLK-013 wave
 * 2, pack AH1), split from `apis-customer.ts`. Live only and `null` on the
 * fixtures, with no mock — an import result invented locally would be the
 * fabrication BLK-013 exists to remove.
 *
 * The column lists are transcribed from
 * `packages/contract/src/entities/data-import.ts` because the app does not
 * depend on `@salis/contract` at runtime;
 * `tests/unit/customer-app-contract-parity.test.ts` asserts they agree. */

/** The entities with a `GET /{collection}/export` this screen offers. */
export type ExportEntityKey = 'customers' | 'vehicles' | 'parts'
/** Everything `POST /data-import/:entity` accepts outside the Odoo files:
 *  the exportable three, staff, and service packages (`canned-jobs`: one row
 *  per fee line, the rows sharing a name forming one service). */
export type ImportEntityKey = ExportEntityKey | 'employees' | 'canned-jobs'
export type OdooImportEntityKey = OdooImportEntity
export type { OdooImportResult }

/** The columns each entity's import accepts — the contract create schema's
 *  field names, not the export's presented keys (`IMPORT_SPECS`). */
export const IMPORT_COLUMNS: Readonly<Record<ImportEntityKey, readonly string[]>> = {
  customers: ['name', 'phone', 'email', 'type', 'notes'],
  vehicles: ['plate', 'makeModel', 'customerId', 'ownerName', 'vin', 'mileageKm', 'tankCapacityLitres', 'status'],
  parts: ['name', 'sku', 'priceHalalas', 'costHalalas', 'reorderLevel', 'backorderable', 'openingStock'],
  employees: ['employeeNumber', 'name', 'nameAr', 'title', 'hireDate', 'status', 'salaryHalalas'],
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
export const IMPORT_EXPORT_PATHS: Readonly<Record<ExportEntityKey, string>> = {
  customers: 'customers',
  vehicles: 'vehicles',
  parts: 'inventory',
}

export interface DataTransferApi {
  /** `POST /data-import/:entity`. A dry run writes nothing; a real run is
   *  all-or-nothing and refuses (422) if any row has an error. */
  importCsv(entity: ImportEntityKey, csv: string, dryRun: boolean): Promise<ImportResultView>
  /** The same route for Odoo's own export files (finance F1-08). A dry run
   *  reports the plan; a real run is all-or-nothing and refuses (422) if any
   *  row has an error. */
  importOdoo(entity: OdooImportEntityKey, csv: string, dryRun: boolean): Promise<OdooImportResult>
  /** The CSV text of an existing export, for the browser to save. */
  exportCsv(entity: ExportEntityKey): Promise<string>
}

export function createDataTransferApi(baseUrl: string): DataTransferApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async importCsv(entity, csv, dryRun) {
      return request<ImportResultView>(
        `${root}/data-import/${encodeURIComponent(entity)}?dryRun=${dryRun ? 'true' : 'false'}`,
        { method: 'POST', body: JSON.stringify({ csv }) },
      )
    },
    async importOdoo(entity, csv, dryRun) {
      return request<OdooImportResult>(
        `${root}/data-import/${encodeURIComponent(entity)}?dryRun=${dryRun ? 'true' : 'false'}`,
        { method: 'POST', body: JSON.stringify({ csv }) },
      )
    },
    async exportCsv(entity) {
      /* Text, not JSON, so this cannot go through `request()`; the token and
       * the error envelope are handled the same way it would. */
      const headers = new Headers({ accept: 'text/csv' })
      const token = accessToken()
      if (token) headers.set('authorization', `Bearer ${token}`)
      let response: Response
      try {
        response = await fetch(`${root}/${IMPORT_EXPORT_PATHS[entity]}/export`, { headers, credentials: 'include' })
      } catch {
        throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
      }
      const text = await response.text()
      if (!response.ok) {
        let message = `Export failed with status ${response.status}.`
        try {
          message = (JSON.parse(text) as ErrorBody).error?.message ?? message
        } catch {
          /* Not an envelope; keep the status line. */
        }
        throw new RepositoryError(response.status === 403 ? 'forbidden' : 'internal', message, {
          status: response.status,
        })
      }
      return text
    },
  }
}

export const dataTransferApi: DataTransferApi | null = API_URL ? createDataTransferApi(API_URL) : null
