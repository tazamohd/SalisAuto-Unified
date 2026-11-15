/** The parts catalogue (TecDoc) — what a workshop asks an aftermarket parts
 *  catalogue, and what it is allowed to be told.
 *
 *  TecDoc (TecAlliance) is the catalogue the requirements name for "the right
 *  part for this vehicle, and what else fits": articles by article number, OE
 *  number or trade number, applicability by vehicle, and cross-references
 *  between brands. It is a subscription, per workshop, and this build ships
 *  **no live adapter for it** — nobody here has been issued a TecAlliance
 *  licence, so there is no endpoint, field list or response shape that could
 *  be anything but a guess. What ships is the boundary:
 *
 *   - the shapes below, which every screen and route agree on;
 *   - a port on the server (`server/src/integrations/tecdoc.ts`) whose
 *     unconfigured default refuses with `external_dependency_unavailable`
 *     (503) and a reason in both languages, and whose mock transport flags
 *     every answer `mock: true` and returns **no article** — a catalogue that
 *     invents a brake pad is a catalogue that puts the wrong pad on a car;
 *   - the Integration Center entry (`tecdoc`, tenant-scoped) where a workshop
 *     stores its own TecAlliance credentials, sealed, so the day the adapter
 *     ships nothing but the adapter changes;
 *   - a lookup log, so what was asked and what came back is on record;
 *   - catalogue references on a stock part — brand, article number and OE
 *     numbers a parts clerk records by hand today and the catalogue will fill
 *     in tomorrow. These are the workshop's own data and need no provider.
 *
 *  **Nothing in here is a claim that a part fits a vehicle.** `source` and
 *  `mock` say where an answer came from, and a screen that shows one shows
 *  that too.
 */
import { z } from 'zod'
import { isoDateTime, nonEmpty, ulid } from '../primitives'
import { localizedMessage } from './document-verification'
import { integrationStatus, TECDOC_CREDENTIAL_KEYS } from './integration-center'

/* ----------------------------------------------------------- the provider */

/** The one catalogue provider this build knows the name of. The key is the
 *  Integration Center's catalog key and the lookup log's `provider_key`. */
export const PARTS_CATALOG_PROVIDER_KEY = 'tecdoc' as const

/** The credential fields a TecAlliance catalogue subscription issues, by
 *  name. Names only — this is what the Integration Center asks a workshop to
 *  type in, and what the server seals. The provider number identifies the
 *  subscription's data set; the API key authenticates the call. Whether a
 *  subscription also needs a separate catalogue user, and which TecAlliance
 *  environment a key belongs to, are open questions in
 *  `docs/gov-access/tecdoc.md`, not assumptions in code. */
export const PARTS_CATALOG_CREDENTIAL_KEYS = TECDOC_CREDENTIAL_KEYS

/** Which transport answers a catalogue question in this deployment.
 *
 *  - `unconfigured` — the default. Every lookup refuses with a 503 and the
 *    reason; nothing is sent anywhere.
 *  - `mock` — the development and test transport. Flags every answer
 *    `mock: true` and returns no article, because it consulted no catalogue.
 *
 *  There is no `live`: no adapter ships. */
export const partsCatalogTransport = z.enum(['unconfigured', 'mock'])
export type PartsCatalogTransport = z.infer<typeof partsCatalogTransport>

/** Where an answer came from. `mock` is the only value this build can
 *  produce; `live` is reserved for the adapter that does not exist yet, so a
 *  screen written today already knows to label both. */
export const partsCatalogSource = z.enum(['mock', 'live'])
export type PartsCatalogSource = z.infer<typeof partsCatalogSource>

/* ------------------------------------------------------------- the search */

/** How a query string is to be read.
 *
 *  - `article_number` — the brand's own number printed on the box;
 *  - `oe_number` — the vehicle maker's original-equipment number;
 *  - `trade_number` — a trade or EAN number;
 *  - `text` — free text against the article description. */
export const partsCatalogSearchType = z.enum(['article_number', 'oe_number', 'trade_number', 'text'])
export type PartsCatalogSearchType = z.infer<typeof partsCatalogSearchType>

/** What a workshop types. The query is bounded because it goes into a log
 *  row and, one day, a provider request; the limit is a page, not a dump. */
export const partsCatalogSearchQuery = z.object({
  q: z.string().trim().min(2).max(120),
  type: partsCatalogSearchType.default('article_number'),
  limit: z.coerce.number().int().min(1).max(100).default(25),
})

export type PartsCatalogSearchQuery = z.infer<typeof partsCatalogSearchQuery>

/** A name/value pair a catalogue reports on an article — a dimension, a
 *  fitting position, a material. Free text in the provider's own words;
 *  nothing here is normalised, because the vocabulary is theirs. */
export const partsCatalogAttribute = z.object({
  name: nonEmpty.max(120),
  value: z.string().max(400),
})

/** One catalogue article as this product presents it. Every field but the
 *  three identifiers is optional because a catalogue is allowed to know less
 *  than this; none of them may be invented to fill the shape. */
export const partsCatalogArticle = z.object({
  /** The provider's own identifier for the article. Opaque; used to ask a
   *  follow-up question about the same article and for nothing else. */
  articleId: nonEmpty.max(64),
  articleNumber: nonEmpty.max(80),
  brandName: nonEmpty.max(120),
  /** The product group in the provider's vocabulary ("Brake Pad Set"). */
  genericArticleName: z.string().max(200).nullable(),
  oeNumbers: z.array(nonEmpty.max(80)),
  tradeNumbers: z.array(nonEmpty.max(80)),
  eanNumbers: z.array(nonEmpty.max(32)),
  attributes: z.array(partsCatalogAttribute),
  /** An image the provider serves, or null. Never a placeholder picture. */
  imageUrl: z.string().url().nullable(),
})

export type PartsCatalogArticle = z.infer<typeof partsCatalogArticle>

/** The answer to a search. `total` is the provider's count, which may exceed
 *  the articles returned; `mock` says the list came from no catalogue. */
export const partsCatalogSearchResult = z.object({
  providerKey: z.literal(PARTS_CATALOG_PROVIDER_KEY),
  query: nonEmpty,
  searchType: partsCatalogSearchType,
  articles: z.array(partsCatalogArticle),
  total: z.number().int().min(0),
  source: partsCatalogSource,
  mock: z.boolean(),
  fetchedAt: isoDateTime,
  /** True when the answer was served from an earlier lookup's cached
   *  articles rather than asked again; `fetchedAt` is then that lookup's. */
  cached: z.boolean(),
  /** The log row this answer came from. */
  lookupId: ulid,
})

export type PartsCatalogSearchResult = z.infer<typeof partsCatalogSearchResult>

/* -------------------------------------------------------- applicability */

/** Articles that fit one of the workshop's own vehicles. The query narrows
 *  by product group or free text; empty asks for everything the catalogue
 *  lists for the vehicle, which a real provider pages. */
export const partsCatalogVehicleQuery = z.object({
  q: z.string().trim().max(120).default(''),
  limit: z.coerce.number().int().min(1).max(100).default(25),
})

export type PartsCatalogVehicleQuery = z.infer<typeof partsCatalogVehicleQuery>

/** What the catalogue is told about the vehicle: the fields `vehicles` holds,
 *  as recorded, never enriched. A catalogue matches a vehicle on its own
 *  identifiers (TecDoc's K-type, a VIN lookup); mapping ours onto theirs is
 *  the adapter's job and is listed among the open questions. */
export const partsCatalogVehicleRef = z.object({
  vehicleId: ulid,
  plate: nonEmpty,
  makeModel: nonEmpty,
  brand: z.string().nullable(),
  series: z.string().nullable(),
  model: z.string().nullable(),
  year: z.number().int().nullable(),
  vin: z.string().nullable(),
})

export type PartsCatalogVehicleRef = z.infer<typeof partsCatalogVehicleRef>

export const partsCatalogVehicleResult = z.object({
  providerKey: z.literal(PARTS_CATALOG_PROVIDER_KEY),
  vehicle: partsCatalogVehicleRef,
  query: z.string(),
  articles: z.array(partsCatalogArticle),
  total: z.number().int().min(0),
  source: partsCatalogSource,
  mock: z.boolean(),
  fetchedAt: isoDateTime,
  cached: z.boolean(),
  lookupId: ulid,
})

export type PartsCatalogVehicleResult = z.infer<typeof partsCatalogVehicleResult>

/* --------------------------------------------------------------- the log */

/** What kind of question a lookup row records. */
export const partsCatalogLookupKind = z.enum(['search', 'vehicle_applicability'])
export type PartsCatalogLookupKind = z.infer<typeof partsCatalogLookupKind>

/** One row of the lookup log: who asked the catalogue what, and how many
 *  articles came back from which source. The articles themselves are kept on
 *  the row for a bounded time so a repeated question within it is answered
 *  from the log rather than billed again; the row outlives the cache. */
export const partsCatalogLookupRow = z.object({
  id: ulid,
  providerKey: z.literal(PARTS_CATALOG_PROVIDER_KEY),
  kind: partsCatalogLookupKind,
  searchType: partsCatalogSearchType.nullable(),
  query: z.string(),
  vehicleId: ulid.nullable(),
  resultCount: z.number().int().min(0),
  source: partsCatalogSource,
  mock: z.boolean(),
  fetchedAt: isoDateTime,
  /** When the cached articles stop being served. Null once purged. */
  expiresAt: isoDateTime.nullable(),
  requestedBy: nonEmpty.nullable(),
})

export type PartsCatalogLookupRow = z.infer<typeof partsCatalogLookupRow>

export const partsCatalogLookupList = z.object({
  lookups: z.array(partsCatalogLookupRow),
  total: z.number().int().min(0),
})

export type PartsCatalogLookupList = z.infer<typeof partsCatalogLookupList>

/* ------------------------------------------------------------ the status */

/** `GET /parts-catalog/status` — whether a lookup would be answered, and why
 *  not. Two facts, kept apart on purpose: the deployment's transport (who
 *  would answer) and this workshop's Integration Center status (whose
 *  credentials would be used). Both have to be right before `configured` is
 *  true, and today neither can be. */
export const partsCatalogStatus = z.object({
  providerKey: z.literal(PARTS_CATALOG_PROVIDER_KEY),
  transport: partsCatalogTransport,
  /** True only when a live adapter is wired and the workshop's credentials
   *  passed a health check. Never true in this build. */
  configured: z.boolean(),
  /** The workshop's status in the Integration Center. `not_connected` when
   *  it has never saved a credential. */
  integrationStatus: integrationStatus,
  /** The credential fields the Center asks for, and the ones not on record. */
  credentialKeys: z.array(nonEmpty),
  missingCredentialKeys: z.array(nonEmpty),
  detail: localizedMessage,
  /** The Integration Center route to send someone to. */
  integrationCenterRoute: nonEmpty,
})

export type PartsCatalogStatus = z.infer<typeof partsCatalogStatus>

/* ----------------------------------------------------- part references */

/** Where a catalogue reference on a stock part came from: typed in by a
 *  clerk, or saved from a catalogue article. */
export const partCatalogReferenceSource = z.enum(['manual', 'catalog'])
export type PartCatalogReferenceSource = z.infer<typeof partCatalogReferenceSource>

/** Recording a reference on a part. Brand and article number are the
 *  identity; OE numbers are the cross-references the workshop wants to find
 *  the part by. `articleId` is set only when the reference came from a
 *  catalogue answer, and then it is that answer's id. */
export const partCatalogReferenceInput = z.object({
  brandName: nonEmpty.max(120),
  articleNumber: nonEmpty.max(80),
  oeNumbers: z.array(nonEmpty.max(80)).max(50).default([]),
  articleId: nonEmpty.max(64).nullable().default(null),
  note: z.string().trim().max(500).nullable().default(null),
})

export type PartCatalogReferenceInput = z.infer<typeof partCatalogReferenceInput>

export const partCatalogReferenceRow = z.object({
  id: ulid,
  partId: ulid,
  providerKey: z.literal(PARTS_CATALOG_PROVIDER_KEY),
  source: partCatalogReferenceSource,
  brandName: nonEmpty,
  articleNumber: nonEmpty,
  oeNumbers: z.array(nonEmpty),
  articleId: nonEmpty.nullable(),
  note: z.string().nullable(),
  createdAt: isoDateTime,
  createdBy: nonEmpty.nullable(),
})

export type PartCatalogReferenceRow = z.infer<typeof partCatalogReferenceRow>

export const partCatalogReferenceList = z.object({
  partId: ulid,
  references: z.array(partCatalogReferenceRow),
})

export type PartCatalogReferenceList = z.infer<typeof partCatalogReferenceList>

/** Normalises a number the way the log and the uniqueness rule compare it:
 *  trimmed, upper-cased, with spaces, dots and hyphens removed. "34 11 6 794
 *  300" and "34116794300" are the same OE number, and a reference saved under
 *  one must be found by the other. Display keeps the original. */
export function normalizePartNumber(value: string): string {
  return value.trim().toUpperCase().replace(/[\s.\-/]/g, '')
}
