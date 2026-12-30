/** Parts catalogue rules: the status a screen shows, the two lookups and the
 *  cache that sits in front of them, the lookup log, and a part's catalogue
 *  references.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns what the route sends. Queries live in
 *  `parts-catalog.repository.ts`. The route has already refused the portal
 *  scopes and checked the `inventory` grant before any of this runs. The
 *  "why" of the design — refusal over a fake answer, the log as the cache,
 *  references needing no provider — is written at the top of
 *  `routes/parts-catalog.ts`.
 */
import { ulid } from 'ulid'
import {
  PARTS_CATALOG_CREDENTIAL_KEYS,
  PARTS_CATALOG_PROVIDER_KEY,
  integrationStatus,
  normalizePartNumber,
  type IntegrationStatusValue,
  type PartCatalogReferenceInput,
  type PartCatalogReferenceList,
  type PartCatalogReferenceRow,
  type PartsCatalogArticle,
  type PartsCatalogLookupKind,
  type PartsCatalogLookupList,
  type PartsCatalogLookupRow,
  type PartsCatalogSearchQuery,
  type PartsCatalogSearchResult,
  type PartsCatalogSearchType,
  type PartsCatalogSource,
  type PartsCatalogStatus,
  type PartsCatalogVehicleQuery,
  type PartsCatalogVehicleRef,
  type PartsCatalogVehicleResult,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { unconfiguredCatalogMessage, type PartsCatalog, type PartsCatalogAnswer } from '../../integrations/tecdoc'
import * as repo from './parts-catalog.repository'
import type { LookupRow, ReferenceRow } from './parts-catalog.repository'

export type { LookupRow, ReferenceRow } from './parts-catalog.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const REFERENCE_ENTITY = 'partCatalogReference'
/** Where a screen sends someone to save the workshop's credentials. */
const INTEGRATION_CENTER_ROUTE = '/system-integrations'
/** How long a lookup's articles are served from the log before the catalogue
 *  is asked again. */
const CACHE_TTL_MS = 24 * 60 * 60 * 1000

/* ─────────────────────────────────────────────────────────── presenters */

export function presentLookup(row: LookupRow): PartsCatalogLookupRow {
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

export function presentReference(row: ReferenceRow): PartCatalogReferenceRow {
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

/* ────────────────────────────────────────────────────────────── helpers */

/** The normalised form a question is logged and compared under. Free text is
 *  trimmed and case-folded; a number loses its separators as well. */
export function normaliseQuery(query: string, searchType: PartsCatalogSearchType | null): string {
  return searchType === 'text' || searchType === null ? query.trim().toLowerCase() : normalizePartNumber(query)
}

/** This workshop's Integration Center record for the catalogue: the
 *  credential field names on record (never a value) and the status the Center
 *  computed. A workshop that never saved anything has no row and reads
 *  `not_connected`. */
async function centerRecord(tx: Tx, orgId: string): Promise<{ keys: string[]; status: IntegrationStatusValue }> {
  const row = await repo.findCenterIntegration(tx, orgId)
  const parsed = integrationStatus.safeParse(row?.status)
  return { keys: row?.credentialKeys ?? [], status: parsed.success ? parsed.data : 'not_connected' }
}

/** The vehicle as the catalogue is told about it: `vehicles`' own columns, as
 *  recorded. */
async function vehicleRef(tx: Tx, principal: Principal, vehicleId: string): Promise<PartsCatalogVehicleRef> {
  const row = await repo.findVehicle(tx, principal, vehicleId)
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
): Promise<LookupRow | null> {
  if (input.source === null) return null
  return (await repo.findCachedLookup(tx, orgId, { ...input, source: input.source }, now)) ?? null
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
  await repo.insertLookup(tx, {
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
function answerFromCache(row: LookupRow, limit: number) {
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

/** The catalogue article this organization was actually told about, by the
 *  provider's id, or null. Read from the lookup log's stored answers, mock
 *  rows excluded: the mock lists no article, so nothing it wrote can match,
 *  and a reference may claim catalogue provenance only for an article a real
 *  answer carried. A purged row (articles nulled) no longer vouches for one. */
async function catalogArticleOnRecord(tx: Tx, orgId: string, articleId: string): Promise<PartsCatalogArticle | null> {
  const row = await repo.findLookupNamingArticle(tx, orgId, articleId)
  const article = ((row?.articles ?? []) as PartsCatalogArticle[]).find((candidate) => candidate.articleId === articleId)
  return article ?? null
}

/** The part must be one of this organization's, live. */
async function requirePart(tx: Tx, orgId: string, partId: string): Promise<void> {
  const row = await repo.findLivePart(tx, orgId, partId)
  if (!row) throw notFound('Part')
}

/* ─────────────────────────────────────────────────────────────── status */

export async function catalogStatus(tx: Tx, principal: Principal, catalog: PartsCatalog): Promise<PartsCatalogStatus> {
  const record = await centerRecord(tx, principal.orgId)
  const missing = PARTS_CATALOG_CREDENTIAL_KEYS.filter((key) => !record.keys.includes(key))
  const sandbox = catalog.name === 'mock'
  return {
    providerKey: PARTS_CATALOG_PROVIDER_KEY,
    transport: catalog.name,
    /* Only a live adapter whose check passed in live mode: never, here. */
    configured: catalog.configured && record.status === 'live',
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
}

/* ────────────────────────────────────────────────────────────── lookups */

/** Articles by article / OE / trade number or text. `query` is the
 *  normalised question the route already checked. Served from the log when
 *  an unexpired answer from the same source exists; otherwise the transport
 *  is asked and its answer logged. */
export async function searchArticles(
  tx: Tx,
  principal: Principal,
  catalog: PartsCatalog,
  input: PartsCatalogSearchQuery,
  query: string,
  now: Date,
): Promise<PartsCatalogSearchResult> {
  const record = await centerRecord(tx, principal.orgId)
  const cached = await cachedLookup(
    tx,
    principal.orgId,
    { kind: 'search', searchType: input.type, query, vehicleId: null, source: servableSource(catalog) },
    now,
  )
  const asked = { providerKey: PARTS_CATALOG_PROVIDER_KEY, query: input.q.trim(), searchType: input.type }
  if (cached) return { ...asked, ...answerFromCache(cached, input.limit) }
  const answer = await catalog.searchArticles({
    orgId: principal.orgId,
    storedCredentialKeys: record.keys,
    query: asked.query,
    searchType: input.type,
    limit: input.limit,
  })
  const lookupId = await recordLookup(tx, principal, { kind: 'search', searchType: input.type, query, vehicleId: null, answer })
  return { ...asked, ...answerFromCatalog(answer, lookupId, input.limit) }
}

/** Articles that fit one of the workshop's vehicles, cached the same way. */
export async function vehicleArticles(
  tx: Tx,
  principal: Principal,
  catalog: PartsCatalog,
  vehicleId: string,
  input: PartsCatalogVehicleQuery,
  query: string,
  now: Date,
): Promise<PartsCatalogVehicleResult> {
  const vehicle = await vehicleRef(tx, principal, vehicleId)
  const record = await centerRecord(tx, principal.orgId)
  const cached = await cachedLookup(
    tx,
    principal.orgId,
    {
      kind: 'vehicle_applicability',
      searchType: null,
      query,
      vehicleId: vehicle.vehicleId,
      source: servableSource(catalog),
    },
    now,
  )
  const asked = { providerKey: PARTS_CATALOG_PROVIDER_KEY, vehicle, query: input.q.trim() }
  if (cached) return { ...asked, ...answerFromCache(cached, input.limit) }
  const answer = await catalog.articlesForVehicle({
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
}

/** One page of the lookup log, newest first, with the total. */
export async function lookupLog(
  tx: Tx,
  principal: Principal,
  page: number,
  pageSize: number,
): Promise<PartsCatalogLookupList> {
  const total = await repo.countLookups(tx, principal.orgId)
  const rows = await repo.listLookups(tx, principal.orgId, { limit: pageSize, offset: (page - 1) * pageSize })
  return { lookups: rows.map(presentLookup), total: total ?? 0 }
}

/* ───────────────────────────────────────────────────── part references */

export async function partReferences(tx: Tx, principal: Principal, partId: string): Promise<PartCatalogReferenceList> {
  await requirePart(tx, principal.orgId, partId)
  const rows = await repo.listReferences(tx, principal.orgId, partId)
  return { partId, references: rows.map(presentReference) }
}

/** Records one reference on the part and audits it. */
export async function recordReference(
  tx: Tx,
  principal: Principal,
  partId: string,
  input: PartCatalogReferenceInput,
  meta: AuditMeta = {},
): Promise<PartCatalogReferenceRow> {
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
  const existing = await repo.findReferenceByNumber(tx, principal.orgId, partId, normalized)
  if (existing) throw conflict('This part already carries that article number.')
  const id = ulid()
  await repo.insertReference(tx, {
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
  const created = await repo.findReferenceById(tx, id)
  if (!created) throw notFound('Catalogue reference')
  const presented = presentReference(created)
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: REFERENCE_ENTITY,
    entityId: id,
    after: presented,
    ...meta,
  })
  return presented
}

/** Withdraws one reference (soft delete) and audits it. */
export async function withdrawReference(
  tx: Tx,
  principal: Principal,
  partId: string,
  id: string,
  meta: AuditMeta = {},
): Promise<void> {
  await requirePart(tx, principal.orgId, partId)
  const row = await repo.findLiveReference(tx, principal.orgId, partId, id)
  if (!row) throw notFound('Catalogue reference')
  const now = new Date()
  await repo.softDeleteReference(tx, id, now, principal.userId)
  await writeAudit(tx, {
    actor: principal,
    action: 'delete',
    entity: REFERENCE_ENTITY,
    entityId: id,
    before: presentReference(row),
    ...meta,
  })
}
