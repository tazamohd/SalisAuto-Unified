/** Accepting an identity-verification callback (row G-01).
 *
 *  The order these steps happen in **is** the security of the endpoint, so it
 *  lives here, once, instead of in a comment above a route that a later route
 *  might not copy:
 *
 *   1. resolve an adapter that can actually be driven asynchronously — and
 *      refuse explicitly when none is registered, which is the case today;
 *   2. verify the signature over the **raw bytes**;
 *   3. only then parse them;
 *   4. record the delivery id, and treat a second arrival of it as a replay
 *      that changes nothing.
 *
 *  Steps 2 and 3 are separate adapter methods for exactly this reason. An
 *  adapter that verified and parsed in one call would hide the ordering where
 *  no test could reach it; here the ordering is a property of this function,
 *  and `tests/identity-callbacks.test.ts` proves an unsigned delivery is
 *  never parsed.
 *
 *  Step 4 reuses `webhook_events`, the table `routes/payments.ts` and
 *  `routes/messaging.ts` already de-duplicate against: one row per
 *  `(provider, event_id)` under a unique index, inserted with
 *  `onConflictDoNothing`, so the insert *is* the claim and two concurrent
 *  deliveries cannot both win it. The table is deliberately not tenant-owned
 *  — a provider callback arrives before any tenant is known.
 *
 *  **There is no route in this file and none in the product.** No provider is
 *  configured, so a public endpoint accepting callbacks nobody can sign would
 *  be attack surface for no benefit, and its path and headers are the
 *  provider's to dictate. What is here is everything that is ours to decide,
 *  written and tested now so that the day an adapter lands, the endpoint is
 *  twenty lines that call this.
 *
 *  Nothing here guesses an endpoint, a header name, a field or a signing
 *  algorithm. Those are open questions in
 *  `docs/gov-access/identity-verification.md`.
 */
import { ulid } from 'ulid'
import type { Database } from '../db/client'
import { withControlPlane } from '../db/control-plane'
import { webhookEvents } from '../db/schema'
import type { Tx } from '../db/tenant'
import { identityVerifierFor } from './adapters/registry'
import {
  GovAccessNotConfigured,
  IDENTITY_VERIFICATION_DOC,
  IDENTITY_VERIFICATION_INTEGRATION,
  IdentityCallbackSignatureInvalid,
  supportsAsyncIdentity,
  type AsyncIdentityVerifier,
  type IdentityCallbackDelivery,
  type IdentityVerifierId,
  type PendingIdentityVerification,
} from './ports/identity-verifier'

/** The `webhook_events.provider` value identity callbacks are logged under.
 *  Bounded by that column's `varchar(24)`. */
export const IDENTITY_CALLBACK_PROVIDER = 'identity_gov'

/** `webhook_events.event_id` is `varchar(160)`, and it is the column the
 *  unique index de-duplicates on. A delivery id longer than that cannot be
 *  stored, so it cannot be de-duplicated either. */
const MAX_DELIVERY_ID_LENGTH = 160
/** `webhook_events.event_type` is `varchar(60)`. */
const MAX_EVENT_TYPE_LENGTH = 60

/** The adapter that can be driven asynchronously, or the explicit refusal.
 *
 *  Two different refusals collapse into one deliberately: no adapter at all,
 *  and an adapter that only does synchronous `manual` checks, are both "this
 *  product cannot accept a provider callback today". Neither is a failed
 *  check, and a route turns either into a 503 rather than a rejection of the
 *  person. */
export function asyncIdentityVerifierFor(id: IdentityVerifierId): AsyncIdentityVerifier {
  /* Throws its own GovAccessNotConfigured when nothing is registered under
   * the id — today, `gov_api`. */
  const verifier = identityVerifierFor(id)
  if (!supportsAsyncIdentity(verifier)) {
    throw new GovAccessNotConfigured({
      integration: IDENTITY_VERIFICATION_INTEGRATION,
      doc: IDENTITY_VERIFICATION_DOC,
    })
  }
  return verifier
}

/** Claims a delivery id, returning whether this call is the one that got it.
 *
 *  `false` means the provider has sent this delivery before. That is normal
 *  on any webhook endpoint — providers retry until they see a success — and
 *  the right handling is to acknowledge it and change nothing, which is why
 *  this returns a boolean rather than throwing.
 *
 *  The claim is the insert, not a preceding `select`: two deliveries arriving
 *  together would both pass a read-then-write check, and only one can win a
 *  unique index. */
export async function claimIdentityDelivery(
  tx: Tx,
  delivery: { deliveryId: string; eventType: string; outcome: 'processed' | 'ignored' | 'failed' },
): Promise<boolean> {
  if (!delivery.deliveryId || delivery.deliveryId.length > MAX_DELIVERY_ID_LENGTH) {
    /* Not truncated to fit. A shortened id would de-duplicate against the
     * wrong deliveries, which is worse than refusing one we cannot record. */
    throw new Error(
      `An identity callback delivery id must be 1–${MAX_DELIVERY_ID_LENGTH} characters to be de-duplicated.`,
    )
  }
  const claimed = await tx
    .insert(webhookEvents)
    .values({
      id: ulid(),
      provider: IDENTITY_CALLBACK_PROVIDER,
      eventId: delivery.deliveryId,
      eventType: delivery.eventType.slice(0, MAX_EVENT_TYPE_LENGTH),
      outcome: delivery.outcome,
    })
    .onConflictDoNothing()
    .returning({ id: webhookEvents.id })
  return claimed.length > 0
}

/** What accepting a delivery concluded. */
export interface IdentityCallbackAcceptance {
  /** The provider's id for this delivery. */
  deliveryId: string
  /** False when this delivery had already been recorded, so it changed
   *  nothing. Still answered 200: a provider that is told "error" retries for
   *  ever. */
  fresh: boolean
  /** Which started check it was about, when the adapter could tell. */
  providerReference: string | null
  /** What it said. Null for a replay, which is not re-applied. */
  result: PendingIdentityVerification | null
}

/** Accepts one provider callback, in the order the file header sets out.
 *
 *  Throws `IdentityCallbackSignatureInvalid` for a delivery that does not
 *  prove it came from the provider, and `GovAccessNotConfigured` when no
 *  asynchronous adapter exists — which is every call today. */
export async function acceptIdentityCallback(
  deps: { verifierId: IdentityVerifierId; db: Database },
  delivery: IdentityCallbackDelivery,
): Promise<IdentityCallbackAcceptance> {
  const verifier = asyncIdentityVerifierFor(deps.verifierId)

  if (!verifier.verifySignature(delivery)) {
    /* The bytes are not parsed. Everything below this line would be acting on
     * content an unknown sender chose. */
    throw new IdentityCallbackSignatureInvalid('mismatch')
  }

  const envelope = verifier.readDelivery(delivery)
  const fresh = await withControlPlane(deps.db, (tx) =>
    claimIdentityDelivery(tx, {
      deliveryId: envelope.deliveryId,
      eventType: envelope.eventType,
      outcome: envelope.providerReference ? 'processed' : 'ignored',
    }),
  )

  return {
    deliveryId: envelope.deliveryId,
    fresh,
    providerReference: envelope.providerReference,
    /* A replay is acknowledged, never re-applied: re-applying an
     * `established` result would re-date a verification that already
     * happened, and the note on it is the audit trail for an erasure. */
    result: fresh ? envelope.result : null,
  }
}
