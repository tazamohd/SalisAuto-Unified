/** Customer-approval OTP for an estimate — an e-signature over SMS (§40, F-029).
 *
 *  When a customer approves an estimate remotely, a one-time code sent to their
 *  phone is the signature. This rides the *same* OTP module the auth codes do
 *  (`auth/otp.ts`): the code is hashed at rest, throttled, attempt-capped, and —
 *  the point of §40 — never pretended. SMS is an external dependency. The
 *  default transport refuses with a 503 naming what is missing; it does not
 *  return a cheerful 202 for a message that was never sent.
 *
 *  ### Where the signature is kept (DF-007)
 *
 *  The verified challenge (`otp_challenges.verified_at`) and the `approve`
 *  audit row used to be the whole of it, which meant "has this customer signed
 *  their estimate?" could only be answered by trawling the audit log. The
 *  verification now also writes back to the estimate — `customer_signed_at`,
 *  the channel, and the challenge it was verified against — so the fact lives
 *  on the record it is a fact about.
 *
 *  It does **not** move `estimates.status` to `approved`, and that is the
 *  point. `approved` means the shop authorised the spend, which
 *  `POST /estimates/:id/approve` gates on the role's SAR ceiling and on
 *  segregation of duties. An OTP typed from a customer's phone must not route
 *  around either gate, so the customer's acceptance is recorded as its own
 *  fact beside the internal decision rather than as a substitute for it. The
 *  two together are the chain: the customer said yes, and then someone with the
 *  authority signed for the money.
 *
 *  ### Who may ask
 *
 *  Two callers, one ceremony. Staff (advisor, manager, owner) hold
 *  `estimates:e` and may trigger and verify a signature on any estimate their
 *  RLS scope reaches — the customer is at the counter or on the phone. A
 *  portal customer holds only `estimates:v`, and is *not* granted `:e`: they
 *  may request and verify the code for an estimate that is theirs and nothing
 *  else. That is safe to allow precisely because of the split above — the only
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
 *  channel, purpose, subject and phone together (`verifyBoundChallenge`).
 *  Before, verification matched the newest `sms` challenge for the phone, so
 *  a code sent for estimate A signed estimate B for the same customer, and
 *  approval and login codes were interchangeable. The `approval` row channel
 *  keeps them apart in both directions: `/auth/verify-otp` never searches it,
 *  and this route never accepts a login row. Delivery is still SMS, which is
 *  what `customer_signature_channel` records.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { customers, estimateLines, estimates } from '../db/schema'
import { settleFindingsForLines } from '../services/finding-review'
import { writeAudit } from '../audit/audit'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { autoAdvanceJob } from './stage-gates'
import { hasPermission, requirePermission } from '../security/permissions'
import { ulid as ulidSchema } from '@salis/contract'
import {
  assertCanDeliver,
  issueBoundChallengeOnAuthPlane,
  verifyBoundChallengeOnAuthPlane,
  ResendTooSoon,
  TransportUnavailable,
} from '../auth/otp'
import type { RouteDeps } from './collections'
import { events } from '../notify/events'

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

/** Last three digits only — enough for the customer to recognise their number,
 *  not enough to be the number. */
function maskPhone(phone: string): string {
  const digits = phone.replace(/\s+/g, '')
  return digits.length <= 3 ? '***' : `${'*'.repeat(Math.max(0, digits.length - 3))}${digits.slice(-3)}`
}

export async function loadEstimate(tx: Tx, ref: string) {
  const [row] = await tx
    .select()
    .from(estimates)
    .where(and(isNull(estimates.deletedAt), sql`(${estimates.id} = ${ref} or ${estimates.code} = ${ref})`))
    .limit(1)
  if (!row) throw notFound('Estimate')
  return row
}

/** The customer's phone for this estimate, resolved under RLS. The OTP goes to
 *  the customer on record, never a number the caller types, so the endpoint
 *  cannot be turned into an SMS cannon. */
async function customerPhone(tx: Tx, customerId: string | null): Promise<string | null> {
  if (!customerId) return null
  const [row] = await tx
    .select({ phone: customers.phone })
    .from(customers)
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  return row?.phone ?? null
}

/** A portal customer signing their own estimate: data scope `self` plus
 *  `estimates:v`, which is exactly what the contract gives the customer role.
 *  No `estimates:e` is granted for it — the only write this path makes is the
 *  signature columns, and `r_self` plus `requireOwnEstimate` keep that to the
 *  customer's own row. Keyed on the scope rather than the role name, so the
 *  rule follows ROLE_META instead of a string compare that could drift. */
export function signsAsCustomer(principal: Principal): boolean {
  return principal.scope === 'self' && hasPermission(principal, 'estimates', 'v')
}

/** Defence in depth over `r_self`: the estimate must name this principal as
 *  its customer, and a principal with no customer link owns nothing (fail
 *  closed). 404, not 403, so a customer cannot probe which estimate ids exist
 *  — the same answer customer-self-scope.test.ts pins for every other read.
 *  Runs before the phone lookup and the challenge, so a refusal never writes a
 *  challenge or sends an SMS. */
export function requireOwnEstimate(principal: Principal, estimate: { customerId: string | null }): void {
  if (!principal.customerId || estimate.customerId !== principal.customerId) throw notFound('Estimate')
}

export function registerEstimateOtpRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* Staff trigger a customer signature as an estimate action, so they need
   * `estimates:e` (advisor, manager, owner). A self-scoped customer may request
   * and verify only on their own estimate, without `:e`. Neither path touches
   * `status`, `approvedBy` or `approvedAt`.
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
      const { estimateId, phone } = await withTenant(deps.db, principal, async (tx) => {
        const estimate = await loadEstimate(tx, id)
        if (asCustomer) requireOwnEstimate(principal, estimate)
        const phone = await customerPhone(tx, estimate.customerId)
        if (!phone) {
          throw badRequest('This estimate has no customer phone on record to send a code to.', 'customerId')
        }
        return { estimateId: estimate.id, phone }
      })
      /* Bound to this estimate on its own row channel (DEF-004); still
       * delivered as an SMS below. */
      /* Refuse before the row exists: a committed challenge starts the resend
       * cooldown, so an unconfigured transport must not leave one behind. */
      assertCanDeliver(app.auth.transport, 'sms')
      const challenge = await issueBoundChallengeOnAuthPlane(
        deps.db,
        { destination: phone, binding: { purpose: 'estimate_approval', subjectId: estimateId } },
        app.auth.config,
      )
      /* Deliver via the auth module's transport — unconfigured by default, and
       * it throws rather than returning quietly. The code is never in the
       * response or the audit row. */
      await app.auth.transport.send({ channel: 'sms', destination: phone, code: challenge.code, purpose: 'approval' })

      await withTenant(deps.db, principal, (tx) =>
        writeAudit(tx, {
          actor: principal,
          action: 'command',
          entity: 'estimate',
          entityId: estimateId,
          /* `via` only on the customer path, so staff rows stay exactly as
           * they were and a self-served signature is distinguishable. */
          after: {
            command: 'request_approval_otp',
            channel: 'sms',
            purpose: 'estimate_approval',
            destination: maskPhone(phone),
            ...(asCustomer ? { via: 'customer_portal' } : {}),
          },
          ...metaOf(request),
        }),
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
    /* Set once the signature is written; read only after the commit. */
    let signed = null as { code: string; branchId: string | null } | null

    /* Load and check under the caller's own scope, verify the bound challenge
     * on the auth plane (its own committed transaction — a code that verified
     * once stays consumed even if the signature write below refuses, so a
     * watched code cannot be replayed after a failed write), then write the
     * signature back under the tenant scope. */
    const { estimate, phone } = await withTenant(deps.db, principal, async (tx) => {
      const row = await loadEstimate(tx, id)
      if (asCustomer) requireOwnEstimate(principal, row)
      const tel = await customerPhone(tx, row.customerId)
      if (!tel) throw badRequest('This estimate has no customer phone on record.', 'customerId')
      return { estimate: row, phone: tel }
    })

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
    if (verdict.kind !== 'verified') {
      /* Honest failure states — the same taxonomy the auth OTP uses. */
      reply.code(verdict.kind === 'wrong_code' ? 401 : 410)
      return {
        verified: false,
        reason: verdict.kind,
        ...(verdict.kind === 'wrong_code' ? { attemptsLeft: verdict.attemptsLeft } : {}),
      }
    }

    const outcome = await withTenant(deps.db, principal, async (tx) => {
      /* The e-signature, written back to the estimate itself (DF-007). Only
       * the signature fields move; `status`, `approvedBy` and `approvedAt` are
       * untouched, because the internal ceiling/SOD approval remains the
       * separate `/approve` route — this is the customer saying yes, not the
       * shop authorising the spend.
       *
       * A second verification restamps the signature rather than conflicting:
       * the customer signing again is not an error, and the latest acceptance
       * is the one that stands. Every one of them is on the audit trail. */
      const [stamp] = await tx
        .update(estimates)
        .set({
          customerSignedAt: sql`now()`,
          customerSignatureChannel: 'sms',
          customerSignatureChallengeId: verdict.challengeId,
          /* A restamp by the customer's own code replaces a signature staff
           * recorded on their behalf, so the who/why of that one goes too
           * (0173's CHECK pairs them with `staff_on_behalf` only). */
          customerSignedByUserId: null,
          customerSignatureNote: null,
          customerSignatureMethod: null,
          customerSignedByName: null,
          updatedBy: principal.userId,
        })
        .where(eq(estimates.id, estimate.id))
        .returning({ signedAt: estimates.customerSignedAt })
      if (!stamp) throw notFound('Estimate')
      signed = { code: estimate.code, branchId: estimate.branchId }

      /* GL-06: the signature accepts every live line, so every finding an
       * advisor released onto them is approved — by the customer in the
       * portal, or recorded by staff on the shop's device. */
      const liveLines = await tx
        .select({ id: estimateLines.id })
        .from(estimateLines)
        .where(and(eq(estimateLines.estimateId, estimate.id), isNull(estimateLines.deletedAt)))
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
        entityId: estimate.id,
        reason: 'customer_otp_signature',
        after: {
          signature: 'otp',
          channel: 'sms',
          challengeId: verdict.challengeId,
          destination: maskPhone(phone),
          ...(asCustomer ? { via: 'customer_portal' } : {}),
        },
        ...metaOf(request),
      })
      /* Workshop flow: the customer's signature on an estimate the shop has
       * already approved is the last thing repair waits on. */
      if (estimate.status === 'approved') {
        await autoAdvanceJob(tx, principal, estimate.jobCardId, 'estimate', 'repair', 'estimate approved and signed', metaOf(request))
      }
      return {
        verified: true,
        challengeId: verdict.challengeId,
        /* The signature as persisted, so the caller does not have to re-read
         * the estimate to know it landed. */
        customerSignedAt: stamp.signedAt?.toISOString() ?? null,
        /* Named so a client cannot mistake the signature for the internal
         * approval: the estimate is still whatever it was. */
        estimateStatus: estimate.status,
      }
    })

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
