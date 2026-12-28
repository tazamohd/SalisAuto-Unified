/** Customer-approval public routes (Sprint 03).
 *
 *  Every endpoint here is unauthenticated: the customer reaches the approval
 *  page by clicking a link in an SMS or email, with no session token, no JWT.
 *  The token in the URL is the entire authentication surface — its SHA-256
 *  hash lives in `approval_links.token_hash`, and every endpoint below
 *  validates it against the row before doing anything else.
 *
 *  The endpoints, all keyed by `:token`:
 *
 *  - `GET  /public/estimates/:token`             — load the estimate, lines,
 *      customer, vehicle, advisor and the link's expiry, for the page to render.
 *  - `GET  /public/estimates/:token/photos/:photoId` — one inspection photo
 *      behind a line, while the link is open.
 *  - `POST /public/estimates/:token/request-otp` — send a one-time code to the
 *      customer's phone on file.
 *  - `POST /public/estimates/:token/verify-otp` — verify `{ challengeId, code }`,
 *      returning the challenge id the `/sign` call must echo.
 *  - `POST /public/estimates/:token/sign`        — consume the link: write the
 *      evidence row, record the customer's answer on the estimate, and
 *      audit-trail it all in one transaction.
 *
 *  ### What a customer `approve` is — and is not
 *
 *  It is the customer's acceptance, recorded in the estimate's signature
 *  columns (`customer_signed_at`, `customer_signature_channel`,
 *  `customer_signature_challenge_id`) exactly as the signed-in OTP path in
 *  `routes/estimate-otp.ts` records it (DF-007). It is **not** the shop's
 *  approval: `status` stays where it was, so `POST /estimates/:id/approve`
 *  still runs the permission, the SAR ceiling and segregation of duties, and
 *  invoicing still waits for that. A token in an SMS is not spend authority.
 *
 *  When the customer deselects lines, the accepted scope is what proceeds: the
 *  declined lines are recorded in `declined_jobs` (the same per-line decline
 *  record staff use, so the follow-up workflow picks them up), retired from the
 *  estimate, and the totals recomputed from what is left — so the staff
 *  approval is judged against, and the invoice bills, only what the customer
 *  said yes to.
 *
 *  ### What a code proves (DEF-004)
 *
 *  The OTP is an `approval` row bound to (`estimate_approval`, this estimate),
 *  verified by challenge id + binding (`verifyBoundChallenge`). A login or
 *  registration code cannot sign an estimate here, and a code issued here can
 *  never log anyone in.
 *
 *  Cross-tenant lookups are not a violation here: the lookup is by SHA-256 of
 *  the customer's token, about 130 bits of entropy. The RLS policy on
 *  `approval_links` (0014) opens the table to `app_scope() = 'external'`
 *  precisely for this read. Everything past the lookup runs under the
 *  link's own tenant context, so a verified link cannot read or write any
 *  other tenant's data.
 *
 *  The rules live in `modules/public-approval/public-approval.service.ts`
 *  and the queries in its repository; this file is HTTP only.
 */
import type { FastifyInstance, FastifyReply } from 'fastify'
import { z } from 'zod'
import { withTenant } from '../db/tenant'
import { settleFindingsForLines } from '../services/finding-review'
import { badRequest } from '../http/errors'
import { metaOf } from '../http/context'
import {
  assertCanDeliver,
  ResendTooSoon,
  TransportUnavailable,
  issueBoundChallengeOnAuthPlane,
  verifyBoundChallengeOnAuthPlane,
  reportCodeUsed,
} from '../auth/otp'
import { publicPrincipal } from '../services/approval-link-service'
import { approvalLinkOtpRequest, approvalLinkQuote, approvalLinkSign, ulid as ulidSchema } from '@salis/contract'
import type { Database } from '../db/client'
import type { MediaStore } from '../storage/media'
import * as publicApproval from '../modules/public-approval/public-approval.service'
import { lastThree } from '../modules/public-approval/public-approval.service'

export interface PublicApprovalRouteDeps {
  db: Database
  mediaStore: MediaStore
}

const tokenParam = z.object({ token: z.string().min(16).max(256) })
const photoParams = tokenParam.extend({ photoId: ulidSchema })

/** The challenge id from `/request-otp` is required: it is what binds the code
 *  to this estimate (DEF-004). A bare `{ code }` is a 400, never a fallback to
 *  "newest challenge for this phone". */
const verifyOtpBody = z.object({ challengeId: ulidSchema, code: z.string().min(4).max(12) })

function unavailable(reply: FastifyReply, error: TransportUnavailable) {
  return reply.code(503).send({
    error: {
      code: 'external_dependency_unavailable',
      message: `${error.message} ${error.detail}`,
      requestId: reply.request.id,
    },
  })
}

function tooSoon(reply: FastifyReply, error: ResendTooSoon) {
  reply.header('retry-after', String(error.retryAfterSeconds))
  return reply.code(429).send({
    error: { code: 'rate_limited', message: error.message, requestId: reply.request.id },
  })
}

/** Renders a `LinkExpired` / `LinkUsed` / `LinkVersionStale` outcome as the
 *  matching HTTP status. The error codes match the taxonomy in
 *  `packages/contract/src/envelope.ts` — `link_expired` and `link_used` are
 *  both 410 Gone. */
type Refused = Exclude<publicApproval.LinkOutcome, { kind: 'ok' }>['kind']

const LINK_REFUSALS: Record<Refused, { status: number; code: string; messages: { en: string; ar: string } }> = {
  not_found: {
    status: 404,
    code: 'not_found',
    messages: { en: 'No such approval link.', ar: 'رابط الموافقة هذا غير موجود.' },
  },
  used: {
    status: 410,
    code: 'link_used',
    messages: {
      en: 'This approval link has already been used. Ask the workshop for a new link to change your answer.',
      ar: 'سبق استخدام رابط الموافقة هذا. اطلب من الورشة رابطًا جديدًا إذا أردت تغيير ردّك.',
    },
  },
  expired: {
    status: 410,
    code: 'link_expired',
    messages: {
      en: 'This approval link has expired. Ask the workshop for a new one.',
      ar: 'انتهت صلاحية رابط الموافقة هذا. اطلب من الورشة رابطًا جديدًا.',
    },
  },
  stale: {
    status: 410,
    code: 'link_expired',
    messages: {
      en: 'The estimate changed after this link was sent. Ask the workshop for a new link.',
      ar: 'تغيّر عرض السعر بعد إرسال هذا الرابط. اطلب من الورشة رابطًا جديدًا.',
    },
  },
}

function sendLinkError(reply: FastifyReply, requestId: string, outcome: Refused) {
  const { status, code, messages } = LINK_REFUSALS[outcome]
  return reply.code(status).send({ error: { code, message: messages.en, messages, requestId } })
}

export function registerPublicApprovalRoutes(app: FastifyInstance, deps: PublicApprovalRouteDeps): void {
  /* ------------------------------------------------------------ /quote */

  /** `POST /public/estimates/:token/quote` — the totals of the lines the
   *  customer has ticked so far (workshop flow, phase 3). Read-only: nothing is
   *  written and the link is not consumed. The sum is `computeInvoiceTotals`
   *  over the kept lines with the estimate's own discount, which is exactly
   *  what `/sign` writes back when the customer approves that selection, so
   *  the figure the page shows is the figure the shop will hold. */
  app.post('/public/estimates/:token/quote', async (request, reply) => {
    const parsed = tokenParam.safeParse(request.params)
    if (!parsed.success) throw badRequest('Expected a token in the URL.')
    const body = approvalLinkQuote.safeParse(request.body ?? {})
    if (!body.success) {
      const issue = body.error.issues[0]
      throw badRequest(issue?.message ?? 'Select at least one line.', 'acceptedLineIds')
    }

    const found = await publicApproval.openLink(deps.db, parsed.data.token)
    if (found.kind !== 'ok') return sendLinkError(reply, request.id, found.kind)

    return withTenant(deps.db, publicPrincipal(found.orgId, found.link.branchId), (tx) =>
      publicApproval.quote(tx, found.link.estimateId, body.data.acceptedLineIds),
    )
  })

  /* ---------------------------------------------------------- GET estimate */

  app.get('/public/estimates/:token', async (request, reply) => {
    const parsed = tokenParam.safeParse(request.params)
    if (!parsed.success) {
      throw badRequest('Expected a token in the URL.')
    }

    const found = await publicApproval.openLink(deps.db, parsed.data.token)
    if (found.kind !== 'ok') return sendLinkError(reply, request.id, found.kind)

    /* From here on, every read is under the link's own tenant context. */
    const principal = publicPrincipal(found.orgId, found.link.branchId)
    return withTenant(deps.db, principal, (tx) => publicApproval.approvalPage(tx, principal, found.link))
  })

  /* ------------------------------------------------- inspection photo */

  /** The bytes come through here rather than by a signed storage URL, so an
   *  expired or used link stops them at once; `no-store` keeps no copy that
   *  would outlive it. */
  app.get('/public/estimates/:token/photos/:photoId', async (request, reply) => {
    const parsed = photoParams.safeParse(request.params)
    if (!parsed.success) throw badRequest('Expected a token and a photo id in the URL.')

    const found = await publicApproval.openLink(deps.db, parsed.data.token)
    if (found.kind !== 'ok') return sendLinkError(reply, request.id, found.kind)

    const file = await withTenant(deps.db, publicPrincipal(found.orgId, found.link.branchId), (tx) =>
      publicApproval.photoFile(tx, found.link, parsed.data.photoId),
    )
    const stream = await deps.mediaStore.read(file.storageKey, found.orgId)
    reply.header('content-type', file.mimeType)
    reply.header('content-disposition', 'inline')
    reply.header('cache-control', 'no-store')
    return reply.send(stream)
  })

  /* ------------------------------------------------------- request OTP */

  app.post('/public/estimates/:token/request-otp', async (request, reply) => {
    const parsed = tokenParam.safeParse(request.params)
    if (!parsed.success) throw badRequest('Expected a token in the URL.')
    const body = approvalLinkOtpRequest.safeParse(request.body ?? {})
    if (!body.success) throw badRequest(body.error.issues[0]?.message ?? 'Invalid body.', 'acceptedLineIds')

    const found = await publicApproval.openLink(deps.db, parsed.data.token)
    if (found.kind !== 'ok') return sendLinkError(reply, request.id, found.kind)

    try {
      /* The challenge is auth-plane material (`otp_challenges` is
       * platform-confined, 0166), so it is issued and committed on its own —
       * never through this token-scoped tenant transaction. Checks first, so
       * a refused link never issues a code; audit last, after the send. */
      const principal = publicPrincipal(found.orgId, found.link.branchId)
      const { phone, approval } = await withTenant(deps.db, principal, async (tx) => ({
        phone: await publicApproval.phoneToSendTo(tx, principal, found.link.estimateId),
        approval: await publicApproval.codeText(tx, principal, found.link.estimateId, body.data.acceptedLineIds),
      }))
      /* Bound to this estimate on the `approval` row channel (DEF-004), so
       * it can neither be spent at `/auth/verify-otp` nor be satisfied by a
       * login code. Still delivered as an SMS. */
      /* Refuse before the row exists: a committed challenge starts the resend
       * cooldown, so a refusal known in advance must not leave one behind. */
      assertCanDeliver(app.auth.transport, 'sms', phone)
      const challenge = await issueBoundChallengeOnAuthPlane(
        deps.db,
        { destination: phone, binding: { purpose: 'estimate_approval', subjectId: found.link.estimateId } },
        app.auth.config,
      )
      await app.auth.transport.send({ channel: 'sms', destination: phone, code: challenge.code, purpose: 'approval', approval })
      await withTenant(deps.db, principal, (tx) =>
        publicApproval.recordOtpRequested(tx, principal, found.link.id, phone, metaOf(request)),
      )
      reply.code(202)
      return { challengeId: challenge.id, expiresAt: challenge.expiresAt.toISOString(), destination: lastThree(phone) }
    } catch (error) {
      if (error instanceof TransportUnavailable) return unavailable(reply, error)
      if (error instanceof ResendTooSoon) return tooSoon(reply, error)
      throw error
    }
  })

  /* --------------------------------------------------------- verify OTP */

  app.post('/public/estimates/:token/verify-otp', async (request, reply) => {
    const parsed = tokenParam.safeParse(request.params)
    if (!parsed.success) throw badRequest('Expected a token in the URL.')
    const body = verifyOtpBody.safeParse(request.body ?? {})
    if (!body.success) {
      throw badRequest('Expected { challengeId, code }.', String(body.error.issues[0]?.path[0] ?? 'code'))
    }

    const found = await publicApproval.openLink(deps.db, parsed.data.token)
    if (found.kind !== 'ok') return sendLinkError(reply, request.id, found.kind)

    /* Checks under the token's scope, the bound challenge on the auth plane
     * (its own committed transaction, so a code that verified once stays
     * consumed whatever happens to the link write below), then the link write
     * back under the token's scope. */
    const principal = publicPrincipal(found.orgId, found.link.branchId)
    const phone = await withTenant(deps.db, principal, (tx) => publicApproval.phoneToVerify(tx, principal, found.link.estimateId))

    const verdict = await verifyBoundChallengeOnAuthPlane(
      deps.db,
      {
        challengeId: body.data.challengeId,
        code: body.data.code,
        destination: phone,
        purpose: 'estimate_approval',
        subjectId: found.link.estimateId,
      },
      app.auth.config,
    )
    reportCodeUsed(app.auth.transport, verdict)
    if (verdict.kind !== 'verified') {
      reply.code(verdict.kind === 'wrong_code' ? 401 : 410)
      return {
        verified: false,
        reason: verdict.kind,
        ...(verdict.kind === 'wrong_code' ? { attemptsLeft: verdict.attemptsLeft } : {}),
      }
    }
    /* Stash the verified challenge on the link so `/sign` can prove it ran
     * the OTP step (the service's `recordVerifiedChallenge`). */
    return withTenant(deps.db, principal, (tx) =>
      publicApproval.recordVerifiedChallenge(tx, found.link.id, verdict.challengeId),
    )
  })

  /* --------------------------------------------------------------- /sign */

  app.post('/public/estimates/:token/sign', async (request, reply) => {
    const parsed = tokenParam.safeParse(request.params)
    if (!parsed.success) throw badRequest('Expected a token in the URL.')
    const body = approvalLinkSign.safeParse(request.body ?? {})
    if (!body.success) {
      const issue = body.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid body.', issue?.path.join('.'))
    }

    /* The same answer sent twice — a double press, or a retry after the
     * response was lost — gets the first one's result back; a different answer
     * on a spent link is refused. */
    const refuse = async (kind: Refused) => {
      const recorded = kind === 'used' ? await publicApproval.recordedAnswer(deps.db, parsed.data.token, body.data) : null
      return recorded ?? sendLinkError(reply, request.id, kind)
    }

    const found = await publicApproval.openLink(deps.db, parsed.data.token)
    if (found.kind !== 'ok') return refuse(found.kind)

    const principal = publicPrincipal(found.orgId, found.link.branchId)

    try {
      return await withTenant(deps.db, principal, (tx) =>
        publicApproval.sign(
          tx,
          principal,
          parsed.data.token,
          body.data,
          (tx, lines) =>
            settleFindingsForLines(tx, {
              acceptedLineIds: lines.acceptedLineIds,
              declinedLineIds: lines.declinedLineIds,
              source: 'approval_link',
              actor: principal,
              decidedBy: null,
              request,
            }),
          metaOf(request),
        ),
      )
    } catch (error) {
      const refusal = publicApproval.linkRefusal(error)
      if (refusal) return refuse(refusal.kind)
      throw error
    }
  })
}
