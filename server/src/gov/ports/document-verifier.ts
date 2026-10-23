/** The `DocumentVerifier` port (GV-02, register row G-03).
 *
 *  A **port** is our own interface, not a provider's. What a document is and
 *  what a verification means are decided here, so that the day an authority's
 *  API is available, the change is one adapter — not a rewrite of the screen,
 *  the route or the table.
 *
 *  Two things this port is careful about:
 *
 *  1. **A verification is a recorded fact, not a call.** `verify` returns an
 *     outcome — `verified` or `failed`, with a time, a source, the reference
 *     number the check was made against, and a reason. An adapter that could
 *     return "probably fine" does not implement this port.
 *
 *  2. **An adapter that cannot reach its authority says so.** A configured-
 *     but-unreachable integration, an integration nobody has applied for yet,
 *     and an integration whose credentials expired all raise
 *     `GovAccessNotConfigured` (or its sibling below) rather than returning a
 *     failure that reads like a check that happened. There is no code path
 *     here that returns `verified` without a source behind it.
 *
 *  The only adapter registered today is `manual` (`adapters/manual-document-
 *  verifier.ts`): a staff member looks at the paper and records what they
 *  saw. The `gov_api` id is reserved for the adapter a future task will add;
 *  asking for it today raises `GovAccessNotConfigured`, and the route turns
 *  that into an explicit 503 with a localized message.
 */
import { GOV_ACCESS_NOT_CONFIGURED_MESSAGE, type DocumentVerificationSource } from '@salis/contract'

/** Which adapter a caller asked for. `manual` exists; `gov_api` is reserved. */
export type DocumentVerifierId = DocumentVerificationSource

/** The paper being checked, and the record it belongs to. */
export interface DocumentVerificationTarget {
  documentId: string
  /** `registration` · `insurance` · `inspection` · `driving_licence` · `iqama`. */
  documentType: string
  /** The number printed on the document, as recorded. Null when the staff
   *  member has not read one, or the document carries none. */
  referenceNumber: string | null
  /** `vehicle` · `driver`. */
  subject: string
  subjectId: string
  /** A plate or a holder's name — for the message an adapter would send. */
  subjectLabel: string
}

/** Who is asking, and when. */
export interface DocumentVerificationContext {
  /** The authenticated user, for a manual check. Null for a scheduled job. */
  actorId: string | null
  actorName: string | null
  /** ISO-8601, the moment the check was made. */
  requestedAt: string
}

/** What the check concluded, and on what evidence. */
export interface DocumentVerificationOutcome {
  /** `verified` or `failed`. Never `unverified` — a check that concluded
   *  nothing has not happened. */
  status: 'verified' | 'failed'
  /** Which adapter produced this. */
  source: DocumentVerificationSource
  /** ISO-8601. */
  verifiedAt: string
  /** The number the document carries, when the check established one. */
  referenceNumber: string | null
  /** Why. Required: a verification with no reason cannot be audited. */
  note: string
  /** The authority's own reference, when there is one. Null for a manual
   *  check, which has no authority to quote. */
  providerReference: string | null
}

/** The decision a staff member is recording, before any adapter sees it. */
export interface ManualVerificationDecision {
  outcome: 'verified' | 'failed'
  note: string
  referenceNumber?: string | null
}

/** Our own interface for "check this document". */
export interface DocumentVerifier {
  /** The id the registry knows this adapter by. */
  readonly id: DocumentVerifierId
  /** Whether this adapter can check this kind of document. An adapter that
   *  cannot is asked for nothing rather than asked to guess. */
  supports(documentType: string): boolean
  /** Runs the check and returns the outcome. Throws rather than returning a
   *  fabricated answer when it cannot reach its source.
   *
   *  `decision` is what the caller decided — present for a manual check (a
   *  person's outcome and reason), **null** for a check that asks an
   *  authority, because there is nobody to decide in that case. An adapter
   *  that needs a decision says so by refusing a null one. */
  verify(
    target: DocumentVerificationTarget,
    decision: ManualVerificationDecision | null,
    context: DocumentVerificationContext,
  ): Promise<DocumentVerificationOutcome>
}

/** The integration is not configured — not applied for, not approved, not
 *  reachable. The route turns this into a 503 with a localized message, so a
 *  client can say "this is not available yet" instead of "this failed". */
export class GovAccessNotConfigured extends Error {
  readonly integration: string
  readonly port: string
  readonly doc: string
  /** The message in both languages, so the client renders the one it needs
   *  without keeping its own copy of the wording in step. */
  readonly messageEn: string
  readonly messageAr: string

  constructor(options: {
    integration: string
    doc: string
    /** Which port refused. Defaults to this one; V5-01's
     *  `CommercialRegistryVerifier` passes its own, so one error type can
     *  carry either boundary rather than two near-identical classes drifting
     *  apart. */
    port?: string
    messageEn?: string
    messageAr?: string
  }) {
    super(
      options.messageEn ??
        `Government access for ${options.integration} is not configured, so this check cannot be run.`,
    )
    this.name = 'GovAccessNotConfigured'
    this.integration = options.integration
    this.port = options.port ?? 'DocumentVerifier'
    this.doc = options.doc
    this.messageEn = options.messageEn ?? GOV_ACCESS_NOT_CONFIGURED_MESSAGE.en
    this.messageAr = options.messageAr ?? GOV_ACCESS_NOT_CONFIGURED_MESSAGE.ar
  }
}

/** The integration named in the register for this row, and the doc file that
 *  holds the open questions. One place, so the route, the adapter and the
 *  register all name the same thing. */
export const VEHICLE_DRIVER_DOCUMENT_INTEGRATION = 'vehicle_driver_documents'
export const VEHICLE_DRIVER_DOCUMENT_DOC = 'docs/gov-access/vehicle-driver-documents.md'
