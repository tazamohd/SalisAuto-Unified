/** Derivations the collection presenters and `augment` hooks share: partner
 *  resolution (finance F1-05) and the time & attendance value normalisers. */
import { and, inArray, isNull, notInArray, or, sql } from 'drizzle-orm'
import { BAY_OCCUPYING_STAGES } from '@salis/contract'
import * as s from '../db/schema'
import type { Tx } from '../db/tenant'
import { NOT_OPEN_STATUSES } from '../modules/technician-jobs/technician-jobs.repository'
import type { DbRow } from './types'

/* ── finance F1-05: partner resolution for presenters ── */

export interface PartnerSummary {
  id: string
  name: string
  nameAr: string | null
}

/** Partners by any id a ledger row may hold for them: the partner's own id,
 *  or the customer / supplier id F1-04 stored. Under the caller's RLS. */
export async function partnersByAnyId(tx: Tx, keys: readonly string[]): Promise<Map<string, PartnerSummary>> {
  const byKey = new Map<string, PartnerSummary>()
  if (keys.length === 0) return byKey
  const found = await tx
    .select({
      id: s.partners.id,
      name: s.partners.name,
      nameAr: s.partners.nameAr,
      customerId: s.partners.customerId,
      supplierId: s.partners.supplierId,
    })
    .from(s.partners)
    .where(
      or(
        inArray(s.partners.id, [...keys]),
        inArray(s.partners.customerId, [...keys]),
        inArray(s.partners.supplierId, [...keys]),
      ),
    )
  /* The partner's own id wins over a back-reference (COALESCE order). */
  for (const p of found) {
    const summary = { id: p.id, name: p.name, nameAr: p.nameAr }
    if (p.customerId && !byKey.has(p.customerId)) byKey.set(p.customerId, summary)
    if (p.supplierId && !byKey.has(p.supplierId)) byKey.set(p.supplierId, summary)
  }
  for (const p of found) byKey.set(p.id, { id: p.id, name: p.name, nameAr: p.nameAr })
  return byKey
}

export const partnerOfRow = (row: object): PartnerSummary | null =>
  (row as { partner?: PartnerSummary | null }).partner ?? null

/** Adds each customer's / supplier's partner id to its row. */
export async function withPartnerIds(tx: Tx, rows: DbRow[], side: 'customer' | 'supplier'): Promise<DbRow[]> {
  const ids = rows.map((row) => String(row.id))
  if (ids.length === 0) return rows
  const column = side === 'customer' ? s.partners.customerId : s.partners.supplierId
  const found = await tx
    .select({ id: s.partners.id, ref: column })
    .from(s.partners)
    .where(inArray(column, ids))
  const byRef = new Map(found.map((p) => [String(p.ref), p.id]))
  return rows.map((row) => ({ ...row, partnerRowId: byRef.get(String(row.id)) ?? null }))
}

export const partnerIdOfRow = (row: object): string | null =>
  (row as { partnerRowId?: string | null }).partnerRowId ?? null

/** The name of the technician each card is assigned to, read from the roster
 *  once for the whole page.
 *
 *  A role that may read a job card does not necessarily hold the technician
 *  roster — the accountant bills the card and holds no roster grant at all —
 *  so the name is resolved here, inside the caller's transaction, and travels
 *  on the card itself. Resolving it in the browser meant that such a role saw
 *  a card with a technician on it and was told there was none. */
export async function withAssignedTechNames(tx: Tx, rows: DbRow[]): Promise<DbRow[]> {
  const ids = [
    ...new Set(
      rows
        .map((row) => (row as { assignedTechId?: string | null }).assignedTechId)
        .filter((id): id is string => typeof id === 'string' && id.length > 0),
    ),
  ]
  if (ids.length === 0) return rows
  const found = await tx
    .select({ id: s.technicians.id, name: s.technicians.name })
    .from(s.technicians)
    .where(inArray(s.technicians.id, ids))
  const byId = new Map(found.map((t) => [String(t.id), t.name]))
  return rows.map((row) => {
    const techId = (row as { assignedTechId?: string | null }).assignedTechId
    return { ...row, assignedTechName: techId ? (byId.get(String(techId)) ?? null) : null }
  })
}

export const assignedTechNameOfRow = (row: object): string | null =>
  (row as { assignedTechName?: string | null }).assignedTechName ?? null

/** Each technician's open job cards, counted from the cards assigned to them
 *  (LIVE-D07).
 *
 *  The rule is the technician's own job summary's (4.3.1): a card that is not
 *  completed, delivered or cancelled. One rule, so the directory, the reports
 *  and the technician's own page cannot disagree about how busy somebody is.
 *  `technicians.active_jobs` is a stored number nothing ever updated, and is
 *  no longer read.
 *
 *  The count is taken under the caller's own row-level security. A technician
 *  sees only their own cards, so the count of a colleague would come out as a
 *  false zero: it is `null` instead, which the screens show as a dash. */
export async function withOpenJobCounts(tx: Tx, rows: DbRow[]): Promise<DbRow[]> {
  const ids = rows.map((row) => String(row.id))
  if (ids.length === 0) return rows
  const [viewer] = (await tx.execute(
    sql`select app_scope() as scope, app_user() as "userId"`,
  )) as unknown as Array<{ scope: string | null; userId: string | null }>
  const ownOnly = viewer?.scope === 'own' || viewer?.scope === 'assigned'
  const found = await tx
    .select({ techId: s.jobCards.assignedTechId, open: sql<number>`count(*)::int` })
    .from(s.jobCards)
    .where(
      and(
        inArray(s.jobCards.assignedTechId, ids),
        isNull(s.jobCards.deletedAt),
        notInArray(s.jobCards.status, [...NOT_OPEN_STATUSES]),
      ),
    )
    .groupBy(s.jobCards.assignedTechId)
  const openById = new Map(found.map((row) => [String(row.techId), row.open]))
  return rows.map((row) => ({
    ...row,
    openJobs: ownOnly && row.userId !== viewer?.userId ? null : (openById.get(String(row.id)) ?? 0),
  }))
}

export const openJobsOfRow = (row: object): number | null =>
  (row as { openJobs?: number | null }).openJobs ?? null

/** Who recorded each quality check, by name: the row holds the person's id, and
 *  a role that reads the check may hold no staff list to look it up in. */
export async function withInspectorNames(tx: Tx, rows: DbRow[]): Promise<DbRow[]> {
  const inspectorOf = (row: DbRow) => (row as { inspectedBy?: string | null }).inspectedBy ?? null
  const ids = [...new Set(rows.map(inspectorOf).filter((id): id is string => Boolean(id)))]
  if (ids.length === 0) return rows
  const found = await tx.select({ id: s.users.id, name: s.users.name }).from(s.users).where(inArray(s.users.id, ids))
  const byId = new Map(found.map((user) => [user.id, user.name]))
  return rows.map((row) => ({ ...row, inspectorName: byId.get(inspectorOf(row) ?? '') ?? null }))
}

export const inspectorNameOfRow = (row: object): string | null =>
  (row as { inspectorName?: string | null }).inspectorName ?? null

/** Each card's plate, read from its linked vehicle once for the whole page and
 *  inside the caller's transaction, so a vehicle RLS hides stays hidden. */
export async function withVehiclePlates(tx: Tx, rows: DbRow[]): Promise<DbRow[]> {
  const vehicleIdOf = (row: DbRow) => (row as { vehicleId?: string | null }).vehicleId ?? null
  const ids = [...new Set(rows.map(vehicleIdOf).filter((id): id is string => Boolean(id)))]
  if (ids.length === 0) return rows
  const found = await tx
    .select({ id: s.vehicles.id, plate: s.vehicles.plate })
    .from(s.vehicles)
    .where(and(inArray(s.vehicles.id, ids), isNull(s.vehicles.deletedAt)))
  const byId = new Map(found.map((vehicle) => [vehicle.id, vehicle.plate]))
  return rows.map((row) => ({ ...row, vehiclePlate: byId.get(vehicleIdOf(row) ?? '') ?? null }))
}

export const vehiclePlateOfRow = (row: object): string | null =>
  (row as { vehiclePlate?: string | null }).vehiclePlate ?? null

/** Each card's service bay, by name, while the card is at a stage that holds
 *  one (`BAY_OCCUPYING_STAGES`, the bay board's own rule). Read once for the
 *  whole page inside the caller's transaction. */
export async function withBayNames(tx: Tx, rows: DbRow[]): Promise<DbRow[]> {
  const bayIdOf = (row: DbRow) => {
    const { bayId, stage } = row as { bayId?: string | null; stage?: string | null }
    return bayId && (BAY_OCCUPYING_STAGES as readonly string[]).includes(stage ?? '') ? bayId : null
  }
  const ids = [...new Set(rows.map(bayIdOf).filter((id): id is string => id !== null))]
  if (ids.length === 0) return rows
  const found = await tx
    .select({ id: s.serviceBays.id, name: s.serviceBays.name, nameAr: s.serviceBays.nameAr })
    .from(s.serviceBays)
    .where(and(inArray(s.serviceBays.id, ids), isNull(s.serviceBays.deletedAt)))
  const byId = new Map(found.map((bay) => [bay.id, bay]))
  return rows.map((row) => ({ ...row, serviceBay: byId.get(bayIdOf(row) ?? '') ?? null }))
}

export const serviceBayOfRow = (row: object): { name: string; nameAr: string | null } | null =>
  (row as { serviceBay?: { name: string; nameAr: string | null } | null }).serviceBay ?? null

/* ── BLK-013 pack T: time & attendance ── */
/** A `timestamptz` as ISO-8601. The driver hands back a `Date` from a drizzle
 *  select and a string from raw SQL; both are normalised here. */
export function isoInstant(value: unknown): string {
  return new Date(value as string | Date).toISOString()
}

/** A `date` column as `YYYY-MM-DD`. Drizzle's default `date` mode is already
 *  that string; a `Date` (raw SQL through another driver path) is cut to it. */
export function isoDay(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value).slice(0, 10)
}

/** A JSON-array text column as a real array. Unparseable or missing content
 *  yields `[]` rather than throwing — a register row whose capabilities blob
 *  was hand-edited in SQL must still list. */
export function parseJsonArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String)
  if (typeof value !== 'string' || value.trim() === '') return []
  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}
/* ── end pack T ── */
