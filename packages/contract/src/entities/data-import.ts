/** Bulk CSV import (BLK-013, Data Import/Export): which entities may be
 *  imported, the columns each accepts, and how a CSV string becomes the input
 *  the entity's own create schema validates.
 *
 *  **Which entities, and why only these.** Customers, vehicles, parts and
 *  employees are flat records whose create path is the generic router's — one
 *  schema, one writer, no derived money, no line items. Service packages
 *  (`canned-jobs`) are the one entity with lines: a canned job is a catalog
 *  entry, not a transaction — no VAT, no balance, no lifecycle — and its price
 *  is the sum of its lines, which the server computes on import exactly as
 *  `POST /canned-jobs` does. Its file is one row per line (a labour fee or a
 *  part), the rows sharing a `name` are one package
 *  (`groupCannedJobImportRows`), and it has a bespoke judge on the server
 *  (`server/src/data-import/canned-jobs.ts`) because the generic router cannot
 *  write a record with child rows. Everything else was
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
import { halalas, lineQuantity, nonEmpty } from '../primitives'
import { cannedJobCreate, type CannedJobCreate } from './cannedJob'
import { customerCreate } from './customer'
import { employeeCreate } from './hr'
import { expectedMinutes, jobService } from './jobCard'
import { ODOO_ACCOUNT_COLUMNS, ODOO_PARTNER_COLUMNS, odooAccountRow, odooPartnerRowSchema } from './odoo-import'
import { partCreate } from './part'
import { vehicleCreate } from './vehicle'

/** The entities the generic importer writes through the generic router's own
 *  writer, and the two Odoo imports (finance F1-08), which read Odoo's own
 *  export headers and have a bespoke judge (`server/src/odoo-import/`). */
export const GENERIC_IMPORT_ENTITIES = ['customers', 'vehicles', 'parts', 'employees'] as const
export type GenericImportEntity = (typeof GENERIC_IMPORT_ENTITIES)[number]
/** Service packages: one row per line, grouped by `name` (see the header). */
export const CANNED_JOB_IMPORT_ENTITY = 'canned-jobs'
export const importEntity = z.enum([
  ...GENERIC_IMPORT_ENTITIES,
  CANNED_JOB_IMPORT_ENTITY,
  'odoo-accounts',
  'odoo-partners',
])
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
  module: 'customers' | 'vehicles' | 'inventory' | 'accounting' | 'hr' | 'estimates'
  columns: readonly ImportColumn[]
  /** The contract schema a row must pass — the same one `POST /{collection}`
   *  validates against, so an import can never accept what a single create would
   *  refuse. */
  schema: z.ZodTypeAny
}

/** One row of a service-package file, after its cells are coerced: the
 *  package's own fields and one line of its bundle.
 *
 *  The line columns carry a `line` prefix because a package and a line both
 *  have a description, and a file with two `description` columns is one a
 *  spreadsheet silently renames. `lineKind` defaults to `labour`: the file is
 *  most often a list of labour fees, where `qty` is hours and
 *  `unitPriceHalalas` is the hourly rate. */
export const cannedJobImportRow = z
  .object({
    name: nonEmpty.max(160),
    nameAr: z.string().max(160).optional(),
    category: z.string().max(64).optional(),
    description: z.string().max(2000).optional(),
    service: jobService.optional(),
    standardMinutes: expectedMinutes.optional(),
    lineDescription: nonEmpty.max(300),
    lineDescriptionAr: z.string().max(300).optional(),
    lineKind: z.enum(['part', 'labour']).default('labour'),
    qty: lineQuantity,
    unitPriceHalalas: halalas,
    partSku: z.string().max(64).optional(),
  })
  .strict()
export type CannedJobImportRow = z.infer<typeof cannedJobImportRow>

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
  /* Staff. `departmentId` and `userId` are left out: a department is named by
   * an id no spreadsheet knows, and linking a login in bulk is an access
   * decision, not a data-entry one — both are set on the employee afterwards.
   * `salaryHalalas` is the sensitive column the `Employee salary` field rule
   * guards; the import is gated on `hr:c`, the grant that already lets its
   * holder type that figure one employee at a time. */
  employees: {
    entity: 'employees',
    module: 'hr',
    columns: [
      { name: 'employeeNumber', kind: 'text' },
      { name: 'name', kind: 'text' },
      { name: 'nameAr', kind: 'text' },
      { name: 'title', kind: 'text' },
      { name: 'hireDate', kind: 'text' },
      { name: 'status', kind: 'text' },
      { name: 'salaryHalalas', kind: 'int' },
    ],
    schema: employeeCreate.strict(),
  },
  /* Service packages. The schema is one *row*; the package the rows of one
   * name add up to is checked against `cannedJobCreate` by
   * `groupCannedJobImportRows`. */
  [CANNED_JOB_IMPORT_ENTITY]: {
    entity: CANNED_JOB_IMPORT_ENTITY,
    module: 'estimates',
    columns: [
      { name: 'name', kind: 'text' },
      { name: 'nameAr', kind: 'text' },
      { name: 'category', kind: 'text' },
      { name: 'description', kind: 'text' },
      { name: 'service', kind: 'text' },
      { name: 'standardMinutes', kind: 'int' },
      { name: 'lineDescription', kind: 'text' },
      { name: 'lineDescriptionAr', kind: 'text' },
      { name: 'lineKind', kind: 'text' },
      { name: 'qty', kind: 'decimal' },
      { name: 'unitPriceHalalas', kind: 'int' },
      { name: 'partSku', kind: 'text' },
    ],
    schema: cannedJobImportRow,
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
  /** Records that passed validation. On a dry run this is what *would* be
   *  created. One per row, except for service packages, where several rows
   *  (the lines) make one record. */
  valid: number
  /** Records actually written — always 0 on a dry run, and 0 on a real run with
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

/* ───────────────────────────────────────────── service packages (canned jobs) */

/** One validated row of a service-package file and the line it started on. */
export interface CannedJobImportLine {
  line: number
  row: CannedJobImportRow
}

/** One package the file describes: the create input, and the line its first
 *  row is on — where a problem with the package as a whole is reported. */
export interface CannedJobImportGroup {
  line: number
  input: CannedJobCreate
}

/** The package's own columns. They are read from the first row of a name; a
 *  later row may leave them empty or repeat them, and is refused if it says
 *  something different — two rows disagreeing about a package's category is a
 *  mistake to report, not a choice for the importer to make. */
const PACKAGE_FIELDS = ['nameAr', 'category', 'description', 'service', 'standardMinutes'] as const

/** `cannedJobCreate`'s line field names, as this file's columns. */
const LINE_COLUMN: Readonly<Record<string, string>> = {
  description: 'lineDescription',
  descriptionAr: 'lineDescriptionAr',
  kind: 'lineKind',
  qty: 'qty',
  unitPriceHalalas: 'unitPriceHalalas',
  partSku: 'partSku',
}

function packageFieldConflicts(name: string, rows: readonly CannedJobImportLine[]): ImportRowError[] {
  const head = rows[0]
  if (!head) return []
  return rows.slice(1).flatMap((later) =>
    PACKAGE_FIELDS.filter((field) => later.row[field] !== undefined && later.row[field] !== head.row[field]).map(
      (field) => ({
        line: later.line,
        column: field,
        message: `differs from line ${head.line} for the same service ("${name}")`,
      }),
    ),
  )
}

/** Rows → packages. Rows sharing a `name` are one package, in file order; each
 *  package is then checked against `cannedJobCreate`, the schema
 *  `POST /canned-jobs` validates against, so an import can never accept a
 *  package a single create would refuse. A package with any problem is left
 *  out of `groups` and its problems are in `errors`. */
export function groupCannedJobImportRows(lines: readonly CannedJobImportLine[]): {
  groups: CannedJobImportGroup[]
  errors: ImportRowError[]
} {
  /* Keyed without regard to letter case: "Oil change" and "oil change" are one
   * service, named as its first row spells it. */
  const byKey = new Map<string, CannedJobImportLine[]>()
  for (const entry of lines) {
    const key = entry.row.name.toLowerCase()
    byKey.set(key, [...(byKey.get(key) ?? []), entry])
  }
  const byName = new Map<string, CannedJobImportLine[]>()
  for (const rows of byKey.values()) {
    const first = rows[0]
    if (first) byName.set(first.row.name, rows)
  }

  const groups: CannedJobImportGroup[] = []
  const errors: ImportRowError[] = []
  for (const [name, rows] of byName) {
    const head = rows[0]
    if (!head) continue
    const problems = packageFieldConflicts(name, rows)
    const parsed = cannedJobCreate.safeParse({
      name,
      nameAr: head.row.nameAr,
      category: head.row.category,
      description: head.row.description,
      service: head.row.service,
      standardMinutes: head.row.standardMinutes,
      lines: rows.map(({ row }) => ({
        description: row.lineDescription,
        descriptionAr: row.lineDescriptionAr,
        kind: row.lineKind,
        qty: row.qty,
        unitPriceHalalas: row.unitPriceHalalas,
        partSku: row.partSku,
      })),
    })
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const [first, index, field] = issue.path
        const lineRow = first === 'lines' && typeof index === 'number' ? rows[index] : undefined
        problems.push(
          lineRow
            ? { line: lineRow.line, column: LINE_COLUMN[String(field)] ?? null, message: issue.message }
            : {
                line: head.line,
                column: first === undefined || first === 'lines' ? null : String(first),
                message: issue.message,
              },
        )
      }
    }
    if (parsed.success && problems.length === 0) groups.push({ line: head.line, input: parsed.data })
    else errors.push(...problems)
  }
  return { groups, errors: [...errors].sort((a, b) => a.line - b.line) }
}
