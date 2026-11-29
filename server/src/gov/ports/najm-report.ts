/** The `AccidentReportSource` port (register row G-09, Najm).
 *
 *  Our own interface for matching a claim's Najm number against the accident
 *  report Najm holds. No adapter exists: no endpoint, field name or signing
 *  scheme is known here, so none is guessed. Asking for a match raises
 *  `GovAccessNotConfigured`; the insurer review (I2) shows the Najm check as
 *  `unverified`, never as matched. The number itself is stored as typed.
 *  Open questions: `docs/gov-access/najm-accident-reports.md`.
 */
import { INSURANCE_FLOW_MESSAGES } from '@salis/contract'
import { GovAccessNotConfigured } from './document-verifier'

export const NAJM_INTEGRATION = 'najm_accident_reports'
export const NAJM_DOC = 'docs/gov-access/najm-accident-reports.md'
export const NAJM_PORT = 'AccidentReportSource'

/** What we would ask: does this report number belong to this vehicle and date. */
export interface AccidentReportQuery {
  najmNumber: string
  plate: string
  accidentDate: string
}

export interface AccidentReportMatch {
  matched: boolean
  liabilityPct: number | null
}

export interface AccidentReportSource {
  match(query: AccidentReportQuery): Promise<AccidentReportMatch>
}

export function najmNotConfigured(): GovAccessNotConfigured {
  return new GovAccessNotConfigured({
    integration: NAJM_INTEGRATION,
    doc: NAJM_DOC,
    port: NAJM_PORT,
    messageEn: INSURANCE_FLOW_MESSAGES.najmNotConfigured.en,
    messageAr: INSURANCE_FLOW_MESSAGES.najmNotConfigured.ar,
  })
}

/** The configured source, or the explicit refusal. None is configured. */
export function accidentReportSource(): AccidentReportSource {
  throw najmNotConfigured()
}
