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
 *  were. The repair gate (`modules/stage-gates/`) reads `customer_signed_at` and so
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
 *    yes are stored on the estimate (0187's CHECK requires them) and the note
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
 *
 *  The rules live in `modules/estimate-signing/estimate-signing.service.ts` and
 *  the queries in its repository; this file keeps the HTTP, the grants and the
 *  passkey and PIN ceremonies.
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { AuthenticationResponseJSON } from '@simplewebauthn/server'
import { estimatePasskeyOptionsBody, estimatePasskeySignBody, estimatePinSignBody, estimateSignOnBehalfBody } from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { ProviderNotConfigured } from '../auth/providers'
import { PasskeyRefused } from '../auth/webauthn'
import { PinRefused } from '../auth/customer-pin'
import { events } from '../notifications/events'
import { autoAdvanceJob } from '../modules/stage-gates/stage-gates.service'
import * as signing from '../modules/estimate-signing/estimate-signing.service'
import { settleFindingsFor, signsAsCustomer } from './estimate-otp'
import type { RouteDeps } from './collections'

/** Only the customer themselves uses their passkey or PIN. Staff record a
 *  signature with `/sign-on-behalf` or the texted code. */
function requireCustomerSigner(principal: Principal): void {
  if (!signsAsCustomer(principal)) throw forbidden({
    en: 'Only the customer can sign with their own passkey or PIN.',
    ar: 'لا يوقّع بمفتاح المرور أو الرمز السري إلا العميل نفسه.',
  })
}

async function loadOwn(deps: RouteDeps, principal: Principal, ref: string) {
  return withTenant(deps.db, principal, (tx) => signing.signableEstimate(tx, principal, ref, signsAsCustomer(principal)))
}

/** Writes the signature in one tenant transaction. */
async function sign(
  deps: RouteDeps,
  principal: Principal,
  ref: string,
  input: signing.SignatureInput,
  request: FastifyRequest,
) {
  const asCustomer = signsAsCustomer(principal)
  return withTenant(deps.db, principal, (tx) =>
    signing.writeSignature(
      tx,
      principal,
      { ref, asCustomer },
      input,
      settleFindingsFor(principal, request, asCustomer),
      autoAdvanceJob,
      metaOf(request),
    ),
  )
}

function errorReply(
  reply: FastifyReply,
  request: FastifyRequest,
  status: number,
  code: string,
  message: string,
  messages?: { en: string; ar: string },
) {
  return reply
    .code(status)
    .send({ error: { code, message, ...(messages ? { messages } : {}), requestId: request.id } })
}

/** The factor modules' refusals onto the shared envelope. */
function handleFactor(reply: FastifyReply, request: FastifyRequest, error: unknown) {
  if (error instanceof ProviderNotConfigured) {
    request.log.warn({ path: request.url }, error.message)
    return errorReply(reply, request, 503, 'external_dependency_unavailable', error.message)
  }
  if (error instanceof PasskeyRefused) return errorReply(reply, request, 400, 'bad_request', error.message)
  if (error instanceof PinRefused) return errorReply(reply, request, 403, 'forbidden', error.message, error.messages)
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
    signing.assertAsShown(parsed.data, estimate)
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

    const written = await sign(
      deps,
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
    signing.assertAsShown(parsed.data, estimate)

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

    const written = await sign(
      deps,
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

    const written = await sign(
      deps,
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
    )
    await announce(principal, written, request)
    return reply.code(200).send(written.result)
  })
}
