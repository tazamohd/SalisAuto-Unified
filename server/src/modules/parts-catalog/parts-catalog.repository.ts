/** Parts catalogue: every query behind the catalogue status, the lookup log
 *  (which is also the cache) and a part's catalogue references.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Every read also names
 *  the organization, as the route always did.
 */
import { and, desc, eq, gt, isNotNull, isNull, sql } from 'drizzle-orm'
import { PARTS_CATALOG_PROVIDER_KEY, type PartsCatalogLookupKind, type PartsCatalogSearchType, type PartsCatalogSource } from '@salis/contract'
import { integrations, partCatalogReferences, parts, partsCatalogLookups, vehicles } from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import { assignedVehicles } from '../collections/own-scope.repository'

export type LookupRow = typeof partsCatalogLookups.$inferSelect
export type ReferenceRow = typeof partCatalogReferences.$inferSelect

/* ─────────────────────────────────────────────────── integration center */

/** This workshop's Integration Center row for the catalogue: credential field
 *  names (never a value) and status. */
export async function findCenterIntegration(tx: Tx, orgId: string) {
  const [row] = await tx
    .select({ credentialKeys: integrations.credentialKeys, status: integrations.status })
    .from(integrations)
    .where(
      and(
        eq(integrations.orgId, orgId),
        eq(integrations.providerKey, PARTS_CATALOG_PROVIDER_KEY),
        isNull(integrations.deletedAt),
      ),
    )
    .limit(1)
  return row
}

/* ──────────────────────────────────────────────────────────── vehicles */

/** `vehicles`' own columns, as recorded. Scoped to the organization
 *  explicitly as well as by RLS, and for a technician to their own jobs. */
export async function findVehicle(tx: Tx, principal: Principal, vehicleId: string) {
  const [row] = await tx
    .select({
      id: vehicles.id,
      plate: vehicles.plate,
      makeModel: vehicles.makeModel,
      brand: vehicles.vehicleBrand,
      series: vehicles.vehicleSeries,
      model: vehicles.vehicleModel,
      year: vehicles.vehicleYear,
      vin: vehicles.vin,
    })
    .from(vehicles)
    .where(and(eq(vehicles.id, vehicleId), eq(vehicles.orgId, principal.orgId), isNull(vehicles.deletedAt), assignedVehicles(tx, principal)))
    .limit(1)
  return row
}

/* ──────────────────────────────────────────────────────── the lookup log */

/** The newest unexpired lookup with stored articles that asked exactly this
 *  question of exactly this source. */
export async function findCachedLookup(
  tx: Tx,
  orgId: string,
  input: {
    kind: PartsCatalogLookupKind
    searchType: PartsCatalogSearchType | null
    query: string
    vehicleId: string | null
    source: PartsCatalogSource
  },
  now: Date,
): Promise<LookupRow | undefined> {
  const conditions = [
    eq(partsCatalogLookups.orgId, orgId),
    eq(partsCatalogLookups.providerKey, PARTS_CATALOG_PROVIDER_KEY),
    eq(partsCatalogLookups.kind, input.kind),
    eq(partsCatalogLookups.source, input.source),
    eq(partsCatalogLookups.query, input.query),
    isNull(partsCatalogLookups.deletedAt),
    isNotNull(partsCatalogLookups.articles),
    gt(partsCatalogLookups.expiresAt, now),
    input.searchType === null ? isNull(partsCatalogLookups.searchType) : eq(partsCatalogLookups.searchType, input.searchType),
    input.vehicleId === null ? isNull(partsCatalogLookups.vehicleId) : eq(partsCatalogLookups.vehicleId, input.vehicleId),
  ]
  const [row] = await tx
    .select()
    .from(partsCatalogLookups)
    .where(and(...conditions))
    .orderBy(desc(partsCatalogLookups.fetchedAt))
    .limit(1)
  return row
}

export async function insertLookup(tx: Tx, values: typeof partsCatalogLookups.$inferInsert): Promise<void> {
  await tx.insert(partsCatalogLookups).values(values)
}

/** A non-mock, unpurged lookup row whose stored answer names the article,
 *  by the provider's id. */
export async function findLookupNamingArticle(tx: Tx, orgId: string, articleId: string) {
  const [row] = await tx
    .select({ articles: partsCatalogLookups.articles })
    .from(partsCatalogLookups)
    .where(
      and(
        eq(partsCatalogLookups.orgId, orgId),
        eq(partsCatalogLookups.providerKey, PARTS_CATALOG_PROVIDER_KEY),
        eq(partsCatalogLookups.mock, false),
        isNull(partsCatalogLookups.deletedAt),
        sql`${partsCatalogLookups.articles} @> ${JSON.stringify([{ articleId }])}::jsonb`,
      ),
    )
    .limit(1)
  return row
}

const liveLookups = (orgId: string) =>
  and(
    eq(partsCatalogLookups.orgId, orgId),
    eq(partsCatalogLookups.providerKey, PARTS_CATALOG_PROVIDER_KEY),
    isNull(partsCatalogLookups.deletedAt),
  )

export async function countLookups(tx: Tx, orgId: string): Promise<number | undefined> {
  const [count] = await tx.select({ total: sql<number>`count(*)::int` }).from(partsCatalogLookups).where(liveLookups(orgId))
  return count?.total
}

/** One page of the log, newest first. */
export function listLookups(tx: Tx, orgId: string, page: { limit: number; offset: number }): Promise<LookupRow[]> {
  return tx
    .select()
    .from(partsCatalogLookups)
    .where(liveLookups(orgId))
    .orderBy(desc(partsCatalogLookups.fetchedAt), desc(partsCatalogLookups.id))
    .limit(page.limit)
    .offset(page.offset)
}

/* ─────────────────────────────────────────────────────────────── parts */

export async function findLivePart(tx: Tx, orgId: string, partId: string) {
  const [row] = await tx
    .select({ id: parts.id })
    .from(parts)
    .where(and(eq(parts.id, partId), eq(parts.orgId, orgId), isNull(parts.deletedAt)))
    .limit(1)
  return row
}

/* ───────────────────────────────────────────────────── part references */

export function listReferences(tx: Tx, orgId: string, partId: string): Promise<ReferenceRow[]> {
  return tx
    .select()
    .from(partCatalogReferences)
    .where(
      and(
        eq(partCatalogReferences.orgId, orgId),
        eq(partCatalogReferences.partId, partId),
        isNull(partCatalogReferences.deletedAt),
      ),
    )
    .orderBy(partCatalogReferences.brandName, partCatalogReferences.articleNumber)
}

/** A live reference on the part with the same normalised article number. */
export async function findReferenceByNumber(tx: Tx, orgId: string, partId: string, normalized: string) {
  const [row] = await tx
    .select({ id: partCatalogReferences.id })
    .from(partCatalogReferences)
    .where(
      and(
        eq(partCatalogReferences.orgId, orgId),
        eq(partCatalogReferences.partId, partId),
        eq(partCatalogReferences.articleNumberNormalized, normalized),
        isNull(partCatalogReferences.deletedAt),
      ),
    )
    .limit(1)
  return row
}

export async function insertReference(tx: Tx, values: typeof partCatalogReferences.$inferInsert): Promise<void> {
  await tx.insert(partCatalogReferences).values(values)
}

export async function findReferenceById(tx: Tx, id: string): Promise<ReferenceRow | undefined> {
  const [row] = await tx.select().from(partCatalogReferences).where(eq(partCatalogReferences.id, id)).limit(1)
  return row
}

/** A live reference on this organization's part. */
export async function findLiveReference(tx: Tx, orgId: string, partId: string, id: string): Promise<ReferenceRow | undefined> {
  const [row] = await tx
    .select()
    .from(partCatalogReferences)
    .where(
      and(
        eq(partCatalogReferences.id, id),
        eq(partCatalogReferences.orgId, orgId),
        eq(partCatalogReferences.partId, partId),
        isNull(partCatalogReferences.deletedAt),
      ),
    )
    .limit(1)
  return row
}

export async function softDeleteReference(tx: Tx, id: string, now: Date, userId: string): Promise<void> {
  await tx
    .update(partCatalogReferences)
    .set({ deletedAt: now, updatedAt: now, updatedBy: userId })
    .where(eq(partCatalogReferences.id, id))
}
