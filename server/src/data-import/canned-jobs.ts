/** The service-package import (`POST /data-import/canned-jobs`).
 *
 *  One row of the file is one line of a package — a labour fee or a part — and
 *  the rows that share a `name` are one package (`groupCannedJobImportRows` in
 *  the contract). Each package is validated against `cannedJobCreate`, the
 *  schema `POST /canned-jobs` uses, and written by `createCannedJob`, the
 *  writer that route uses, so its price is the server's sum of its lines and
 *  never a figure read from the file.
 *
 *  Two checks need the database and are reported as row errors rather than
 *  discovered half-way in:
 *
 *  - **A name that already exists.** Nothing in the schema makes a package's
 *    name unique, but a file imported twice would silently double the catalog,
 *    so a package whose name is already in use is refused.
 *  - **A standard job time already claimed.** One package per organization may
 *    state the standard time for a service
 *    (`canned_jobs_standard_service_idx`); a second claim, in the file or
 *    against an existing package, is named here instead of surfacing as a
 *    constraint failure.
 *
 *  Same grants and the same all-or-nothing real run as every other import; the
 *  route decides both.
 */
import { and, inArray, isNotNull, isNull, sql } from 'drizzle-orm'
import {
  CANNED_JOB_IMPORT_ENTITY,
  IMPORT_SPECS,
  groupCannedJobImportRows,
  validateImportRow,
  type CannedJobImportGroup,
  type CannedJobImportLine,
  type CannedJobImportRow,
  type ImportResult,
  type ImportRowError,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { createCannedJob } from '../canned-job-writer'
import { cannedJobs } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import type { RequestMeta } from '../http/context'
import { readImportFile } from './read'

/** Packages claiming the standard job time for a service another package —
 *  earlier in the file, or already stored — has claimed. */
async function standardTimeClashes(tx: Tx, groups: readonly CannedJobImportGroup[]): Promise<ImportRowError[]> {
  const claims = groups.filter((g) => g.input.service !== undefined && g.input.standardMinutes !== undefined)
  const services = [...new Set(claims.map((g) => g.input.service as string))]
  if (services.length === 0) return []
  const stored = await tx
    .select({ service: cannedJobs.service })
    .from(cannedJobs)
    .where(and(inArray(cannedJobs.service, services), isNotNull(cannedJobs.standardMinutes), isNull(cannedJobs.deletedAt)))
  const taken = new Set(stored.map((row) => row.service))

  const firstSeen = new Map<string, number>()
  const errors: ImportRowError[] = []
  for (const group of claims) {
    const service = group.input.service as string
    const prior = firstSeen.get(service)
    if (taken.has(service)) {
      errors.push({
        line: group.line,
        column: 'standardMinutes',
        message: `another service already states the standard time for "${service}"`,
      })
    } else if (prior !== undefined) {
      errors.push({
        line: group.line,
        column: 'standardMinutes',
        message: `line ${prior} already states the standard time for "${service}"`,
      })
    } else {
      firstSeen.set(service, group.line)
    }
  }
  return errors
}

async function existingNameClashes(tx: Tx, groups: readonly CannedJobImportGroup[]): Promise<ImportRowError[]> {
  if (groups.length === 0) return []
  const stored = await tx
    .select({ name: cannedJobs.name })
    .from(cannedJobs)
    .where(
      and(
        inArray(sql`lower(${cannedJobs.name})`, groups.map((g) => g.input.name.toLowerCase())),
        isNull(cannedJobs.deletedAt),
      ),
    )
  const taken = new Set(stored.map((row) => row.name.toLowerCase()))
  return groups
    .filter((g) => taken.has(g.input.name.toLowerCase()))
    .map((g) => ({ line: g.line, column: 'name', message: `a service named "${g.input.name}" already exists` }))
}

export async function importCannedJobs(
  tx: Tx,
  principal: Principal,
  meta: RequestMeta,
  csv: string,
  dryRun: boolean,
): Promise<ImportResult> {
  const spec = IMPORT_SPECS[CANNED_JOB_IMPORT_ENTITY]
  const doc = readImportFile(spec, csv)

  const rowErrors: ImportRowError[] = []
  const lines: CannedJobImportLine[] = []
  /* Services with a row that could not be read. What is left of such a
   * service is not the service the file describes, so it is neither counted
   * as valid nor checked further. */
  const broken = new Set<string>()
  const nameAt = doc.headers.indexOf('name')
  doc.rows.forEach((cells, index) => {
    const line = doc.lines[index] ?? index + 2
    const judged = validateImportRow(spec, doc.headers, cells, line)
    if (judged.input) {
      lines.push({ line, row: judged.input as CannedJobImportRow })
    } else {
      rowErrors.push(...judged.errors)
      broken.add((cells[nameAt] ?? '').trim().toLowerCase())
    }
  })

  const grouped = groupCannedJobImportRows(lines)
  const whole = grouped.groups.filter((g) => !broken.has(g.input.name.toLowerCase()))
  const nameClashes = await existingNameClashes(tx, whole)
  const named = new Set(nameClashes.map((e) => e.line))
  const timeClashes = await standardTimeClashes(tx, whole.filter((g) => !named.has(g.line)))
  const clashes = [...nameClashes, ...timeClashes]
  const rejected = new Set(clashes.map((e) => e.line))
  const accepted = whole.filter((g) => !rejected.has(g.line))
  const errors = [...rowErrors, ...grouped.errors, ...clashes].sort((a, b) => a.line - b.line)
  const result = { entity: CANNED_JOB_IMPORT_ENTITY, rows: doc.rows.length, valid: accepted.length, errors } as const

  /* A real run with any problem writes nothing; the route turns that into
   * the 422 every import answers with. */
  if (dryRun || errors.length > 0) return { ...result, dryRun, created: 0 }

  for (const group of accepted) {
    const row = await createCannedJob(tx, principal, group.input)
    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: 'canned_job',
      entityId: String(row.id),
      after: row,
      source: 'import',
      ...meta,
    })
  }
  return { ...result, dryRun: false, created: accepted.length }
}
