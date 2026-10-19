/** Taqdeer — vehicle damage assessment (V5-22). Port and types only; see
 *  `docs/gov-access/taqdeer.md` and `gov-access.ts`. Nothing here calls anything. */
import { type GovAuthority, govAccessStatus, unconfiguredGovPort } from '../gov-access'

export const TAQDEER: GovAuthority = {
  id: 'gov_taqdeer',
  name: 'Taqdeer',
  nameAr: 'تقدير',
  purpose: 'damage assessment reference for an insurance repair',
  doc: 'docs/gov-access/taqdeer.md',
  source: 'server/src/integrations/gov/taqdeer.ts',
}

/** How this product identifies an assessment: the reference on the customer's
 *  paperwork, or the accident report it belongs to. */
export interface AssessmentLookup {
  assessmentReference?: string
  accidentReportReference?: string
  plate?: string
}

/** What a repair estimate needs from an assessment, in our words. Amounts are
 *  halalas like every other money column here; whether an assessment carries an
 *  amount at all is an open question, so it is optional. */
export interface DamageAssessmentSummary {
  assessmentReference: string
  plate?: string
  assessedAt?: string
  /** Damage zones in this product's vocabulary (the inspection zone codes). */
  zones: { zone: string; severity?: string }[]
  estimatedAmountHalalas?: number
  source: 'taqdeer'
  retrievedAt: string
}

export interface TaqdeerPort {
  lookupDamageAssessment(lookup: AssessmentLookup): Promise<DamageAssessmentSummary>
}

export const taqdeerPort: TaqdeerPort = unconfiguredGovPort<TaqdeerPort>(TAQDEER, ['lookupDamageAssessment'])

export const taqdeerStatus = () => govAccessStatus(TAQDEER)
