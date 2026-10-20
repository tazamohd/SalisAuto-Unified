/** The `manual` document verifier (GV-02).
 *
 *  The only adapter registered today, and the only one that can be honest
 *  today: a staff member holds the paper, checks it against the record, and
 *  writes what they saw. Nothing here reaches outside the building.
 *
 *  It still goes through the port rather than being a special case in the
 *  route, because the route must not know how a check is made — only what a
 *  check is. When the official source arrives, it registers as a second
 *  adapter and the route does not change.
 *
 *  The rule this adapter exists to enforce: **a manual check is a recorded
 *  human decision, never a default.** `note` is required by the contract, and
 *  a verification with no reason is refused rather than stored — an
 *  unexplained "verified" is exactly the row nobody can defend later.
 */
import {
  type DocumentVerificationContext,
  type DocumentVerificationOutcome,
  type DocumentVerifier,
  type DocumentVerificationTarget,
  type ManualVerificationDecision,
} from '../ports/document-verifier'

/** Every document type can be checked by a person with the paper in front of
 *  them — which is the point: today, every document is a person with the
 *  paper in front of them. */
const SUPPORTED = new Set(['registration', 'insurance', 'inspection', 'driving_licence', 'iqama'])

export const manualDocumentVerifier: DocumentVerifier = {
  id: 'manual',

  supports(documentType: string): boolean {
    return SUPPORTED.has(documentType)
  },

  async verify(
    target: DocumentVerificationTarget,
    decision: ManualVerificationDecision | null,
    context: DocumentVerificationContext,
  ): Promise<DocumentVerificationOutcome> {
    if (!manualDocumentVerifier.supports(target.documentType)) {
      /* Not a refusal of the document — a refusal of the question. */
      throw new Error(`the manual verifier cannot check a ${target.documentType} document`)
    }
    if (!decision) {
      throw new Error('the manual verifier needs a decision: what was checked, and what was seen')
    }
    const note = decision.note.trim()
    if (!note) {
      throw new Error('a manual verification needs a note: what was checked, and what was seen')
    }

    return {
      status: decision.outcome,
      source: 'manual',
      /* The moment the check was made, which is the context's moment — the
       * server's clock, not the browser's. */
      verifiedAt: context.requestedAt,
      referenceNumber: decision.referenceNumber ?? target.referenceNumber,
      note,
      /* A person is not an authority, so there is no authority reference to
       * quote. The note is the evidence. */
      providerReference: null,
    }
  },
}
