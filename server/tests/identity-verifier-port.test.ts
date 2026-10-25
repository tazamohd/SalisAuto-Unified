/** OC-03 / register row G-01: the `IdentityVerifier` port itself.
 *
 *  `erasure-requests.test.ts` proves the route and the database refuse to
 *  erase anything on an unverified identity. This file sits one level below
 *  that, on the port, the `manual` adapter and the registry — which until now
 *  were only ever reached through a route. The reason to pin them separately:
 *  a future `gov_api` adapter will be registered into this same registry and
 *  handed the same subject, and it will not go through OC-03's route at all.
 *  What holds here is what will hold for it.
 *
 *  The invariant, stated once: **nothing produces a verification without a
 *  human or an authority behind it.** The port expresses this structurally —
 *  there is no `failed` outcome and no boolean, so an outcome object exists
 *  only where something was established. These tests pin the three ways that
 *  could still be subverted:
 *
 *  - an adapter nobody registered answering anyway (it must refuse, loudly,
 *    and distinguishably from "this person is not who they say");
 *  - the `manual` adapter defaulting a decision or a note it was not given;
 *  - a manual check becoming indistinguishable from an official one.
 *
 *  No database and no app: this is the port, the adapter and the registry.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { IDENTITY_NOT_CONFIGURED_MESSAGE } from '@salis/contract'
import {
  GovAccessNotConfigured,
  IDENTITY_VERIFICATION_DOC,
  IDENTITY_VERIFICATION_INTEGRATION,
  type IdentitySubject,
  type IdentityVerificationContext,
} from '../src/gov/ports/identity-verifier'
import {
  documentVerifierFor,
  identityVerifierFor,
  registerDefaultDocumentVerifiers,
  registerDefaultIdentityVerifiers,
  registeredIdentityVerifiers,
  unavailableIdentityVerifiers,
} from '../src/gov/adapters/registry'
import { manualIdentityVerifier } from '../src/gov/adapters/manual-identity-verifier'

/** A requester whose name does not match the record, on purpose: the adapter
 *  must not adjudicate that itself — see its header on married names and
 *  transliterations. */
const subject: IdentitySubject = {
  requestId: '01HQQQQQQQQQQQQQQQQQQQQQQQ',
  requesterName: 'Sara Al-Otaibi',
  requesterContact: '+966500000000',
  customerId: '01HRRRRRRRRRRRRRRRRRRRRRRR',
  customerName: 'S. Alotaibi',
  customerPhone: '+966500000000',
}

const context: IdentityVerificationContext = {
  actorId: '01HSSSSSSSSSSSSSSSSSSSSSSS',
  actorName: 'Advisor One',
  requestedAt: '2026-10-19T10:00:00.000Z',
}

describe('the identity-verifier registry (OC-03)', () => {
  beforeEach(() => {
    /* The registry is module state and starts empty: `manual` is registered by
     * an explicit call at route registration, never by importing a file. So
     * "nothing is configured" is the real starting state, not a contrivance. */
    registerDefaultIdentityVerifiers()
  })

  it('registers manual and nothing else', () => {
    expect(registeredIdentityVerifiers()).toEqual(['manual'])
  })

  it('keeps gov_api reserved and unavailable, which is what disables the official check', () => {
    expect(unavailableIdentityVerifiers()).toEqual(['gov_api'])
  })

  it('refuses an adapter nobody registered rather than answering for it', () => {
    expect(() => identityVerifierFor('gov_api')).toThrow(GovAccessNotConfigured)
  })

  it('names the integration, the port and the doc in the refusal, in both languages', () => {
    /* The route turns this into a 503. Each field is what lets it say which
     * integration is missing and where the open questions live, rather than
     * reporting a generic outage. */
    let error: unknown
    try {
      identityVerifierFor('gov_api')
    } catch (caught) {
      error = caught
    }

    expect(error).toBeInstanceOf(GovAccessNotConfigured)
    const refusal = error as GovAccessNotConfigured
    expect(refusal.port).toBe('IdentityVerifier')
    expect(refusal.integration).toBe(IDENTITY_VERIFICATION_INTEGRATION)
    expect(refusal.doc).toBe(IDENTITY_VERIFICATION_DOC)
    expect(refusal.messageEn).toBe(IDENTITY_NOT_CONFIGURED_MESSAGE.en)
    expect(refusal.messageAr).toBe(IDENTITY_NOT_CONFIGURED_MESSAGE.ar)
    expect(refusal.messageAr.length).toBeGreaterThan(0)
  })

  it('does not let a document adapter stand in for an identity check', () => {
    /* The two registries are separate and keyed by their own id types. They
     * answer different questions about different subjects, and a document
     * adapter reached through an identity lookup would verify a piece of paper
     * while the caller believed it had verified a person. */
    registerDefaultDocumentVerifiers()

    expect(identityVerifierFor('manual')).toBe(manualIdentityVerifier)
    expect(documentVerifierFor('manual')).not.toBe(manualIdentityVerifier)
  })
})

describe('the manual identity verifier (OC-03)', () => {
  it('refuses to verify with no human decision behind it', async () => {
    /* The null case is the dangerous one: it is what an official check passes,
     * so a manual adapter that tolerated null would turn "ask the authority"
     * into "verified by nobody". */
    await expect(manualIdentityVerifier.verify(subject, null, context)).rejects.toThrow()
  })

  it('refuses a blank note', async () => {
    await expect(manualIdentityVerifier.verify(subject, { note: '' }, context)).rejects.toThrow()
  })

  it('refuses a note that is only whitespace', async () => {
    await expect(manualIdentityVerifier.verify(subject, { note: '   \t\n ' }, context)).rejects.toThrow()
  })

  it('records what the staff member saw, and who checked it against which record', async () => {
    const outcome = await manualIdentityVerifier.verify(
      subject,
      { note: 'Iqama 2xxxxxxxxx, photo matches' },
      context,
    )

    expect(outcome.note).toContain('Iqama 2xxxxxxxxx, photo matches')
    /* A year later the only thing anyone has to go on is this note, so it has
     * to say which record was being matched, not merely that something was. */
    expect(outcome.note).toContain('Advisor One')
    expect(outcome.note).toContain(subject.customerId)
  })

  it('marks the check manual and quotes no authority', async () => {
    const outcome = await manualIdentityVerifier.verify(subject, { note: 'licence checked' }, context)

    expect(outcome.source).toBe('manual')
    /* Null rather than a placeholder: a fabricated reference reads as an
     * official check that never happened. */
    expect(outcome.providerReference).toBeNull()
  })

  it('timestamps the check from the request, not from the clock', async () => {
    /* A recorded fact carries the moment it was made. Reading the clock inside
     * the adapter would make the outcome untestable and let a replayed call
     * silently re-date an old decision. */
    const outcome = await manualIdentityVerifier.verify(subject, { note: 'licence checked' }, context)

    expect(outcome.verifiedAt).toBe(context.requestedAt)
  })

  it('does not adjudicate a name mismatch itself', async () => {
    /* `subject` deliberately has a requester name that differs from the
     * record. A string comparison that refused this would reject married
     * names, transliterations and company accounts — and push staff into
     * working around the control. The comparison is theirs to make; the
     * adapter's job is to make them say what they compared. */
    const outcome = await manualIdentityVerifier.verify(
      subject,
      { note: 'married name, iqama matches DOB and address' },
      context,
    )

    expect(outcome.source).toBe('manual')
  })
})
