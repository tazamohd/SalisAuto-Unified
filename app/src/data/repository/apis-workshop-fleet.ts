/** The workshop's side of the fleet flow (`/partner-fleet/**`, `/partner-links`).
 *
 *  These are tenant routes, called with the workshop staff member's own token
 *  through the repository's one `request` path. They are not the partner
 *  portal's client (`apis-partner-fleet.ts`), which carries a partner token.
 *
 *  Live only, with no fixture: a fleet account, a service request and a fleet's
 *  decision are records another organisation wrote or will read, and an
 *  invented one is exactly what these screens must never show. Without
 *  `VITE_API_URL` the accessor is null and a screen says so.
 *
 *  Types are the contract's, imported type-only so the app takes no runtime
 *  dependency on zod. */
import type {
  FleetAccountLink,
  FleetAccountRow,
  FleetEstimateSent,
  FleetEstimateSubmit,
  FleetRequestAnswered,
  FleetRequestRespond,
  FleetServiceRequest,
  FleetWorkshopApproval,
  PartnerWorkshopLink,
} from '@contract'
import { API_URL } from './active'
import { request } from './http'

export type {
  FleetAccountRow,
  FleetEstimateSent,
  FleetRequestAnswered,
  FleetServiceRequest,
  FleetWorkshopApproval,
}

/** A partner this workshop is linked to, as `GET /partner-links` lists it. */
export type WorkshopPartnerLink = Pick<PartnerWorkshopLink, 'id' | 'partnerOrgId' | 'partnerName' | 'partnerKind' | 'status'>

export interface FleetWorkshopApi {
  /** Partners this workshop is linked to (every kind, every status). */
  partnerLinks(): Promise<WorkshopPartnerLink[]>
  accounts(): Promise<FleetAccountRow[]>
  tieAccount(input: FleetAccountLink): Promise<FleetAccountLink & { id: string }>
  requests(): Promise<FleetServiceRequest[]>
  respond(id: string, input: FleetRequestRespond): Promise<FleetRequestAnswered>
  approvals(): Promise<FleetWorkshopApproval[]>
  sendEstimate(input: FleetEstimateSubmit): Promise<FleetEstimateSent>
}

export function createFleetWorkshopApi(baseUrl: string): FleetWorkshopApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async partnerLinks() {
      const { links } = await request<{ links: WorkshopPartnerLink[] }>(`${root}/partner-links`)
      return links
    },
    async accounts() {
      const { accounts } = await request<{ accounts: FleetAccountRow[] }>(`${root}/partner-fleet/accounts`)
      return accounts
    },
    async tieAccount(input) {
      return request<FleetAccountLink & { id: string }>(`${root}/partner-fleet/accounts`, {
        method: 'PUT',
        body: JSON.stringify(input),
      })
    },
    async requests() {
      const { requests } = await request<{ requests: FleetServiceRequest[] }>(`${root}/partner-fleet/requests`)
      return requests
    },
    async respond(id, input) {
      return request<FleetRequestAnswered>(`${root}/partner-fleet/requests/${encodeURIComponent(id)}/respond`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
    async approvals() {
      const { approvals } = await request<{ approvals: FleetWorkshopApproval[] }>(`${root}/partner-fleet/approvals`)
      return approvals
    },
    async sendEstimate(input) {
      return request<FleetEstimateSent>(`${root}/partner-fleet/approvals`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
  }
}

/** Null on the fixtures; see the module note. */
export const fleetWorkshop: FleetWorkshopApi | null = API_URL ? createFleetWorkshopApi(API_URL) : null
