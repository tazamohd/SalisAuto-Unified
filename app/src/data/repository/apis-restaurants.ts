import { request } from './http'
import { API_URL } from './active'

/* ── Restaurant management · branch capabilities (Canada) ──
 * The four endpoints the branch panel uses:
 *
 *   GET  /restaurant/branches/:branchId/profile
 *   POST /restaurant/branches
 *   POST /restaurant/branches/:branchId/capabilities
 *   GET  /restaurant/branches/:branchId/order-flow
 *
 * A branch is a capability set, and the server derives the rest of it from
 * that set — the staffing, the stations, the ticket routing, the sessions,
 * the payments and the promotions. They arrive in `derived`, computed by the
 * server. The browser never derives them and never adds or subtracts money.
 * Amounts are integer cents in CAD. */

export interface RestaurantStaffMember {
  role: string
  station: string
  device: string
}

export interface RestaurantStation {
  station: string
  ticket: string
  printer: string
  items: string
}

export interface RestaurantPromotion {
  kind: 'birthday' | 'anniversary' | 'loyalty'
  effect: string
  scope: string
  frequency: string
}

export interface RestaurantDerived {
  archetype: string
  channels: string[]
  kitchens: number
  tables: number
  staff: RestaurantStaffMember[]
  stations: RestaurantStation[]
  sessions: string[]
  payments: string[]
  tipMode: 'none' | 'percentage' | 'fixed_value'
  tipValue: number | null
  promotions: RestaurantPromotion[]
}

export interface RestaurantBranchProfile {
  branchId: string
  name: string
  province: string
  templateId: string | null
  source: 'template' | 'scratch'
  capabilities: string[]
  derived: RestaurantDerived
}

export interface RestaurantOrderFlowStep {
  key: string
  label: string
  actor: string
  detail: string
}

export interface RestaurantTicket {
  station: string
  printer: string
  items: string
}

export interface RestaurantOrderFlow {
  steps: RestaurantOrderFlowStep[]
  tickets: RestaurantTicket[]
}

export interface RestaurantCreateBranchInput {
  restaurantId: string
  name: string
  province: string
  templateId?: string | null
  capabilities?: string[]
}

export interface RestaurantApi {
  /** The branch and everything the server derives from its capabilities. */
  getProfile(branchId: string): Promise<RestaurantBranchProfile>
  /** A branch from a template the server clones, or from an empty set. */
  createBranch(input: RestaurantCreateBranchInput): Promise<{ branchId: string }>
  /** Turns one capability on or off. The server persists the toggle and
   *  answers with the profile it derived afterwards. */
  setCapability(branchId: string, capability: string, enabled: boolean): Promise<RestaurantBranchProfile>
  /** The order flow and the tickets it fans out to, as the server routes
   *  them for this branch. */
  getOrderFlow(branchId: string): Promise<RestaurantOrderFlow>
}

export function createRestaurantApi(baseUrl: string): RestaurantApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async getProfile(branchId) {
      return request<RestaurantBranchProfile>(
        `${root}/restaurant/branches/${encodeURIComponent(branchId)}/profile`,
      )
    },
    async createBranch(input) {
      return request<{ branchId: string }>(`${root}/restaurant/branches`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      })
    },
    async setCapability(branchId, capability, enabled) {
      return request<RestaurantBranchProfile>(
        `${root}/restaurant/branches/${encodeURIComponent(branchId)}/capabilities`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ capability, enabled }),
        },
      )
    },
    async getOrderFlow(branchId) {
      return request<RestaurantOrderFlow>(
        `${root}/restaurant/branches/${encodeURIComponent(branchId)}/order-flow`,
      )
    },
  }
}

export const restaurantApi: RestaurantApi | null = API_URL ? createRestaurantApi(API_URL) : null
