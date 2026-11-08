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

/* ── asynchronous providers, and their callbacks (row G-01) ───────────────
 *
 *  Everything above is enough for `manual`: a staff member is standing at the
 *  counter, so asking and answering are one moment. No authority works that
 *  way. Nafath-style checks push a prompt to the person's phone and answer
 *  when they approve it — seconds later, or never. An adapter for one cannot
 *  implement `verify` honestly, because there is nothing to return when it is
 *  called.
 *
 *  So the asynchronous half is a **separate, optional** interface rather than
 *  extra methods every adapter must stub out. `manual` does not implement it
 *  and should not: a staff member has no callback. A caller asks for the
 *  asynchronous capability explicitly and is refused when the adapter has
 *  none, which is why `supportsAsyncIdentity` is a type guard and not a
 *  boolean field somebody could set wrongly.
 *
 *  The split mirrors `routes/payments.ts`, which solved the same problem for
 *  Moyasar: `verifySignature` over the raw bytes, **then** `readDelivery` to
 *  parse them. Keeping them apart is the whole security argument — a single
 *  `handleCallback` that did both would hide the ordering inside an adapter
 *  where nothing can test it. Here the order is enforced once, in
 *  `gov/identity-callbacks.ts`, and tested.
 *
 *  Nothing here names an endpoint, a header, a field or a signing algorithm.
 *  Those are the provider's and are open questions in
 *  `docs/gov-access/identity-verification.md`.
 */

/** A check that has been started and will be answered later. */
export interface StartedIdentityVerification {
  /** The provider's own handle for the check in flight. What `getResult` is
   *  asked about, and what a callback is matched against. */
  providerReference: string
  /** Where to send the person to approve the check, when the provider works
   *  that way. Null when it does not — a push to their phone needs no
   *  redirect. */
  redirectUrl: string | null
  /** ISO-8601. When this stops being answerable, so a caller that polls past
   *  it is told `closed` rather than left on `pending` for ever. */
  expiresAt: string
}

/** Where a started check stands.
 *
 *  Three cases, and deliberately **no `failed`** — the same reasoning as
 *  `verify` above. A provider that declines to establish an identity has not
 *  established that the requester is an impostor; it has established nothing.
 *  So `closed` carries a reason and is explicitly *not* a verification: it
 *  tells a caller to stop polling, and nothing more. The only case that may
 *  ever be written onto a request as a verification is `established`, which
 *  is the only one carrying an `IdentityVerificationOutcome`. */
export type PendingIdentityVerification =
  | { status: 'pending' }
  | { status: 'established'; outcome: IdentityVerificationOutcome }
  | { status: 'closed'; reason: string }

/** One provider callback, exactly as it arrived.
 *
 *  Raw bytes and raw headers, never a parsed object: a signature is computed
 *  over the bytes the provider sent, and a body that has been parsed and
 *  re-serialized is a different string that will not verify. */
export interface IdentityCallbackDelivery {
  /** The unparsed request body. */
  rawBody: Buffer
  /** The request headers, lowercased. Which one carries the signature is the
   *  provider's business and an open question. */
  headers: Readonly<Record<string, string | undefined>>
  /** ISO-8601, when we received it — for the replay window, which is ours to
   *  enforce rather than the provider's to promise. */
  receivedAt: string
}

/** What a verified, parsed delivery turned out to say. */
export interface IdentityCallbackEnvelope {
  /** The provider's id for **this delivery**, which de-duplication keys on.
   *  Distinct from `providerReference`: a provider may redeliver the same
   *  answer about the same check many times, and each delivery has its own
   *  id. */
  deliveryId: string
  /** Which started check this delivery is about. Null when the adapter cannot
   *  tell, which is a delivery we acknowledge and act on no further. */
  providerReference: string | null
  /** A short label for the log — the provider's event type. */
  eventType: string
  /** What the delivery said about the check. */
  result: PendingIdentityVerification
}

/** An adapter whose provider answers later, and calls back.
 *
 *  Extends `IdentityVerifier`, so such an adapter still has a `verify` — but
 *  one that honestly refuses, since there is nothing to return synchronously.
 *  The asynchronous trio is where its real work happens. */
export interface AsyncIdentityVerifier extends IdentityVerifier {
  /** Asks the provider to start a check. */
  startVerification(
    subject: IdentitySubject,
    context: IdentityVerificationContext,
  ): Promise<StartedIdentityVerification>
  /** Where a started check stands now. Returns `pending` while the provider
   *  has not answered — never a guess, and never an outcome the adapter
   *  assembled itself. */
  getResult(
    providerReference: string,
    context: IdentityVerificationContext,
  ): Promise<PendingIdentityVerification>
  /** Whether this delivery really came from the provider, judged over the raw
   *  bytes. Called **before** `readDelivery`, and a false answer means the
   *  bytes are never parsed. */
  verifySignature(delivery: IdentityCallbackDelivery): boolean
  /** Parses a delivery whose signature has already been verified. An adapter
   *  may assume that and must not be the thing that checks it — see the
   *  section header. */
  readDelivery(delivery: IdentityCallbackDelivery): IdentityCallbackEnvelope
}

/** Whether an adapter can be driven asynchronously.
 *
 *  A type guard rather than a flag: the question is whether the three methods
 *  are actually there, and a boolean field could say yes while one was
 *  missing. */
export function supportsAsyncIdentity(verifier: IdentityVerifier): verifier is AsyncIdentityVerifier {
  const candidate = verifier as Partial<AsyncIdentityVerifier>
  return (
    typeof candidate.startVerification === 'function' &&
    typeof candidate.getResult === 'function' &&
    typeof candidate.verifySignature === 'function' &&
    typeof candidate.readDelivery === 'function'
  )
}

/** A callback did not prove it came from the provider.
 *
 *  Raised for a missing signature, one that does not match, and a delivery
 *  outside the replay window. One error and **one message** for all three: an
 *  endpoint whose response distinguishes them tells whoever is probing it
 *  which half of a forgery attempt was closer. The `reason` is for our own
 *  log, never for the response body. */
export class IdentityCallbackSignatureInvalid extends Error {
  readonly reason: 'missing' | 'mismatch' | 'stale'

  constructor(reason: 'missing' | 'mismatch' | 'stale') {
    super('The identity-verification callback could not be verified.')
    this.name = 'IdentityCallbackSignatureInvalid'
    this.reason = reason
  }
}

/** The integration named in the register for row G-01, and the doc file that
 *  holds the open questions. One place, so the route, the adapter and the
 *  register all name the same thing. */
export const IDENTITY_VERIFICATION_INTEGRATION = 'identity_verification'
export const IDENTITY_VERIFICATION_DOC = 'docs/gov-access/identity-verification.md'
