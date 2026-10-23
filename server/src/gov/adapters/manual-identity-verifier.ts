/** The `manual` identity verifier (OC-03, register row G-01).
 *
 *  The only adapter registered today, and the only one that can be honest
 *  today: a staff member asks the person for an iqama, a national id or a
 *  driving licence, compares it with the customer record, and writes down what
 *  they saw. Nothing here reaches outside the building.
 *
 *  It still goes through the port rather than being a special case in the
 *  route, for the reason `manual-document-verifier.ts` gives: the route must
 *  not know how a check is made, only what a check is. When an authority
 *  becomes reachable it registers as a second adapter and the route does not
 *  change.
 *
 *  **The rule this adapter enforces: a manual check is a recorded human
 *  decision, never a default.** A blank note is refused rather than stored.
 *  That matters more here than anywhere else in the product, because the row
 *  this note defends is the authorization for erasing somebody's data — and
 *  the erasure is irreversible, so the note is the only thing anyone will have
 *  to go on afterwards.
 *
 *  It deliberately does **not** compare the names itself and refuse on a
 *  mismatch. A legitimate requester's name often differs from the record (a
 *  married name, a transliteration, a company account held in one person's
 *  name), and a string comparison that refused those would push staff into
 *  working around the control. The comparison is the staff member's to make
 *  with the document in their hand; this adapter's job is to make sure they
 *  said what they compared.
 */
import {
  type IdentitySubject,
  type IdentityVerificationContext,
  type IdentityVerificationOutcome,
  type IdentityVerifier,
  type ManualIdentityDecision,
} from '../ports/identity-verifier'

export const manualIdentityVerifier: IdentityVerifier = {
  id: 'manual',

  async verify(
    subject: IdentitySubject,
    decision: ManualIdentityDecision | null,
    context: IdentityVerificationContext,
  ): Promise<IdentityVerificationOutcome> {
    if (!decision) {
      /* A manual check with no human decision behind it is not a manual
       * check. Thrown rather than defaulted, because every default here is a
       * verified identity. */
      throw new Error('a manual identity check needs the staff member’s own decision')
    }
    const note = decision.note.trim()
    if (!note) {
      throw new Error('a manual identity check needs a note saying how the identity was established')
    }

    return {
      source: 'manual',
      verifiedAt: context.requestedAt,
      /* The note is the staff member's words, with the comparison they were
       * making recorded alongside it — so a reader a year later knows which
       * record was being matched, not only that something was. */
      note: `${note} (checked by ${context.actorName ?? context.actorId} against customer ${subject.customerId})`,
      /* No authority was asked, so there is no reference to quote. Null
       * rather than a placeholder: a fabricated reference is worse than none,
       * because it reads as an official check that never happened. */
      providerReference: null,
    }
  },
}
