/** Row G-01: the asynchronous half of `IdentityVerifier`, and its callbacks.
 *
 *  `identity-verifier-port.test.ts` pins the synchronous `manual` path. This
 *  file pins the half that exists for a provider nobody has contracted yet:
 *  starting a check that will be answered later, and accepting the callback
 *  that answers it.
 *
 *  Two properties are worth the whole file.
 *
 *  **An unsigned delivery is never parsed.** `verifySignature` and
 *  `readDelivery` are separate adapter methods so this ordering can be
 *  asserted from outside the adapter, and the test below proves it by giving
 *  the fake adapter a `readDelivery` that records whether it was reached.
 *  A single `handleCallback` doing both would make that untestable.
 *
 *  **A replayed delivery changes nothing.** Providers retry until they see a
 *  success, so a redelivery is routine rather than an error — it is
 *  acknowledged, and its result is not re-applied. Re-applying an
 *  `established` result would re-date a verification that already happened,
 *  and the note on that verification is the audit trail for an irreversible
 *  erasure.
 *
 *  The fake adapter here is a test double for a provider that does not exist.
 *  It implements our port and nothing more; it asserts nothing about any real
 *  authority's endpoint, headers, fields or signing scheme, all of which are
 *  open questions in `docs/gov-access/identity-verification.md`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { webhookEvents } from '../src/db/schema'
import type { Tx } from '../src/db/tenant'
import {
  GovAccessNotConfigured,
  IdentityCallbackSignatureInvalid,
  supportsAsyncIdentity,
  type AsyncIdentityVerifier,
  type IdentityCallbackDelivery,
  type IdentityCallbackEnvelope,
  type IdentitySubject,
  type IdentityVerificationContext,
} from '../src/gov/ports/identity-verifier'
import { registerIdentityVerifier, registerDefaultIdentityVerifiers } from '../src/gov/adapters/registry'
import { manualIdentityVerifier } from '../src/gov/adapters/manual-identity-verifier'
import {
  acceptIdentityCallback,
  asyncIdentityVerifierFor,
  claimIdentityDelivery,
  IDENTITY_CALLBACK_PROVIDER,
} from '../src/gov/identity-callbacks'
import { startHarness, type Harness } from './harness'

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

const delivery = (body: string, headers: Record<string, string> = {}): IdentityCallbackDelivery => ({
  rawBody: Buffer.from(body, 'utf8'),
  headers,
  receivedAt: '2026-10-19T10:00:05.000Z',
})

/** Records whether `readDelivery` was reached, which is how the ordering is
 *  asserted from outside the adapter. */
interface Spy {
  parsed: boolean
}

function fakeAsyncVerifier(options: {
  signatureValid: boolean
  envelope: IdentityCallbackEnvelope
  spy: Spy
}): AsyncIdentityVerifier {
  return {
    id: 'gov_api',
    async verify() {
      /* An asynchronous provider has nothing to return synchronously, and
       * says so rather than inventing an outcome. */
      throw new Error('this provider answers by callback')
    },
    async startVerification() {
      return {
        providerReference: 'prov-check-1',
        redirectUrl: null,
        expiresAt: '2026-10-19T10:10:00.000Z',
      }
    },
    async getResult() {
      return { status: 'pending' as const }
    },
    verifySignature() {
      return options.signatureValid
    },
    readDelivery() {
      options.spy.parsed = true
      return options.envelope
    },
  }
}

const established: IdentityCallbackEnvelope = {
  deliveryId: 'delivery-1',
  providerReference: 'prov-check-1',
  eventType: 'identity.established',
  result: {
    status: 'established',
    outcome: {
      source: 'gov_api',
      verifiedAt: '2026-10-19T10:00:04.000Z',
      note: 'provider confirmed the holder',
      providerReference: 'prov-check-1',
    },
  },
}

/* ────────────────────────────────────────────────────────────────────────────
 * These two describes are ordered on purpose: the registry has no unregister,
 * and registering the fake below makes `gov_api` resolvable for the rest of
 * the file. The refusals have to be asserted before that happens.
 * ──────────────────────────────────────────────────────────────────────────── */

describe('with no asynchronous adapter registered (today)', () => {
  beforeAll(() => {
    registerDefaultIdentityVerifiers()
  })

  it('refuses the asynchronous capability when nothing is registered for it', () => {
    expect(() => asyncIdentityVerifierFor('gov_api')).toThrow(GovAccessNotConfigured)
  })

  it('will not quietly fall back to the manual adapter', () => {
    /* `manual` *is* registered, and is a perfectly good synchronous checker.
     * Handing it a provider callback would be the dangerous kind of helpful:
     * it has no signature to verify, so anything that reached it would be
     * accepted on no evidence. */
    expect(() => asyncIdentityVerifierFor('manual')).toThrow(GovAccessNotConfigured)
  })

  it('names the identity port in that refusal, so a route reports the right integration', () => {
    let caught: unknown
    try {
      asyncIdentityVerifierFor('manual')
    } catch (error) {
      caught = error
    }
    expect((caught as GovAccessNotConfigured).port).toBe('IdentityVerifier')
    expect((caught as GovAccessNotConfigured).messageAr.length).toBeGreaterThan(0)
  })

  it('does not consider the manual adapter asynchronous', () => {
    expect(supportsAsyncIdentity(manualIdentityVerifier)).toBe(false)
  })

  it('requires all four asynchronous methods, not a flag that claims them', () => {
    const spy: Spy = { parsed: false }
    const complete = fakeAsyncVerifier({ signatureValid: true, envelope: established, spy })
    expect(supportsAsyncIdentity(complete)).toBe(true)

    /* Each method removed in turn: a partial adapter is not asynchronous. If
     * this were a boolean field, all four of these would pass while the
     * adapter crashed at the first call. */
    for (const method of ['startVerification', 'getResult', 'verifySignature', 'readDelivery'] as const) {
      const partial = { ...complete }
      delete (partial as Record<string, unknown>)[method]
      expect(supportsAsyncIdentity(partial)).toBe(false)
    }
  })
})

describe('the asynchronous split', () => {
  const spy: Spy = { parsed: false }
  const verifier = fakeAsyncVerifier({ signatureValid: true, envelope: established, spy })

  it('starts a check and returns what a poller needs to follow it', async () => {
    /* Starting and answering are two moments, so `start` returns a handle and
     * an expiry rather than an outcome. A port that returned an outcome here
     * would have to be rewritten for the first provider that cannot answer
     * immediately — which is all of them. */
    const started = await verifier.startVerification(subject, context)

    expect(started.providerReference).toBe('prov-check-1')
    expect(started.expiresAt).toBeTruthy()
    /* Null is a real answer: a push to the person's phone needs no redirect. */
    expect(started.redirectUrl).toBeNull()
  })

  it('reports pending rather than inventing an outcome while the provider is silent', async () => {
    const result = await verifier.getResult('prov-check-1', context)

    expect(result.status).toBe('pending')
    /* Only `established` carries an outcome, so a pending result has no
     * verification in it to be mistaken for one. */
    expect('outcome' in result).toBe(false)
  })

  it('refuses a synchronous verify rather than answering for the provider', async () => {
    /* An asynchronous adapter still has `verify` because it is an
     * `IdentityVerifier`. It has nothing to return, and says so. */
    await expect(verifier.verify(subject, null, context)).rejects.toThrow()
  })
})

describe('accepting a provider callback', () => {
  let harness: Harness
  let runInTransaction: <T>(work: (tx: Tx) => Promise<T>) => Promise<T>

  beforeAll(async () => {
    harness = await startHarness()
    runInTransaction = (work) => withAuthPlane(harness.handle.db, work)
  })

  afterAll(async () => {
    await harness?.close()
  })

  it('never parses a delivery whose signature does not verify', async () => {
    const spy: Spy = { parsed: false }
    registerIdentityVerifier(fakeAsyncVerifier({ signatureValid: false, envelope: established, spy }))

    await expect(
      acceptIdentityCallback({ verifierId: 'gov_api', runInTransaction }, delivery('{"anything":true}')),
    ).rejects.toThrow(IdentityCallbackSignatureInvalid)

    /* The point of the whole split. */
    expect(spy.parsed).toBe(false)
  })

  it('tells a forger nothing about which part was wrong', () => {
    const messages = new Set(
      (['missing', 'mismatch', 'stale'] as const).map((reason) => new IdentityCallbackSignatureInvalid(reason).message),
    )
    expect(messages.size).toBe(1)
  })

  it('parses and applies a delivery that does verify', async () => {
    const spy: Spy = { parsed: false }
    registerIdentityVerifier(
      fakeAsyncVerifier({
        signatureValid: true,
        envelope: { ...established, deliveryId: `fresh-${Date.now()}` },
        spy,
      }),
    )

    const accepted = await acceptIdentityCallback(
      { verifierId: 'gov_api', runInTransaction },
      delivery('{"ok":true}'),
    )

    expect(spy.parsed).toBe(true)
    expect(accepted.fresh).toBe(true)
    expect(accepted.providerReference).toBe('prov-check-1')
    expect(accepted.result?.status).toBe('established')
  })

  it('acknowledges a replay without re-applying it', async () => {
    const deliveryId = `replay-${Date.now()}`
    const spy: Spy = { parsed: false }
    registerIdentityVerifier(
      fakeAsyncVerifier({ signatureValid: true, envelope: { ...established, deliveryId }, spy }),
    )

    const first = await acceptIdentityCallback({ verifierId: 'gov_api', runInTransaction }, delivery('{"ok":true}'))
    const second = await acceptIdentityCallback({ verifierId: 'gov_api', runInTransaction }, delivery('{"ok":true}'))

    expect(first.fresh).toBe(true)
    expect(first.result?.status).toBe('established')

    /* Acknowledged — not thrown. A provider told "error" retries for ever. */
    expect(second.fresh).toBe(false)
    /* And the established result is not handed back a second time, so nothing
     * downstream can re-date a verification that already happened. */
    expect(second.result).toBeNull()
  })

  it('logs the delivery under the identity provider, where payments already de-duplicates', async () => {
    const deliveryId = `logged-${Date.now()}`
    const spy: Spy = { parsed: false }
    registerIdentityVerifier(
      fakeAsyncVerifier({ signatureValid: true, envelope: { ...established, deliveryId }, spy }),
    )

    await acceptIdentityCallback({ verifierId: 'gov_api', runInTransaction }, delivery('{"ok":true}'))

    const [row] = await runInTransaction((tx) =>
      tx
        .select()
        .from(webhookEvents)
        .where(and(eq(webhookEvents.provider, IDENTITY_CALLBACK_PROVIDER), eq(webhookEvents.eventId, deliveryId)))
        .limit(1),
    )
    expect(row?.outcome).toBe('processed')
    expect(row?.eventType).toBe('identity.established')
  })

  it('records a delivery it cannot match to a check as ignored, so a redelivery is still recognised', async () => {
    const deliveryId = `unmatched-${Date.now()}`
    const spy: Spy = { parsed: false }
    registerIdentityVerifier(
      fakeAsyncVerifier({
        signatureValid: true,
        envelope: { ...established, deliveryId, providerReference: null },
        spy,
      }),
    )

    const accepted = await acceptIdentityCallback(
      { verifierId: 'gov_api', runInTransaction },
      delivery('{"ok":true}'),
    )
    expect(accepted.providerReference).toBeNull()

    const [row] = await runInTransaction((tx) =>
      tx
        .select()
        .from(webhookEvents)
        .where(and(eq(webhookEvents.provider, IDENTITY_CALLBACK_PROVIDER), eq(webhookEvents.eventId, deliveryId)))
        .limit(1),
    )
    expect(row?.outcome).toBe('ignored')
  })
})

describe('claiming a delivery id', () => {
  let harness: Harness
  let runInTransaction: <T>(work: (tx: Tx) => Promise<T>) => Promise<T>

  beforeAll(async () => {
    harness = await startHarness()
    runInTransaction = (work) => withAuthPlane(harness.handle.db, work)
  })

  afterAll(async () => {
    await harness?.close()
  })

  it('lets exactly one of two simultaneous deliveries win', async () => {
    /* The claim is the insert, not a preceding read: a read-then-write check
     * would let both of these through. */
    const deliveryId = `race-${Date.now()}`
    const claim = () =>
      runInTransaction((tx) => claimIdentityDelivery(tx, { deliveryId, eventType: 'identity.established', outcome: 'processed' }))

    const results = await Promise.all([claim(), claim()])

    expect(results.filter(Boolean)).toHaveLength(1)
  })

  it('refuses a delivery id too long to de-duplicate rather than truncating it', async () => {
    /* A shortened id would de-duplicate against the wrong deliveries, which
     * is worse than refusing one we cannot record. */
    await expect(
      runInTransaction((tx) =>
        claimIdentityDelivery(tx, {
          deliveryId: 'x'.repeat(161),
          eventType: 'identity.established',
          outcome: 'processed',
        }),
      ),
    ).rejects.toThrow(/161|de-duplicated/)
  })

  it('refuses an empty delivery id', async () => {
    await expect(
      runInTransaction((tx) =>
        claimIdentityDelivery(tx, { deliveryId: '', eventType: 'identity.established', outcome: 'processed' }),
      ),
    ).rejects.toThrow()
  })
})
