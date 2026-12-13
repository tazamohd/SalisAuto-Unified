/** The uniform part of every collection: list, get, create, update, delete and
 *  the two bulk operations.
 *
 *  Each handler does the same six things in the same order — authorise, open a
 *  tenant transaction, validate, apply, audit, present — because a route that
 *  does them in its own order is a route where one of them is missing.
 */
import type { Notifier } from '../notify/events'
import { and, eq, getTableColumns, inArray, isNull, sql } from 'drizzle-orm'
import type { SQL } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {  bulkDeleteBody,
  bulkUpdateBody,
  IF_MATCH_VERSION_HEADER,
  SERVER_OWNED_KEYS,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { markPlatformReadRecorded, notePlatformRead } from '../audit/platform-reads'
import type { Database } from '../db/client'
import { customers, diagCopies, diagFindings, diagLabour, diagParts, diagStages, estimates, jobCards, vehicles } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import type { MessagingTransport } from '../integrations/messaging'
import { badRequest, forbidden, notFound, versionConflict } from '../http/errors'
import { metaOf, parseListQuery, principalOf } from '../http/context'
import { findOne, listRows } from '../query'
import { COLLECTIONS, REDACTIONS, type CollectionDef } from '../registry'
import { hasPermission, redact, requirePermission } from '../security/permissions'
import { assertNotImpersonating } from '../security/impersonation'
import { WRITERS, type Writer } from '../writers'

/** Collections whose **creation** is owned by a bespoke router.
 *
 *  The generic router registers `POST /<path>` for every writable collection.
 *  `branches` is created by `routes/branches.ts` instead, because the
 *  uniform create stamps `branch_id` from the caller's token (so a branch
 *  would belong to the branch the caller was standing in) and gates creation on
 *  `dashboard:c`, a grant no operating role holds. Fastify refuses to boot on
 *  two handlers for one method and URL, so the uniform create is skipped for
 *  these and the bespoke router registers it. The list, the read and the edit
 *  stay here — only the create moves.
 */
const BESPOKE_CREATE: ReadonlySet<string> = new Set(['branches'])

export interface RouteDeps {
  db: Database
  /** Files the product events a route causes (`notify/events.ts`). Optional:
   *  a route registered without one simply files nothing. */
  notifier?: Notifier
  /** CC-08: the messaging boundary the service-move notifications go through.
   *  Optional: absent means no external message is attempted, the in-app inbox
   *  row is still filed. */
  messaging?: MessagingTransport
}

/** The bulk-egress ceiling. An export larger than this is served truncated —
 *  with `X-Export-Truncated: true` and a logged warning — rather than quietly
 *  cut off. The number is a memory/latency guard, not a permission: whoever
 *  holds `x` may pull the whole table, but one request materialising millions of
 *  rows into a string would take the process down, and a spreadsheet silently
 *  missing its tail is worse than one that admits it is incomplete. */
const MAX_EXPORT_ROWS = 50_000
/** Gather the export in full pages at the contract's list ceiling. */
const EXPORT_PAGE_SIZE = 200

/* A field must be CSV-quoted when it carries the delimiter, a quote or a line
 * break; a field is a spreadsheet-formula risk when it *starts* with one of the
 * trigger characters. The two are different problems and are handled in that
 * order below. */
const CSV_NEEDS_QUOTING = /[",\n\r]/
const CSV_FORMULA_LEAD = /^[=+\-@\t\r]/

/** One CSV cell, hardened against both delimiter corruption and formula
 *  injection.
 *
 *  Two escaping problems are routinely conflated; this keeps them apart:
 *
 *  1. **RFC 4180 quoting.** A value containing a comma, a double quote or a
 *     newline is wrapped in double quotes and its own quotes doubled, so the
 *     column structure survives a round-trip through any conforming parser.
 *
 *  2. **Formula injection (OWASP).** A cell whose first character is `=`, `+`,
 *     `-`, `@`, a tab or a carriage return is executed as a formula the instant
 *     Excel / Google Sheets / LibreOffice opens the file — `=cmd|'/c calc'!A1`,
 *     `=HYPERLINK(...)`, `@SUM(...)`. An export of customer names, notes and
 *     phone numbers is precisely a channel for attacker-controlled text, so the
 *     value is neutralised by prefixing a single quote, which those apps strip
 *     on display but never evaluate. This is deliberately conservative: a
 *     legitimate negative number or a `+966…` phone becomes `'-5` / `'+966…`,
 *     which the guidance accepts as the price of not shipping live formulas.
 *
 *  The formula guard runs on the *logical* value first, so the quote lands
 *  inside any RFC-4180 quoting rather than outside it where a parser could peel
 *  it back off. */
function csvCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  let text = typeof value === 'object' ? JSON.stringify(value) : String(value)
  if (CSV_FORMULA_LEAD.test(text)) text = `'${text}`
  if (CSV_NEEDS_QUOTING.test(text)) text = `"${text.replace(/"/g, '""')}"`
  return text
}

/** Serialise presented rows to a CSV document (CRLF line endings, per RFC 4180).
 *
 *  The header is the **stable union** of every presented row's keys in
 *  first-seen order: a column that only some rows carry (a redacted field nulled
 *  for one row, an optional attribute) still gets a heading and every row lines
 *  up under it. The rows are already through `presentRow`, so a field a role may
 *  not see arrives as `null` and serialises to an empty cell — the redaction is
 *  honoured here for free rather than re-implemented. Rows that present as an
 *  array (the `services` tuple) fall back to their positional keys. */
export function toCsv(rows: readonly unknown[]): string {
  const keys: string[] = []
  const seen = new Set<string>()
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key)
        keys.push(key)
      }
    }
  }

  const lines: string[] = [keys.map(csvCell).join(',')]
  for (const row of rows) {
    const record = row && typeof row === 'object' ? (row as Record<string, unknown>) : {}
    lines.push(keys.map((key) => csvCell(record[key])).join(','))
  }
  return `${lines.join('\r\n')}\r\n`
}

/** Applies field-level redaction on the way out, so a value a role may not see
 *  never reaches the wire — hiding it in the client would have been too late. */
export function presentRow(def: CollectionDef, principal: Principal, row: Record<string, unknown>) {
  const presented = def.present(row)
  if (presented === null || typeof presented !== 'object' || Array.isArray(presented)) {
    return presented
  }
  /* `redact` is called even when this collection declares no rules of its own:
   * it also applies `GLOBAL_REDACTIONS`, the module-independent sweep that makes
   * the two otherwise-dead `FIELD_RULES` entries fire the day a payload starts
   * carrying a salary or a branch P&L figure (F-005). */
  return redact(principal, presented as Record<string, unknown>, REDACTIONS[def.key])
}

function tenantColumns(def: CollectionDef, principal: Principal) {
  const cols = getTableColumns(def.table) as unknown as Record<string, PgColumn>
  const values: Record<string, unknown> = {}
  if (cols.orgId) values.orgId = principal.orgId
  if (cols.branchId) values.branchId = principal.branchId
  return values
}

/** The owning customer, for a row a self-scoped principal creates.
 *
 *  A customer booking an appointment sends a name, not an id — and must not be
 *  able to send an id, or one customer could file a booking against another.
 *  So the server writes the link from the principal, and `r_self`'s WITH CHECK
 *  refuses the insert if it somehow disagrees. Spread *after* the parsed body,
 *  so this is the last word on the column rather than a default the request
 *  could talk over. */
function selfColumns(def: CollectionDef, principal: Principal) {
  if (principal.scope !== 'self' || !principal.customerId) return {}
  const cols = getTableColumns(def.table) as unknown as Record<string, PgColumn>
  return cols.customerId ? { customerId: principal.customerId } : {}
}

/** A body that tries to set `orgId`, `version` or `createdBy` is not a
 *  validation slip — it is an attempt to write a column the server owns, and
 *  it is refused rather than quietly stripped, so the caller learns. */
function rejectServerOwnedKeys(body: unknown): void {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return
  for (const key of Object.keys(body as Record<string, unknown>)) {
    if ((SERVER_OWNED_KEYS as readonly string[]).includes(key)) {
      throw badRequest(`"${key}" is set by the server and cannot be sent.`, key)
    }
  }
}

function parseOr422(schema: Writer['create'], body: unknown) {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request body.', issue?.path.join('.'))
  }
  return parsed.data as Record<string, unknown>
}

/** Keeps a validated PATCH to the keys the request actually named.
 *
 *  zod 4 applies a field's `.default()` even through `.partial()`, so an
 *  update schema that shares its fields with the create shape would re-inject
 *  creation defaults into a PATCH that never mentioned the field — renaming a
 *  fleet customer silently reset `type` to 'individual', a vehicle edit reset
 *  `status` to 'active' (tests/customer-fleet-link-regression.test.ts,
 *  tests/collection-contract.ts). An update means "change exactly what I
 *  named", so everything else is dropped after validation. Creates keep their
 *  defaults: a new row's blanks are exactly what defaults are for. */
function namedKeysOnly(
  parsed: Record<string, unknown>,
  body: unknown,
): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return {}
  const named = new Set(Object.keys(body as Record<string, unknown>))
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(parsed)) {
    if (named.has(key)) out[key] = value
  }
  return out
}

function expectedVersion(headerValue: unknown, body: unknown): number | null {
  const fromHeader = typeof headerValue === 'string' ? Number(headerValue) : Number.NaN
  if (Number.isInteger(fromHeader)) return fromHeader
  const candidate = (body as Record<string, unknown> | undefined)?._version
  if (typeof candidate === 'number' && Number.isInteger(candidate)) return candidate
  return null
}

/** `requirePermission` on the collection's module, or — for a collection that
 *  names `alsoModules` — on the first of those the principal holds the letter
 *  on (finance F1-05: partners are read on customers *or* procurement). The
 *  refusal names `def.module` when none grants it. */
export function requireCollectionPermission(
  principal: Principal,
  def: CollectionDef,
  action: Parameters<typeof requirePermission>[2],
): void {
  const holder = def.alsoModules?.find((module) => hasPermission(principal, module, action))
  requirePermission(principal, holder ?? def.module, action)
}

/** A written row, with the read-only fields `augment` adds on a read, so the
 *  create / update response has the shape `GET` returns. */
async function augmentOne(tx: Tx, def: CollectionDef, row: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (!def.augment) return row
  const [augmented] = await def.augment(tx, [row])
  return augmented ?? row
}

export function registerCollectionRoutes(app: FastifyInstance, deps: RouteDeps): void {
  for (const def of COLLECTIONS) {
    /* Bespoke routers own their path entirely (see `CollectionDef.bespoke`).
     * Generating the uniform routes beside them would double-register the same
     * URLs and refuse to boot. */
    if (def.bespoke) continue
    registerOne(app, deps, def)
  }
}

/** P0-2: the own-scope technician's narrowing, for the collections whose rows
 *  hang off job cards — customers, vehicles and estimates.
 *
 *  Before this, `job_cards` alone was scoped for them (`r_own`, 0002): a
 *  technician's token read `GET /customers` or `GET /estimates` and got every
 *  row in the branch — every car owner with their phone and lifetime spend,
 *  every estimate with its full price breakdown.
 *
 *  The narrowing rides the database's own scoping rather than restating it:
 *  the subquery reads `job_cards` under the caller's RLS, where `r_own` has
 *  already left only the jobs assigned to this technician, and each
 *  collection keeps the rows its own jobs point at. This is the same pattern
 *  the technician portal's routes use (`/portal/technician/parts`), and it is
 *  done here rather than as an `r_own` policy on these tables because
 *  `job_cards.r_self` itself carries `customer_id IN (SELECT id FROM
 *  customers)` — a customers policy querying job_cards closes an
 *  infinite-recursion cycle PostgreSQL refuses to plan (FORCE ROW LEVEL
 *  SECURITY is on, so a SECURITY DEFINER helper cannot break it either).
 *
 *  Column-level redaction (FIELD_RULES' "Customer spend" and "Estimate
 *  prices") still applies on top: the rows that survive name the customer and
 *  the work without pricing either. */
function ownScopeNarrow(tx: Tx, def: CollectionDef, principal: Principal): SQL[] | undefined {
  if (principal.scope !== 'own') return undefined
  const assignedCustomerIds = tx.select({ id: jobCards.customerId }).from(jobCards)
  const assignedVehicleIds = tx.select({ id: jobCards.vehicleId }).from(jobCards)
  const assignedJobIds = tx.select({ id: jobCards.id }).from(jobCards)
  switch (def.key) {
    case 'customers':
      return [inArray(customers.id, assignedCustomerIds)]
    case 'vehicles':
      return [inArray(vehicles.id, assignedVehicleIds)]
    case 'estimates':
      return [inArray(estimates.jobCardId, assignedJobIds)]
    /* The five diagnostic collections are a job card's record (0174), so an
     * own-scoped reader sees exactly the rows of cards assigned to them — the
     * same boundary `GET /jobs/:id` answers with 404. An unlinked historical
     * row (`job_card_id IS NULL`, never back-filled by 0174) is no card's
     * record and no assignment can reach it, so it is not theirs to read. */
    case 'diagStages':
      return [inArray(diagStages.jobCardId, assignedJobIds)]
    case 'diagFindings':
      return [inArray(diagFindings.jobCardId, assignedJobIds)]
    case 'diagParts':
      return [inArray(diagParts.jobCardId, assignedJobIds)]
    case 'diagLabour':
      return [inArray(diagLabour.jobCardId, assignedJobIds)]
    case 'diagCopies':
      return [inArray(diagCopies.jobCardId, assignedJobIds)]
    default:
      return undefined
  }
}

function registerOne(app: FastifyInstance, deps: RouteDeps, def: CollectionDef): void {
  const base = `/${def.path}`
  const writer: Writer | undefined = def.writable ? WRITERS[def.key] : undefined

  app.get(base, async (request) => {
    const principal = principalOf(request)
    requireCollectionPermission(principal, def, 'v')
    const query = parseListQuery(request.query)
    /* Soft-deleted rows are visible to whoever may delete, not to whoever may
     * export — same six-letter correction as the DELETE route below. */
    if (query.includeDeleted) requireCollectionPermission(principal, def, 'd')

    return withTenant(deps.db, principal, async (tx) => {
      const result = await listRows(tx, def, query, { extra: ownScopeNarrow(tx, def, principal) })
      /* DEF-010: a platform read is audited per organization it returned. */
      notePlatformRead(request, def.entity, result.rows)
      return {
        rows: result.rows.map((row) => presentRow(def, principal, row)),
        page: result.page,
      }
    })
  })

  /* The gated bulk-egress path.
   *
   *  Registered before `/:id` so the literal segment `export` is never read as a
   *  record id. find-my-way (Fastify's router) already prefers a static segment
   *  over a parametric one regardless of registration order, so `GET
   *  /inventory/export` resolves here and not into the detail route — but placing
   *  it first states the intent and survives a future router swap that might not
   *  make the same guarantee.
   *
   *  Export is a **stricter** gate than view: it checks `x`, not `v`. A role may
   *  hold `v` and read a screenful on `GET /{path}` yet be refused the whole
   *  table as a downloadable file, because bulk egress is exactly what the
   *  matrix's export column exists to control — the accountant who may read a
   *  job card is not thereby entitled to walk out with every job card as a
   *  spreadsheet. That `v`-but-not-`x` 403 is the whole point of this route.
   *
   *  The rows travel through the *same* RLS transaction, the *same* `listRows`
   *  query (so `?q=`, `?sort=`, `?filter[]=` narrow the export just as they
   *  narrow the list) and the *same* `presentRow` as the list route. Field-level
   *  redaction and tenant scoping therefore hold on the CSV byte-for-byte: an
   *  exporter never receives a column their role cannot see on screen, nor a row
   *  belonging to another org.
 *
 *  **And it is audited** (DF-006). Every other write path in this file records
 *  itself; export did not, so `audit_log` could not answer "who took the
 *  customer list, and when" — the one question a bulk-egress control exists to
 *  answer. The row is written inside the same transaction that gathered the
 *  rows, so there is no state in which the data left and the record of it did
 *  not, and it carries the narrowing (`q`, `filter`, `sort`, `includeDeleted`)
 *  as well as the counts, because *which* rows left is as much the question as
 *  how many. `entityId` is null: an export is an act on a set, not on a record.
 *  A refused export writes nothing, which is correct — `requirePermission`
 *  throws before the transaction opens, and nothing was disclosed. */
  app.get(`${base}/export`, async (request, reply) => {
    const principal = principalOf(request)
    requireCollectionPermission(principal, def, 'x')
    const query = parseListQuery(request.query)
    /* Soft-deleted rows in an export need the delete grant too, mirroring the
     * list route — an export is not a back door around that check. */
    if (query.includeDeleted) requireCollectionPermission(principal, def, 'd')

    const { rows, truncated, total, totalIsLowerBound } = await withTenant(deps.db, principal, async (tx) => {
      const ownNarrow = ownScopeNarrow(tx, def, principal)
      /* Gather the *whole* scoped set, not a single page. `listRows` is paged
       * (its ceiling is the contract's 200), so an export that took only page
       * one would silently ship the first 200 rows and drop the rest — the kind
       * of quiet truncation §5 forbids. Walk until a page comes back short
       * (the only end-of-set signal that survives DEF-012's capped `total`:
       * `totalPages` now stops at the count ceiling, but the rows keep coming)
       * or the egress cap is reached, and report the cap rather than hide it. */
      const gathered: Record<string, unknown>[] = []
      let page = 1
      let total = 0
      let totalIsLowerBound = false
      let truncated = false
      for (;;) {
        const result = await listRows(tx, def, { ...query, page, pageSize: EXPORT_PAGE_SIZE }, { extra: ownNarrow })
        total = result.page.total
        totalIsLowerBound = result.page.totalIsLowerBound
        for (const row of result.rows) gathered.push(row)
        if (gathered.length >= MAX_EXPORT_ROWS) {
          gathered.length = MAX_EXPORT_ROWS
          truncated = true
          break
        }
        if (result.rows.length < EXPORT_PAGE_SIZE) break
        page += 1
      }
      /* DEF-010: a platform export may span tenants. Each organization gets its
       * own `export` row, under its own org, counting only its own rows; a
       * tenant export is one group, its own. */
      const platform = principal.scope === 'platform'
      const byOrg = new Map<string, number>()
      if (platform) {
        for (const row of gathered) {
          const orgId = typeof row.orgId === 'string' ? row.orgId : principal.orgId
          byOrg.set(orgId, (byOrg.get(orgId) ?? 0) + 1)
        }
        if (byOrg.size === 0) byOrg.set(principal.orgId, 0)
        markPlatformReadRecorded(request)
      } else {
        byOrg.set(principal.orgId, gathered.length)
      }
      /* In the same transaction as the read it records. */
      for (const [orgId, rowCount] of byOrg) {
        await writeAudit(tx, {
          actor: principal,
          action: 'export',
          entity: def.entity,
          /* An export is an act on a set, not on one record. */
          entityId: null,
          orgId,
          branchId: orgId === principal.orgId ? principal.branchId : null,
          after: {
            collection: def.key,
            format: 'csv',
            rowCount,
            totalInScope: platform ? rowCount : total,
            /* DEF-012: the capped count means `totalInScope` may itself be a
             * *lower bound* — the log must not read as an exact figure when
             * the set held more rows than the count ceiling. */
            totalInScopeIsLowerBound: !platform && totalIsLowerBound,
            truncated,
            /* What narrowed the set. An export of "every customer" and an export
             * of one branch's customers are different disclosures, and the log
             * has to be able to tell them apart. For a platform export this row
             * goes to every org it touched, so it names the narrowing fields but
             * not their values, which may name another tenant's record. */
            query: platform
              ? {
                  q: query.q ? '[set]' : null,
                  sort: query.sort ?? null,
                  filter: query.filter ? Object.keys(query.filter).sort() : null,
                  includeDeleted: query.includeDeleted ?? false,
                }
              : {
                  q: query.q ?? null,
                  sort: query.sort ?? null,
                  filter: query.filter ?? null,
                  includeDeleted: query.includeDeleted ?? false,
                },
          },
          ...metaOf(request),
        })
      }
      return { rows: gathered, truncated, total, totalIsLowerBound }
    })

    const presented = rows.map((row) => presentRow(def, principal, row))
    const csv = toCsv(presented)

    /* Date from the request clock, never hardcoded, so the filename reflects
     * when the export was actually pulled. */
    const date = new Date().toISOString().slice(0, 10)
    reply
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="${def.entity}-${date}.csv"`)

    if (truncated) {
      /* No silent cut: the caller is told on the wire and the operator is told
       * in the log, so a report that stops at 50,000 rows is a visible fact and
       * not a data-integrity mystery three weeks later. */
      reply.header('x-export-truncated', 'true')
      request.log.warn(
        { collection: def.key, cap: MAX_EXPORT_ROWS, total, totalIsLowerBound },
        'export truncated at the egress row cap',
      )
    }
    return csv
  })

  app.get(`${base}/:id`, async (request) => {
    const principal = principalOf(request)
    requireCollectionPermission(principal, def, 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const row = await findOne(tx, def, id, { extra: ownScopeNarrow(tx, def, principal) })
      notePlatformRead(request, def.entity, [row])
      return presentRow(def, principal, row)
    })
  })

  if (!writer) return

  /** The generic router's share of OC-07's blocked actions.
   *
   *  Two rules, applied on every collection rather than named collection by
   *  collection, because a list of exceptions is a list somebody forgets to
   *  add the next collection to:
   *
   *   - **every delete** is refused while impersonating. A soft delete is
   *     recoverable by someone who knows the row was there; the person whose
   *     identity performed it does not, and `includeDeleted` needs the same
   *     `d` grant to go looking.
   *   - **every write to the `payments` module** — `payments` and `receipts`
   *     today — is refused. Recording a payment that did not happen, or one
   *     that did against the wrong invoice, moves money in the ledger as
   *     surely as the gateway routes do.
   *
   *  Reads are untouched on purpose. Support seeing the tenant's payments
   *  through the subject's eyes is the feature working; writing them is not. */
  const blockedWhileImpersonating = (principal: Principal) => {
    if (def.module === 'payments') assertNotImpersonating(principal, 'payments')
  }

  /* The uniform create, except where a bespoke router owns it. Registered
   * inline and at the start of its line: the API-registry extractor
   * (`tools/docs/lib/extract-api.mjs`) reads route registrations and their
   * guards from this file's text, and a handler passed by reference is a
   * registration it cannot see — moving this body into a named constant
   * silently dropped every generated create from the catalogue. */
  if (!BESPOKE_CREATE.has(def.key)) {
    app.post(base, async (request, reply) => {
      const principal = principalOf(request)
      requireCollectionPermission(principal, def, 'c')
      blockedWhileImpersonating(principal)
      rejectServerOwnedKeys(request.body)
      const parsed = parseOr422(writer.create, request.body)

      const created = await withTenant(deps.db, principal, async (tx) => {
        /* Mint the id before the writer runs so a writer that records a side
         * effect can link it back to the row being created. */
        const newId = ulid()
        const columns = await writer.toColumns(parsed, { tx, principal, newId }, null)
        const [row] = (await tx
          .insert(def.table)
          .values({
            id: newId,
            ...tenantColumns(def, principal),
            ...columns,
            ...selfColumns(def, principal),
            createdBy: principal.userId,
            updatedBy: principal.userId,
          } as never)
          .returning()) as unknown as Record<string, unknown>[]
        if (!row) throw notFound(def.entity)
        await writer.afterWrite?.({ tx, principal, newId }, row, parsed, null)
        /* Augmented before the snapshot: the child rows `afterWrite` just wrote
         * (a parts-network request's `lines`) are part of what was created, and
         * `before` on a later update — from `findOne` — carries them too. */
        const shown = await augmentOne(tx, def, row)

        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: def.entity,
          entityId: String(row.id),
          after: shown,
          ...metaOf(request),
        })
        return presentRow(def, principal, shown)
      })

      reply.code(201)
      return created
    })
  }

  app.patch(`${base}/:id`, async (request) => {
    const principal = principalOf(request)
    requireCollectionPermission(principal, def, 'e')
    blockedWhileImpersonating(principal)
    rejectServerOwnedKeys(request.body)
    const parsed = namedKeysOnly(parseOr422(writer.update, request.body), request.body)
    const { id } = request.params as { id: string }
    const claimed = expectedVersion(request.headers[IF_MATCH_VERSION_HEADER], request.body)

    return withTenant(deps.db, principal, async (tx) => {
      const before = await findOne(tx, def, id)
      const columns = await writer.toColumns(parsed, { tx, principal }, before)
      const after = await applyUpdate(tx, def, {
        id: String(before.id),
        claimedVersion: claimed,
        currentVersion: Number(before.version),
        values: { ...columns, updatedBy: principal.userId },
      })
      await writer.afterWrite?.({ tx, principal }, after, parsed, before)
      /* The same shape as `before` (from `findOne`), so the audit diff is of
       * like with like, child lines included. */
      const shown = await augmentOne(tx, def, after)

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: def.entity,
        entityId: String(after.id),
        before,
        after: shown,
        ...metaOf(request),
      })
      return presentRow(def, principal, shown)
    })
  })

  app.post(`${base}/bulk-update`, async (request) => {
    const principal = principalOf(request)
    requireCollectionPermission(principal, def, 'e')
    blockedWhileImpersonating(principal)
    const body = bulkUpdateBody.safeParse(request.body)
    if (!body.success) throw badRequest('Expected { ids: [...], patch: {...} }.')
    rejectServerOwnedKeys(body.data.patch)
    const parsed = namedKeysOnly(parseOr422(writer.update, body.data.patch), body.data.patch)

    return withTenant(deps.db, principal, async (tx) => {
      const rows: Record<string, unknown>[] = []
      const befores: Record<string, unknown>[] = []
      for (const id of body.data.ids) befores.push(await findOne(tx, def, id))
      await writer.beforeBulkUpdate?.({ tx, principal }, parsed, befores)
      for (const before of befores) {
        const columns = await writer.toColumns(parsed, { tx, principal }, before)
        const after = await applyUpdate(tx, def, {
          id: String(before.id),
          claimedVersion: null,
          currentVersion: Number(before.version),
          values: { ...columns, updatedBy: principal.userId },
        })
        await writer.afterWrite?.({ tx, principal }, after, parsed, before)
        /* The read-only fields `augment` adds (finance F1-05: a customer's
         * partner id; a parts-network request's `lines`), so the audit
         * snapshot matches `before` and a bulk update answers with the shape
         * `GET` returns, as the single-row update does. */
        const shown = await augmentOne(tx, def, after)
        await writeAudit(tx, {
          actor: principal,
          action: 'bulk_update',
          entity: def.entity,
          entityId: String(after.id),
          before,
          after: shown,
          ...metaOf(request),
        })
        rows.push(shown)
      }
      return { rows: rows.map((row) => presentRow(def, principal, row)) }
    })
  })

  /* A collection that is edited but never removed through the generic router
   * (`deletable: false` in the registry) gets no delete routes at all — not
   * a refusal, no route — so there is nothing for a role holding `d` on the
   * module for another collection's sake to hit. */
  if (def.deletable === false) return

  app.delete(`${base}/:id`, async (request, reply) => {
    const principal = principalOf(request)
    /* `d`, not `x`. The matrix uses six grant letters and `x` is **export**;
     * `handoff/RBAC.md` documents five and mislabels it (F-001). Checking `x`
     * here granted delete to every role holding view-and-export — accountant on
     * job cards, estimates, inventory and the audit log, technician on the
     * technician portal, customer on the customer portal. */
    requireCollectionPermission(principal, def, 'd')
    /* OC-07: no deletes while acting as somebody else, on any collection. */
    assertNotImpersonating(principal, 'delete')
    const { id } = request.params as { id: string }

    await withTenant(deps.db, principal, async (tx) => {
      const before = await findOne(tx, def, id)
      await writer.beforeDelete?.({ tx, principal }, before)
      await softDelete(tx, def, String(before.id), principal)
      await writeAudit(tx, {
        actor: principal,
        action: 'delete',
        entity: def.entity,
        entityId: String(before.id),
        before,
        ...metaOf(request),
      })
    })

    reply.code(204)
    return null
  })

  app.post(`${base}/bulk-delete`, async (request) => {
    const principal = principalOf(request)
    requireCollectionPermission(principal, def, 'd')
    assertNotImpersonating(principal, 'delete')
    const body = bulkDeleteBody.safeParse(request.body)
    if (!body.success) throw badRequest('Expected { ids: [...] }.')

    return withTenant(deps.db, principal, async (tx) => {
      for (const id of body.data.ids) {
        const before = await findOne(tx, def, id)
        await writer.beforeDelete?.({ tx, principal }, before)
        await softDelete(tx, def, String(before.id), principal)
        await writeAudit(tx, {
          actor: principal,
          action: 'bulk_delete',
          entity: def.entity,
          entityId: String(before.id),
          before,
          ...metaOf(request),
        })
      }
      return { deleted: body.data.ids.length }
    })
  })
}

/** The optimistic-concurrency write.
 *
 *  The `version` predicate is what turns "last writer wins" into a 409: if the
 *  row moved between the read and the write, no row matches and the caller is
 *  told rather than silently overwriting someone. The new version number comes
 *  from the database trigger, not from this statement. */
export async function applyUpdate(
  tx: Tx,
  def: CollectionDef,
  args: {
    id: string
    claimedVersion: number | null
    currentVersion: number
    values: Record<string, unknown>
  },
): Promise<Record<string, unknown>> {
  const cols = getTableColumns(def.table) as unknown as Record<string, PgColumn>
  const expected = args.claimedVersion ?? args.currentVersion
  const [row] = (await tx
    .update(def.table)
    .set(args.values as never)
    .where(and(eq(cols.id as PgColumn, args.id), eq(cols.version as PgColumn, expected)))
    .returning()) as unknown as Record<string, unknown>[]

  if (!row) throw versionConflict()
  return row
}

export async function softDelete(
  tx: Tx,
  def: CollectionDef,
  id: string,
  principal: Principal,
): Promise<void> {
  const cols = getTableColumns(def.table) as unknown as Record<string, PgColumn>
  if (!cols.deletedAt) throw forbidden('This collection cannot be deleted.')
  const result = (await tx
    .update(def.table)
    .set({ deletedAt: sql`now()`, updatedBy: principal.userId } as never)
    .where(and(eq(cols.id as PgColumn, id), isNull(cols.deletedAt)))
    .returning()) as unknown as Record<string, unknown>[]
  if (result.length === 0) throw notFound(def.entity)
}
