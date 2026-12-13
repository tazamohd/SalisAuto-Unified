/** `POST /data-import/:entity` — bulk CSV import with validation and a dry run
 *  (BLK-013, Data Import/Export).
 *
 *  The export half already exists and is reused rather than restated:
 *  `GET /{collection}/export` (`routes/collections.ts`) is gated on the `x`
 *  grant, redacts by role, and writes an `export` audit entry. What was missing
 *  was the import half; this is it.
 *
 *  **How a file is judged.** The body is `{ csv }`. The CSV is parsed by the
 *  contract's RFC 4180 reader (quotes, escaped quotes, CRLF, BOM), its header
 *  checked against the entity's column list (an unknown column is refused, not
 *  ignored), and every row coerced and validated against **the same contract
 *  schema `POST /{collection}` uses** — an import can never accept a row a
 *  single create would refuse. Rows are also checked against each other and
 *  against existing records on the entity's unique keys (a customer's phone, a
 *  vehicle's plate and VIN, a part's SKU, an employee's number), so a duplicate is reported as a
 *  per-row error rather than discovered as a constraint failure half-way in.
 *
 *  **Dry run.** `?dryRun=true` does all of the above and writes nothing: the
 *  response says how many rows would be created and lists every row's errors.
 *
 *  **Real run.** All-or-nothing, in one transaction. If any row has any error
 *  the request is refused (422) and nothing is written; otherwise every row is
 *  inserted through the entity's own writer (`WRITERS`) — so a part's opening
 *  stock and a vehicle's owner default behave exactly as they do one at a time
 *  — and each insert is audit-logged as a `create` with `source: 'import'`. A
 *  unique-key collision the pre-check could not see (a row in a branch the
 *  caller's scope does not reach) aborts the whole transaction as a 409.
 *
 *  **Who.** A dry run needs the entity module's own `c` grant — the grant that
 *  authorises creating one such record. A real run needs that *and*
 *  `admin:c`: writing a thousand records in one request is an administrative
 *  act, not a bigger version of the front-desk one, so a branch manager
 *  (`admin:v`) may check a file but only the owner commits it. No cell of the
 *  matrix moves.
 *
 *  **Odoo files (finance F1-08).** `odoo-accounts` and `odoo-partners` are the
 *  same route with a bespoke judge (`odoo-import/`): Odoo's own headers, rows
 *  matched to what an earlier run made through `odoo_external_ids`, so a second
 *  run updates and never duplicates. A dry run needs `accounting:c` or
 *  `admin:c`; a real run needs `admin:c` (no role holds both letters).
 *
 *  **Service packages.** `canned-jobs` is the same route with its own judge
 *  (`data-import/canned-jobs.ts`): one row is one line of a package, and the
 *  rows sharing a name are written as one canned job with its lines. Same
 *  grants (`estimates:c`, plus `admin:c` to commit), same all-or-nothing run.
 *
 *  **Limits.** 1,000 rows and 1,000,000 characters per file
 *  (`IMPORT_MAX_ROWS`/`IMPORT_MAX_CHARS`); a larger migration is several files.
 */
import { inArray } from 'drizzle-orm'
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  CANNED_JOB_IMPORT_ENTITY,
  IMPORT_MAX_CHARS,
  IMPORT_SPECS,
  importEntity,
  importRequest,
  isOdooImportEntity,
  validateImportRow,
  type GenericImportEntity,
  type ImportResult,
  type ImportRowError,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { importCannedJobs } from '../data-import/canned-jobs'
import { readImportFile } from '../data-import/read'
import { customers, employees, parts, vehicles } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { env } from '../env'
import { ApiError, badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { importOdooAccounts } from '../odoo-import/accounts'
import { importOdooPartners } from '../odoo-import/partners'
import { collectionByKey } from '../registry'
import { granted, requirePermission } from '../security/permissions'
import { WRITERS } from '../writers'

export interface DataImportDeps {
  db: Database
}

/** The columns a record must be unique on, per entity, and where to look. */
const UNIQUE_KEYS: Record<GenericImportEntity, { field: string; column: PgColumn; table: PgTable }[]> = {
  customers: [{ field: 'phone', column: customers.phone, table: customers }],
  vehicles: [
    { field: 'plate', column: vehicles.plate, table: vehicles },
    { field: 'vin', column: vehicles.vin, table: vehicles },
  ],
  parts: [{ field: 'sku', column: parts.sku, table: parts }],
  employees: [{ field: 'employeeNumber', column: employees.employeeNumber, table: employees }],
}

interface ValidRow {
  line: number
  input: Record<string, unknown>
}

async function judge(
  tx: Tx,
  entity: GenericImportEntity,
  csv: string,
): Promise<{ result: Omit<ImportResult, 'dryRun' | 'created'>; valid: ValidRow[] }> {
  const spec = IMPORT_SPECS[entity]
  const doc = readImportFile(spec, csv)

  const errors: ImportRowError[] = []
  const valid: ValidRow[] = []
  doc.rows.forEach((cells, index) => {
    const line = doc.lines[index] ?? index + 2
    const judged = validateImportRow(spec, doc.headers, cells, line)
    if (judged.input) valid.push({ line, input: judged.input })
    else errors.push(...judged.errors)
  })

  /* Duplicates, within the file and against what already exists. */
  const rejected = new Set<number>()
  for (const key of UNIQUE_KEYS[entity]) {
    const firstSeen = new Map<string, number>()
    for (const row of valid) {
      const value = row.input[key.field]
      if (typeof value !== 'string' || value === '') continue
      const prior = firstSeen.get(value)
      if (prior !== undefined) {
        errors.push({ line: row.line, column: key.field, message: `duplicates line ${prior} ("${value}")` })
        rejected.add(row.line)
      } else {
        firstSeen.set(value, row.line)
      }
    }
    const values = [...firstSeen.keys()]
    if (values.length === 0) continue
    const existing = (await tx
      .select({ value: key.column })
      .from(key.table)
      .where(inArray(key.column, values))) as { value: string | null }[]
    const taken = new Set(existing.map((row) => row.value))
    for (const row of valid) {
      const value = row.input[key.field]
      if (typeof value === 'string' && taken.has(value) && !rejected.has(row.line)) {
        errors.push({ line: row.line, column: key.field, message: `a record with ${key.field} "${value}" already exists` })
        rejected.add(row.line)
      }
    }
  }

  const accepted = valid.filter((row) => !rejected.has(row.line))
  errors.sort((a, b) => a.line - b.line)
  return {
    result: { entity, rows: doc.rows.length, valid: accepted.length, errors },
    valid: accepted,
  }
}

export function registerDataImportRoutes(app: FastifyInstance, deps: DataImportDeps): void {
  /* JSON-escaping can roughly double a CSV's length, so the body ceiling sits
   * above the character limit the contract enforces on the CSV itself. */
  app.post('/data-import/:entity', { bodyLimit: IMPORT_MAX_CHARS * 3 }, async (request) => {
    const principal = principalOf(request)
    const entityParsed = importEntity.safeParse((request.params as { entity: string }).entity)
    if (!entityParsed.success) throw notFound('Import entity')
    const entity = entityParsed.data
    const spec = IMPORT_SPECS[entity]
    const dryRun = String((request.query as { dryRun?: string }).dryRun ?? 'false') === 'true'

    if (isOdooImportEntity(entity)) {
      /* Odoo files (finance F1-08). The accountant holds `accounting:c` but not
       * `admin:c`; the owner the reverse. So the check is the accountant's, or
       * the owner's, and committing is the owner's alone: no role holds both
       * letters, and requiring both would make a real run impossible. */
      if (!dryRun) {
        requirePermission(principal, 'admin', 'c')
        /* P0-1 (O1): the importer matches account groups by code prefix and
         * renames the group it lands on, which has renamed real groups
         * (Equity → "Expenses"). Until the matching is reworked, a real run
         * needs ODOO_IMPORT_ENABLED=true; the dry run stays open because it
         * writes nothing and is how the rework is being judged. The refusal
         * is bilingual so the screen can show either language as-is. */
        if (!env().ODOO_IMPORT_ENABLED) {
          throw new ApiError('forbidden', 'Import is temporarily disabled while we improve it.', {
            messages: {
              en: 'Import is temporarily disabled while we improve it.',
              ar: 'الاستيراد معطّل مؤقتًا أثناء تحسينه.',
            },
          })
        }
      } else if (granted(spec.module, 'c', principal.role, principal.permissionMatrix)) requirePermission(principal, spec.module, 'c')
      else requirePermission(principal, 'admin', 'c')
    } else {
      requirePermission(principal, spec.module, 'c')
      if (!dryRun) requirePermission(principal, 'admin', 'c')
    }

    const body = importRequest.safeParse(request.body ?? {})
    if (!body.success) {
      const issue = body.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid import.', issue?.path.join('.'))
    }

    /* Finance F1-08: Odoo's own export files, judged by a bespoke importer
     * (`odoo-import/`) that matches rows to what an earlier run made, so a
     * second run updates and never duplicates. Same switch, same grants, same
     * all-or-nothing real run. */
    if (isOdooImportEntity(entity)) {
      return withTenant(deps.db, principal, async (tx) => {
        const run = entity === 'odoo-accounts' ? importOdooAccounts : importOdooPartners
        const result = await run(tx, principal, metaOf(request), body.data.csv, dryRun)
        if (!dryRun && result.errors.length > 0) {
          throw new ApiError(
            'validation_failed',
            `${result.errors.length} problem(s) in ${result.rows} row(s); nothing was imported. Run a dry run to see each one.`,
          )
        }
        if (!dryRun) {
          await writeAudit(tx, {
            actor: principal,
            action: 'import',
            entity: entity === 'odoo-accounts' ? 'account' : 'partner',
            entityId: null,
            after: { entity, rows: result.rows, created: result.created, groupsCreated: result.groupsCreated, updated: result.updated, unchanged: result.unchanged, skipped: result.skipped, archived: result.archived },
            source: 'import',
            ...metaOf(request),
          })
        }
        return result
      })
    }

    /* Service packages: one row per line, written as canned jobs with their
     * lines by the writer `POST /canned-jobs` uses. */
    if (entity === CANNED_JOB_IMPORT_ENTITY) {
      return withTenant(deps.db, principal, async (tx) => {
        const result = await importCannedJobs(tx, principal, metaOf(request), body.data.csv, dryRun)
        if (!dryRun && result.errors.length > 0) {
          throw new ApiError(
            'validation_failed',
            `${result.errors.length} problem(s) in ${result.rows} row(s); nothing was imported. Run a dry run to see each one.`,
          )
        }
        return result
      })
    }

    const def = collectionByKey(entity)
    const writer = WRITERS[entity]
    if (!def || !writer) throw new Error(`import entity "${entity}" has no collection or writer`)

    return withTenant(deps.db, principal, async (tx) => {
      const { result, valid } = await judge(tx, entity, body.data.csv)
      if (dryRun) return { ...result, dryRun: true, created: 0 } satisfies ImportResult
      if (result.errors.length > 0) {
        throw new ApiError(
          'validation_failed',
          `${result.errors.length} problem(s) in ${result.rows} row(s); nothing was imported. Run a dry run to see each one.`,
        )
      }

      /* Rows that state their own unique key are written first, so a number
       * the writer assigns to a blank one (an employee number) can never take
       * a value a later row of the same file has claimed. */
      const statesKeys = (input: unknown) =>
        UNIQUE_KEYS[entity].every((key) => Boolean((input as Record<string, unknown>)[key.field]))
      const ordered = [...valid.filter((row) => statesKeys(row.input)), ...valid.filter((row) => !statesKeys(row.input))]
      for (const row of ordered) {
        const columns = await writer.toColumns(row.input, { tx, principal }, null)
        const [inserted] = (await tx
          .insert(def.table)
          .values({
            id: ulid(),
            orgId: principal.orgId,
            branchId: principal.branchId,
            ...columns,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          } as never)
          .returning()) as unknown as Record<string, unknown>[]
        if (!inserted) throw notFound(def.entity)
        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: def.entity,
          entityId: String(inserted.id),
          after: inserted,
          source: 'import',
          ...metaOf(request),
        })
      }
      return { ...result, dryRun: false, created: valid.length } satisfies ImportResult
    })
  })
}
