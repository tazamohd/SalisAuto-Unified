/** The document-verifier registry (GV-02).
 *
 *  Adapters register themselves here by id, and the route asks for one by id
 *  without knowing which exist. Asking for an adapter that is not registered
 *  raises `GovAccessNotConfigured` — the explicit refusal that says "this
 *  workshop cannot run that check", not "the check failed".
 *
 *  Today exactly one id is registered: `manual`. `gov_api` is reserved and
 *  absent on purpose. The first task that is granted access to an authority
 *  adds an adapter under `adapters/` and registers it here; nothing else in
 *  the product changes.
 */
import {
  GovAccessNotConfigured,
  VEHICLE_DRIVER_DOCUMENT_DOC,
  VEHICLE_DRIVER_DOCUMENT_INTEGRATION,
  type DocumentVerifier,
  type DocumentVerifierId,
} from '../ports/document-verifier'
import { manualDocumentVerifier } from './manual-document-verifier'

const registry = new Map<DocumentVerifierId, DocumentVerifier>()

/** Registers an adapter. Registering the same id twice replaces the earlier
 *  one — which is how a test installs a fake without disturbing the rest. */
export function registerDocumentVerifier(verifier: DocumentVerifier): void {
  registry.set(verifier.id, verifier)
}

/** The adapter for an id, or the explicit refusal. */
export function documentVerifierFor(id: DocumentVerifierId): DocumentVerifier {
  const found = registry.get(id)
  if (!found) {
    throw new GovAccessNotConfigured({
      integration: VEHICLE_DRIVER_DOCUMENT_INTEGRATION,
      doc: VEHICLE_DRIVER_DOCUMENT_DOC,
    })
  }
  return found
}

/** The ids that are registered — what a screen may offer, and what a test
 *  asserts against. */
export function registeredDocumentVerifiers(): DocumentVerifierId[] {
  return [...registry.keys()]
}

/** The ids that are **not** registered. `gov_api` is on this list until an
 *  authority is actually reachable, and that is what keeps the official
 *  button disabled with a reason. */
export function unavailableDocumentVerifiers(): DocumentVerifierId[] {
  const known: DocumentVerifierId[] = ['manual', 'gov_api']
  return known.filter((id) => !registry.has(id))
}

/** The adapters this build ships with. Called once, at route registration. */
export function registerDefaultDocumentVerifiers(): void {
  registerDocumentVerifier(manualDocumentVerifier)
}
