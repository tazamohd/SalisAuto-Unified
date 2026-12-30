import { request } from './http'
import { API_URL } from './active'
import type {
  FleetPortalDecisionBody,
  FleetPortalDecisionResult,
  FleetPortalOverview,
} from './fleet-portal-types'

export * from './fleet-portal-types'

/** The fleet manager's portal (`server/src/routes/fleet-portal.ts`).
 *
 *  Live only, like the other portal clients: `null` on a build with no API, so
 *  the screen says it is not connected instead of drawing a fleet it does not
 *  have. A caller that is not a fleet portal manager gets the server's 403,
 *  and the screen shows it. */
export interface FleetPortalApi {
  /** Awaiting estimates, vehicles in the workshop and this month's budget. */
  fleetOverview(): Promise<FleetPortalOverview>
  /** Approve, ask or decline one estimate over the fleet's auto-approval limit. */
  fleetDecide(estimateId: string, body: FleetPortalDecisionBody): Promise<FleetPortalDecisionResult>
}

export function createFleetPortalApi(baseUrl: string): FleetPortalApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async fleetOverview() {
      return request<FleetPortalOverview>(`${root}/portal/fleet/overview`)
    },
    async fleetDecide(estimateId, body) {
      return request<FleetPortalDecisionResult>(`${root}/portal/fleet/estimates/${estimateId}/decision`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
  }
}

export const fleetPortalApi: FleetPortalApi | null = API_URL ? /* @__PURE__ */ createFleetPortalApi(API_URL) : null
