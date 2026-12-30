/** Collections: the use cases behind the uniform list, get, export, create,
 *  update, delete and bulk endpoints every registry collection gets.
 *
 *  This holds the rules the generic router applies to any collection — which
 *  keys a body may not send, what a PATCH means, the writer hooks in the order
 *  they run, the optimistic-concurrency check, how an export is gathered and
 *  what its audit rows record. Queries live in `collections.repository.ts`.
 *  The route keeps the grant checks (dynamic, on `def.module`), the
 *  impersonation refusals, the presenting and the `writeAudit` calls
 *  themselves, so the API registry can still read them off its handlers.
 */
import { ulid } from 'ulid'
import { SERVER_OWNED_KEYS, type ListQuery } from '@salis/contract'
import type { Principal, Tx } from '../../db/tenant'
import { badRequest, forbidden, notFound, versionConflict } from '../../http/errors'
import type { ListResult } from '../../query'
import type { CollectionDef } from '../../registry'
import { SEARCH_REDACTIONS, SORT_REDACTIONS } from '../../registry/redactions'
import { withheld } from '../../security/permissions'
import type { Writer } from '../../writers/writers'
import * as repo from './collections.repository'

type Row = Record<string, unknown>

/** The bulk-egress ceiling. An export larger than this is served truncated —
 *  with `X-Export-Truncated: true` and a logged warning — rather than quietly
 *  cut off. The number is a memory/latency guard, not a permission: whoever
 *  holds `x` may pull the whole table, but one request materialising millions of
 *  rows into a string would take the process down, and a spreadsheet silently
 *  missing its tail is worse than one that admits it is incomplete. */
export const MAX_EXPORT_ROWS = 50_000
/** Gather the export in full pages at the contract's list ceiling. */
const EXPORT_PAGE_SIZE = 200

/* ─────────────────────────────────────────────────────────── validation */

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

/** A create body: no server-owned key, then the writer's create schema. */
export function validateCreate(writer: Writer, body: unknown): Row {
  rejectServerOwnedKeys(body)
  return parseOr422(writer.create, body)
}

/** A PATCH body (or a bulk update's `patch`): no server-owned key, then the
 *  writer's update schema, kept to the keys the request named. */
export function validatePatch(writer: Writer, body: unknown): Row {
  rejectServerOwnedKeys(body)
  return namedKeysOnly(parseOr422(writer.update, body), body)
}

/* ──────────────────────────────────────────────────────────────── reads */

/** Refuses an order by a figure this role is not given (`SORT_REDACTIONS`). */
function assertSortAllowed(def: CollectionDef, principal: Principal, query: ListQuery): void {
  const field = query.sort?.split(':')[0]
  const gate = field ? SORT_REDACTIONS[def.key]?.[field] : undefined
  if (gate && withheld(principal, gate)) {
    throw forbidden({
      en: `Your role cannot sort on "${field}".`,
      ar: 'لا يسمح دورك بالترتيب حسب هذا العمود.',
    })
  }
}

/** The collection, searched only on the columns this role is given. */
function searchableBy(principal: Principal, def: CollectionDef): CollectionDef {
  const gates = SEARCH_REDACTIONS[def.key]
  if (!gates) return def
  return { ...def, search: def.search.filter((name) => !gates[name] || !withheld(principal, gates[name])) }
}

export function listPage(tx: Tx, def: CollectionDef, principal: Principal, query: ListQuery): Promise<ListResult> {
  assertSortAllowed(def, principal, query)
  return repo.listPage(tx, searchableBy(principal, def), query, { extra: repo.ownScopeNarrow(tx, def, principal) })
}

export function getRow(tx: Tx, def: CollectionDef, principal: Principal, id: string): Promise<Row> {
  return repo.findRow(tx, def, id, { extra: repo.ownScopeNarrow(tx, def, principal) })
}

/** A row about to be written, read without the own-scope narrowing, as the
 *  update and delete routes always have (RLS still scopes it). */
export function findForWrite(tx: Tx, def: CollectionDef, id: string): Promise<Row> {
  return repo.findRow(tx, def, id)
}

/* ─────────────────────────────────────────────────────────────── export */

export interface ExportGathered {
  rows: Row[]
  truncated: boolean
  total: number
  totalIsLowerBound: boolean
}

/** One `export` audit row: the org it is filed under and what it records. */
export interface ExportAuditEntry {
  orgId: string
  branchId: string | null
  after: Record<string, unknown>
}

export async function gatherExport(
  tx: Tx,
  def: CollectionDef,
  principal: Principal,
  query: ListQuery,
): Promise<ExportGathered> {
  assertSortAllowed(def, principal, query)
  const ownNarrow = repo.ownScopeNarrow(tx, def, principal)
  const searchable = searchableBy(principal, def)
  /* Gather the *whole* scoped set, not a single page. `listRows` is paged
   * (its ceiling is the contract's 200), so an export that took only page
   * one would silently ship the first 200 rows and drop the rest — the kind
   * of quiet truncation §5 forbids. Walk until a page comes back short
   * (the only end-of-set signal that survives DEF-012's capped `total`:
   * `totalPages` now stops at the count ceiling, but the rows keep coming)
   * or the egress cap is reached, and report the cap rather than hide it. */
  const gathered: Row[] = []
  let page = 1
  let total = 0
  let totalIsLowerBound = false
  let truncated = false
  for (;;) {
    const result = await repo.listPage(tx, searchable, { ...query, page, pageSize: EXPORT_PAGE_SIZE }, { extra: ownNarrow })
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
  return { rows: gathered, truncated, total, totalIsLowerBound }
}

/** The `export` audit rows for a gathered set, in the order they are written. */
export function exportAuditEntries(
  def: CollectionDef,
  principal: Principal,
  query: ListQuery,
  gathered: ExportGathered,
): ExportAuditEntry[] {
  const { rows, truncated, total, totalIsLowerBound } = gathered
  /* DEF-010: a platform export may span tenants. Each organization gets its
   * own `export` row, under its own org, counting only its own rows; a
   * tenant export is one group, its own. */
  const platform = principal.scope === 'platform'
  const byOrg = new Map<string, number>()
  if (platform) {
    for (const row of rows) {
      const orgId = typeof row.orgId === 'string' ? row.orgId : principal.orgId
      byOrg.set(orgId, (byOrg.get(orgId) ?? 0) + 1)
    }
    if (byOrg.size === 0) byOrg.set(principal.orgId, 0)
  } else {
    byOrg.set(principal.orgId, rows.length)
  }
  const entries: ExportAuditEntry[] = []
  for (const [orgId, rowCount] of byOrg) {
    entries.push({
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
    })
  }
  return entries
}

/* ─────────────────────────────────────────────────────────────── writes */

/** A written row, with the read-only fields `augment` adds on a read, so the
 *  create / update response has the shape `GET` returns. */
async function augmentOne(tx: Tx, def: CollectionDef, row: Row): Promise<Row> {
  if (!def.augment) return row
  const [augmented] = await def.augment(tx, [row])
  return augmented ?? row
}

/** Inserts a row through the collection's writer. `row` is as inserted;
 *  `shown` is it augmented, the snapshot the audit and the response carry. */
export async function createRow(
  tx: Tx,
  def: CollectionDef,
  writer: Writer,
  principal: Principal,
  parsed: Row,
): Promise<{ row: Row; shown: Row }> {
  /* Mint the id before the writer runs so a writer that records a side
   * effect can link it back to the row being created. */
  const newId = ulid()
  const columns = await writer.toColumns(parsed, { tx, principal, newId }, null)
  const row = await repo.insertRow(tx, def, {
    id: newId,
    ...repo.tenantColumns(def, principal),
    ...columns,
    ...repo.selfColumns(def, principal),
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound(def.entity)
  await writer.afterWrite?.({ tx, principal, newId }, row, parsed, null)
  /* Augmented before the snapshot: the child rows `afterWrite` just wrote
   * (a parts-network request's `lines`) are part of what was created, and
   * `before` on a later update — from `findOne` — carries them too. */
  const shown = await augmentOne(tx, def, row)
  return { row, shown }
}

/** Reads every row of a bulk update, then lets the writer take its locks
 *  once, before the first row is written. */
export async function loadBulkUpdate(
  tx: Tx,
  def: CollectionDef,
  writer: Writer,
  principal: Principal,
  parsed: Row,
  ids: readonly string[],
): Promise<Row[]> {
  const befores: Row[] = []
  for (const id of ids) befores.push(await findForWrite(tx, def, id))
  await writer.beforeBulkUpdate?.({ tx, principal }, parsed, befores)
  return befores
}

/** Updates one row through the collection's writer, at the version the
 *  caller claimed (`null`: the version just read). `shown` is the written row
 *  augmented — the same shape as `before` (from `findOne`), so the audit diff
 *  is of like with like, child lines included. */
export async function updateRow(
  tx: Tx,
  def: CollectionDef,
  writer: Writer,
  principal: Principal,
  parsed: Row,
  before: Row,
  claimedVersion: number | null,
): Promise<{ after: Row; shown: Row }> {
  const columns = await writer.toColumns(parsed, { tx, principal }, before)
  const after = await applyUpdate(tx, def, {
    id: String(before.id),
    claimedVersion,
    currentVersion: Number(before.version),
    values: { ...columns, updatedBy: principal.userId },
  })
  await writer.afterWrite?.({ tx, principal }, after, parsed, before)
  const shown = await augmentOne(tx, def, after)
  return { after, shown }
}

/** Soft-deletes one row through the collection's writer; returns the row as
 *  it stood, for the audit. */
export async function deleteRow(
  tx: Tx,
  def: CollectionDef,
  writer: Writer,
  principal: Principal,
  id: string,
): Promise<Row> {
  const before = await findForWrite(tx, def, id)
  await writer.beforeDelete?.({ tx, principal }, before)
  await softDelete(tx, def, String(before.id), principal)
  return before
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
  const expected = args.claimedVersion ?? args.currentVersion
  const row = await repo.updateAtVersion(tx, def, args.id, expected, args.values)
  if (!row) throw versionConflict()
  return row
}

export async function softDelete(
  tx: Tx,
  def: CollectionDef,
  id: string,
  principal: Principal,
): Promise<void> {
  if (!repo.isSoftDeletable(def)) throw forbidden({
    en: 'This collection cannot be deleted.',
    ar: 'لا يمكن حذف السجلات من هذا النوع.',
  })
  const row = await repo.markDeleted(tx, def, id, principal.userId)
  if (!row) throw notFound(def.entity)
}
