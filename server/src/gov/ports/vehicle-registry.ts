/** The `VehicleRegistry` port (Partner portals · fleet, register row PF-1).
 *
 *  The fleet board's «add a vehicle» form says the vehicle's details are
 *  fetched from the chassis number. Which authority holds a vehicle's
 *  registration record, what it will release to a fleet operator, and under
 *  what arrangement, is not known from this repository. So this file is **our**
 *  interface — what a lookup asks and what the answer must say — and nothing
 *  more: no adapter is registered, no endpoint is guessed, and no path returns
 *  a registered owner, make or model without a source behind it. Asking
 *  raises `GovAccessNotConfigured`, which the route turns into a 503 carrying
 *  the message in both languages. The open questions live in
 *  `docs/gov-access/fleet-vehicle-registry.md`.
 *
 *  This is deliberately NOT the `DocumentVerifier` (G-03): that port answers
 *  "is this paper genuine and current" about a document already recorded; this
 *  one would answer "what is on file for this plate or chassis". Different
 *  question, different authority arrangement, so a different port.
 *
 *  What the fleet CAN do without it is in `@salis/contract`: `decodeVin` reads
 *  the manufacturer, country, model-year code and check digit from the chassis
 *  number itself, offline, with no network call.
 */
import { FLEET_VEHICLE_REGISTRY_NOT_CONFIGURED_MESSAGE } from '@salis/contract'
import { GovAccessNotConfigured } from './document-verifier'

export const VEHICLE_REGISTRY_INTEGRATION = 'vehicle_registry'
export const VEHICLE_REGISTRY_DOC = 'docs/gov-access/fleet-vehicle-registry.md'
export const VEHICLE_REGISTRY_PORT = 'VehicleRegistry'

/** What we would ask: the plate, and the chassis number when the fleet has it. */
export interface VehicleRegistryQuery {
  plate: string
  vin: string | null
}

/** What an adapter would have to return for the form to use it. Every field a
 *  registry does not state is `null`, never a guess. */
export interface VehicleRegistryRecord {
  plate: string
  vin: string | null
  makeModel: string | null
  year: number | null
  registrationExpiresOn: string | null
  /** The instant the authority answered, not the instant we asked. */
  checkedAt: string
}

export interface VehicleRegistry {
  lookup(query: VehicleRegistryQuery): Promise<VehicleRegistryRecord>
}

/** The explicit refusal: nobody has been asked and nothing was invented. */
export function vehicleRegistryNotConfigured(): GovAccessNotConfigured {
  return new GovAccessNotConfigured({
    integration: VEHICLE_REGISTRY_INTEGRATION,
    doc: VEHICLE_REGISTRY_DOC,
    port: VEHICLE_REGISTRY_PORT,
    messageEn: FLEET_VEHICLE_REGISTRY_NOT_CONFIGURED_MESSAGE.en,
    messageAr: FLEET_VEHICLE_REGISTRY_NOT_CONFIGURED_MESSAGE.ar,
  })
}

/** The configured registry, or the explicit refusal. No adapter exists. */
export function vehicleRegistry(): VehicleRegistry {
  throw vehicleRegistryNotConfigured()
}
