/** Data import (BLK-013): judging a CSV file row by row, and committing it
 *  all-or-nothing through each entity's own writer — plus the Odoo files
 *  (finance F1-08), which have their own judge in `odoo-import/`.
 *
 *  Every row is validated against the same contract schema a single create
 *  uses, and checked against the file and the existing records on the
 *  entity's unique keys, so a duplicate is a per-row error rather than a
 *  constraint failure half-way in. Queries live in `data-import.repository.ts`;
 *  the grants (the entity module's `c`, and `admin:c` for a real run) are
 *  checked by the route.
 */
import { ulid } from 'ulid'
import {
  CsvParseError,
  IMPORT_MAX_CHARS,
  IMPORT_MAX_ROWS,
  IMPORT_SPECS,
  checkImportHeaders,
  parseCsv,
  validateImportRow,
  type GenericImportEntity,
  type ImportResult,
  type ImportRowError,
  type OdooImportEntity,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { ApiError, badRequest, notFound } from '../../http/errors'
import { importOdooAccounts } from '../../odoo-import/accounts'
import { importOdooPartners } from '../../odoo-import/partners'
import { collectionByKey, type CollectionDef } from '../../registry'
import { WRITERS, type Writer } from '../../writers/writers'
import * as repo from './data-import.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

interface ValidRow {
  line: number
  input: Record<string, unknown>
  lookups: Record<string, string>
}

/** Where a generic import writes: the entity's collection and its writer. */
export interface ImportTarget {
  def: CollectionDef
  writer: Writer
}

/** The collection and writer behind a generic import entity. A missing one is
 *  a wiring fault, not a caller error, so it is a plain `Error`. */
export function importTarget(entity: GenericImportEntity): ImportTarget {
  const def = collectionByKey(entity)
  const writer = WRITERS[entity]
  if (!def || !writer) throw new Error(`import entity "${entity}" has no collection or writer`)
  return { def, writer }
}

function validationFailed(errorCount: number, rows: number): ApiError {
  return new ApiError(
    'validation_failed',
    `${errorCount} problem(s) in ${rows} row(s); nothing was imported. Run a dry run to see each one.`,
  )
}

/** Resolves the `lookup` columns (`IMPORT_SPECS`) to the ids the schema takes,
 *  under the caller's RLS, so a file from another system can link a vehicle to
 *  its owner by phone. A phone no live customer of this tenant has is a row
 *  error — never a vehicle silently imported without its owner. */
async function resolveLookups(tx: Tx, entity: GenericImportEntity, valid: ValidRow[], errors: ImportRowError[], rejected: Set<number>) {
  if (entity !== 'vehicles') return
  const phones = [...new Set(valid.map((row) => row.lookups.customerPhone).filter((v): v is string => !!v))]
  if (phones.length === 0) return
  const byPhone = new Map((await repo.findCustomersByPhone(tx, phones)).map((row) => [row.phone, row]))
  for (const row of valid) {
    const phone = row.lookups.customerPhone
    if (!phone || rejected.has(row.line)) continue
    if (row.input.customerId !== undefined) {
      errors.push({ line: row.line, column: 'customerPhone', message: 'give customerPhone or customerId, not both' })
      rejected.add(row.line)
      continue
    }
    const customer = byPhone.get(phone)
    if (!customer) {
      errors.push({ line: row.line, column: 'customerPhone', message: `no customer with phone "${phone}" (import customers first)` })
      rejected.add(row.line)
      continue
    }
    row.input.customerId = customer.id
    // The vehicle lists show `ownerName`, not a join, so a row that names its
    // owner only by phone takes the customer's name.
    if (!row.input.ownerName) row.input.ownerName = customer.name
  }
}

async function judge(
  tx: Tx,
  entity: GenericImportEntity,
  csv: string,
): Promise<{ result: Omit<ImportResult, 'dryRun' | 'created'>; valid: ValidRow[] }> {
  const spec = IMPORT_SPECS[entity]
  let doc
  try {
    doc = parseCsv(csv, { maxRows: IMPORT_MAX_ROWS, maxChars: IMPORT_MAX_CHARS })
  } catch (error) {
    if (error instanceof CsvParseError) throw badRequest(error.message, 'csv')
    throw error
  }
  const headerProblems = checkImportHeaders(spec, doc.headers)
  if (headerProblems.length > 0) {
    throw badRequest(
      `${headerProblems.join('; ')}. Accepted columns: ${spec.columns.map((c) => c.name).join(', ')}.`,
      'csv',
    )
  }

  const errors: ImportRowError[] = []
  const valid: ValidRow[] = []
  doc.rows.forEach((cells, index) => {
    const line = doc.lines[index] ?? index + 2
    const judged = validateImportRow(spec, doc.headers, cells, line)
    if (judged.input) valid.push({ line, input: judged.input, lookups: judged.lookups })
    else errors.push(...judged.errors)
  })

  /* Duplicates, within the file and against what already exists. */
  const rejected = new Set<number>()
  for (const key of repo.UNIQUE_KEYS[entity]) {
    const firstSeen = new Map<string, number>()
    const keyOf = (value: unknown): string | null =>
      typeof value === 'string' && value !== '' ? key.key(value) : null
    for (const row of valid) {
      const value = row.input[key.field]
      const k = keyOf(value)
      if (k === null) continue
      const prior = firstSeen.get(k)
      if (prior !== undefined) {
        errors.push({ line: row.line, column: key.field, message: `duplicates line ${prior} ("${String(value)}")` })
        rejected.add(row.line)
      } else {
        firstSeen.set(k, row.line)
      }
    }
    const values = [...firstSeen.keys()]
    if (values.length === 0) continue
    const existing = await repo.findExistingValues(tx, key, values)
    const taken = new Set(existing.map((row) => row.value))
    for (const row of valid) {
      const value = row.input[key.field]
      const k = keyOf(value)
      if (typeof value === 'string' && k !== null && taken.has(k) && !rejected.has(row.line)) {
        errors.push({ line: row.line, column: key.field, message: `a record with ${key.field} "${value}" already exists` })
        rejected.add(row.line)
      }
    }
  }

  /* References to records that must already exist. */
  for (const ref of repo.REFERENCES[entity] ?? []) {
    const values = [...new Set(valid.map((row) => row.input[ref.field]).filter((v): v is string => typeof v === 'string' && v !== ''))]
    if (values.length === 0) continue
    const known = new Set((await repo.findLiveValues(tx, ref, values)).map((row) => row.value))
    for (const row of valid) {
      const value = row.input[ref.field]
      if (typeof value === 'string' && value !== '' && !known.has(value) && !rejected.has(row.line)) {
        errors.push({ line: row.line, column: ref.field, message: `no ${ref.label} "${value}"` })
        rejected.add(row.line)
      }
    }
  }

  await resolveLookups(tx, entity, valid, errors, rejected)

  const accepted = valid.filter((row) => !rejected.has(row.line))
  errors.sort((a, b) => a.line - b.line)
  return {
    result: { entity, rows: doc.rows.length, valid: accepted.length, errors },
    valid: accepted,
  }
}

/** A generic import: judged, and — unless it is a dry run — written in full or
 *  not at all. Each insert goes through the entity's own writer, so a part's
 *  opening stock and a vehicle's owner default behave exactly as they do one at
 *  a time, and is audit-logged as a `create` with `source: 'import'`. */
export async function importRows(
  tx: Tx,
  principal: Principal,
  entity: GenericImportEntity,
  target: ImportTarget,
  csv: string,
  dryRun: boolean,
  meta: AuditMeta = {},
): Promise<ImportResult> {
  const { def, writer } = target
  const { result, valid } = await judge(tx, entity, csv)
  if (dryRun) return { ...result, dryRun: true, created: 0 } satisfies ImportResult
  if (result.errors.length > 0) throw validationFailed(result.errors.length, result.rows)

  for (const row of valid) {
    const columns = await writer.toColumns(row.input, { tx, principal }, null)
    const inserted = await repo.insertImportedRow(tx, def.table, {
      id: ulid(),
      orgId: principal.orgId,
      branchId: principal.branchId,
      ...columns,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    if (!inserted) throw notFound(def.entity)
    /* A writer's child rows, exactly as the generic create writes them. */
    if (writer.afterWrite) await writer.afterWrite({ tx, principal }, inserted, row.input, null)
    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: def.entity,
      entityId: String(inserted.id),
      after: inserted,
      source: 'import',
      ...meta,
    })
  }
  return { ...result, dryRun: false, created: valid.length } satisfies ImportResult
}

/** Finance F1-08: Odoo's own export files, judged by a bespoke importer
 *  (`odoo-import/`) that matches rows to what an earlier run made, so a
 *  second run updates and never duplicates. Same all-or-nothing real run as a
 *  generic import.
 *
 *  `meta` is a full `RequestMeta` rather than `AuditMeta`, because the Odoo
 *  importers take one for the audit rows they write themselves. */
export async function importOdoo(
  tx: Tx,
  principal: Principal,
  entity: OdooImportEntity,
  csv: string,
  dryRun: boolean,
  meta: RequestMeta,
) {
  const run = entity === 'odoo-accounts' ? importOdooAccounts : importOdooPartners
  const result = await run(tx, principal, meta, csv, dryRun)
  if (!dryRun && result.errors.length > 0) throw validationFailed(result.errors.length, result.rows)
  if (!dryRun) {
    await writeAudit(tx, {
      actor: principal,
      action: 'import',
      entity: entity === 'odoo-accounts' ? 'account' : 'partner',
      entityId: null,
      after: { entity, rows: result.rows, created: result.created, groupsCreated: result.groupsCreated, updated: result.updated, unchanged: result.unchanged, skipped: result.skipped, archived: result.archived },
      source: 'import',
      ...meta,
    })
  }
  return result
}
