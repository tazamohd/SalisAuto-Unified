/** The `InsurerLicenceVerifier` port (partner row PP-4).
 *
 *  Whether an insurer's licence is current is a question for the insurance
 *  regulator. **Which authority that is has not been confirmed from this
 *  repository**: the brief names SAMA, and supervision of insurers may since
 *  have moved to a separate body. Nothing here names an authority, an endpoint
 *  or a field - that is deliberate, and a human has to settle it (see
 *  `docs/gov-access/partner-onboarding.md`).
 *
 *  So this is our interface only. No adapter is registered; `check` raises
 *  `GovAccessNotConfigured`; the settings page shows the licence number the
 *  insurer typed, labelled as unverified. A licence is not a commercial
 *  registration, so this is not `CommercialRegistryVerifier` either. */
import { GovAccessNotConfigured } from './document-verifier'

export const INSURER_LICENCE_INTEGRATION = 'insurer_licence'
export const INSURER_LICENCE_DOC = 'docs/gov-access/partner-onboarding.md'
export const INSURER_LICENCE_PORT = 'InsurerLicenceVerifier'

export const INSURER_LICENCE_NOT_CONFIGURED_MESSAGE = {
  en: 'The insurance licence cannot be checked automatically: this platform has no access to the regulator yet. A SALIS operator reviews the uploaded licence by hand.',
  ar: 'تعذّر التحقق الآلي من ترخيص التأمين: لا يملك النظام صلاحية الوصول إلى الجهة المنظِّمة بعد. يراجع مشغّل سلس الترخيص المرفوع يدوياً.',
} as const

export type InsurerLicenceVerifierId = 'regulator_api'

export interface InsurerLicenceQuery {
  licenceNumber: string
  legalName: string
  orgId: string
}

export interface InsurerLicenceRecord {
  status: 'verified' | 'failed'
  standing: 'active' | 'expired' | 'suspended' | 'cancelled' | null
  expiresOn: string | null
  /** Why. A verification with no reason cannot be audited. */
  note: string
  providerReference: string | null
  checkedAt: string
}

export interface InsurerLicenceVerifier {
  readonly id: InsurerLicenceVerifierId
  check(query: InsurerLicenceQuery): Promise<InsurerLicenceRecord>
}

const registry = new Map<InsurerLicenceVerifierId, InsurerLicenceVerifier>()

export function registerInsurerLicenceVerifier(verifier: InsurerLicenceVerifier): void {
  registry.set(verifier.id, verifier)
}

export function unregisterInsurerLicenceVerifier(id: InsurerLicenceVerifierId): void {
  registry.delete(id)
}

export function insurerLicenceNotConfigured(): GovAccessNotConfigured {
  return new GovAccessNotConfigured({
    integration: INSURER_LICENCE_INTEGRATION,
    doc: INSURER_LICENCE_DOC,
    port: INSURER_LICENCE_PORT,
    messageEn: INSURER_LICENCE_NOT_CONFIGURED_MESSAGE.en,
    messageAr: INSURER_LICENCE_NOT_CONFIGURED_MESSAGE.ar,
  })
}

export function insurerLicenceVerifierFor(id: InsurerLicenceVerifierId): InsurerLicenceVerifier {
  const found = registry.get(id)
  if (!found) throw insurerLicenceNotConfigured()
  return found
}

export function insurerLicenceAvailability(): { available: boolean; reason: { en: string; ar: string } | null } {
  const available = registry.has('regulator_api')
  return { available, reason: available ? null : { ...INSURER_LICENCE_NOT_CONFIGURED_MESSAGE } }
}
