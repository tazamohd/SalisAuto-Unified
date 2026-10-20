/** The `IdentityVerifier` port (OC-03, register row G-01).
 *
 *  A **port** is our own interface, not a provider's. What an identity check
 *  means here is decided here, so that the day access to an authority exists
 *  (Nafath, Yakeen, Absher-style), the change is one adapter — not a rewrite
 *  of the screen, the route, or the request record.
 *
 *  This port exists because of one asymmetry. Everywhere else in this system,
 *  getting authorization wrong shows someone a row they should not have seen:
 *  bad, and reversible. Here, getting it wrong **erases a third party's
 *  data on the word of whoever wrote in**, which nobody can put back. So the
 *  check is a recorded fact with a source and a reason, and there is no code
 *  path that returns `verified` without one.
 *
 *  Three things the port is careful about:
 *
 *  1. **A verification is evidence, not a boolean.** `verify` returns a time,
 *     a source, and a note saying how the identity was established. An
 *     adapter that could only answer "yes" does not implement this port, and
 *     the CHECK in `0105_erasure_requests.sql` refuses a request row whose
 *     verification carries no note.
 *
 *  2. **An adapter that cannot reach its authority says so.** Asking for an
 *     adapter that is not registered raises `GovAccessNotConfigured`, which
 *     the route turns into a 503 with a localized message. "This check cannot
 *     be run" is a different thing to tell a user than "this person is not who
 *     they say they are", and conflating the two would either refuse honest
 *     requests or wave through dishonest ones.
 *
 *  3. **`manual` is a real answer, not a fallback.** A staff member looking at
 *     an iqama or a licence and writing down what they saw *is* how this is
 *     done in a workshop today. It is registered as a first-class adapter with
 *     its own source value, so a request verified that way is distinguishable
 *     for ever from one verified against an authority — which matters when
 *     someone later asks how a particular erasure came to be authorized.
 *
 *  The only adapter registered today is `manual`. The `gov_api` id is reserved
 *  for the adapter a future task will add once G-01 is granted; asking for it
 *  raises `GovAccessNotConfigured`. Nothing here calls, or guesses at, a
 *  government endpoint, a field name or a signing scheme.
 *
 *  Open questions are in `docs/gov-access/identity-verification.md`.
 */
import { IDENTITY_NOT_CONFIGURED_MESSAGE } from '@salis/contract'

/** Which adapter a caller asked for. `manual` exists; `gov_api` is reserved. */
export type IdentityVerifierId = 'manual' | 'gov_api'

/** Who the caller is claiming to be, and the record they are claiming to be.
 *
 *  Both halves are present on purpose. An identity check here is not "is this
 *  a real person" but "is the person asking the person this record is about",
 *  and an adapter given only one half could not answer it. */
export interface IdentitySubject {
  /** The erasure request being verified. */
  requestId: string
  /** The name and contact the requester gave, as given. */
  requesterName: string
  requesterContact: string
  /** The `customers` row the request has been matched to. */
  customerId: string
  /** That record's own name and phone, for the comparison an adapter would
   *  make. Never shown to the requester. */
  customerName: string
  customerPhone: string | null
}

/** Who is asking for the check, and when. */
export interface IdentityVerificationContext {
  /** The authenticated staff member, for a manual check. */
  actorId: string
  actorName: string | null
  /** ISO-8601. */
  requestedAt: string
}

/** What the check established, and on what evidence. */
export interface IdentityVerificationOutcome {
  /** Which adapter produced this. Recorded on the request, so a manual check
   *  is never mistaken later for an official one. */
  source: IdentityVerifierId
  /** ISO-8601. */
  verifiedAt: string
  /** How the identity was established. Required: see the port header. */
  note: string
  /** The authority's own reference, when there is one. Null for a manual
   *  check, which has no authority to quote. */
  providerReference: string | null
}

/** The decision a staff member is recording, before any adapter sees it. */
export interface ManualIdentityDecision {
  /** What they saw and how it matched. */
  note: string
}

/** Our own interface for "prove this requester is this customer". */
export interface IdentityVerifier {
  /** The id the registry knows this adapter by. */
  readonly id: IdentityVerifierId
  /** Establishes the identity and returns the evidence. Throws rather than
   *  returning a fabricated answer when it cannot reach its source.
   *
   *  There is no "failed" outcome, and that is deliberate: a check that did
   *  not establish the identity leaves the request where it was — unverified,
   *  and therefore unable to erase anything. A `failed` value would invite a
   *  caller to record a negative result on the request and move on, when what
   *  the record should say is that nothing was established.
   *
   *  `decision` is what a person decided — present for a manual check, and
   *  **null** for a check that asks an authority, because there is nobody to
   *  decide in that case. An adapter that needs a decision says so by
   *  refusing a null one. */
  verify(
    subject: IdentitySubject,
    decision: ManualIdentityDecision | null,
    context: IdentityVerificationContext,
  ): Promise<IdentityVerificationOutcome>
}

/** The integration is not configured — not applied for, not approved, not
 *  reachable.
 *
 *  A sibling of `gov/ports/document-verifier.ts`'s error of the same name
 *  rather than a shared base class: the two carry different `port` and `doc`
 *  values, and a route that catches one should not silently catch the other
 *  and report the wrong integration to the user. */
export class GovAccessNotConfigured extends Error {
  readonly integration: string
  readonly port = 'IdentityVerifier'
  readonly doc: string
  readonly messageEn: string
  readonly messageAr: string

  constructor(options: { integration: string; doc: string }) {
    super(IDENTITY_NOT_CONFIGURED_MESSAGE.en)
    this.name = 'GovAccessNotConfigured'
    this.integration = options.integration
    this.doc = options.doc
    this.messageEn = IDENTITY_NOT_CONFIGURED_MESSAGE.en
    this.messageAr = IDENTITY_NOT_CONFIGURED_MESSAGE.ar
  }
}

/** The integration named in the register for row G-01, and the doc file that
 *  holds the open questions. One place, so the route, the adapter and the
 *  register all name the same thing. */
export const IDENTITY_VERIFICATION_INTEGRATION = 'identity_verification'
export const IDENTITY_VERIFICATION_DOC = 'docs/gov-access/identity-verification.md'
