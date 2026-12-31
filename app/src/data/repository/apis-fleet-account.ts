/** The client half of `server/src/routes/fleet-account.ts`, and of the staff's
 *  `GET/PUT /fleets/:id/portal-settings`.
 *
 *  Live only: with no API configured `fleetAccountApi` is null and the fleet's
 *  page shows what the fixtures hold.
 *
 *  Imported directly by its screen rather than through `../repository`. */
import type { FleetAccount, FleetPortalSettingsRow, FleetPortalSettingsUpdate, FleetStatementSent, FleetTerms } from '@contract'
import { API_URL } from './active'
import { request } from './http'

export interface FleetAccountApi {
  account(fleetId: string): Promise<FleetAccount>
  setTerms(fleetId: string, terms: FleetTerms): Promise<FleetAccount>
  addCustomer(fleetId: string, customerId: string): Promise<FleetAccount>
  removeCustomer(fleetId: string, customerId: string): Promise<FleetAccount>
  sendStatement(fleetId: string): Promise<FleetStatementSent>
  settings(fleetId: string): Promise<FleetPortalSettingsRow>
  /** The server leaves alone what is not sent, so each caller sends only what
   *  its user changed. */
  changeSettings(fleetId: string, change: FleetPortalSettingsUpdate): Promise<FleetPortalSettingsRow>
}

function createFleetAccountApi(baseUrl: string): FleetAccountApi {
  const root = `${baseUrl.replace(/\/$/, '')}/fleets`
  const at = (fleetId: string, path: string) => `${root}/${encodeURIComponent(fleetId)}/${path}`
  const send = <T>(method: string, url: string, body?: unknown) =>
    request<T>(url, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
  return {
    account: (fleetId) => request<FleetAccount>(at(fleetId, 'account')),
    setTerms: (fleetId, terms) => send('PUT', at(fleetId, 'terms'), terms),
    addCustomer: (fleetId, customerId) => send('POST', at(fleetId, 'customers'), { customerId }),
    removeCustomer: (fleetId, customerId) => send('DELETE', at(fleetId, `customers/${encodeURIComponent(customerId)}`)),
    sendStatement: (fleetId) => send('POST', at(fleetId, 'statement'), {}),
    settings: (fleetId) => request<FleetPortalSettingsRow>(at(fleetId, 'portal-settings')),
    changeSettings: (fleetId, change) => send('PUT', at(fleetId, 'portal-settings'), change),
  }
}

export const fleetAccountApi: FleetAccountApi | null = API_URL ? createFleetAccountApi(API_URL) : null
