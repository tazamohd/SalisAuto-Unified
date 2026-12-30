import { request } from './http'
import { API_URL } from './active'
import type {
  EstimateFleetDecisions,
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
  /** Staff: what the fleet said about one estimate. */
  estimateDecisions(estimateId: string): Promise<EstimateFleetDecisions>
  /** Staff: answer one question. Answers the list as it now stands. */
  answerQuestion(estimateId: string, questionId: string, answer: string): Promise<EstimateFleetDecisions>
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
    async estimateDecisions(estimateId) {
      return request<EstimateFleetDecisions>(`${root}/estimates/${encodeURIComponent(estimateId)}/fleet-decisions`)
    },
    async answerQuestion(estimateId, questionId, answer) {
      return request<EstimateFleetDecisions>(
        `${root}/estimates/${encodeURIComponent(estimateId)}/fleet-questions/${encodeURIComponent(questionId)}/answer`,
        { method: 'POST', body: JSON.stringify({ answer }) },
      )
    },
  }
}

export const fleetPortalApi: FleetPortalApi | null = API_URL ? createFleetPortalApi(API_URL) : null
