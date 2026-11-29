/** Bulk CSV import (BLK-013, Data Import/Export): which entities may be
 *  imported, the columns each accepts, and how a CSV string becomes the input
 *  the entity's own create schema validates.
 *
 *  **Which entities, and why only these three.** Customers, vehicles and parts
 *  are flat records whose create path is the generic router's — one schema, one
 *  writer, no derived money, no line items, no lifecycle. Everything else was
 *  left out on purpose: an invoice or an estimate carries VAT and totals the
 *  server computes, a payment moves a balance, a journal entry must balance, and
 *  a job card has a stage machine. Importing any of those from a spreadsheet
 *  would either bypass the rule that makes the record trustworthy or re-run it
 *  row by row with none of the context the rule was written for.
 *
 *  **The columns are the create schema's field names**, not the export's. The
 *  export (`GET /{collection}/export`) serves the *presented* row — formatted
 *  labels such as `"1,840 SAR"` and derived counts such as `vehicles` — which is
 *  what a person reading a spreadsheet wants and exactly what an importer must
 *  never trust back. So a file exported and re-imported unchanged is refused
 *  with "unknown column", which is the honest answer: the server owns those
 *  values.
 *
 *  **Money is integer halalas here too.** `priceHalalas` accepts `1840` and
 *  refuses `18.40`, because a spreadsheet round trip is where money becomes a
 *  float (`docs/BACKUP_RESTORE.md` §3.4) and a silent `* 100` would be a guess.
 */
import { z } from 'zod'
import { customerCreate } from './customer'
import { ODOO_ACCOUNT_COLUMNS, ODOO_PARTNER_COLUMNS, odooAccountRow, odooPartnerRowSchema } from './odoo-import'
import { partCreate } from './part'
import { vehicleCreate } from './vehicle'

/** The entities the generic importer writes through the generic router's own
 *  writer, and the two Odoo imports (finance F1-08), which read Odoo's own
 *  export headers and have a bespoke judge (`server/src/odoo-import/`). */
export const GENERIC_IMPORT_ENTITIES = ['customers', 'vehicles', 'parts'] as const
export type GenericImportEntity = (typeof GENERIC_IMPORT_ENTITIES)[number]
export const importEntity = z.enum([...GENERIC_IMPORT_ENTITIES, 'odoo-accounts', 'odoo-partners'])
export type ImportEntity = z.infer<typeof importEntity>

/** How one CSV cell becomes a value. `text` is passed through; `int` and `bool`
 *  are parsed strictly and refused otherwise, so `"12abc"` is an error rather
 *  than `12`. An empty cell is *absent* for every kind — the schema's own
 *  default or optionality then decides, the same as an omitted JSON key. */
export type ImportColumnKind = 'text' | 'int' | 'decimal' | 'bool'

export interface ImportColumn {
  name: string
  kind: ImportColumnKind
}

export interface ImportSpec {
  /** The entity key this spec describes.
   *
   *  `IMPORT_SPECS` below holds the three entities the **generic** importer
   *  writes through the generic router's own writer. The interface is wider than
   *  that on purpose: a bespoke importer reuses these same helpers —
   *  `parseCsv`, `checkImportHeaders`, `validateImportRow` — for an entity the
   *  generic router cannot write. Fuel logs (MM-04) are the first: their CSV
   *  carries a **plate**, which only the fuel importer can resolve to a vehicle
   *  id under the caller's RLS, so they arrive through
   *  `POST /fuel-logs/import` rather than `POST /data-import/fuelLogs`. The
   *  helpers are shared; the route is not. */
  entity: ImportEntity | string
  /** The RBAC module whose `c` grant creating one such record already needs. */
  module: 'customers' | 'vehicles' | 'inventory' | 'accounting'
  columns: readonly ImportColumn[]
  /** The contract schema a row must pass — the same one `POST /{collection}`
   *  validates against, so an import can never accept what a single create would
   *  refuse. */
  schema: z.ZodTypeAny
}

export const IMPORT_SPECS: Readonly<Record<ImportEntity, ImportSpec>> = {
  customers: {
    entity: 'customers',
    module: 'customers',
    columns: [
      { name: 'name', kind: 'text' },
      { name: 'phone', kind: 'text' },
      { name: 'email', kind: 'text' },
      { name: 'type', kind: 'text' },
      { name: 'notes', kind: 'text' },
    ],
    schema: customerCreate.strict(),
  },
  vehicles: {
    entity: 'vehicles',
    module: 'vehicles',
    columns: [
      { name: 'plate', kind: 'text' },
      { name: 'makeModel', kind: 'text' },
      { name: 'customerId', kind: 'text' },
      { name: 'ownerName', kind: 'text' },
      { name: 'vin', kind: 'text' },
      { name: 'mileageKm', kind: 'int' },
      { name: 'tankCapacityLitres', kind: 'decimal' },
      { name: 'status', kind: 'text' },
    ],
    schema: vehicleCreate.strict(),
  },
  parts: {
    entity: 'parts',
    module: 'inventory',
    columns: [
      { name: 'name', kind: 'text' },
      { name: 'sku', kind: 'text' },
      { name: 'priceHalalas', kind: 'int' },
      { name: 'costHalalas', kind: 'int' },
      { name: 'reorderLevel', kind: 'int' },
      { name: 'backorderable', kind: 'bool' },
      { name: 'openingStock', kind: 'int' },
    ],
    schema: partCreate.strict(),
  },
  /* Finance F1-08. The columns are Odoo's own export headers, matched case-
   * and whitespace-insensitively (`checkOdooHeaders`); the schema is the typed
   * row the Odoo reader produces, and `module` is the grant a dry run needs
   * (a real run needs `admin:c` on top, as every import does). */
  'odoo-accounts': {
    entity: 'odoo-accounts',
    module: 'accounting',
    columns: ODOO_ACCOUNT_COLUMNS.map((c) => ({ name: c.name, kind: 'text' as const })),
    schema: odooAccountRow,
  },
  'odoo-partners': {
    entity: 'odoo-partners',
    module: 'accounting',
    columns: ODOO_PARTNER_COLUMNS.map((c) => ({ name: c.name, kind: 'text' as const })),
    schema: odooPartnerRowSchema,
  },
}

/** The per-file ceilings. A memory and latency guard for one request, not a
 *  permission: a larger migration is several files, each all-or-nothing. */
export const IMPORT_MAX_ROWS = 1000
export const IMPORT_MAX_CHARS = 1_000_000

export const importRequest = z
  .object({
    csv: z.string().min(1, 'the CSV is empty').max(IMPORT_MAX_CHARS, 'the CSV is larger than the import limit'),
    /** Odoo imports only (ignored elsewhere): apply the file's renames to
     *  groups and accounts that already exist. Off by default — without it a
     *  real run keeps every existing name, code and type and only reports the
     *  difference (`group_renamed` / `account_renamed` findings). */
    applyRenames: z.boolean().optional(),
  })
  .strict()
export type ImportRequest = z.infer<typeof importRequest>

/** One problem with one row. `line` is the physical line in the file the row
 *  started on; `column` is null when the problem is the row as a whole (a
 *  duplicate of another row, a conflict with an existing record). */
export interface ImportRowError {
  line: number
  column: string | null
  message: string
}

export interface ImportResult {
  entity: ImportEntity
  dryRun: boolean
  /** Data rows read from the file. */
  rows: number
  /** Rows that passed validation. On a dry run this is what *would* be created. */
  valid: number
  /** Rows actually written — always 0 on a dry run, and 0 on a real run with
   *  any error, because a real run is all-or-nothing. */
  created: number
  errors: ImportRowError[]
}

const INT = /^-?\d+$/
/** A plain decimal: digits, and at most one dot. A comma is never a decimal
 *  separator here — a spreadsheet in a locale that writes `41,5` is a file
 *  that has to be refused, not guessed at, because `41,5` read as a thousands
 *  separator is 415 litres and read as a decimal is 41.5, and the difference
 *  is a tank. */
const DECIMAL = /^-?\d+(\.\d+)?$/
const TRUE = new Set(['true', 'yes', '1'])
const FALSE = new Set(['false', 'no', '0'])

/** One cell → its typed value, or an error message. `undefined` means absent. */
export function coerceCell(kind: ImportColumnKind, raw: string): { value: unknown } | { error: string } {
  const text = raw.trim()
  if (text === '') return { value: undefined }
  if (kind === 'text') return { value: text }
  if (kind === 'int') {
    if (!INT.test(text)) {
      return { error: `"${text}" is not a whole number${/[.,]/.test(text) ? ' (money is in halalas: SAR 18.40 is 1840)' : ''}` }
    }
    const n = Number(text)
    if (!Number.isSafeInteger(n)) return { error: `"${text}" is out of range` }
    return { value: n }
  }
  if (kind === 'decimal') {
    if (!DECIMAL.test(text)) {
      return {
        error: `"${text}" is not a decimal number${text.includes(',') ? ' (a decimal separator is a dot: 41.5, not 41,5)' : ''}`,
      }
    }
    const n = Number(text)
    if (!Number.isFinite(n)) return { error: `"${text}" is out of range` }
    return { value: n }
  }
  const lower = text.toLowerCase()
  if (TRUE.has(lower)) return { value: true }
  if (FALSE.has(lower)) return { value: false }
  return { error: `"${text}" is not true or false` }
}

/** Checks the header row against the spec. Returns the problems, empty when it
 *  is acceptable. A header the spec does not know is refused rather than
 *  ignored: a misspelt `phnoe` column silently dropped would import every
 *  customer without a phone and call it a success. */
export function checkImportHeaders(spec: ImportSpec, headers: readonly string[]): string[] {
  const known = new Set(spec.columns.map((c) => c.name))
  return headers.filter((h) => !known.has(h)).map((h) => `unknown column "${h}"`)
}

/** One data row → the parsed create input, or its errors. */
export function validateImportRow(
  spec: ImportSpec,
  headers: readonly string[],
  cells: readonly string[],
  line: number,
): { input: Record<string, unknown>; errors: [] } | { input: null; errors: ImportRowError[] } {
  const errors: ImportRowError[] = []
  const candidate: Record<string, unknown> = {}
  headers.forEach((header, index) => {
    const column = spec.columns.find((c) => c.name === header)
    if (!column) return
    const result = coerceCell(column.kind, cells[index] ?? '')
    if ('error' in result) {
      errors.push({ line, column: header, message: result.error })
    } else if (result.value !== undefined) {
      candidate[header] = result.value
    }
  })
  if (errors.length > 0) return { input: null, errors }

  const parsed = spec.schema.safeParse(candidate)
  if (!parsed.success) {
    return {
      input: null,
      errors: parsed.error.issues.map((issue) => ({
        line,
        column: issue.path.length ? String(issue.path[0]) : null,
        message: issue.message,
      })),
    }
  }
  return { input: parsed.data as Record<string, unknown>, errors: [] }
}
