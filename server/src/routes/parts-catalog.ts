/** The parts catalogue (TecDoc) — six reads and three writes, and nothing
 *  that reaches a provider.
 *
 *    - GET    /parts-catalog/status                         would a lookup be answered, and why not
 *    - GET    /parts-catalog/search?q&type&limit            articles by article / OE / trade number or text
 *    - GET    /parts-catalog/vehicles/:vehicleId/articles   articles that fit one of the workshop's vehicles
 *    - GET    /parts-catalog/lookups                        the lookup log, newest first
 *    - GET    /parts/:partId/catalog-references             a part's recorded brand/article/OE references
 *    - POST   /parts/:partId/catalog-references             record one
 *    - DELETE /parts/:partId/catalog-references/:id         withdraw one (soft delete)
 *
 *  **Gated on `inventory`** — reads `v`, recording a reference `e`, withdrawing
 *  one `d`. That is the module `parts` already lives under, so this grants
 *  exactly what the parts screens grant: owner, manager and the parts role
 *  write, an advisor or technician reads, and no portal role holds any of it.
 *  The portal scopes are refused by name as well, the way the Integration
 *  Center does, because a customer has no business in the shop's catalogue
 *  queries.
 *
 *  **A lookup that cannot be answered is refused, not answered.** The port
 *  (`integrations/tecdoc.ts`) raises `PartsCatalogUnavailable` when the
 *  deployment has no transport that reaches a catalogue — which, in this
 *  build, is always, because no live TecDoc adapter ships. That comes back as
 *  the contract's `external_dependency_unavailable` (503) with the reason in
 *  both languages, the transaction rolls back and no lookup row is written:
 *  nothing happened, and the log says nothing happened. The mock transport
 *  (development and the suite) answers with no article and `mock: true`, and
 *  that *is* logged, as a mock.
 *
 *  **The cache is the log.** The requirements ask for catalogue responses to
 *  be cached to spare the subscription. A lookup row keeps its articles until
 *  `expires_at`; the same question within that window is served from the row
 *  (`cached: true`, the row's own `fetchedAt`) and asks nothing. The window
 *  is a day — a catalogue's data changes slower than that, and a wrong part
 *  cached for longer is a wrong part ordered twice. Whether the licence allows
 *  caching at all is an open question in `docs/gov-access/tecdoc.md`.
 *
 *  **References need no provider.** A brand's article number and the OE
 *  numbers it replaces are the workshop's own record on its own part; a clerk
 *  types them today and a catalogue answer saves them tomorrow. They are
 *  audited like any other write.
 */
import { and, desc, eq, gt, isNotNull, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  PARTS_CATALOG_CREDENTIAL_KEYS,
  PARTS_CATALOG_PROVIDER_KEY,
  integrationStatus,
  normalizePartNumber,
  partCatalogReferenceInput,
  partsCatalogSearchQuery,
  partsCatalogVehicleQuery,
  type IntegrationStatusValue,
  type PartCatalogReferenceList,
  type PartCatalogReferenceRow,
  type PartsCatalogArticle,
  type PartsCatalogLookupKind,
  type PartsCatalogLookupList,
  type PartsCatalogLookupRow,
  type PartsCatalogSearchResult,
  type PartsCatalogSearchType,
  type PartsCatalogSource,
  type PartsCatalogStatus,
  type PartsCatalogVehicleRef,
  type PartsCatalogVehicleResult,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { integrations, partCatalogReferences, parts, partsCatalogLookups, vehicles } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { badRequest, conflict, externalDependencyUnavailable, forbidden, notFound, ruleViolated } from '../http/errors'
import { IntegrationNotConfigured } from '../integrations/center/port'
import type { IntegrationConfig } from '../integrations/config'
import { unconfiguredCatalogMessage, type PartsCatalog, type PartsCatalogAnswer } from '../integrations/tecdoc'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

const MODULE = 'inventory'
const REFERENCE_ENTITY = 'partCatalogReference'
/** Where a screen sends someone to save the workshop's credentials. */
const INTEGRATION_CENTER_ROUTE = '/system-integrations'
/** How long a lookup's articles are served from the log before the catalogue
 *  is asked again. */
const CACHE_TTL_MS = 24 * 60 * 60 * 1000
/** The lookup log's page ceiling. */
const LOOKUP_PAGE_MAX = 100

export interface PartsCatalogDeps extends RouteDeps {
  catalog: PartsCatalog
  config: IntegrationConfig
}

/** Refuses the portal scopes by name — belt and braces over the matrix, the
 *  way the Integration Center does it. */
function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden('The parts catalogue is a workshop view.')
  }
}

/** Our own refusal, as the client sees it. */
function refusal(cause: unknown): Error {
  if (cause instanceof IntegrationNotConfigured) {
    return externalDependencyUnavailable(cause.messageEn, { en: cause.messageEn, ar: cause.messageAr })
  }
  return cause as Error
}

function parseOrThrow<T>(result: { success: true; data: T } | { success: false; error: { issues: { message: string; path: (string | number)[] }[] } }, fallback: string): T {
  if (result.success) return result.data
  const issue = result.error.issues[0]
  throw badRequest(issue?.message ?? fallback, issue?.path.join('.'))
}

/** This workshop's Integration Center record for the catalogue: the
 *  credential field names on record (never a value) and the status the Center
 *  computed. A workshop that never saved anything has no row and reads
 *  `not_connected`. */
async function centerRecord(tx: Tx, orgId: string): Promise<{ keys: string[]; status: IntegrationStatusValue }> {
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
  const parsed = integrationStatus.safeParse(row?.status)
  return { keys: row?.credentialKeys ?? [], status: parsed.success ? parsed.data : 'not_connected' }
}

/** The vehicle as the catalogue is told about it: `vehicles`' own columns, as
 *  recorded. Scoped to the organization explicitly as well as by RLS. */
async function vehicleRef(tx: Tx, orgId: string, vehicleId: string): Promise<PartsCatalogVehicleRef> {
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
    .where(and(eq(vehicles.id, vehicleId), eq(vehicles.orgId, orgId), isNull(vehicles.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Vehicle')
  return {
    vehicleId: row.id,
    plate: row.plate,
    makeModel: row.makeModel,
    brand: row.brand ?? null,
    series: row.series ?? null,
    model: row.model ?? null,
    year: row.year ?? null,
    vin: row.vin ?? null,
  }
}

/** The source an answer from the deployment's current transport would carry,
 *  or null when that transport refuses. A cached answer is served only under
 *  the transport that produced it: switching the deployment to `unconfigured`
 *  must restore the refusal for every question, including ones the mock
 *  answered yesterday, and a live adapter must never hand out a mock's empty
 *  list as its own. */
function servableSource(catalog: PartsCatalog): PartsCatalogSource | null {
  if (catalog.name === 'mock') return 'mock'
  return catalog.configured ? 'live' : null
}

/** An earlier, unexpired answer to the same question from the same source,
 *  or null. The question is compared normalised, so "34 11 6 794 300" finds
 *  "34116794300"'s row. */
async function cachedLookup(
  tx: Tx,
  orgId: string,
  input: {
    kind: PartsCatalogLookupKind
    searchType: PartsCatalogSearchType | null
    query: string
    vehicleId: string | null
    source: PartsCatalogSource | null
  },
  now: Date,
) {
  if (input.source === null) return null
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
  return row ?? null
}

/** Writes the log row for an answer and returns its id. */
async function recordLookup(
  tx: Tx,
  principal: Principal,
  input: {
    kind: PartsCatalogLookupKind
    searchType: PartsCatalogSearchType | null
    query: string
    vehicleId: string | null
    answer: PartsCatalogAnswer
  },
): Promise<string> {
  const id = ulid()
  const fetchedAt = new Date(input.answer.fetchedAt)
  await tx.insert(partsCatalogLookups).values({
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    providerKey: PARTS_CATALOG_PROVIDER_KEY,
    kind: input.kind,
    searchType: input.searchType,
    query: input.query,
    vehicleId: input.vehicleId,
    resultCount: input.answer.articles.length,
    source: input.answer.source,
    mock: input.answer.mock,
    fetchedAt,
    expiresAt: new Date(fetchedAt.getTime() + CACHE_TTL_MS),
    articles: input.answer.articles,
    requestedBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  return id
}

/** The fields every answer shares, from an earlier lookup's row. The row's
 *  own `fetchedAt` travels with it, so a reader can see how old the answer is. */
function answerFromCache(row: typeof partsCatalogLookups.$inferSelect, limit: number) {
  return {
    articles: ((row.articles ?? []) as PartsCatalogArticle[]).slice(0, limit),
    total: row.resultCount,
    source: row.source as PartsCatalogSearchResult['source'],
    mock: row.mock,
    fetchedAt: row.fetchedAt.toISOString(),
    cached: true as const,
    lookupId: row.id,
  }
}

/** The same fields, from a transport's answer and the log row it wrote. */
function answerFromCatalog(answer: PartsCatalogAnswer, lookupId: string, limit: number) {
  return {
    articles: answer.articles.slice(0, limit),
    total: answer.total,
    source: answer.source,
    mock: answer.mock,
    fetchedAt: answer.fetchedAt,
    cached: false as const,
    lookupId,
  }
}

/** The normalised form a question is logged and compared under. Free text is
 *  trimmed and case-folded; a number loses its separators as well. */
function normaliseQuery(query: string, searchType: PartsCatalogSearchType | null): string {
  return searchType === 'text' || searchType === null ? query.trim().toLowerCase() : normalizePartNumber(query)
}

function presentLookup(row: typeof partsCatalogLookups.$inferSelect): PartsCatalogLookupRow {
  return {
    id: row.id,
    providerKey: PARTS_CATALOG_PROVIDER_KEY,
    kind: row.kind as PartsCatalogLookupKind,
    searchType: (row.searchType as PartsCatalogSearchType | null) ?? null,
    query: row.query,
    vehicleId: row.vehicleId ?? null,
    resultCount: row.resultCount,
    source: row.source as PartsCatalogLookupRow['source'],
    mock: row.mock,
    fetchedAt: row.fetchedAt.toISOString(),
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    requestedBy: row.requestedBy ?? null,
  }
}

function presentReference(row: typeof partCatalogReferences.$inferSelect): PartCatalogReferenceRow {
  return {
    id: row.id,
    partId: row.partId,
    providerKey: PARTS_CATALOG_PROVIDER_KEY,
    source: row.source as PartCatalogReferenceRow['source'],
    brandName: row.brandName,
    articleNumber: row.articleNumber,
    oeNumbers: row.oeNumbers ?? [],
    articleId: row.articleId ?? null,
    note: row.note ?? null,
    createdAt: row.createdAt.toISOString(),
    createdBy: row.createdBy ?? null,
  }
}

/** The catalogue article this organization was actually told about, by the
 *  provider's id, or null. Read from the lookup log's stored answers, mock
 *  rows excluded: the mock lists no article, so nothing it wrote can match,
 *  and a reference may claim catalogue provenance only for an article a real
 *  answer carried. A purged row (articles nulled) no longer vouches for one. */
async function catalogArticleOnRecord(tx: Tx, orgId: string, articleId: string): Promise<PartsCatalogArticle | null> {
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
  const article = ((row?.articles ?? []) as PartsCatalogArticle[]).find((candidate) => candidate.articleId === articleId)
  return article ?? null
}

/** The part must be one of this organization's, live. */
async function requirePart(tx: Tx, orgId: string, partId: string): Promise<void> {
  const [row] = await tx
    .select({ id: parts.id })
    .from(parts)
    .where(and(eq(parts.id, partId), eq(parts.orgId, orgId), isNull(parts.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Part')
}

export function registerPartsCatalogRoutes(app: FastifyInstance, deps: PartsCatalogDeps): void {
  /* ----------------------------------------------------------- status */
  app.get('/parts-catalog/status', async (request): Promise<PartsCatalogStatus> => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const record = await centerRecord(tx, principal.orgId)
      const missing = PARTS_CATALOG_CREDENTIAL_KEYS.filter((key) => !record.keys.includes(key))
      const sandbox = deps.catalog.name === 'mock'
      return {
        providerKey: PARTS_CATALOG_PROVIDER_KEY,
        transport: deps.catalog.name,
        /* Only a live adapter whose check passed in live mode: never, here. */
        configured: deps.catalog.configured && record.status === 'live',
        integrationStatus: record.status,
        credentialKeys: [...PARTS_CATALOG_CREDENTIAL_KEYS],
        missingCredentialKeys: missing,
        detail: sandbox
          ? {
              en: 'Mock catalogue: every lookup is answered with no article and flagged as a mock. No catalogue is consulted and nothing is sent to TecAlliance.',
              ar: 'كتالوج وهمي: يُجاب على كل بحث بلا أي قطعة مع وسمه كعملية وهمية. لا يُستشار أي كتالوج ولا يُرسل شيء إلى TecAlliance.',
            }
          : unconfiguredCatalogMessage(record.keys),
        integrationCenterRoute: INTEGRATION_CENTER_ROUTE,
      }
    })
  })

  /* ----------------------------------------------------------- search */
  app.get('/parts-catalog/search', async (request): Promise<PartsCatalogSearchResult> => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')
    const input = parseOrThrow(partsCatalogSearchQuery.safeParse(request.query), 'Invalid catalogue search.')
    const query = normaliseQuery(input.q, input.type)
    if (query.length < 2) throw badRequest('Enter at least two characters to search the catalogue.', 'q')
    const now = new Date()

    try {
      return await withTenant(deps.db, principal, async (tx) => {
        const record = await centerRecord(tx, principal.orgId)
        const cached = await cachedLookup(
          tx,
          principal.orgId,
          { kind: 'search', searchType: input.type, query, vehicleId: null, source: servableSource(deps.catalog) },
          now,
        )
        const asked = { providerKey: PARTS_CATALOG_PROVIDER_KEY, query: input.q.trim(), searchType: input.type }
        if (cached) return { ...asked, ...answerFromCache(cached, input.limit) }
        const answer = await deps.catalog.searchArticles({
          orgId: principal.orgId,
          storedCredentialKeys: record.keys,
          query: asked.query,
          searchType: input.type,
          limit: input.limit,
        })
        const lookupId = await recordLookup(tx, principal, { kind: 'search', searchType: input.type, query, vehicleId: null, answer })
        return { ...asked, ...answerFromCatalog(answer, lookupId, input.limit) }
      })
    } catch (error) {
      throw refusal(error)
    }
  })

  /* ---------------------------------------------- vehicle applicability */
  app.get('/parts-catalog/vehicles/:vehicleId/articles', async (request): Promise<PartsCatalogVehicleResult> => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')
    const vehicleId = (request.params as { vehicleId: string }).vehicleId
    const input = parseOrThrow(partsCatalogVehicleQuery.safeParse(request.query), 'Invalid catalogue query.')
    const query = normaliseQuery(input.q, 'text')
    const now = new Date()

    try {
      return await withTenant(deps.db, principal, async (tx) => {
        const vehicle = await vehicleRef(tx, principal.orgId, vehicleId)
        const record = await centerRecord(tx, principal.orgId)
        const cached = await cachedLookup(
          tx,
          principal.orgId,
          {
            kind: 'vehicle_applicability',
            searchType: null,
            query,
            vehicleId: vehicle.vehicleId,
            source: servableSource(deps.catalog),
          },
          now,
        )
        const asked = { providerKey: PARTS_CATALOG_PROVIDER_KEY, vehicle, query: input.q.trim() }
        if (cached) return { ...asked, ...answerFromCache(cached, input.limit) }
        const answer = await deps.catalog.articlesForVehicle({
          orgId: principal.orgId,
          storedCredentialKeys: record.keys,
          vehicle,
          query: asked.query,
          limit: input.limit,
        })
        const lookupId = await recordLookup(tx, principal, {
          kind: 'vehicle_applicability',
          searchType: null,
          query,
          vehicleId: vehicle.vehicleId,
          answer,
        })
        return { ...asked, ...answerFromCatalog(answer, lookupId, input.limit) }
      })
    } catch (error) {
      throw refusal(error)
    }
  })

  /* -------------------------------------------------------------- the log */
  app.get('/parts-catalog/lookups', async (request): Promise<PartsCatalogLookupList> => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')
    const raw = request.query as { page?: string; pageSize?: string }
    const page = Math.max(1, Number.parseInt(raw.page ?? '1', 10) || 1)
    const pageSize = Math.min(LOOKUP_PAGE_MAX, Math.max(1, Number.parseInt(raw.pageSize ?? '25', 10) || 25))
    return withTenant(deps.db, principal, async (tx) => {
      const where = and(
        eq(partsCatalogLookups.orgId, principal.orgId),
        eq(partsCatalogLookups.providerKey, PARTS_CATALOG_PROVIDER_KEY),
        isNull(partsCatalogLookups.deletedAt),
      )
      const [count] = await tx.select({ total: sql<number>`count(*)::int` }).from(partsCatalogLookups).where(where)
      const rows = await tx
        .select()
        .from(partsCatalogLookups)
        .where(where)
        .orderBy(desc(partsCatalogLookups.fetchedAt), desc(partsCatalogLookups.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize)
      return { lookups: rows.map(presentLookup), total: count?.total ?? 0 }
    })
  })

  /* ------------------------------------------------- part references */
  app.get('/parts/:partId/catalog-references', async (request): Promise<PartCatalogReferenceList> => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')
    const partId = (request.params as { partId: string }).partId
    return withTenant(deps.db, principal, async (tx) => {
      await requirePart(tx, principal.orgId, partId)
      const rows = await tx
        .select()
        .from(partCatalogReferences)
        .where(
          and(
            eq(partCatalogReferences.orgId, principal.orgId),
            eq(partCatalogReferences.partId, partId),
            isNull(partCatalogReferences.deletedAt),
          ),
        )
        .orderBy(partCatalogReferences.brandName, partCatalogReferences.articleNumber)
      return { partId, references: rows.map(presentReference) }
    })
  })

  app.post('/parts/:partId/catalog-references', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')
    const partId = (request.params as { partId: string }).partId
    const input = parseOrThrow(partCatalogReferenceInput.safeParse(request.body), 'Invalid catalogue reference.')
    if (!normalizePartNumber(input.articleNumber)) throw badRequest('Enter the article number.', 'articleNumber')

    const row = await withTenant(deps.db, principal, async (tx) => {
      await requirePart(tx, principal.orgId, partId)
      /* Provenance is the server's to decide. A reference with an `articleId`
       * claims a catalogue said so, and that claim is honoured only when a
       * non-mock answer this organization received names the article; its
       * brand, number and OE numbers are then taken from that answer, not from
       * the body. Without such an answer the request is refused rather than
       * saved as "typed in": the caller asked for provenance it does not have. */
      const article = input.articleId ? await catalogArticleOnRecord(tx, principal.orgId, input.articleId) : null
      if (input.articleId && !article) {
        throw ruleViolated(
          'No catalogue answer on record for this workshop names that article, so it cannot be saved as a catalogue reference. Record it as typed in instead.',
          'articleId',
        )
      }
      const brandName = article ? article.brandName : input.brandName.trim()
      const articleNumber = article ? article.articleNumber : input.articleNumber.trim()
      const normalized = normalizePartNumber(articleNumber)
      const oeNumbers = Array.from(
        new Set((article ? article.oeNumbers : input.oeNumbers).map((n) => n.trim()).filter(Boolean)),
      )
      const [existing] = await tx
        .select({ id: partCatalogReferences.id })
        .from(partCatalogReferences)
        .where(
          and(
            eq(partCatalogReferences.orgId, principal.orgId),
            eq(partCatalogReferences.partId, partId),
            eq(partCatalogReferences.articleNumberNormalized, normalized),
            isNull(partCatalogReferences.deletedAt),
          ),
        )
        .limit(1)
      if (existing) throw conflict('This part already carries that article number.')
      const id = ulid()
      await tx.insert(partCatalogReferences).values({
        id,
        orgId: principal.orgId,
        branchId: null,
        partId,
        providerKey: PARTS_CATALOG_PROVIDER_KEY,
        source: article ? 'catalog' : 'manual',
        brandName,
        articleNumber,
        articleNumberNormalized: normalized,
        oeNumbers,
        articleId: article ? article.articleId : null,
        note: input.note,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
      const [created] = await tx.select().from(partCatalogReferences).where(eq(partCatalogReferences.id, id)).limit(1)
      if (!created) throw notFound('Catalogue reference')
      const presented = presentReference(created)
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: REFERENCE_ENTITY,
        entityId: id,
        after: presented,
        ...metaOf(request),
      })
      return presented
    })
    return reply.code(201).send(row)
  })

  app.delete('/parts/:partId/catalog-references/:id', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'd')
    const { partId, id } = request.params as { partId: string; id: string }
    await withTenant(deps.db, principal, async (tx) => {
      await requirePart(tx, principal.orgId, partId)
      const [row] = await tx
        .select()
        .from(partCatalogReferences)
        .where(
          and(
            eq(partCatalogReferences.id, id),
            eq(partCatalogReferences.orgId, principal.orgId),
            eq(partCatalogReferences.partId, partId),
            isNull(partCatalogReferences.deletedAt),
          ),
        )
        .limit(1)
      if (!row) throw notFound('Catalogue reference')
      const now = new Date()
      await tx
        .update(partCatalogReferences)
        .set({ deletedAt: now, updatedAt: now, updatedBy: principal.userId })
        .where(eq(partCatalogReferences.id, id))
      await writeAudit(tx, {
        actor: principal,
        action: 'delete',
        entity: REFERENCE_ENTITY,
        entityId: id,
        before: presentReference(row),
        ...metaOf(request),
      })
    })
    return reply.code(204).send()
  })
}
