/** The parts catalogue port (TecDoc / TecAlliance) — the interface, an honest
 *  mock, and nothing that fakes a catalogue.
 *
 *  `docs/requirements/technician-knowledge-library.md` names TecDoc as the
 *  aftermarket catalogue behind "the right part for this vehicle": articles
 *  by article, OE or trade number, applicability by vehicle, cross-references
 *  between brands. It is a per-workshop subscription from TecAlliance, and no
 *  workshop on this deployment has been issued one. The same two ways to ship
 *  exist as for the OBD bridge (`obd.ts`) and vision scoring (`vision.ts`),
 *  and this takes the same one:
 *
 *   - NOT a handler that returns a plausible brake pad for a plate number,
 *     which is how a part that does not fit gets ordered, fitted and invoiced
 *     on a catalogue's authority that was never consulted;
 *   - this: the port shape is fixed, the unconfigured default refuses with a
 *     503 naming what is missing, and the mock — for development and the test
 *     suite only — flags every answer `mock: true` and returns **no article**,
 *     because it consulted no catalogue.
 *
 *  **Where our code stops.** A live adapter would implement this interface
 *  against TecAlliance's catalogue web service with the workshop's own sealed
 *  credentials (Integration Center key `tecdoc`, tenant-scoped). The endpoint,
 *  the request and response field names, how our `vehicles` row maps onto
 *  their vehicle identifiers, and the licence terms for caching are all
 *  unknown here and are written as open questions in
 *  `docs/gov-access/tecdoc.md`, not guessed in code. `loadIntegrationConfig`
 *  offers no `live` value for `TECDOC_TRANSPORT` for exactly that reason.
 *
 *  Nothing a transport returns is a claim that a part fits. The route logs
 *  what was asked and answered (`parts_catalog_lookups`), and a screen shows
 *  `source` and `mock` beside every article.
 */
import type {
  LocalizedMessage,
  PartsCatalogArticle,
  PartsCatalogSearchType,
  PartsCatalogSource,
  PartsCatalogTransport,
  PartsCatalogVehicleRef,
} from '@salis/contract'
import { PARTS_CATALOG_CREDENTIAL_KEYS, PARTS_CATALOG_PROVIDER_KEY } from '@salis/contract'
import { IntegrationNotConfigured } from './center/port'
import type { IntegrationConfig, IntegrationStatus } from './config'

/** The doc file holding this integration's open questions — one place, so
 *  the port, the Center adapter and `docs/gov-access/REGISTER.md` all name the
 *  same file. */
export const TECDOC_DOC = 'docs/gov-access/tecdoc.md'

/** What every catalogue question carries about who is asking. Credential
 *  **names** only: the Center seals the values per organization and hands none
 *  out, and no transport in this build needs one. A live adapter will be
 *  given an unsealer of its own; that seam is listed in the open questions. */
export interface PartsCatalogContext {
  orgId: string
  /** The declared credential field names this workshop's sealed set holds. */
  storedCredentialKeys: readonly string[]
}

export interface PartsCatalogSearchRequest extends PartsCatalogContext {
  query: string
  searchType: PartsCatalogSearchType
  limit: number
}

export interface PartsCatalogVehicleRequest extends PartsCatalogContext {
  vehicle: PartsCatalogVehicleRef
  query: string
  limit: number
}

/** What a transport answers. `source` and `mock` travel with the articles so
 *  the log and the screen cannot lose them. */
export interface PartsCatalogAnswer {
  articles: PartsCatalogArticle[]
  total: number
  source: PartsCatalogSource
  mock: boolean
  fetchedAt: string
}

export interface PartsCatalog {
  readonly name: PartsCatalogTransport
  /** True only when a live adapter is wired. Never true in this build. */
  readonly configured: boolean
  searchArticles(request: PartsCatalogSearchRequest): Promise<PartsCatalogAnswer>
  articlesForVehicle(request: PartsCatalogVehicleRequest): Promise<PartsCatalogAnswer>
}

/** The credential fields a lookup would need and this workshop has not
 *  saved. Names only. */
export function missingCatalogCredentials(storedCredentialKeys: readonly string[]): string[] {
  return PARTS_CATALOG_CREDENTIAL_KEYS.filter((key) => !storedCredentialKeys.includes(key))
}

/** Why an unconfigured deployment refuses, in both languages. Says which of
 *  the two halves is outstanding — the workshop's credentials, the
 *  deployment's adapter, or both — so the person reading it knows whose move
 *  it is. */
export function unconfiguredCatalogMessage(storedCredentialKeys: readonly string[]): LocalizedMessage {
  const missing = missingCatalogCredentials(storedCredentialKeys)
  if (missing.length > 0) {
    return {
      en: `The parts catalogue is not available. This workshop has not saved its TecAlliance credentials (${missing.join(', ')}) in the Integration Center, and this deployment ships no live TecDoc adapter. No request was sent to the provider.`,
      ar: `كتالوج قطع الغيار غير متاح. لم تحفظ هذه الورشة بيانات اعتماد TecAlliance (${missing.join(', ')}) في مركز التكاملات، ولا يتضمن هذا النظام مهايئًا فعليًا لـ TecDoc. لم يُرسل أي طلب إلى المزوّد.`,
    }
  }
  return {
    en: 'The parts catalogue is not available. This workshop’s TecAlliance credentials are on record, but this deployment ships no live TecDoc adapter, so nothing can be looked up and no request was sent to the provider.',
    ar: 'كتالوج قطع الغيار غير متاح. بيانات اعتماد TecAlliance لهذه الورشة محفوظة، لكن هذا النظام لا يتضمن مهايئًا فعليًا لـ TecDoc، فلا يمكن البحث ولم يُرسل أي طلب إلى المزوّد.',
  }
}

/** The refusal. A sibling of `VisionScorerUnavailable`, raised through the
 *  Center's `IntegrationNotConfigured` so the route answers the contract's
 *  `external_dependency_unavailable` (503) with the reason in both languages. */
export class PartsCatalogUnavailable extends IntegrationNotConfigured {
  readonly requires: readonly string[]
  constructor(storedCredentialKeys: readonly string[]) {
    super({
      providerKey: PARTS_CATALOG_PROVIDER_KEY,
      message: unconfiguredCatalogMessage(storedCredentialKeys),
      doc: TECDOC_DOC,
    })
    this.name = 'PartsCatalogUnavailable'
    this.requires = missingCatalogCredentials(storedCredentialKeys)
  }
}

/** The default. Refuses rather than inventing an article. */
export const unconfiguredPartsCatalog: PartsCatalog = {
  name: 'unconfigured',
  configured: false,
  async searchArticles(request) {
    throw new PartsCatalogUnavailable(request.storedCredentialKeys)
  },
  async articlesForVehicle(request) {
    throw new PartsCatalogUnavailable(request.storedCredentialKeys)
  },
}

/** Development / test transport. It consulted no catalogue, so it lists no
 *  article: `articles` is empty, `total` is zero, and `mock: true` says why.
 *  A consumer that shows this must say no catalogue was asked. */
export const mockPartsCatalog: PartsCatalog = {
  name: 'mock',
  configured: false,
  async searchArticles() {
    return { articles: [], total: 0, source: 'mock', mock: true, fetchedAt: new Date().toISOString() }
  },
  async articlesForVehicle() {
    return { articles: [], total: 0, source: 'mock', mock: true, fetchedAt: new Date().toISOString() }
  },
}

export function partsCatalogFor(config: IntegrationConfig): PartsCatalog {
  switch (config.TECDOC_TRANSPORT) {
    case 'mock':
      return mockPartsCatalog
    default:
      return unconfiguredPartsCatalog
  }
}

/** The deployment-wide status line, in the shape every other adapter reports
 *  for `GET /diagnostics/integrations`. Per-workshop credentials are the
 *  Center's to report; this says what the deployment itself can do. */
export function partsCatalogStatus(catalog: PartsCatalog): IntegrationStatus {
  return {
    id: 'parts_catalog',
    configured: catalog.configured,
    requires: ['TECDOC_TRANSPORT'],
    state:
      catalog.name === 'mock'
        ? 'Mock catalogue: every lookup is flagged mock and returns no article. No catalogue is consulted.'
        : 'Unconfigured: every catalogue lookup refuses with 503. No live TecDoc adapter ships in this build.',
    dependency: 'TecAlliance TecDoc catalogue web service, under the workshop’s own subscription',
  }
}
