/** Najm — accident reports (V5-22). Port and types only; see
 *  `docs/gov-access/najm.md` for the open questions and `gov-access.ts` for
 *  the boundary rule. Nothing here calls anything. */
import { type GovAuthority, govAccessStatus, unconfiguredGovPort } from '../gov-access'

export const NAJM: GovAuthority = {
  id: 'gov_najm',
  name: 'Najm',
  nameAr: 'نجم',
  purpose: 'accident report lookup for an insurance case',
  doc: 'docs/gov-access/najm.md',
  source: 'server/src/integrations/gov/najm.ts',
}

/** How this product identifies an accident when it asks: the reference the
 *  customer brings in, or the plate and the date they say it happened. Our
 *  shape, not theirs — whatever Najm actually keys on is an open question. */
export interface AccidentLookup {
  reportReference?: string
  plate?: string
  incidentDate?: string
}

/** What an insurance case needs to know about an accident report, in this
 *  product's words. Every field is optional until an agreement says what is
 *  actually provided; a consumer must not assume any of them. */
export interface AccidentReportSummary {
  reportReference: string
  incidentDate?: string
  location?: string
  /** The parties as Najm described them, reduced to what a case shows. */
  parties: { plate?: string; role?: string; faultShare?: number }[]
  /** Where the summary came from, so a screen can say it. Always Najm here. */
  source: 'najm'
  retrievedAt: string
}

export interface NajmPort {
  lookupAccidentReport(lookup: AccidentLookup): Promise<AccidentReportSummary>
}

/** The only implementation. Every method throws `GovAccessNotConfigured`. */
export const najmPort: NajmPort = unconfiguredGovPort<NajmPort>(NAJM, ['lookupAccidentReport'])

export const najmStatus = () => govAccessStatus(NAJM)
