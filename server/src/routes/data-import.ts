/** Customer CSV import — dry run, then commit (BLK-013 wave 2, pack AH).
 *
 *  `POST /import/customers?mode=dry-run|commit` with `{ csv }`. One collection,
 *  on purpose: customers are the records a workshop moving to SALIS most needs
 *  to bring with it, and their writer has no side effects beyond the row. Other
 *  collections stay export-only (the audited `GET /{collection}/export`) until
 *  someone decides what importing them should mean.
 *
 *  - **Every row goes through the existing customer schema** (`customerCreate`,
 *    the same one `POST /customers` parses) and the existing writer's
 *    `toColumns`, so an imported customer is indistinguishable from one typed
 *    into the form. Nothing is coerced beyond trimming and treating an empty
 *    cell as absent.
 *  - **Errors are per row and per field**, numbered by the line in the file, so
 *    the person importing can fix the spreadsheet rather than guess.
 *    Duplicates are errors too: a phone repeated inside the file, or one
 *    already on a customer this caller can see (the organization-wide unique
 *    index is the backstop for one they cannot, as a 409).
 *  - **Commit is all or nothing.** It re-runs the whole validation inside the
 *    write transaction and, if any row fails, answers 422 with the same report
 *    and writes nothing — a half-imported file is worse than none. Each row is
 *    audited as a `create` with `source: 'import'`, plus one `import` row for
 *    the batch.
 *
 *  Gated on `customers:c` — importing customers is creating customers.
 */
import { inArray, isNull, and } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  CUSTOMER_IMPORT_COLUMNS,
  CUSTOMER_IMPORT_MAX_ROWS,
  customerCreate,
  customerImportRequest,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { customers } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { ApiError, badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { WRITERS } from '../writers'

export interface DataImportDeps {
  db: Database
}

export interface ImportRowError {
  /** The line in the file (the header is line 1). */
  line: number
  field: string | null
  message: string
}

/** RFC 4180: quoted fields, doubled quotes, CRLF or LF, a trailing newline. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const input = text.replace(/^﻿/, '')
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!
    if (quoted) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += ch
      continue
    }
    if (ch === '"' && field === '') quoted = true
    else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && input[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += ch
  }
  if (quoted) throw badRequest('The file ends inside a quoted field.', 'csv')
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => !(r.length === 1 && r[0]!.trim() === ''))
}

interface Prepared {
  line: number
  input: Record<string, unknown>
}

interface Report {
  totalRows: number
  validRows: number
  errors: ImportRowError[]
  unknownColumns: string[]
  prepared: Prepared[]
}

async function validate(tx: Tx, csv: string): Promise<Report> {
  const rows = parseCsv(csv)
  if (rows.length === 0) throw badRequest('The file is empty.', 'csv')
  const header = rows[0]!.map((h) => h.trim().toLowerCase())
  for (const required of ['name', 'phone']) {
    if (!header.includes(required)) throw badRequest(`The header row has no "${required}" column.`, 'csv')
  }
  const known = new Set<string>(CUSTOMER_IMPORT_COLUMNS)
  const unknownColumns = header.filter((h) => h !== '' && !known.has(h))
  const data = rows.slice(1)
  if (data.length === 0) throw badRequest('The file has a header row but no customers.', 'csv')
  if (data.length > CUSTOMER_IMPORT_MAX_ROWS) {
    throw badRequest(`At most ${CUSTOMER_IMPORT_MAX_ROWS} customers per import; this file has ${data.length}.`, 'csv')
  }

  const errors: ImportRowError[] = []
  const prepared: Prepared[] = []
  const phoneFirstLine = new Map<string, number>()

  data.forEach((cells, index) => {
    const line = index + 2
    const record: Record<string, unknown> = {}
    header.forEach((column, i) => {
      if (!known.has(column)) return
      const value = (cells[i] ?? '').trim()
      if (value !== '') record[column] = value
    })
    const parsed = customerCreate.safeParse(record)
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push({ line, field: issue.path.join('.') || null, message: issue.message })
      }
      return
    }
    const phone = parsed.data.phone.trim()
    const earlier = phoneFirstLine.get(phone)
    if (earlier !== undefined) {
      errors.push({ line, field: 'phone', message: `The same phone is already on line ${earlier} of this file.` })
      return
    }
    phoneFirstLine.set(phone, line)
    prepared.push({ line, input: parsed.data as Record<string, unknown> })
  })

  /* Phones already on a customer this caller can see. */
  const phones = [...phoneFirstLine.keys()]
  if (phones.length > 0) {
    const existing = await tx
      .select({ phone: customers.phone })
      .from(customers)
      .where(and(inArray(customers.phone, phones), isNull(customers.deletedAt)))
    const taken = new Set(existing.map((r) => r.phone))
    for (let i = prepared.length - 1; i >= 0; i--) {
      const item = prepared[i]!
      if (taken.has(String(item.input.phone).trim())) {
        errors.push({ line: item.line, field: 'phone', message: 'A customer with this phone already exists.' })
        prepared.splice(i, 1)
      }
    }
  }

  errors.sort((a, b) => a.line - b.line)
  return { totalRows: data.length, validRows: prepared.length, errors, unknownColumns, prepared }
}

export function registerDataImportRoutes(app: FastifyInstance, deps: DataImportDeps): void {
  app.post('/import/customers', { bodyLimit: 3 * 1024 * 1024 }, async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'c')
    const mode = (request.query as { mode?: string }).mode ?? 'dry-run'
    if (mode !== 'dry-run' && mode !== 'commit') throw badRequest('mode must be dry-run or commit.', 'mode')
    const body = customerImportRequest.safeParse(request.body)
    if (!body.success) {
      const issue = body.error.issues[0]
      throw badRequest(issue?.message ?? 'Expected { csv }.', 'csv')
    }

    return withTenant(deps.db, principal, async (tx) => {
      const report = await validate(tx, body.data.csv)
      const summary = {
        mode,
        totalRows: report.totalRows,
        validRows: report.validRows,
        errors: report.errors,
        unknownColumns: report.unknownColumns,
        created: 0,
      }
      if (mode === 'dry-run') return summary
      if (report.errors.length > 0) {
        /* Nothing is written; the report says why. Thrown so the transaction
         * rolls back even though nothing was inserted yet. */
        throw new ImportRefused(summary)
      }

      const writer = WRITERS.customers!
      const createdIds: string[] = []
      for (const item of report.prepared) {
        const columns = await writer.toColumns(item.input, { tx, principal }, null)
        const id = ulid()
        const [row] = await tx
          .insert(customers)
          .values({
            id,
            orgId: principal.orgId,
            branchId: principal.branchId,
            ...(columns as Record<string, unknown>),
            createdBy: principal.userId,
            updatedBy: principal.userId,
          } as never)
          .returning()
        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'customer',
          entityId: id,
          after: row,
          source: 'import',
          ...metaOf(request),
        })
        createdIds.push(id)
      }
      await writeAudit(tx, {
        actor: principal,
        action: 'import',
        entity: 'customer',
        entityId: null,
        after: { collection: 'customers', format: 'csv', rowCount: createdIds.length },
        source: 'import',
        ...metaOf(request),
      })
      reply.code(201)
      return { ...summary, created: createdIds.length }
    })
  })
}

/** A commit refused for row errors: 422, with the full report on the body so
 *  an API client can show the same per-row list the dry run would have. */
class ImportRefused extends ApiError {
  constructor(private readonly report: unknown) {
    super('rule_violated', 'Nothing was imported: fix the rows listed and try again.')
  }

  override toBody(requestId?: string) {
    const body = super.toBody(requestId)
    return { error: { ...body.error, report: this.report } }
  }
}
