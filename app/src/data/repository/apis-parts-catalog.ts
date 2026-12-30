/** The TecDoc parts catalogue — the client half of
 *  `server/src/routes/parts-catalog.ts`.
 *
 *  The server also answers `GET /parts-catalog/vehicles/:id/articles`; this
 *  module gains that call when a screen asks the question.
 *
 *  Live only, like the Integration Center: whether a catalogue answered, and
 *  with what, is the one thing this screen must never take from a fixture. A
 *  fixture article that "fits" a vehicle is the wrong part ordered on a
 *  catalogue's authority that was never consulted. With no API configured the
 *  screen says so and shows nothing.
 *
 *  Every answer carries `source` and `mock`, and the screen shows both. A
 *  refusal (503 `external_dependency_unavailable`) carries the reason in both
 *  languages, so the screen renders the server's wording rather than keeping
 *  its own copy in step.
 */
import { API_URL } from './active'
import { request } from './http'
import { RepositoryError } from './types'

export { RepositoryError }

export type PartsCatalogSearchType = 'article_number' | 'oe_number' | 'trade_number' | 'text'
export type PartsCatalogTransport = 'unconfigured' | 'mock'
export type PartsCatalogSource = 'mock' | 'live'
export type PartsCatalogLookupKind = 'search' | 'vehicle_applicability'
export type PartCatalogReferenceSource = 'manual' | 'catalog'
export type PartsCatalogIntegrationStatus = 'not_connected' | 'needs_credentials' | 'sandbox' | 'live'

export interface PartsCatalogLocalizedText {
  en: string
  ar: string
}

export interface PartsCatalogArticleView {
  articleId: string
  articleNumber: string
  brandName: string
  genericArticleName: string | null
  oeNumbers: string[]
  tradeNumbers: string[]
  eanNumbers: string[]
  attributes: { name: string; value: string }[]
  imageUrl: string | null
}

export interface PartsCatalogSearchView {
  providerKey: 'tecdoc'
  query: string
  searchType: PartsCatalogSearchType
  articles: PartsCatalogArticleView[]
  total: number
  source: PartsCatalogSource
  /** True when no catalogue was consulted. Shown beside every article. */
  mock: boolean
  fetchedAt: string
  /** True when served from an earlier lookup's cached answer. */
  cached: boolean
  lookupId: string
}

export interface PartsCatalogLookupView {
  id: string
  providerKey: 'tecdoc'
  kind: PartsCatalogLookupKind
  searchType: PartsCatalogSearchType | null
  query: string
  vehicleId: string | null
  resultCount: number
  source: PartsCatalogSource
  mock: boolean
  fetchedAt: string
  expiresAt: string | null
  requestedBy: string | null
}

export interface PartsCatalogStatusView {
  providerKey: 'tecdoc'
  transport: PartsCatalogTransport
  /** Never true in this build: no live adapter ships. */
  configured: boolean
  integrationStatus: PartsCatalogIntegrationStatus
  credentialKeys: string[]
  missingCredentialKeys: string[]
  detail: PartsCatalogLocalizedText
  integrationCenterRoute: string
}

export interface PartCatalogReferenceView {
  id: string
  partId: string
  providerKey: 'tecdoc'
  source: PartCatalogReferenceSource
  brandName: string
  articleNumber: string
  oeNumbers: string[]
  articleId: string | null
  note: string | null
  createdAt: string
  createdBy: string | null
}

export interface PartCatalogReferenceInput {
  brandName: string
  articleNumber: string
  oeNumbers: string[]
  articleId?: string | null
  note?: string | null
}

export interface PartsCatalogApi {
  status(): Promise<PartsCatalogStatusView>
  search(query: { q: string; type: PartsCatalogSearchType; limit?: number }): Promise<PartsCatalogSearchView>
  lookups(query?: { page?: number; pageSize?: number }): Promise<{ lookups: PartsCatalogLookupView[]; total: number }>
  references(partId: string): Promise<{ partId: string; references: PartCatalogReferenceView[] }>
  addReference(partId: string, input: PartCatalogReferenceInput): Promise<PartCatalogReferenceView>
  removeReference(partId: string, referenceId: string): Promise<void>
}

function withQuery(url: string, params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  const qs = search.toString()
  return qs ? `${url}?${qs}` : url
}

export function createPartsCatalogApi(baseUrl: string): PartsCatalogApi {
  const root = baseUrl.replace(/\/$/, '')
  const partAt = (partId: string) => `${root}/parts/${encodeURIComponent(partId)}/catalog-references`
  return {
    async status() {
      return request<PartsCatalogStatusView>(`${root}/parts-catalog/status`)
    },
    async search(query) {
      return request<PartsCatalogSearchView>(
        withQuery(`${root}/parts-catalog/search`, { q: query.q, type: query.type, limit: query.limit }),
      )
    },
    async lookups(query = {}) {
      return request<{ lookups: PartsCatalogLookupView[]; total: number }>(
        withQuery(`${root}/parts-catalog/lookups`, { page: query.page, pageSize: query.pageSize }),
      )
    },
    async references(partId) {
      return request<{ partId: string; references: PartCatalogReferenceView[] }>(partAt(partId))
    },
    async addReference(partId, input) {
      return request<PartCatalogReferenceView>(partAt(partId), { method: 'POST', body: JSON.stringify(input) })
    },
    async removeReference(partId, referenceId) {
      await request<void>(`${partAt(partId)}/${encodeURIComponent(referenceId)}`, { method: 'DELETE' })
    },
  }
}

export const partsCatalogApi: PartsCatalogApi | null = API_URL ? /* @__PURE__ */ createPartsCatalogApi(API_URL) : null
