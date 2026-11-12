import { useQuery } from '@tanstack/react-query'
import { diagnostics, type IntegrationStatus } from '@/data/repository'

/** `GET /diagnostics/integrations` — the honest per-adapter connection states
 *  derived from the live integration config (MVP-16).
 *
 *  There is deliberately no fixture fallback. `diagnostics` is null on a build
 *  with no API, so this query is disabled there — the screen shows the honest
 *  "demo mode" note rather than a fabricated connection state.
 */
export function useSystemIntegrations() {
  return useQuery<{ integrations: IntegrationStatus[] }>({
    queryKey: ['diagnostics', 'integrations'],
    queryFn: () => diagnostics!.integrations(),
    enabled: diagnostics !== null,
  })
}
