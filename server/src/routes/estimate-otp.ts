/** Customer-approval OTP for an estimate — sign, then code, then approve
 *  (§40, F-029, DF-007).
 *
 *  When a customer approves an estimate while signed in — at the counter, or
 *  in the portal — three things happen on `CustomerApproval`, and the
 *  estimate is signed only once all three are done:
 *
 *    1. the customer captures a signature: drawn on the pad, or typed with a
 *       consent tick — the two surfaces the approval-link page takes;
 *    2. the customer confirms a one-time code sent to their phone;
 *    3. the customer presses Approve, which sends the signature and the
 *       verified code together (`POST /estimates/:id/customer-sign`).
 *
 *  The code rides the *same* OTP module the auth codes do (`auth/otp.ts`): it
 *  is hashed at rest, throttled, attempt-capped, and — the point of §40 —
 *  never pretended. SMS is an external dependency. The default transport
 *  refuses with a 503 naming what is missing; it does not return a cheerful
 *  202 for a message that was never sent.
 *
 *  A code on its own signs nothing. `verify-approval-otp` used to *be* the
 *  signature: it stamped `customer_signed_at` the moment the code matched, so
 *  an estimate became "signed by the customer" with no signature anywhere and
 *  no decision by the customer beyond reading six digits aloud. Verification
 *  now only verifies. The signature columns, the evidence row and the
 *  acceptance of the lines are written by `customer-sign`, which refuses a
 *  challenge that was never verified for this estimate, that has passed its
 *  expiry, or that has already signed it. It also refuses an estimate that has
 *  been rejected, has lapsed, or is no longer the version and total the
 *  customer was shown.
 *
 *  ### Where the signature is kept (DF-007)
 *
 *  The verified challenge (`otp_challenges.verified_at`) and the `approve`
 *  audit row used to be the whole of it, which meant "has this customer signed
 *  their estimate?" could only be answered by trawling the audit log. The
 *  sign now also writes back to the estimate — `customer_signed_at`, the
 *  channel, and the challenge it was verified against — so the fact lives on
 *  the record it is a fact about, and leaves the artifact itself in
 *  `approval_evidence`: the drawn path or the typed name, with the IP and the
 *  user-agent, on an append-only row.
 *
 *  It does **not** move `estimates.status` to `approved`, and that is the
 *  point. `approved` means the shop authorised the spend, which
 *  `POST /estimates/:id/approve` gates on the role's SAR ceiling and on
 *  segregation of duties. A code typed from a customer's phone must not route
 *  around either gate, so the customer's acceptance is recorded as its own
 *  fact beside the internal decision rather than as a substitute for it. The
 *  two together are the chain: the customer said yes, and then someone with
 *  the authority signed for the money.
 *
 *  ### Who may ask
 *
 *  Two callers, one ceremony. Staff (advisor, manager, owner) hold
 *  `estimates:e` and may trigger, verify and sign on any estimate their RLS
 *  scope reaches — the customer is at the counter or on the phone. A portal
 *  customer holds only `estimates:v`, and is *not* granted `:e`: they may
 *  request, verify and sign for an estimate that is theirs and nothing else.
 *  That is safe to allow precisely because of the split above — the only
 *  columns this path writes are the signature ones, so a customer signing is
 *  the customer saying yes, never the shop authorising the spend. `r_self`
 *  (0014) already confines a self-scoped principal to `customer_id =
 *  app_customer()` on both `estimates` and `customers`; the route checks the
 *  link again on top, and answers a foreign or unlinked estimate with 404 —
 *  never 403, which would confirm the id exists.
 *
 *  ### What a code proves (DEF-004)
 *
 *  A code signs one estimate and nothing else. The request issues an
 *  `approval` challenge bound to (`estimate_approval`, this estimate's id) and
 *  returns its `challengeId`; verification requires that id back and checks
 *  channel, purpose, subject and phone together (`verifyBoundChallenge`), and
 *  so does the proof the sign reads back (`isBoundChallengeVerified`).
 *  Before, verification matched the newest `sms` challenge for the phone, so
 *  a code sent for estimate A signed estimate B for the same customer, and
 *  approval and login codes were interchangeable. The `approval` row channel
 *  keeps them apart in both directions: `/auth/verify-otp` never searches it,
 *  and this route never accepts a login row. Delivery is still SMS, which is
 *  what `customer_signature_channel` records.

 *
 *  The rules live in `modules/estimate-otp/estimate-otp.service.ts` and the
 *  queries in its repository; this file keeps the HTTP, the grant, and the
 *  auth-plane challenge steps in their order.
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { settleFindingsForLines } from '../services/finding-review'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { autoAdvanceJob } from '../modules/stage-gates/stage-gates.service'
import { hasPermission, requirePermission } from '../security/permissions'
import { estimateCustomerSign, ulid as ulidSchema } from '@salis/contract'
import {
  assertCanDeliver,
  issueBoundChallengeOnAuthPlane,
  verifyBoundChallengeOnAuthPlane,
  reportCodeUsed,
  verifiedBoundChallengeOnAuthPlane,
  ResendTooSoon,
  TransportUnavailable,
} from '../auth/otp'
import type { RouteDeps } from './collections'
import { events } from '../notifications/events'
import * as estimateOtp from '../modules/estimate-otp/estimate-otp.service'
import { maskPhone, type SettleFindings } from '../modules/estimate-otp/estimate-otp.service'

/** The challenge id from the request's 202 is required: it is what binds the
 *  code to this estimate. A bare `{ code }` (the pre-DEF-004 body) is a 400,
 *  not a fallback to "newest challenge for the phone". */
const verifyBody = z.object({ challengeId: ulidSchema, code: z.string().min(4).max(12) })

/** 503 with the SMS dependency named, matching the auth and OBD envelopes. */
function unavailable(reply: FastifyReply, request: FastifyRequest, error: TransportUnavailable) {
  request.log.warn({ path: request.url }, error.message)
  return reply.code(503).send({
    error: {
      code: 'external_dependency_unavailable',
      message: `${error.message} ${error.detail}`,
      requestId: request.id,
    },
  })
}

function tooSoon(reply: FastifyReply, request: FastifyRequest, error: ResendTooSoon) {
  reply.header('retry-after', String(error.retryAfterSeconds))
  return reply.code(429).send({
    error: { code: 'rate_limited', message: error.message, requestId: request.id },
  })
}

/** A portal customer signing their own estimate: data scope `self` plus
 *  `estimates:v`, which is exactly what the contract gives the customer role.
 *  No `estimates:e` is granted for it — the only writes this path makes are
 *  the signature columns and the evidence row, and `r_self` plus the
 *  service's ownership check keep those to the customer's own estimate. Keyed on the scope rather than the role
 *  name, so the rule follows ROLE_META instead of a string compare that could
 *  drift. */
export function signsAsCustomer(principal: Principal): boolean {
  return principal.scope === 'self' && hasPermission(principal, 'estimates', 'v')
}

/** GL-06: the signature settles the released findings on every live line,
 *  stamped by who recorded it, with this request on their audit. */
export function settleFindingsFor(principal: Principal, request: FastifyRequest, asCustomer: boolean): SettleFindings {
  return (tx, acceptedLineIds) =>
    settleFindingsForLines(tx, {
      acceptedLineIds,
      declinedLineIds: [],
      source: asCustomer ? 'portal' : 'staff',
      actor: principal,
      decidedBy: principal.userId,
      request,
    })
}

export function registerEstimateOtpRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* Staff trigger a customer signature as an estimate action, so they need
   * `estimates:e` (advisor, manager, owner). A self-scoped customer may
   * request, verify and sign only on their own estimate, without `:e`. No
   * path touches `status`, `approvedBy` or `approvedAt`.
   *
   * The `requirePermission(…, 'estimates', 'e')` call stays literal inside each
   * handler: the docs extractor reads the gate from it, and moving it into a
   * helper would publish the route as unguarded. */
  app.post('/estimates/:id/request-approval-otp', async (request, reply) => {
    const principal = principalOf(request)
    const asCustomer = signsAsCustomer(principal)
    if (!asCustomer) requirePermission(principal, 'estimates', 'e')
    const { id } = request.params as { id: string }

    try {
      /* Checks first, under the caller's own scope, so a refusal comes before
       * any code is issued. The challenge itself is auth-plane material
       * (`otp_challenges` is platform-confined, 0166), so it is issued and
       * committed on its own, then delivered, then audited — the order
       * `registerCustomer` already uses, where a delivered code always leaves
       * its cooldown behind even if a later write refuses. */
      const { estimateId, phone, approval } = await withTenant(deps.db, principal, (tx) =>
        estimateOtp.requestTarget(tx, principal, id, asCustomer),
      )
      /* Bound to this estimate on its own row channel (DEF-004); still
       * delivered as an SMS below. */
      /* Refuse before the row exists: a committed challenge starts the resend
       * cooldown, so a refusal known in advance must not leave one behind. */
      assertCanDeliver(app.auth.transport, 'sms', phone)
      const challenge = await issueBoundChallengeOnAuthPlane(
        deps.db,
        { destination: phone, binding: { purpose: 'estimate_approval', subjectId: estimateId } },
        app.auth.config,
      )
      /* Deliver via the auth module's transport — unconfigured by default, and
       * it throws rather than returning quietly. The code is never in the
       * response or the audit row. */
      await app.auth.transport.send({ channel: 'sms', destination: phone, code: challenge.code, purpose: 'approval', approval })

      await withTenant(deps.db, principal, (tx) =>
        estimateOtp.recordCodeRequested(tx, principal, estimateId, phone, asCustomer, metaOf(request)),
      )
      reply.code(202)
      return { challengeId: challenge.id, expiresAt: challenge.expiresAt.toISOString(), destination: maskPhone(phone) }
    } catch (error) {
      if (error instanceof TransportUnavailable) return unavailable(reply, request, error)
      if (error instanceof ResendTooSoon) return tooSoon(reply, request, error)
      throw error
    }
  })

  app.post('/estimates/:id/verify-approval-otp', async (request, reply) => {
    const principal = principalOf(request)
    const asCustomer = signsAsCustomer(principal)
    if (!asCustomer) requirePermission(principal, 'estimates', 'e')
    const parsed = verifyBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      throw badRequest('Expected { challengeId, code }.', String(parsed.error.issues[0]?.path[0] ?? 'code'))
    }
    const { id } = request.params as { id: string }

    /* Load and check under the caller's own scope, then verify the bound
     * challenge on the auth plane (its own committed transaction, so a code
     * that verified once stays consumed whatever happens next). */
    const { estimate, phone } = await withTenant(deps.db, principal, (tx) =>
      estimateOtp.verifyTarget(tx, principal, id, asCustomer),
    )

    const verdict = await verifyBoundChallengeOnAuthPlane(
      deps.db,
      {
        challengeId: parsed.data.challengeId,
        code: parsed.data.code,
        destination: phone,
        purpose: 'estimate_approval',
        subjectId: estimate.id,
      },
      app.auth.config,
    )
    reportCodeUsed(app.auth.transport, verdict)
    if (verdict.kind !== 'verified') {
      /* Honest failure states — the same taxonomy the auth OTP uses. */
      reply.code(verdict.kind === 'wrong_code' ? 401 : 410)
      return {
        verified: false,
        reason: verdict.kind,
        ...(verdict.kind === 'wrong_code' ? { attemptsLeft: verdict.attemptsLeft } : {}),
      }
    }

    /* Verified — and that is all this route does. The challenge row now
     * carries `verified_at`, which `customer-sign` reads back as its proof.
     * Nothing is written to the estimate here: a code on its own signs
     * nothing. */
    return { verified: true as const, challengeId: verdict.challengeId }
  })

  /* Step 3: the signature and the proof of the code, in one request. The body
   * is the contract's (`estimateCustomerSign`), so a sign without a signature
   * artefact is refused before any row is read. */
  app.post('/estimates/:id/customer-sign', async (request) => {
    const principal = principalOf(request)
    const asCustomer = signsAsCustomer(principal)
    if (!asCustomer) requirePermission(principal, 'estimates', 'e')
    const parsed = estimateCustomerSign.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid body.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    /* The estimate and its phone under the caller's own scope, then the proof
     * on the auth plane — before anything is written, so a sign that skipped
     * or outlived the code step leaves no evidence row and no audit line. */
    const { estimate, phone } = await withTenant(deps.db, principal, (tx) =>
      estimateOtp.verifyTarget(tx, principal, id, asCustomer),
    )

    const proved = await verifiedBoundChallengeOnAuthPlane(deps.db, {
      challengeId: parsed.data.challengeId,
      destination: phone,
      purpose: 'estimate_approval',
      subjectId: estimate.id,
    })
    if (!proved) {
      throw badRequest(
        'The one-time code has not been confirmed for this estimate, or no longer counts. Confirm a fresh code, then approve.',
        'challengeId',
      )
    }

    const { challengeId, version, totalHalalas, signatureShape, signatureSvgPath, fullName } = parsed.data
    /* `signed` is set once the signature is written; read only after the commit. */
    const { outcome, signed } = await withTenant(deps.db, principal, (tx) =>
      estimateOtp.recordSignature(
        tx,
        principal,
        {
          estimate,
          phone,
          challengeId,
          shown: { version, totalHalalas },
          asCustomer,
          artefact: { signatureShape, signatureSvgPath, fullName },
          origin: { ip: request.ip, userAgent: request.headers['user-agent'] ?? null },
        },
        settleFindingsFor(principal, request, asCustomer),
        autoAdvanceJob,
        metaOf(request),
      ),
    )

    /* The customer said yes: the advisor can start the work. Filed by the
     * system after the commit — a customer principal cannot read, and so
     * cannot file into, the staff notifications feed. */
    if (signed) {
      const { code, branchId } = signed
      await deps.notifier?.emit(
        { orgId: principal.orgId, branchId, actorUserId: principal.userId },
        events.estimateSigned(code),
        metaOf(request),
      )
    }
    return outcome
  })
}
