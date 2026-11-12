import type { CollectionKey } from '../repository'
import { ENDPOINTS as REPOSITORY_ENDPOINTS } from '../repository/collections'

/** The legacy HTTP wrapper follows the authoritative repository route map.
 *  These two paths intentionally stay unavailable here because this wrapper's
 *  contract predates their list endpoints; callers receive MissingEndpointError
 *  rather than a guessed response. */
const documentedEndpoints = Object.fromEntries(
  Object.entries(REPOSITORY_ENDPOINTS).map(([key, path]) => [key, `/${path}`]),
) as Record<CollectionKey, string>

export const ENDPOINTS: Record<CollectionKey, string | null> = {
  ...documentedEndpoints,
  invoiceLines: null,
  diagStages: null,
}

/** Collections this legacy wrapper can serve. */
export function servedByApi(key: CollectionKey): boolean {
  return ENDPOINTS[key] !== null
}
