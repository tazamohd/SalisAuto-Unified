/** The `CommercialRegistryVerifier` port (V5-01, register row G-05).
 *
 *  A **port** is our own interface, not a provider's: what "the registration
 *  exists, names this organization and stands today" means is decided here, so
 *  that the day the registry's API is available the change is one adapter —
 *  not a rewrite of the screen, the route or the tables.
 *
 *  **No adapter is registered.** There is no `manual` adapter either, and that
 *  is the difference from `DocumentVerifier`: a manual commercial-registry
 *  check is not a call to this port at all, it is an operator reading the
 *  papers and recording a verification state (`POST
 *  /platform/registrations/:id/verification/legal_registration`). Routing that
 *  through a port would dress a human decision up as a check. So the only
 *  caller of this port today —
 *  `POST /platform/registrations/:id/verification/legal_registration/check` —
 *  always raises `GovAccessNotConfigured`, the route turns that into an
 *  explicit 503 with a localized reason, and nothing anywhere returns
 *  `verified` without a source behind it.
 *
 *  What is still unknown is written down as questions, not as TODO comments:
 *  `docs/gov-access/commercial-registry.md`. Nobody has asked the authority
 *  anything, no endpoint is guessed at, and no field name here claims to be
 *  theirs — `CommercialRegistryRecord` is the shape *we* need, which an
 *  adapter will have to map onto whatever the authority actually returns.
 */
import { COMMERCIAL_REGISTRY_NOT_CONFIGURED_MESSAGE } from '@salis/contract'
import { GovAccessNotConfigured } from './document-verifier'

/** The integration named in the register for row G-05, and the doc file that
 *  holds the open questions. One place, so the route, a future adapter and the
 *  register all name the same thing. */
export const COMMERCIAL_REGISTRY_INTEGRATION = 'commercial_registry'
export const COMMERCIAL_REGISTRY_DOC = 'docs/gov-access/commercial-registry.md'
export const COMMERCIAL_REGISTRY_PORT = 'CommercialRegistryVerifier'

/** Which adapter a caller asked for. `gov_api` is reserved for the adapter
 *  GV-04 will add once access exists; it is deliberately absent today. */
export type CommercialRegistryVerifierId = 'gov_api'

/** What we are asking about: the number, and the name it should carry. */
export interface CommercialRegistryQuery {
  /** The CR number as recorded, ten digits. */
  crNumber: string
  /** The legal name the organization submitted, which the check compares
   *  against the registry's. A mismatch is a *failed* check, not an error. */
  legalName: string
  /** The organization whose registration this is, for the audit trail. */
  orgId: string
}

/** What a check would conclude, and on what evidence.
 *
 *  `status` is `verified` or `failed` only. A check that concluded nothing has
 *  not happened, and an adapter that could return "probably fine" does not
 *  implement this port. */
export interface CommercialRegistryRecord {
  status: 'verified' | 'failed'
  /** How the registration stands according to the authority
   *  (`REGISTRATION_STANDINGS`), when it says. */
  standing: 'active' | 'expired' | 'suspended' | 'cancelled' | null
  /** The legal name as the authority holds it, for the operator to compare. */
  registeredName: string | null
  issuedOn: string | null
  expiresOn: string | null
  /** Why. Required: a verification with no reason cannot be audited. */
  note: string
  /** The authority's own reference for this answer, when there is one. */
  providerReference: string | null
  /** ISO-8601, the moment the answer was given. */
  checkedAt: string
}

/** Our own interface for "check this commercial registration". */
export interface CommercialRegistryVerifier {
  readonly id: CommercialRegistryVerifierId
  /** Runs the check. Throws rather than returning a fabricated answer when it
   *  cannot reach its source. */
  check(query: CommercialRegistryQuery): Promise<CommercialRegistryRecord>
}

const registry = new Map<CommercialRegistryVerifierId, CommercialRegistryVerifier>()

/** Registers an adapter. Registering the same id twice replaces the earlier
 *  one — which is how a test installs a fake without disturbing the rest, and
 *  the only way anything gets into this registry today. */
export function registerCommercialRegistryVerifier(verifier: CommercialRegistryVerifier): void {
  registry.set(verifier.id, verifier)
}

/** Removes an adapter. Exists for the test that installs one, so the refusal
 *  is back in place for every suite that runs after it. */
export function unregisterCommercialRegistryVerifier(id: CommercialRegistryVerifierId): void {
  registry.delete(id)
}

/** The explicit refusal: this platform has no government access, so no
 *  authority has been asked and no result has been invented. */
export function commercialRegistryNotConfigured(): GovAccessNotConfigured {
  return new GovAccessNotConfigured({
    integration: COMMERCIAL_REGISTRY_INTEGRATION,
    doc: COMMERCIAL_REGISTRY_DOC,
    port: COMMERCIAL_REGISTRY_PORT,
    messageEn: COMMERCIAL_REGISTRY_NOT_CONFIGURED_MESSAGE.en,
    messageAr: COMMERCIAL_REGISTRY_NOT_CONFIGURED_MESSAGE.ar,
  })
}

/** The adapter for an id, or the explicit refusal. */
export function commercialRegistryVerifierFor(
  id: CommercialRegistryVerifierId,
): CommercialRegistryVerifier {
  const found = registry.get(id)
  if (!found) throw commercialRegistryNotConfigured()
  return found
}

/** Whether an automatic check can be run at all. The platform screen reads
 *  this to disable the button *with a reason* rather than offering an action
 *  that always fails. */
export function commercialRegistryAvailability(): {
  available: boolean
  integration: string
  port: string
  doc: string
  reason: { en: string; ar: string } | null
} {
  const available = registry.has('gov_api')
  return {
    available,
    integration: COMMERCIAL_REGISTRY_INTEGRATION,
    port: COMMERCIAL_REGISTRY_PORT,
    doc: COMMERCIAL_REGISTRY_DOC,
    reason: available
      ? null
      : {
          en: COMMERCIAL_REGISTRY_NOT_CONFIGURED_MESSAGE.en,
          ar: COMMERCIAL_REGISTRY_NOT_CONFIGURED_MESSAGE.ar,
        },
  }
}
