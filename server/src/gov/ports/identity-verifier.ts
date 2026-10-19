/** The `IdentityVerifier` port (GV-01, register row G-01).
 *
 *  A **port** is our own interface, not a provider's. What an identity check
 *  asks, and what its answer means, are decided here — so the day Nafath,
 *  Yakeen or an Absher-style API is actually available, the change is one
 *  adapter and one mapping file, not a rewrite of a screen, a route or a
 *  column name.
 *
 *  This file is the whole of GV-01 that can honestly be built today. The
 *  tables, routes and admin screen the brief also asks for depend on three
 *  things that are not in this repository yet — OC-03's PDPL consent register,
 *  V5-03's Integration Center rows, and OC-02's PII encryption helper — and
 *  building them would have meant inventing all three. `docs/gov-access/
 *  REGISTER.md` records that check in full. So: **no adapter is registered,
 *  nothing calls this port, and no route exposes it.** It is a contract waiting
 *  for its dependencies, and it is written down now so that the shape is agreed
 *  before anyone is under time pressure with credentials in hand.
 *
 *  Four things this port is careful about.
 *
 *  1. **A result is a provider's answer, not ours.** `verified` is reachable
 *     only through `IdentityVerificationResult`, which fails to parse without
 *     the provider's own reference and the time it answered
 *     (`packages/contract/src/entities/identity-verification.ts`). There is no
 *     code path in this repository that can mark a person verified, and the
 *     invariant is enforced by the parser rather than by a reviewer noticing.
 *
 *  2. **A check needs a recorded consent.** `startVerification` takes a
 *     `consentId` and this port's contract is that an implementation refuses
 *     without one — see `ConsentNotRecorded`. PDPL consent is per purpose, so
 *     a consent granted for a sign-up check does not authorize an employee
 *     iqama check.
 *
 *  3. **An unconfigured integration says so.** Not applied for, no
 *     credentials, sandbox-only, or configured but unreachable — all raise
 *     `GovAccessNotConfigured`, which a route turns into a 503 with a
 *     localized message. None of them returns an answer that reads like a
 *     check that happened.
 *
 *  4. **A callback is proved before it is believed.** `handleCallback` takes
 *     the raw bytes and the headers, not a parsed object, because a signature
 *     is over bytes and a re-serialized body is a different string. The
 *     signing scheme is the provider's and is unknown to us; see the open
 *     questions in `docs/gov-access/identity-verification.md`. An adapter that
 *     cannot verify a signature rejects the delivery.
 *
 *  Nothing here names a real endpoint, field or signing algorithm. That is the
 *  stop rule, and the one mapping file left for the day access is granted.
 */
import {
  IDENTITY_VERIFICATION_NOT_CONFIGURED_MESSAGE,
  type IdentityVerificationPurpose,
  type IdentityVerificationResult,
  type IdentityVerificationSubject,
} from '@salis/contract'

/** The register's integration key for row G-01, and the doc that holds the
 *  open questions. One place, so the route, the adapter and the register all
 *  name the same thing. */
export const IDENTITY_VERIFICATION_INTEGRATION = 'identity_verification'
export const IDENTITY_VERIFICATION_DOC = 'docs/gov-access/identity-verification.md'

/** Who is asking, and when. */
export interface IdentityVerificationContext {
  /** The authenticated user who started the check. Null for a scheduled job. */
  actorId: string | null
  /** The organization the check belongs to. An adapter needs it to find its
   *  own Integration Center row — credentials are per tenant. */
  orgId: string
  /** ISO-8601, the moment the check was started. */
  requestedAt: string
}

/** What an implementation is handed to start a check. */
export interface StartVerificationInput {
  subject: IdentityVerificationSubject
  purpose: IdentityVerificationPurpose
  /** The recorded PDPL consent that authorizes this check. An implementation
   *  that is handed one it cannot confirm raises `ConsentNotRecorded`. */
  consentId: string
}

/** What a started check gives back.
 *
 *  Deliberately not a result. Starting a check and learning its outcome are two
 *  moments, because every provider shape worth supporting is asynchronous — a
 *  push notification a person has to approve on their phone takes as long as it
 *  takes. A port that returned an outcome from `start` would be assuming a
 *  synchronous provider, and would have to be rewritten for the first one that
 *  is not. */
export interface StartedVerification {
  /** Our id for the request, which `getResult` is asked about later. */
  requestId: string
  /** The provider's id for the same request, when it issues one. */
  providerReference: string | null
  /** Where to send the person to approve the check, when the provider works
   *  that way. Null when it does not. */
  redirectUrl: string | null
  /** When this request stops being answerable. A caller that polls past it
   *  gets `expired`, never a `pending` that waits forever. */
  expiresAt: string
}

/** A provider callback, exactly as it arrived.
 *
 *  Raw bytes and raw headers: a signature is computed over the bytes a provider
 *  sent, so a body that has been parsed and re-serialized cannot be checked
 *  against it. Nothing about either field's contents is assumed here. */
export interface IdentityVerificationCallback {
  /** The unparsed request body. */
  rawBody: Buffer
  /** The request headers, lowercased. Which one carries the signature, and
   *  what it is computed over, is the provider's business and an open
   *  question. */
  headers: Readonly<Record<string, string | undefined>>
  /** ISO-8601, when we received it — for the replay window, which is ours to
   *  enforce rather than the provider's to promise. */
  receivedAt: string
}

/** What handling a callback concluded.
 *
 *  `accepted: false` is not an error: a replayed delivery is a normal event on
 *  any webhook endpoint and the right response is to acknowledge it and change
 *  nothing. A delivery that fails its signature check is the other case, and an
 *  adapter raises `CallbackSignatureInvalid` for it rather than returning a
 *  quiet false — an unsigned delivery is a security event, not routine noise. */
export interface CallbackOutcome {
  /** False when this delivery changed nothing, which is the correct handling of
   *  a duplicate. */
  accepted: boolean
  /** Our request this delivery was about, when the adapter could tell. */
  requestId: string | null
  /** The provider's delivery id, which is what de-duplication keys on. */
  deliveryId: string | null
  /** The result the delivery carried, when it carried one and was accepted. */
  result: IdentityVerificationResult | null
}

/** Our own interface for "check who this person is". */
export interface IdentityVerifier {
  /** The id the registry knows this adapter by. */
  readonly id: string
  /** Whether this adapter can check this purpose. An adapter that cannot is
   *  asked for nothing, rather than asked to guess. */
  supports(purpose: IdentityVerificationPurpose): boolean
  /** Starts a check. Raises rather than returning something that reads like an
   *  answer when it cannot reach its provider. */
  startVerification(input: StartVerificationInput, context: IdentityVerificationContext): Promise<StartedVerification>
  /** The outcome of a check started earlier, by our request id. Returns a
   *  `pending` result while the provider has not answered — never a guess, and
   *  never a `verified` the adapter assembled itself. */
  getResult(requestId: string, context: IdentityVerificationContext): Promise<IdentityVerificationResult>
  /** Handles one provider callback. Verifies its signature first and rejects
   *  the delivery if that fails; recognises a replay and accepts it without
   *  changing anything. */
  handleCallback(
    callback: IdentityVerificationCallback,
    context: IdentityVerificationContext,
  ): Promise<CallbackOutcome>
}

/** The integration is not configured — not applied for, not approved, not
 *  reachable, or configured only as far as a sandbox. The route turns this into
 *  a 503 with a localized message, so a client says "this is not available
 *  yet" rather than "this failed".
 *
 *  This mirrors `GovAccessNotConfigured` in `document-verifier.ts` rather than
 *  importing it, because that one fixes `port` to `DocumentVerifier`. The two
 *  are close enough that a third copy would be the moment to extract a shared
 *  base — GV-04 is the task that would find out. */
export class GovAccessNotConfigured extends Error {
  readonly integration: string
  readonly port = 'IdentityVerifier'
  readonly doc: string
  readonly code = 'external_dependency_unavailable'
  /** The message in both languages, so a client renders the one it needs
   *  without keeping its own copy of the wording in step. */
  readonly messageEn: string
  readonly messageAr: string

  constructor(options: { integration?: string; doc?: string; messageEn?: string; messageAr?: string } = {}) {
    super(
      options.messageEn ??
        `Government access for ${options.integration ?? IDENTITY_VERIFICATION_INTEGRATION} is not configured, so this check cannot be run.`,
    )
    this.name = 'GovAccessNotConfigured'
    this.integration = options.integration ?? IDENTITY_VERIFICATION_INTEGRATION
    this.doc = options.doc ?? IDENTITY_VERIFICATION_DOC
    this.messageEn = options.messageEn ?? IDENTITY_VERIFICATION_NOT_CONFIGURED_MESSAGE.en
    this.messageAr = options.messageAr ?? IDENTITY_VERIFICATION_NOT_CONFIGURED_MESSAGE.ar
  }
}

/** No PDPL consent on record authorizes this check, for this subject and this
 *  purpose — or the consent was withdrawn.
 *
 *  Separate from `GovAccessNotConfigured` because the remedy is different and a
 *  caller must be able to tell them apart: one is "ask the person", the other
 *  is "apply to the authority". A route answers this with a 403, not a 503. */
export class ConsentNotRecorded extends Error {
  readonly purpose: IdentityVerificationPurpose
  readonly consentId: string | null

  constructor(options: { purpose: IdentityVerificationPurpose; consentId?: string | null }) {
    super(`No recorded consent authorizes an identity check for the purpose "${options.purpose}".`)
    this.name = 'ConsentNotRecorded'
    this.purpose = options.purpose
    this.consentId = options.consentId ?? null
  }
}

/** A callback did not prove it came from the provider.
 *
 *  Raised for a missing signature, a signature that does not match, and a
 *  timestamp outside the replay window. One error for all three on purpose: an
 *  endpoint that distinguishes them in its response tells an attacker which
 *  half of a forgery attempt was closer. A route answers with a 400 and nothing
 *  further. */
export class CallbackSignatureInvalid extends Error {
  readonly reason: 'missing' | 'mismatch' | 'stale'

  constructor(reason: 'missing' | 'mismatch' | 'stale') {
    super('The identity-verification callback could not be verified.')
    this.name = 'CallbackSignatureInvalid'
    this.reason = reason
  }
}
