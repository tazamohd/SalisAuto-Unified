/** The `AccidentReportSource` port (register row G-09, partner row PP-3).
 *
 *  Najm produces the accident report and the liability determination an
 *  insurer relies on. This port is OUR interface for "give me the accident
 *  report for this report number", so that the day access exists the change is
 *  one adapter, not a rewrite of the claim screens.
 *
 *  **No adapter is registered, and none is faked.** Until one is, every call
 *  raises `GovAccessNotConfigured`, the insurer routes turn that into a 503
 *  with the message in Arabic and English, and the claim page keeps showing
 *  the reference the workshop typed, labelled as typed and unverified. Nothing
 *  returns a liability determination without a source behind it.
 *
 *  `AccidentReportRecord` is the shape *we* need. It names no field of the
 *  authority's and an adapter will have to map onto whatever it really
 *  returns. What is still unknown is in `docs/gov-access/najm-accident-reports.md`
 *  as questions. The insurer portal and the workshop's claim workspace share
 *  this one port (register rows G-09 and PP-3). */
import { GovAccessNotConfigured } from './document-verifier'

export const ACCIDENT_REPORT_INTEGRATION = 'accident_reports'
export const ACCIDENT_REPORT_DOC = 'docs/gov-access/najm-accident-reports.md'
export const ACCIDENT_REPORT_PORT = 'AccidentReportSource'

export const ACCIDENT_REPORT_NOT_CONFIGURED_MESSAGE = {
  en: 'The Najm accident report cannot be fetched: this platform has no access to it yet. Use the reference the workshop entered from the printed report.',
  ar: 'تعذّر جلب تقرير نجم: لا يملك النظام صلاحية الوصول إليه بعد. استخدم الرقم الذي أدخلته الورشة من التقرير المطبوع.',
} as const

export type AccidentReportSourceId = 'gov_api'

export interface AccidentReportQuery {
  /** The report number as the workshop recorded it. */
  reportNumber: string
  /** The organization asking, for the audit trail. */
  orgId: string
}

export interface AccidentReportRecord {
  reportNumber: string
  occurredAt: string | null
  /** The authority's own determination, never ours. */
  liability: 'insured_not_at_fault' | 'insured_at_fault' | 'shared' | 'undetermined'
  /** The insured party's share of fault, when the authority states one. */
  insuredFaultPercent: number | null
  providerReference: string | null
  /** ISO-8601, the moment the answer was given. */
  checkedAt: string
}

export interface AccidentReportSource {
  readonly id: AccidentReportSourceId
  /** Throws rather than returning a fabricated record when it cannot reach its source. */
  fetch(query: AccidentReportQuery): Promise<AccidentReportRecord>
}

const registry = new Map<AccidentReportSourceId, AccidentReportSource>()

/** Installs an adapter. Replaces an earlier one with the same id, which is how
 *  a test installs a fake without disturbing the rest. */
export function registerAccidentReportSource(source: AccidentReportSource): void {
  registry.set(source.id, source)
}

export function unregisterAccidentReportSource(id: AccidentReportSourceId): void {
  registry.delete(id)
}

export function accidentReportNotConfigured(): GovAccessNotConfigured {
  return new GovAccessNotConfigured({
    integration: ACCIDENT_REPORT_INTEGRATION,
    doc: ACCIDENT_REPORT_DOC,
    port: ACCIDENT_REPORT_PORT,
    messageEn: ACCIDENT_REPORT_NOT_CONFIGURED_MESSAGE.en,
    messageAr: ACCIDENT_REPORT_NOT_CONFIGURED_MESSAGE.ar,
  })
}

/** The adapter for an id, or the explicit refusal. */
export function accidentReportSourceFor(id: AccidentReportSourceId): AccidentReportSource {
  const found = registry.get(id)
  if (!found) throw accidentReportNotConfigured()
  return found
}

/** Whether a fetch can be attempted at all; a screen reads this to explain
 *  itself instead of offering a button that always fails. */
export function accidentReportAvailability(): {
  available: boolean
  reason: { en: string; ar: string } | null
} {
  const available = registry.has('gov_api')
  return { available, reason: available ? null : { ...ACCIDENT_REPORT_NOT_CONFIGURED_MESSAGE } }
}
