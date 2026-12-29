/** List, search, sort, filter and paginate — once, for every collection.
 *
 *  Written here rather than per route so that the soft-delete filter and the
 *  pagination bound cannot be forgotten by the twenty-ninth router. An unknown
 *  sort or filter key is a 400 rather than a silent fallback: a typo that is
 *  quietly ignored looks exactly like data that is quietly wrong.
 */
import {
  and,
  asc,
  count as countRows,
  desc,
  eq,
  exists,
  getTableColumns,
  gte,
  ilike,
  inArray,
  isNull,
  lt,
  or,
  sql,
  type SQL,
} from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'
import { normalizePhone, type ListQuery, type PageMeta } from '@salis/contract'
import { saudiPlateKeys } from '@salis/contract/rules'
import { badRequest, notFound } from './http/errors'
import type { CollectionDef, RelationSearch } from './registry'
/* OC-02: sealed columns are searched through a keyed blind index. */
import { contextOf, fieldCrypto, sealedFieldFor } from './security/encrypted-fields'
import type { Tx } from './db/tenant'

type Columns = Record<string, PgColumn>

function columnsOf(def: CollectionDef): Columns {
  return getTableColumns(def.table) as unknown as Columns
}

function column(def: CollectionDef, name: string): PgColumn {
  const found = columnsOf(def)[name]
  if (!found) throw badRequest(`Unknown column "${name}".`)
  return found
}

/** Filters arrive as strings on the query string; the column decides what they
 *  mean. Passing a string where the column is a boolean would otherwise fail
 *  in the driver as a type error rather than as a readable 400. */
function coerce(col: PgColumn, value: string | number | boolean): unknown {
  switch (col.dataType) {
    case 'boolean':
      if (typeof value === 'boolean') return value
      if (value === 'true' || value === '1') return true
      if (value === 'false' || value === '0') return false
      throw badRequest(`"${String(value)}" is not a boolean.`, col.name)
    case 'number': {
      const parsed = Number(value)
      if (!Number.isFinite(parsed)) throw badRequest(`"${String(value)}" is not a number.`, col.name)
      return parsed
    }
    default:
      return String(value)
  }
}

export interface ListOptions {
  /** Extra predicates the route adds — a parent id, a date window. */
  extra?: SQL[]
}

export interface ListResult {
  rows: Record<string, unknown>[]
  page: PageMeta
}

/** Where counting stops (DEF-012). An exact `count(*)` walks every live row
 *  the tenant can see — at drill scale (150k rows a table) that scan was most
 *  of a list request's latency, so the big lists missed their p95 budget.
 *  Counts run inside a `limit (ceiling + 1)` instead: at or under the ceiling
 *  the total is exact, above it the total is the ceiling and
 *  `page.totalIsLowerBound` says so. The ceiling also rises with the page
 *  offset (two pages of lookahead), so "next page exists" is always a fact
 *  and not a guess, however deep the caller has paged. */
export const COUNT_CEILING = 5_000

/** A bound is compared as a date, so it must be a real one: `2026-02-30`
 *  would otherwise reach PostgreSQL and come back as a 500. */
function dayBound(value: string | number | boolean, field: string): string {
  const day = String(value)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`)) ||
      new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day) {
    throw badRequest(`"${day}" is not a date (YYYY-MM-DD).`, field)
  }
  return day
}

/** Which rows a list query names: soft delete, search, filters and the
 *  route's own predicates. A list and the counts beside it share it, so the
 *  two cannot disagree. */
export function listConditions(
  tx: Tx,
  def: CollectionDef,
  query: ListQuery,
  options: ListOptions = {},
): SQL | undefined {
  const cols = columnsOf(def)
  const conditions: SQL[] = [...(options.extra ?? [])]

  if (!query.includeDeleted && cols.deletedAt) {
    conditions.push(isNull(cols.deletedAt))
  }

  if (query.q) {
    const term = `%${query.q.replace(/[%_]/g, (m: string) => `\\${m}`)}%`
    const matches: SQL[] = []
    /* A whole Saudi plate also finds its other spellings: it is stored in Latin
     * letters even when it was typed, and is searched for, in Arabic. */
    const plateKeys = saudiPlateKeys(query.q)
    /* A whole phone number also finds itself written another way: a customer's
     * is stored in E.164 (drizzle/0185) but read, shown and typed as
     * `055 123 4567` or `+966 55 123 4567`, neither of which is in the text. */
    const phone = normalizePhone(query.q)
    for (const name of def.search) {
      /* A sealed column (OC-02) holds ciphertext, so `ilike` over it matches
       * nothing — and would do so *silently*, which is the failure mode worth
       * spending code to avoid: the roster would simply stop finding people by
       * licence number with no error anywhere. Such a column is matched
       * through its blind index instead, and a sealed column with no blind
       * index is not searchable at all and is skipped rather than pretended
       * at. */
      const sealed = sealedFieldFor(def.table, name)
      if (sealed) {
        if (!sealed.blindIndexProperty) continue
        const indexCol = cols[sealed.blindIndexProperty]
        if (!indexCol) continue
        /* Whole-value match, and across every configured key version so that
         * rotating the key does not black out search while
         * `reencrypt-fields` is still running. */
        matches.push(inArray(indexCol, fieldCrypto().blindIndexCandidates(query.q, contextOf(sealed))))
        continue
      }
      const col = cols[name]
      if (col) matches.push(ilike(col, term))
      if (col && name === 'plate' && plateKeys.length > 0) {
        matches.push(inArray(sql`public.salis_plate_key(${col})`, plateKeys))
      }
      if (col && name === 'phone' && phone) {
        matches.push(cols.phoneKey ? eq(cols.phoneKey, phone) : sql`public.salis_phone_key(${col}) = ${phone}`)
      }
    }
    /* The related rows: a journal entry is also found by the accounts it
     * posted to, and the words a reader remembers live there. */
    for (const relation of def.searchRelations ?? []) {
      const related = relationMatch(tx, def, relation, term)
      if (related) matches.push(related)
    }
    if (matches.length > 0) {
      const combined = or(...matches)
      if (combined) conditions.push(combined)
    }
  }

  for (const [field, value] of Object.entries(query.filter ?? {})) {
    const bound = def.dateBounds?.[field]
    if (bound) {
      const col = column(def, bound.column)
      const day = dayBound(value as string | number | boolean, field)
      conditions.push(bound.op === 'from' ? gte(col, day) : lt(col, day))
      continue
    }
    if (!def.filterable.includes(field)) {
      throw badRequest(`"${field}" cannot be filtered on this collection.`, field)
    }
    const col = column(def, field)
    if (field === 'id') {
      /* `filter[id]=a,b,c` is "exactly these rows" — how a screen labels the
       * rows on its visible page without reading the whole collection. Capped
       * at the page-size ceiling so it cannot become an unbounded IN list. */
      const ids = String(value).split(',').map((id) => id.trim()).filter(Boolean)
      if (ids.length === 0 || ids.length > 200) {
        throw badRequest('filter[id] takes between 1 and 200 comma-separated ids.', 'id')
      }
      conditions.push(inArray(col, ids))
      continue
    }
    conditions.push(eq(col, coerce(col, value as string | number | boolean)))
  }

  return conditions.length > 0 ? and(...conditions) : undefined
}

export async function listRows(
  tx: Tx,
  def: CollectionDef,
  query: ListQuery,
  options: ListOptions = {},
): Promise<ListResult> {
  const cols = columnsOf(def)
  const where = listConditions(tx, def, query, options)

  const sort = parseSort(def, query.sort)
  const direction = sort.dir === 'asc' ? asc : desc
  const secondary = def.thenBy?.[sort.column]
  const order = [
    direction(column(def, sort.column)),
    ...(secondary ? [direction(column(def, secondary))] : []),
    asc(cols.id as PgColumn),
  ]

  const offset = (query.page - 1) * query.pageSize
  /* Count no further than the ceiling (plus the one row that says "there is
   * more"), lifted when the caller has paged past it so the envelope can
   * still answer "does page N+1 exist?". */
  const ceiling = Math.max(COUNT_CEILING, offset + 2 * query.pageSize + 1)
  const [{ value: counted }] = await tx
    .select({ value: countRows() })
    .from(tx
      .select({ id: cols.id as PgColumn })
      .from(def.table)
      .where(where)
      .limit(ceiling + 1)
      .as('capped'))
  const totalIsLowerBound = counted > ceiling
  const total = totalIsLowerBound ? ceiling : counted

  const rows = (await tx
    .select()
    .from(def.table)
    .where(where)
    .orderBy(...order)
    .limit(query.pageSize)
    .offset(offset)) as unknown as Record<string, unknown>[]

  return {
    rows: def.augment ? await def.augment(tx, rows) : rows,
    page: {
      page: query.page,
      pageSize: query.pageSize,
      totalIsLowerBound,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  }
}

/** The `exists` that matches a parent row through a related one.
 *
 *  Correlated on the parent's `id`, so the related table is read inside the
 *  parent's own query — the same transaction, the same tenant context and
 *  therefore the same row-level security. A search can never reach a row the
 *  caller may not read, and the plan uses the relation's own index
 *  (`journal_lines_entry_idx`).
 *
 *  The join is a `left join`, not an inner one: a line whose account row were
 *  missing would otherwise drop out of the search entirely, and the line's
 *  own columns should still match. */
function relationMatch(
  tx: Tx,
  def: CollectionDef,
  relation: RelationSearch,
  term: string,
): SQL | undefined {
  const related = getTableColumns(relation.table) as unknown as Columns
  const foreign = related[relation.foreignKey]
  const parentId = columnsOf(def).id as PgColumn
  if (!foreign || !parentId) return undefined

  const matches: SQL[] = []
  for (const name of relation.columns) {
    const col = related[name]
    if (col) matches.push(ilike(col, term))
  }

  const join = relation.join
  const joined = join ? (getTableColumns(join.table) as unknown as Columns) : undefined
  const joinForeign = join && joined ? related[join.foreignKey] : undefined
  const joinTarget = join && joined ? joined.id : undefined
  if (join && joined && joinForeign && joinTarget) {
    for (const name of join.columns) {
      const col = joined[name]
      if (col) matches.push(ilike(col, term))
    }
  }

  const combined = or(...matches)
  if (!combined) return undefined

  const where = and(eq(foreign, parentId), combined)
  const base = tx.select({ one: sql`1` }).from(relation.table)
  const subquery =
    join && joined && joinForeign && joinTarget
      ? base.leftJoin(join.table, eq(joinForeign, joinTarget)).where(where)
      : base.where(where)
  return exists(subquery)
}

function parseSort(def: CollectionDef, raw: string | undefined): { column: string; dir: 'asc' | 'desc' } {
  if (!raw) return def.defaultSort
  const [field, dir = 'asc'] = raw.split(':')
  if (!field || !def.sortable.includes(field)) {
    throw badRequest(`"${field}" cannot be sorted on this collection.`, 'sort')
  }
  if (dir !== 'asc' && dir !== 'desc') throw badRequest('Sort direction must be asc or desc.', 'sort')
  return { column: field, dir }
}

/** Detail lookup by ULID or by the human business code the design shows.
 *
 *  Returns 404 when the row belongs to another tenant, because RLS makes it
 *  invisible rather than forbidden — which is the behaviour we want: a 403
 *  would confirm that the record exists. */
export async function findOne(
  tx: Tx,
  def: CollectionDef,
  ref: string,
  options: { includeDeleted?: boolean; extra?: SQL[] } = {},
): Promise<Record<string, unknown>> {
  const cols = columnsOf(def)
  const idMatch = eq(cols.id as PgColumn, ref)
  const codeCol = def.codeColumn ? cols[def.codeColumn] : undefined
  const match = codeCol ? or(idMatch, eq(codeCol, ref)) : idMatch

  const conditions: SQL[] = [match as SQL, ...(options.extra ?? [])]
  if (!options.includeDeleted && cols.deletedAt) conditions.push(isNull(cols.deletedAt))

  const [row] = (await tx
    .select()
    .from(def.table)
    .where(and(...conditions))
    .limit(1)) as unknown as Record<string, unknown>[]

  if (!row) throw notFound(def.entity.replace(/_/g, ' '))
  if (def.augment) {
    const [augmented] = await def.augment(tx, [row])
    if (augmented) return augmented
  }
  return row
}
