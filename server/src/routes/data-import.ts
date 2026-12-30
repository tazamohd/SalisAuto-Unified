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
 *  vehicle's plate and VIN, a part's SKU), so a duplicate is reported as a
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
 *  **Service packages.** `canned-jobs` takes one row per labour fee or part;
 *  the rows sharing a `name` become one canned job, priced and written by the
 *  service `POST /canned-jobs` uses (`modules/data-import/canned-jobs.ts`).
 *
 *  **Migration columns.** Beyond the create schema's own fields, a vehicle row
 *  may name its owner by `customerPhone`, resolved to `customerId` under the
 *  caller's RLS, and a part's `zoneCode` is checked against live zones on the
 *  dry run — so a file exported from another system, which knows phones and
 *  codes but never our ids, is judged row by row. The template pack built on
 *  these specs is `docs/data-import/`.
 *
 *  **Limits.** 1,000 rows and 1,000,000 characters per file
 *  (`IMPORT_MAX_ROWS`/`IMPORT_MAX_CHARS`); a larger migration is several files.
 *
 *  The rules live in `modules/data-import/data-import.service.ts` and the
 *  queries in `data-import.repository.ts`; this file is the HTTP layer.
 */
import type { FastifyInstance } from 'fastify'
import {
  CANNED_JOB_IMPORT_ENTITY,
  IMPORT_MAX_CHARS,
  IMPORT_SPECS,
  importEntity,
  importRequest,
  isOdooImportEntity,
} from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { env } from '../env'
import { ApiError, badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { granted, requirePermission } from '../security/permissions'
import * as dataImport from '../modules/data-import/data-import.service'
import { importCannedJobs } from '../modules/data-import/canned-jobs'

export interface DataImportDeps {
  db: Database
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
      return withTenant(deps.db, principal, (tx) =>
        dataImport.importOdoo(tx, principal, entity, body.data.csv, dryRun, metaOf(request)),
      )
    }

    /* Service packages: one row is one line of a package; rows
     * sharing a name become one canned job, priced by the same service
     * `POST /canned-jobs` uses. Same grants, same all-or-nothing run. */
    if (entity === CANNED_JOB_IMPORT_ENTITY) {
      return withTenant(deps.db, principal, (tx) =>
        importCannedJobs(tx, principal, metaOf(request), body.data.csv, dryRun),
      )
    }

    const target = dataImport.importTarget(entity)

    return withTenant(deps.db, principal, (tx) =>
      dataImport.importRows(tx, principal, entity, target, body.data.csv, dryRun, metaOf(request)),
    )
  })
}
