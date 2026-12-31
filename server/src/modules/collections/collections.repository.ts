/** Collections: every query the generic collection engine runs, for any
 *  collection `registry.ts` describes.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`). The
 *  writes return the row they touched, or `undefined` when nothing matched,
 *  and leave the refusal to the service. The list and the single-row read go
 *  through `src/query.ts`, which is shared with the bespoke routers and keeps
 *  its own 400 (an unknown sort or filter key) and 404 (no such row), exactly
 *  as the route always relied on.
 */
import { and, eq, getTableColumns, inArray, isNull, sql } from 'drizzle-orm'
import type { SQL } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'
import type { ListQuery } from '@salis/contract'
import { customers, diagCopies, diagFindings, diagLabour, diagParts, diagStages, estimates, fuelLogs, jobCards, partners, vehicleParties, vehicles } from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import { findOne, listRows, type ListOptions, type ListResult } from '../../query'
import type { CollectionDef } from '../../registry'

type Row = Record<string, unknown>

function columnsOf(def: CollectionDef): Record<string, PgColumn> {
  return getTableColumns(def.table) as unknown as Record<string, PgColumn>
}

/* ──────────────────────────────────────────────────────────────── reads */

export function listPage(tx: Tx, def: CollectionDef, query: ListQuery, options: ListOptions = {}): Promise<ListResult> {
  return listRows(tx, def, query, options)
}

export function findRow(
  tx: Tx,
  def: CollectionDef,
  ref: string,
  options: { includeDeleted?: boolean; extra?: SQL[] } = {},
): Promise<Row> {
  return findOne(tx, def, ref, options)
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
export function ownScopeNarrow(tx: Tx, def: CollectionDef, principal: Principal): SQL[] | undefined {
  if (principal.scope !== 'own') return undefined
  const assignedCustomerIds = tx.select({ id: jobCards.customerId }).from(jobCards)
  const assignedVehicleIds = tx.select({ id: jobCards.vehicleId }).from(jobCards)
  const assignedJobIds = tx.select({ id: jobCards.id }).from(jobCards)
  switch (def.key) {
    case 'customers':
      return [inArray(customers.id, assignedCustomerIds)]
    case 'vehicles':
      return [inArray(vehicles.id, assignedVehicleIds)]
    /* A partner mirrors its customer, and a vehicle's parties name its owners
     * past and present: the same people under another heading. */
    case 'partners':
      return [inArray(partners.customerId, assignedCustomerIds)]
    case 'vehicleParties':
      return [inArray(vehicleParties.vehicleId, assignedVehicleIds)]
    /* A fill names its car and who was driving it. */
    case 'fuelLogs':
      return [inArray(fuelLogs.vehicleId, assignedVehicleIds)]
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

/* ─────────────────────────────────────────────────────────────── create */

export function tenantColumns(def: CollectionDef, principal: Principal) {
  const cols = columnsOf(def)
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
export function selfColumns(def: CollectionDef, principal: Principal) {
  if (principal.scope !== 'self' || !principal.customerId) return {}
  const cols = columnsOf(def)
  return cols.customerId ? { customerId: principal.customerId } : {}
}

export async function insertRow(tx: Tx, def: CollectionDef, values: Row): Promise<Row | undefined> {
  const [row] = (await tx
    .insert(def.table)
    .values(values as never)
    .returning()) as unknown as Row[]
  return row
}

/* ─────────────────────────────────────────────────────── update, delete */

/** The optimistic-concurrency write. The `version` predicate is what turns
 *  "last writer wins" into a 409: if the row moved between the read and the
 *  write, no row matches and `undefined` comes back. The new version number
 *  comes from the database trigger, not from this statement. */
export async function updateAtVersion(
  tx: Tx,
  def: CollectionDef,
  id: string,
  expectedVersion: number,
  values: Row,
): Promise<Row | undefined> {
  const cols = columnsOf(def)
  const [row] = (await tx
    .update(def.table)
    .set(values as never)
    .where(and(eq(cols.id as PgColumn, id), eq(cols.version as PgColumn, expectedVersion)))
    .returning()) as unknown as Row[]
  return row
}

/** Whether the collection's table carries `deleted_at` at all. */
export function isSoftDeletable(def: CollectionDef): boolean {
  return Boolean(columnsOf(def).deletedAt)
}

/** Stamps `deleted_at` on a live row; `undefined` when no live row matched. */
export async function markDeleted(tx: Tx, def: CollectionDef, id: string, userId: string): Promise<Row | undefined> {
  const cols = columnsOf(def)
  const [row] = (await tx
    .update(def.table)
    .set({ deletedAt: sql`now()`, updatedBy: userId } as never)
    .where(and(eq(cols.id as PgColumn, id), isNull(cols.deletedAt)))
    .returning()) as unknown as Row[]
  return row
}
