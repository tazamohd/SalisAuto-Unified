/** The fleet portal's calls, as part of `partnerApi` (`/partner/fleet/**`).
 *
 *  Not a second client: `apis-partner.ts` extends its `PartnerApi` interface
 *  with `FleetPartnerApi` and spreads `createFleetPartnerApi()` into the one
 *  object, so there is a single place a partner call is made and a single
 *  token attached. Types are the contract's, imported type-only so the app
 *  takes no runtime dependency on zod.
 *
 *  Like the rest of `apis-partner`, there is no fixture mock: an invented
 *  vehicle, estimate or invoice is exactly what these screens exist to prevent.
 *  Without `VITE_API_URL` the client is null and the screen says so. */
import type {
  FleetApproval,
  FleetApprovalDecision,
  FleetBilling,
  FleetDriver,
  FleetDriverCreate,
  FleetDriverUpdate,
  FleetOverview,
  FleetServiceRequest,
  FleetServiceRequestCreate,
  FleetSettings,
  FleetSettingsUpdate,
  FleetVehicle,
  FleetVehicleCreate,
  FleetVehicleRegistryLookup,
  FleetVehicleUpdate,
  FleetWorkshop,
} from '@contract'
import { API_URL } from './active'
import { request } from './http'

export type {
  FleetApproval,
  FleetBilling,
  FleetDriver,
  FleetOverview,
  FleetServiceRequest,
  FleetSettings,
  FleetVehicle,
  FleetWorkshop,
}

const root = (path: string): string => `${API_URL.replace(/\/$/, '')}${path}`
const json = (body: unknown): string => JSON.stringify(body)

export interface FleetPartnerApi {
  fleetOverview(): Promise<FleetOverview>
  fleetVehicles(): Promise<{ vehicles: FleetVehicle[]; settings: FleetSettings }>
  fleetAddVehicle(input: FleetVehicleCreate): Promise<FleetVehicle>
  fleetUpdateVehicle(id: string, input: FleetVehicleUpdate): Promise<FleetVehicle>
  /** Always refused today (503 with both languages): no registry access exists. */
  fleetRegistryLookup(input: FleetVehicleRegistryLookup): Promise<unknown>
  fleetDrivers(): Promise<FleetDriver[]>
  fleetAddDriver(input: FleetDriverCreate): Promise<FleetDriver>
  fleetUpdateDriver(id: string, input: FleetDriverUpdate): Promise<FleetDriver>
  fleetSettings(): Promise<FleetSettings>
  fleetUpdateSettings(input: FleetSettingsUpdate): Promise<FleetSettings>
  fleetWorkshops(): Promise<FleetWorkshop[]>
  fleetRequests(): Promise<FleetServiceRequest[]>
  fleetCreateRequest(input: FleetServiceRequestCreate): Promise<FleetServiceRequest>
  fleetCancelRequest(id: string): Promise<void>
  fleetApprovals(): Promise<FleetApproval[]>
  fleetDecide(id: string, input: FleetApprovalDecision): Promise<FleetApproval>
  fleetBilling(): Promise<FleetBilling>
  /** Always refused today (503 with both languages): no payment provider exists. */
  fleetPayOnline(invoiceId: string): Promise<{ redirectUrl: string }>
}

export function createFleetPartnerApi(): FleetPartnerApi {
  const base = '/partner/fleet'
  return {
    fleetOverview: () => request<FleetOverview>(root(`${base}/overview`)),
    fleetVehicles: () => request<{ vehicles: FleetVehicle[]; settings: FleetSettings }>(root(`${base}/vehicles`)),
    async fleetAddVehicle(input) {
      const { vehicle } = await request<{ vehicle: FleetVehicle }>(root(`${base}/vehicles`), { method: 'POST', body: json(input) })
      return vehicle
    },
    async fleetUpdateVehicle(id, input) {
      const { vehicle } = await request<{ vehicle: FleetVehicle }>(root(`${base}/vehicles/${id}`), { method: 'PATCH', body: json(input) })
      return vehicle
    },
    fleetRegistryLookup: (input) => request<unknown>(root(`${base}/vehicles/registry-lookup`), { method: 'POST', body: json(input) }),
    async fleetDrivers() {
      const { drivers } = await request<{ drivers: FleetDriver[] }>(root(`${base}/drivers`))
      return drivers
    },
    async fleetAddDriver(input) {
      const { driver } = await request<{ driver: FleetDriver }>(root(`${base}/drivers`), { method: 'POST', body: json(input) })
      return driver
    },
    async fleetUpdateDriver(id, input) {
      const { driver } = await request<{ driver: FleetDriver }>(root(`${base}/drivers/${id}`), { method: 'PATCH', body: json(input) })
      return driver
    },
    async fleetSettings() {
      const { settings } = await request<{ settings: FleetSettings }>(root(`${base}/settings`))
      return settings
    },
    async fleetUpdateSettings(input) {
      const { settings } = await request<{ settings: FleetSettings }>(root(`${base}/settings`), { method: 'PATCH', body: json(input) })
      return settings
    },
    async fleetWorkshops() {
      const { workshops } = await request<{ workshops: FleetWorkshop[] }>(root(`${base}/workshops`))
      return workshops
    },
    async fleetRequests() {
      const { requests } = await request<{ requests: FleetServiceRequest[] }>(root(`${base}/requests`))
      return requests
    },
    async fleetCreateRequest(input) {
      const { request: created } = await request<{ request: FleetServiceRequest }>(root(`${base}/requests`), {
        method: 'POST',
        body: json(input),
      })
      return created
    },
    async fleetCancelRequest(id) {
      await request<unknown>(root(`${base}/requests/${id}/cancel`), { method: 'POST' })
    },
    async fleetApprovals() {
      const { approvals } = await request<{ approvals: FleetApproval[] }>(root(`${base}/approvals`))
      return approvals
    },
    async fleetDecide(id, input) {
      const { approval } = await request<{ approval: FleetApproval }>(root(`${base}/approvals/${id}/decision`), {
        method: 'POST',
        body: json(input),
      })
      return approval
    },
    fleetBilling: () => request<FleetBilling>(root(`${base}/billing`)),
    fleetPayOnline: (invoiceId) =>
      request<{ redirectUrl: string }>(root(`${base}/billing/invoices/${invoiceId}/pay-online`), { method: 'POST' }),
  }
}
