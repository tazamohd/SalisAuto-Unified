/** The shape of a collection description, and the `define` helper every
 *  collection file uses to write one. */
import type { PgTable } from 'drizzle-orm/pg-core'
import type { ModuleId } from '@salis/contract'
import type { Principal, Tx } from '../db/tenant'

export type DbRow = Record<string, unknown>

/** A table a collection's search reaches through, rather than on.
 *
 *  A journal entry is a header and the lines that make it up, and the words a
 *  bookkeeper remembers — "Accounts Payable", "2000" — live on the lines, not
 *  on the header. So the ledger's search reads a second table, correlated on
 *  the entry's id: the related table is read under the same row-level
 *  security as the entry itself, so a search can never reach a row the
 *  caller may not read. */
export interface RelationSearch {
  /** The related table — the lines of the entry. */
  table: PgTable
  /** The column on `table` that points at this collection's `id`. */
  foreignKey: string
  /** Columns on `table` the term is matched against. */
  columns: readonly string[]
  /** A second table the relation joins to, for a value that lives there — an
   *  account's name lives in the chart, not on the line. */
  join?: {
    /** The table joined in — the chart of accounts. */
    table: PgTable
    /** The column on the related table that points at the joined table. */
    foreignKey: string
    /** Columns on the joined table the term is matched against. */
    columns: readonly string[]
  }
}

export interface CollectionDef {
  /** The key `app/src/data/repository.ts` uses. */
  key: string
  /** The path segment under the API root, e.g. `customers`. */
  path: string
  table: PgTable
  /** Permission module from `RBAC.md`. */
  module: ModuleId
  /** Further modules any one of which grants a letter on this collection, as
   *  `module` does (finance F1-05: a partner is read by whoever reads
   *  customers *or* suppliers). The generic router passes when the principal
   *  holds the letter on `module` or on one of these; the writer narrows a
   *  write to the modules the row's own kind needs. */
  alsoModules?: readonly ModuleId[]
  /** A second module on which the caller must hold the same letter, on the
   *  uniform routes and the record history alike. */
  alsoRequires?: ModuleId
  /** Admits a single-row `PATCH` by a caller without `e` on those modules, by
   *  what its body names. The writer still decides on the row itself. */
  mayPatch?: (principal: Principal, body: unknown) => boolean
  /** Name recorded in the audit log. */
  entity: string
  /** Columns `?q=` searches, as `ilike`. */
  search: readonly string[]
  /** Tables `?q=` searches *through* — the rows that name this collection's
   *  records from outside. A collection whose records are named by other rows
   *  (a journal entry by its lines) cannot be searched on its own columns
   *  alone: the words a reader remembers live on the other side. */
  searchRelations?: readonly RelationSearch[]
  /** Columns `?sort=` accepts. Anything else is a 400 rather than a silent
   *  fallback, so a typo in a sort key is visible instead of ignored. */
  sortable: readonly string[]
  /** Columns `?filter[x]=` accepts, matched for equality. */
  filterable: readonly string[]
  defaultSort: { column: string; dir: 'asc' | 'desc' }
  /** A second key for one sort, in the same direction: sorted by the named
   *  column, rows that tie are ordered by this one before the id. A booking
   *  list is read by day and then by time, and the two are two columns. */
  thenBy?: Readonly<Record<string, string>>
  /** `?filter[name]=YYYY-MM-DD` bounds on a date column, beside the equality
   *  filters: `from` keeps that day and later, `before` the days before it. */
  dateBounds?: Readonly<Record<string, { column: string; op: 'from' | 'before' }>>
  /** The column `GET /<path>/counts` groups by, for a list that shows how
   *  many rows each value has. */
  countBy?: string
  /** Human business code, when the design shows one (`INV-2026-0142`). Detail
   *  routes accept either it or the ULID. */
  codeColumn?: string
  /** `services` presents as a two-element tuple because that is the shape the
   *  design's service picker destructures; everything else presents as an
   *  object. Hence `unknown` rather than a record. */
  present: (row: DbRow) => unknown
  /** Adds read-only fields held in another table to the rows `listRows` and
   *  `findOne` return, in one query per page (finance F1-04: the payment-state
   *  twin of a journal entry). Runs inside the caller's RLS transaction. */
  augment?: (tx: Tx, rows: DbRow[]) => Promise<DbRow[]>
  /** Presented fields `GET /export` leaves out: personal data a screen needs one
   *  record at a time and nobody needs fifty thousand rows of. */
  exportOmit?: readonly string[]
  /** Collections that take writes through the generic router. Estimates,
   *  invoices and payments are not here: they carry line items, derived money
   *  and idempotency, and have their own routers. */
  writable?: boolean
  /** A dedicated router owns this path end-to-end (list shape, guards, writes).
   *  The generic collection router stays out so the two cannot collide on the
   *  same URL — `rbac-matrix` serves the merged matrix, not raw rows. */
  bespoke?: boolean
  /** `false` keeps `DELETE /:id` and `bulk-delete` off a writable collection
   *  whose rows are edited but never removed this way. The generated delete
   *  checks `d` on the module, and for `dashboard` nearly every operating role
   *  holds `d` (notifications need it), so a collection gated there that is
   *  merely editable would otherwise be deletable by an advisor. */
  deletable?: boolean
}

/** Narrows a collection's `present` to its own table's row type; the erased
 *  form is what the generic router works with. */
export const define = <T extends PgTable>(
  def: Omit<CollectionDef, 'table' | 'present'> & {
    table: T
    present: (row: T['$inferSelect']) => unknown
  },
): CollectionDef => def as unknown as CollectionDef
