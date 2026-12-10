/** Other ways to write the customer's signature on an estimate, beside the
 *  texted code (owner request 2026-12-05).
 *
 *  The SMS one-time code (`routes/estimate-otp.ts`) is untouched and always
 *  available; these are additions, and each writes exactly what that path
 *  writes — `customer_signed_at`, `customer_signature_channel`, the answered
 *  challenge where there is one — plus an `approve` audit row naming the
 *  channel. None of them touches `status`, `approved_by` or `approved_at`: the
 *  shop's approval stays on `POST /estimates/:id/approve`, with its
 *  permission, SAR ceiling and segregation-of-duties check exactly as they
 *  were. The repair gate (`stage-gates.ts`) reads `customer_signed_at` and so
 *  accepts every channel alike.
 *
 *  - **Passkey** (`/passkey-sign/options`, `/passkey-sign`) — the signed-in
 *    customer only. The WebAuthn challenge is bound to this customer, their
 *    own passkeys, and this estimate's id, version and total; the write
 *    re-checks version and total under a row lock, so an assertion made on one
 *    set of lines cannot sign an edited one. Single use: a replay is refused.
 *  - **PIN** (`/sign-with-pin`) — the signed-in customer only, with the total
 *    and version they were shown. A wrong PIN is 422 (the session is fine);
 *    five lock it for fifteen minutes, and the third lock needs the PIN set
 *    again with a code (`auth/customer-pin.ts`).
 *  - **On the customer's behalf** (`/sign-on-behalf`) — owner, manager or
 *    service advisor (`signonbehalf:c`), with a written note of at least ten
 *    characters saying why. The note, the signer and how the customer said
 *    yes are stored on the estimate (0179's CHECK requires them) and the note
 *    is the audit row's reason, and the audit row carries the version and
 *    total signed. A draft cannot be signed for (422), and the shop's
 *    approver and the on-behalf signer must be two different people, in
 *    either order (403 here, and on `/approve`). This is how the shop
 *    "passes" the customer approval — recorded and attributed, never a
 *    silent skip.
 *
 *  ### Not on the public approval link
 *
 *  The link (`routes/public-approval.ts`) stays OTP-only. It identifies an
 *  estimate, not a person: offering a PIN there would let whoever holds the
 *  link guess it, and a passkey there needs its own credential-to-customer
 *  binding and a change to the link's single-consume sign step. A customer
 *  with a passkey or PIN signs from the signed-in portal instead.
 *
 *  ### Refusals, the same for every path here
 *
 *  Foreign or unlinked estimate 404 (never 403, as estimate-otp.ts); rejected
 *  or expired (by status or by `valid_until`) 422; already signed 409 — unlike
 *  the OTP path, which restamps, an alternative never overwrites a signature
 *  that stands; a version or total that moved since the customer saw it 409.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { AuthenticationResponseJSON } from '@simplewebauthn/server'
import { estimatePasskeyOptionsBody, estimatePasskeySignBody, estimatePinSignBody, estimateSignOnBehalfBody, type CustomerSignatureChannel } from '@salis/contract'
import { checkEstimateFresh } from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import { estimateLines, estimates, users } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { settleFindingsForLines } from '../services/finding-review'
import { ProviderNotConfigured } from '../auth/providers'
import { PasskeyRefused } from '../auth/webauthn'
import { PinRefused } from '../auth/customer-pin'
import { events } from '../notify/events'
import { autoAdvanceJob } from './stage-gates'
import { loadEstimate, requireOwnEstimate, signsAsCustomer } from './estimate-otp'
import type { RouteDeps } from './collections'

type EstimateRecord = typeof estimates.$inferSelect

/** What a signature path asks the writer to record. */
interface SignatureInput {
  channel: Extract<CustomerSignatureChannel, 'passkey' | 'pin' | 'staff_on_behalf'>
  challengeId: string | null
  /** The version and total the customer's consent was given against; null
   *  where the path carries no such binding (on-behalf: staff read the
   *  estimate under the same lock they write it). */
  expect: { version?: number; totalHalalas: number } | null
  onBehalf: { userId: string; note: string; method: string | null } | null
  /** Extra audit facts for the `approve` row. */
  audit: Record<string, unknown>
  reason: string
}

/** Rejected or expired estimates cannot be signed; a signed one is not
 *  signed again by an alternative. */
function assertSignable(row: EstimateRecord): void {
  if (row.status === 'rejected' || row.status === 'expired') {
    throw ruleViolated(`This estimate is ${row.status} and can no longer be signed.`)
  }
  const stale = checkEstimateFresh({ validUntil: row.validUntil ? row.validUntil.toISOString() : null })
  if (stale) throw ruleViolated('This estimate has expired and can no longer be signed.')
  if (row.customerSignedAt) throw conflict('The customer has already signed this estimate.')
}

/** Only the customer themselves uses their passkey or PIN. Staff record a
 *  signature with `/sign-on-behalf` or the texted code. */
function requireCustomerSigner(principal: Principal): void {
  if (!signsAsCustomer(principal)) throw forbidden('Only the customer can sign with their own passkey or PIN.')
}

async function loadOwn(deps: RouteDeps, principal: Principal, ref: string): Promise<EstimateRecord> {
  return withTenant(deps.db, principal, async (tx) => {
    const row = await loadEstimate(tx, ref)
    if (signsAsCustomer(principal)) requireOwnEstimate(principal, row)
    assertSignable(row)
    return row
  })
}

/** Writes the signature under a row lock, re-checking everything the caller
 *  checked before the ceremony, then settles findings, audits and advances the
 *  job exactly as the OTP path does. */
async function writeSignature(
  tx: Tx,
  principal: Principal,
  ref: string,
  input: SignatureInput,
  request: FastifyRequest,
) {
  const row = await loadEstimate(tx, ref)
  if (signsAsCustomer(principal)) requireOwnEstimate(principal, row)
  const [locked] = await tx.select().from(estimates).where(eq(estimates.id, row.id)).limit(1).for('update')
  if (!locked) throw notFound('Estimate')
  assertSignable(locked)
  if (input.onBehalf) {
    /* A draft is still being written: the customer cannot have accepted a
     * price nobody has put to them yet. */
    if (locked.status === 'draft') {
      throw ruleViolated("This estimate is still a draft. Submit it before recording the customer's acceptance.")
    }
    /* Segregation of duties, mirrored on `/approve`: the shop's approver
     * cannot also be the one who says the customer agreed. */
    if (locked.approvedBy && locked.approvedBy === principal.userId) {
      throw forbidden('You approved this estimate, so someone else must sign for the customer.')
    }
  }
  /* The signer's name as it is now, from their account rather than the
   * token's claim, kept on the estimate so a read names who signed (0179). */
  let signerName: string | null = null
  if (input.onBehalf) {
    const [signer] = await tx
      .select({ name: users.name })
      .from(users)
      .where(and(eq(users.id, input.onBehalf.userId), eq(users.orgId, principal.orgId)))
      .limit(1)
    signerName = signer?.name ?? principal.name ?? null
    if (!signerName) throw notFound('User')
  }
  if (
    input.expect &&
    ((input.expect.version !== undefined && input.expect.version !== locked.version) ||
      input.expect.totalHalalas !== locked.totalHalalas)
  ) {
    throw conflict('This estimate changed since the customer saw it. Reload it and sign again.')
  }

  const [stamp] = await tx
    .update(estimates)
    .set({
      customerSignedAt: sql`now()`,
      customerSignatureChannel: input.channel,
      customerSignatureChallengeId: input.challengeId,
      customerSignedByUserId: input.onBehalf?.userId ?? null,
      customerSignedByName: signerName,
      customerSignatureNote: input.onBehalf?.note ?? null,
      customerSignatureMethod: input.onBehalf?.method ?? null,
      updatedBy: principal.userId,
    })
    .where(and(eq(estimates.id, locked.id), isNull(estimates.customerSignedAt)))
    .returning({ signedAt: estimates.customerSignedAt })
  if (!stamp?.signedAt) throw conflict('The customer has already signed this estimate.')

  const asCustomer = signsAsCustomer(principal)
  const liveLines = await tx
    .select({ id: estimateLines.id })
    .from(estimateLines)
    .where(and(eq(estimateLines.estimateId, locked.id), isNull(estimateLines.deletedAt)))
  await settleFindingsForLines(tx, {
    acceptedLineIds: liveLines.map((line) => line.id),
    declinedLineIds: [],
    source: asCustomer ? 'portal' : 'staff',
    actor: principal,
    decidedBy: principal.userId,
    request,
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'approve',
    entity: 'estimate',
    entityId: locked.id,
    reason: input.reason,
    after: {
      signature: input.channel,
      channel: input.channel,
      ...(input.challengeId ? { challengeId: input.challengeId } : {}),
      ...input.audit,
      /* What exactly was signed: the revision and the total, so the trail
       * holds the figure even after a later revision changes the row. */
      version: locked.version,
      totalHalalas: locked.totalHalalas,
      ...(asCustomer ? { via: 'customer_portal' } : {}),
    },
    ...metaOf(request),
  })
  if (locked.status === 'approved') {
    await autoAdvanceJob(tx, principal, locked.jobCardId, 'estimate', 'repair', 'estimate approved and signed', metaOf(request))
  }
  return {
    result: {
      signed: true as const,
      channel: input.channel,
      customerSignedAt: stamp.signedAt.toISOString(),
      challengeId: input.challengeId,
      estimateStatus: locked.status,
    },
    code: locked.code,
    branchId: locked.branchId,
  }
}

function errorReply(reply: FastifyReply, request: FastifyRequest, status: number, code: string, message: string) {
  return reply.code(status).send({ error: { code, message, requestId: request.id } })
}

/** The factor modules' refusals onto the shared envelope. */
function handleFactor(reply: FastifyReply, request: FastifyRequest, error: unknown) {
  if (error instanceof ProviderNotConfigured) {
    request.log.warn({ path: request.url }, error.message)
    return errorReply(reply, request, 503, 'external_dependency_unavailable', error.message)
  }
  if (error instanceof PasskeyRefused) return errorReply(reply, request, 400, 'bad_request', error.message)
  if (error instanceof PinRefused) return errorReply(reply, request, 403, 'forbidden', error.message)
  throw error
}

export function registerEstimateSigningRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const limit = { config: { rateLimit: { max: app.auth.config.LOGIN_RATE_LIMIT_PER_MINUTE, timeWindow: '1 minute' } } }

  /** Files "customer approved" for the advisor after the commit, as the OTP
   *  path does — a customer principal cannot file into the staff feed. */
  async function announce(principal: Principal, signed: { code: string; branchId: string | null }, request: FastifyRequest) {
    await deps.notifier?.emit(
      { orgId: principal.orgId, branchId: signed.branchId, actorUserId: principal.userId },
      events.estimateSigned(signed.code),
      metaOf(request),
    )
  }

  /* ------------------------------------------------------------- passkey */

  app.post('/estimates/:id/passkey-sign/options', limit, async (request, reply) => {
    const principal = principalOf(request)
    requireCustomerSigner(principal)
    const parsed = estimatePasskeyOptionsBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      throw badRequest('Expected { totalHalalas, version }.', String(parsed.error.issues[0]?.path[0] ?? 'version'))
    }
    const { id } = request.params as { id: string }
    const estimate = await loadOwn(deps, principal, id)
    /* Bind the challenge to what the customer was shown, never to the row as
     * it is now: an edit between their read and this call would otherwise be
     * signed unseen. Checked before a challenge exists, as `/sign-with-pin`. */
    if (parsed.data.totalHalalas !== estimate.totalHalalas || parsed.data.version !== estimate.version) {
      throw conflict('This estimate changed since the customer saw it. Reload it and sign again.')
    }
    try {
      return reply.code(200).send(
        await app.auth.webauthn.estimateSignOptions(principal, {
          estimateId: estimate.id,
          version: parsed.data.version,
          totalHalalas: parsed.data.totalHalalas,
        }),
      )
    } catch (error) {
      return handleFactor(reply, request, error)
    }
  })

  app.post('/estimates/:id/passkey-sign', limit, async (request, reply) => {
    const principal = principalOf(request)
    requireCustomerSigner(principal)
    const parsed = estimatePasskeySignBody.safeParse(request.body ?? {})
    if (!parsed.success) throw badRequest('Expected { challengeId, response }.', String(parsed.error.issues[0]?.path[0] ?? 'response'))
    const { id } = request.params as { id: string }
    const estimate = await loadOwn(deps, principal, id)

    let bound: Awaited<ReturnType<typeof app.auth.webauthn.verifyEstimateSignature>>
    try {
      /* Consumes the challenge whatever the outcome: one challenge, one try. */
      bound = await app.auth.webauthn.verifyEstimateSignature(principal, {
        challengeId: parsed.data.challengeId,
        response: parsed.data.response as unknown as AuthenticationResponseJSON,
        estimateId: estimate.id,
      })
    } catch (error) {
      return handleFactor(reply, request, error)
    }

    const written = await withTenant(deps.db, principal, (tx) =>
      writeSignature(
        tx,
        principal,
        estimate.id,
        {
          channel: 'passkey',
          challengeId: bound.challengeId,
          expect: { version: bound.version, totalHalalas: bound.totalHalalas },
          onBehalf: null,
          audit: { credentialId: bound.credentialId },
          reason: 'customer_passkey_signature',
        },
        request,
      ),
    )
    await announce(principal, written, request)
    return reply.code(200).send(written.result)
  })

  /* ----------------------------------------------------------------- PIN */

  app.post('/estimates/:id/sign-with-pin', limit, async (request, reply) => {
    const principal = principalOf(request)
    requireCustomerSigner(principal)
    const parsed = estimatePinSignBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      throw badRequest('Expected { pin, totalHalalas, version }.', String(parsed.error.issues[0]?.path[0] ?? 'pin'))
    }
    const { id } = request.params as { id: string }
    const estimate = await loadOwn(deps, principal, id)
    /* Before the PIN is tried, so a stale screen does not cost an attempt. */
    if (parsed.data.totalHalalas !== estimate.totalHalalas || parsed.data.version !== estimate.version) {
      throw conflict('This estimate changed since the customer saw it. Reload it and sign again.')
    }

    let verdict: Awaited<ReturnType<typeof app.auth.customerPin.checkForSigning>>
    try {
      verdict = await app.auth.customerPin.checkForSigning(principal, parsed.data.pin, metaOf(request))
    } catch (error) {
      return handleFactor(reply, request, error)
    }
    if (!verdict.ok) {
      if (verdict.reason === 'locked') {
        reply.header('retry-after', String(verdict.retryAfterSeconds))
        return reply.code(429).send({ signed: false, reason: 'locked', retryAfterSeconds: verdict.retryAfterSeconds })
      }
      /* `no_pin`, or `reset_required` after repeated locks: set a PIN first. */
      if (verdict.reason !== 'wrong_pin') return reply.code(409).send({ signed: false, reason: verdict.reason })
      /* 422, not 401: the session is fine — a 401 would send a client's
       * refresh logic off to re-authenticate, or sign the customer out. */
      return reply.code(422).send({ signed: false, reason: 'wrong_pin', attemptsLeft: verdict.attemptsLeft })
    }

    const written = await withTenant(deps.db, principal, (tx) =>
      writeSignature(
        tx,
        principal,
        estimate.id,
        {
          channel: 'pin',
          challengeId: null,
          expect: { version: parsed.data.version, totalHalalas: parsed.data.totalHalalas },
          onBehalf: null,
          audit: {},
          reason: 'customer_pin_signature',
        },
        request,
      ),
    )
    await announce(principal, written, request)
    return reply.code(200).send(written.result)
  })

  /* ---------------------------------------------- on the customer's behalf */

  app.post('/estimates/:id/sign-on-behalf', async (request, reply) => {
    const principal = principalOf(request)
    /* Literal, so the docs extractor reads the gate from it. */
    requirePermission(principal, 'signonbehalf', 'c')
    const parsed = estimateSignOnBehalfBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      throw badRequest(
        parsed.error.issues[0]?.message ?? 'Expected { note, method? }.',
        String(parsed.error.issues[0]?.path[0] ?? 'note'),
      )
    }
    const { id } = request.params as { id: string }
    const { note, method } = parsed.data

    const written = await withTenant(deps.db, principal, (tx) =>
      writeSignature(
        tx,
        principal,
        id,
        {
          channel: 'staff_on_behalf',
          challengeId: null,
          expect: null,
          onBehalf: { userId: principal.userId, note, method: method ?? null },
          audit: { signedBy: principal.userId, signerRole: principal.role, method: method ?? null },
          /* The note is the reason, verbatim: the audit trail says why the
           * shop signed, in the words of the person who did. */
          reason: note,
        },
        request,
      ),
    )
    await announce(principal, written, request)
    return reply.code(200).send(written.result)
  })
}
