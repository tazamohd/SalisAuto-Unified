/** Moroor (General Department of Traffic) — vehicle registration and
 *  periodic-inspection status (V5-22). Port and types only; see
 *  `docs/gov-access/moroor.md` and `gov-access.ts`. Nothing here calls anything. */
import { type GovAuthority, govAccessStatus, unconfiguredGovPort } from '../gov-access'

export const MOROOR: GovAuthority = {
  id: 'gov_moroor',
  name: 'Moroor',
  nameAr: 'المرور',
  purpose: 'vehicle registration and inspection status for a vehicle on file',
  doc: 'docs/gov-access/moroor.md',
  source: 'server/src/integrations/gov/moroor.ts',
}

/** A vehicle as this product knows it: the plate it is filed under, and the
 *  chassis number when the record has one. */
export interface VehicleIdentity {
  plate: string
  vin?: string
}

/** What a vehicle file needs to show, in our words. Which of these the
 *  authority provides, and under what consent, is an open question. */
export interface VehicleRegistrationSummary {
  plate: string
  vin?: string
  registrationValidUntil?: string
  inspectionValidUntil?: string
  /** Whether the record is in good standing, as far as the answer said. */
  standing?: 'valid' | 'expired' | 'unknown'
  source: 'moroor'
  retrievedAt: string
}

export interface MoroorPort {
  lookupVehicleRegistration(vehicle: VehicleIdentity): Promise<VehicleRegistrationSummary>
}

export const moroorPort: MoroorPort = unconfiguredGovPort<MoroorPort>(MOROOR, ['lookupVehicleRegistration'])

export const moroorStatus = () => govAccessStatus(MOROOR)
