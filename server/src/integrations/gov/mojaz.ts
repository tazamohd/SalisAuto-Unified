/** MOJAZ — vehicle history reports (V5-22). Port and types only; see
 *  `docs/gov-access/mojaz.md` and `gov-access.ts`. Nothing here calls anything. */
import { type GovAuthority, govAccessStatus, unconfiguredGovPort } from '../gov-access'

export const MOJAZ: GovAuthority = {
  id: 'gov_mojaz',
  name: 'MOJAZ',
  nameAr: 'موجز',
  purpose: 'vehicle history report for a pre-purchase or intake inspection',
  doc: 'docs/gov-access/mojaz.md',
  source: 'server/src/integrations/gov/mojaz.ts',
}

export interface VehicleHistoryLookup {
  plate?: string
  vin?: string
}

/** What an inspection shows from a history report, in our words. Counts are
 *  optional: whether a report carries them, and at what granularity, is an
 *  open question. */
export interface VehicleHistorySummary {
  plate?: string
  vin?: string
  reportReference?: string
  accidentCount?: number
  ownerCount?: number
  lastRecordedOdometerKm?: number
  source: 'mojaz'
  retrievedAt: string
}

export interface MojazPort {
  lookupVehicleHistory(lookup: VehicleHistoryLookup): Promise<VehicleHistorySummary>
}

export const mojazPort: MojazPort = unconfiguredGovPort<MojazPort>(MOJAZ, ['lookupVehicleHistory'])

export const mojazStatus = () => govAccessStatus(MOJAZ)
