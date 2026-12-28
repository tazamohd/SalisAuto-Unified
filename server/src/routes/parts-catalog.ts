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
 *
 *  The rules live in `modules/parts-catalog/parts-catalog.service.ts` and the
 *  queries in `parts-catalog.repository.ts`; this file is the HTTP layer.
 */
import type { FastifyInstance } from 'fastify'
import {
  normalizePartNumber,
  partCatalogReferenceInput,
  partsCatalogSearchQuery,
  partsCatalogVehicleQuery,
  type PartCatalogReferenceList,
  type PartsCatalogLookupList,
  type PartsCatalogSearchResult,
  type PartsCatalogStatus,
  type PartsCatalogVehicleResult,
} from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { badRequest, externalDependencyUnavailable, forbidden } from '../http/errors'
import { IntegrationNotConfigured } from '../integrations/center/port'
import type { IntegrationConfig } from '../integrations/config'
import type { PartsCatalog } from '../integrations/tecdoc'
import * as partsCatalog from '../modules/parts-catalog/parts-catalog.service'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

const MODULE = 'inventory'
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
    throw forbidden({
      en: 'The parts catalogue is a workshop view.',
      ar: 'كتالوج القطع مخصص لموظفي الورشة.',
    })
  }
}

/** Our own refusal, as the client sees it. */
function refusal(cause: unknown): Error {
  if (cause instanceof IntegrationNotConfigured) {
    return externalDependencyUnavailable(cause.messageEn, { en: cause.messageEn, ar: cause.messageAr })
  }
  return cause as Error
}

function parseOrThrow<T>(result: { success: true; data: T } | { success: false; error: { issues: { message: string; path: PropertyKey[] }[] } }, fallback: string): T {
  if (result.success) return result.data
  const issue = result.error.issues[0]
  throw badRequest(issue?.message ?? fallback, issue?.path.join('.'))
}

export function registerPartsCatalogRoutes(app: FastifyInstance, deps: PartsCatalogDeps): void {
  /* ----------------------------------------------------------- status */
  app.get('/parts-catalog/status', async (request): Promise<PartsCatalogStatus> => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, (tx) => partsCatalog.catalogStatus(tx, principal, deps.catalog))
  })

  /* ----------------------------------------------------------- search */
  app.get('/parts-catalog/search', async (request): Promise<PartsCatalogSearchResult> => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')
    const input = parseOrThrow(partsCatalogSearchQuery.safeParse(request.query), 'Invalid catalogue search.')
    const query = partsCatalog.normaliseQuery(input.q, input.type)
    if (query.length < 2) throw badRequest('Enter at least two characters to search the catalogue.', 'q')
    const now = new Date()

    try {
      return await withTenant(deps.db, principal, (tx) =>
        partsCatalog.searchArticles(tx, principal, deps.catalog, input, query, now),
      )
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
    const query = partsCatalog.normaliseQuery(input.q, 'text')
    const now = new Date()

    try {
      return await withTenant(deps.db, principal, (tx) =>
        partsCatalog.vehicleArticles(tx, principal, deps.catalog, vehicleId, input, query, now),
      )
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
    return withTenant(deps.db, principal, (tx) => partsCatalog.lookupLog(tx, principal, page, pageSize))
  })

  /* ------------------------------------------------- part references */
  app.get('/parts/:partId/catalog-references', async (request): Promise<PartCatalogReferenceList> => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')
    const partId = (request.params as { partId: string }).partId
    return withTenant(deps.db, principal, (tx) => partsCatalog.partReferences(tx, principal, partId))
  })

  app.post('/parts/:partId/catalog-references', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')
    const partId = (request.params as { partId: string }).partId
    const input = parseOrThrow(partCatalogReferenceInput.safeParse(request.body), 'Invalid catalogue reference.')
    if (!normalizePartNumber(input.articleNumber)) throw badRequest('Enter the article number.', 'articleNumber')

    const row = await withTenant(deps.db, principal, (tx) =>
      partsCatalog.recordReference(tx, principal, partId, input, metaOf(request)),
    )
    return reply.code(201).send(row)
  })

  app.delete('/parts/:partId/catalog-references/:id', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'd')
    const { partId, id } = request.params as { partId: string; id: string }
    await withTenant(deps.db, principal, (tx) => partsCatalog.withdrawReference(tx, principal, partId, id, metaOf(request)))
    return reply.code(204).send()
  })
}
