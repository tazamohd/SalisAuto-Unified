/** Customer-approval public routes (Sprint 03).
 *
 *  Every endpoint here is unauthenticated: the customer reaches the approval
 *  page by clicking a link in an SMS or email, with no session token, no JWT.
 *  The token in the URL is the entire authentication surface — its SHA-256
 *  hash lives in `approval_links.token_hash`, and every endpoint below
 *  validates it against the row before doing anything else.
 *
 *  Four endpoints, all keyed by `:token`:
 *
 *  - `GET  /public/estimates/:token`             — load the estimate, lines,
 *      customer, vehicle, advisor and the link's expiry, for the page to render.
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
 *  the customer's token, which is 256 bits of entropy. The RLS policy on
 *  `approval_links` (0014) opens the table to `app_scope() = 'external'`
 *  precisely for this read. Everything past the lookup runs under the
 *  link's own tenant context, so a verified link cannot read or write any
 *  other tenant's data.
 */
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { writeAudit } from '../audit/audit'
import { approvalLinks, customers, declinedJobs, estimateLines, estimates, users, vehicles } from '../db/schema'
import { applyTenantContext, systemPrincipal, withTenant } from '../db/tenant'
import { settleFindingsForLines } from '../services/finding-review'
import type { Principal, Tx } from '../db/tenant'
import { badRequest, notFound, ruleViolated } from '../http/errors'
import { metaOf } from '../http/context'
import {
  assertCanDeliver,
  ResendTooSoon,
  TransportUnavailable,
  issueBoundChallengeOnAuthPlane,
  verifyBoundChallengeOnAuthPlane,
} from '../auth/otp'
import {
  LinkExpired,
  LinkNotFound,
  LinkUsed,
  LinkVersionStale,
  assertVersionCurrent,
  consume,
  loadByToken,
  loadLinkRow,
  publicPrincipal,
} from '../services/approval-link-service'
import { computeInvoiceTotals, lineAmountHalalas } from '@salis/contract/rules'
import { approvalLinkQuote, approvalLinkSign, ulid as ulidSchema } from '@salis/contract'
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { Database } from '../db/client'

export interface PublicApprovalRouteDeps {
  db: Database
}

/** A pseudo-principal for the cross-tenant link lookup. The token-hash query
 *  has to find the row before the orgId is known, and `withAuthPlane` is
 *  off-limits outside `src/auth/**` (`isolation-plane.test.ts`). This
 *  principal carries `scope: 'external'`, which the RLS policy on
 *  `approval_links` opens to all rows for the hash-lookup alone. Once the
 *  orgId is known, all subsequent work runs under the link's own
 *  `publicPrincipal(orgId)`. */
const lookupPrincipal: Principal = {
  userId: 'public-approval-lookup',
  orgId: '00000000000000000000000000',
  branchId: null,
  role: 'customer',
  scope: 'external',
  name: 'public approval lookup',
}

const tokenParam = z.object({ token: z.string().min(16).max(256) })

/** The challenge id from `/request-otp` is required: it is what binds the code
 *  to this estimate (DEF-004). A bare `{ code }` is a 400, never a fallback to
 *  "newest challenge for this phone". */
const verifyOtpBody = z.object({ challengeId: ulidSchema, code: z.string().min(4).max(12) })

function lastThree(phone: string): string {
  const digits = phone.replace(/\s+/g, '')
  return digits.length <= 3 ? '***' : `${'*'.repeat(Math.max(0, digits.length - 3))}${digits.slice(-3)}`
}

function unavailable(reply: import('fastify').FastifyReply, error: TransportUnavailable) {
  return reply.code(503).send({
    error: {
      code: 'external_dependency_unavailable',
      message: `${error.message} ${error.detail}`,
      requestId: reply.request.id,
    },
  })
}

function tooSoon(reply: import('fastify').FastifyReply, error: ResendTooSoon) {
  reply.header('retry-after', String(error.retryAfterSeconds))
  return reply.code(429).send({
    error: { code: 'rate_limited', message: error.message, requestId: reply.request.id },
  })
}

async function loadAndContext(db: Database, token: string): Promise<
  | { kind: 'ok'; orgId: string; link: Awaited<ReturnType<typeof loadByToken>> }
  | { kind: 'not_found' }
  | { kind: 'expired' }
  | { kind: 'used' }
  | { kind: 'stale'; boundVersion: number; currentVersion: number }
> {
  /* Two hops in one transaction, because they need different scopes.
   *
   * The first finds which org the token belongs to: `scope: 'external'` is
   * what the RLS policy on `approval_links` opens for the hash lookup, and
   * `approval_links` is the only table that grants it. The second checks the
   * link against the live estimate, which is only visible once the context
   * has moved to the link's own org — running it under the lookup scope
   * reports every valid link as `LinkNotFound`.
   *
   * Both `set_config` calls are transaction-local, so the narrower context
   * replaces the lookup one for the rest of the transaction and nothing
   * afterwards runs cross-tenant. */
  const result = await db.transaction(async (tx) => {
    await applyTenantContext(tx as Tx, lookupPrincipal)
    try {
      const link = await loadLinkRow(tx, token)
      await applyTenantContext(tx as Tx, publicPrincipal(link.orgId, link.branchId))
      await assertVersionCurrent(tx, link)
      return { kind: 'ok' as const, link }
    } catch (error) {
      if (error instanceof LinkNotFound) return { kind: 'not_found' as const }
      if (error instanceof LinkExpired) return { kind: 'expired' as const }
      if (error instanceof LinkUsed) return { kind: 'used' as const }
      if (error instanceof LinkVersionStale) {
        return {
          kind: 'stale' as const,
          boundVersion: error.boundVersion,
          currentVersion: error.currentVersion,
        }
      }
      throw error
    }
  })

  if (result.kind !== 'ok') return result
  return { kind: 'ok', orgId: result.link.orgId, link: result.link }
}

/** Renders a `LinkExpired` / `LinkUsed` / `LinkVersionStale` outcome as the
 *  matching HTTP status. The error codes match the taxonomy in
 *  `packages/contract/src/envelope.ts` — `link_expired` and `link_used` are
 *  both 410 Gone. */
function sendLinkError(reply: import('fastify').FastifyReply, requestId: string, outcome: 'not_found' | 'expired' | 'used' | 'stale', detail?: { boundVersion?: number; currentVersion?: number }) {
  if (outcome === 'not_found') return reply.code(404).send({ error: { code: 'not_found', message: 'No such approval link.', requestId } })
  if (outcome === 'used') return reply.code(410).send({ error: { code: 'link_used', message: 'This approval link has already been used.', requestId } })
  if (outcome === 'expired') return reply.code(410).send({ error: { code: 'link_expired', message: 'This approval link has expired.', requestId } })
  return reply.code(410).send({
    error: {
      code: 'link_expired',
      message: `This approval link is bound to estimate v${detail?.boundVersion} but the estimate is now v${detail?.currentVersion}. Ask the advisor to issue a fresh link.`,
      requestId,
    },
  })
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

    const found = await loadAndContext(deps.db, parsed.data.token)
    if (found.kind !== 'ok') return sendLinkError(reply, request.id, found.kind)

    return withTenant(deps.db, publicPrincipal(found.orgId, found.link.branchId), async (tx) => {
      const [est] = await tx
        .select({ id: estimates.id, discountHalalas: estimates.discountHalalas })
        .from(estimates)
        .where(eq(estimates.id, found.link.estimateId))
        .limit(1)
      if (!est) throw notFound('Estimate')
      const lines = await tx
        .select({ id: estimateLines.id, qty: estimateLines.qty, unitPriceHalalas: estimateLines.unitPriceHalalas })
        .from(estimateLines)
        .where(and(eq(estimateLines.estimateId, est.id), isNull(estimateLines.deletedAt)))
      const wanted = new Set(body.data.acceptedLineIds)
      const kept = lines.filter((line) => wanted.has(line.id))
      if (kept.length !== wanted.size) {
        throw badRequest('One or more selected lines are not on this estimate.', 'acceptedLineIds')
      }
      const totals = computeInvoiceTotals(
        kept.map((line) => ({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas })),
        est.discountHalalas,
      )
      return {
        subtotalHalalas: totals.subtotalHalalas,
        taxHalalas: totals.taxHalalas,
        totalHalalas: totals.totalHalalas,
      }
    })
  })

  /* ---------------------------------------------------------- GET estimate */

  app.get('/public/estimates/:token', async (request, reply) => {
    const parsed = tokenParam.safeParse(request.params)
    if (!parsed.success) {
      throw badRequest('Expected a token in the URL.')
    }

    const found = await loadAndContext(deps.db, parsed.data.token)
    if (found.kind !== 'ok') return sendLinkError(reply, request.id, found.kind)

    /* From here on, every read is under the link's own tenant context. */
    const principal = publicPrincipal(found.orgId, found.link.branchId)
    return withTenant(deps.db, principal, async (tx) => {
      const [est] = await tx
        .select({
          id: estimates.id,
          code: estimates.code,
          version: estimates.version,
          status: estimates.status,
          subtotalHalalas: estimates.subtotalHalalas,
          taxHalalas: estimates.taxHalalas,
          discountHalalas: estimates.discountHalalas,
          totalHalalas: estimates.totalHalalas,
          notes: estimates.notes,
          validUntil: estimates.validUntil,
          customerId: estimates.customerId,
          customerName: estimates.customerName,
          vehicleLabel: estimates.vehicleLabel,
          vehicleId: estimates.vehicleId,
        })
        .from(estimates)
        .where(sql`estimates.id = ${found.link.estimateId}`)
        .limit(1)
      if (!est) throw notFound('Estimate')

      const lines = await tx
        .select({
          id: estimateLines.id,
          description: estimateLines.description,
          descriptionAr: estimateLines.descriptionAr,
          kind: estimateLines.kind,
          qty: estimateLines.qty,
          unitPriceHalalas: estimateLines.unitPriceHalalas,
          sort: estimateLines.sort,
        })
        .from(estimateLines)
        .where(sql`${estimateLines.estimateId} = ${est.id} and ${estimateLines.deletedAt} is null`)
        .orderBy(estimateLines.sort)

      /* `lineTotalHalalas` is `qty * unitPriceHalalas`, computed here so the
       * browser never sums. Integer halalas, no rounding surprise. */
      const linesWithTotals = lines.map((line) => ({
        ...line,
        lineTotalHalalas: line.qty * line.unitPriceHalalas,
        urgency: undefined,
        note: null,
        noteAr: null,
      }))

      const [customer] = est.customerId
        ? await tx
            .select({ name: customers.name, phone: customers.phone })
            .from(customers)
            .where(sql`${customers.id} = ${est.customerId} and ${customers.deletedAt} is null`)
            .limit(1)
        : [{ name: est.customerName, phone: null }]

      const [vehicle] = est.vehicleId
        ? await tx
            .select({ makeModel: vehicles.makeModel, plate: vehicles.plate })
            .from(vehicles)
            .where(sql`${vehicles.id} = ${est.vehicleId} and ${vehicles.deletedAt} is null`)
            .limit(1)
        : [{ makeModel: est.vehicleLabel, plate: null }]

      const [advisor] = await tx
        .select({ name: users.name })
        .from(users)
        .where(sql`${users.id} = ${found.link.createdBy ?? ''} and ${users.deletedAt} is null`)
        .limit(1)

      const expiresAt = found.link.expiresAt
      const hoursLeft = Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 3_600_000))

      return {
        estimate: {
          id: est.id,
          code: est.code,
          version: est.version,
          status: est.status,
          subtotalHalalas: est.subtotalHalalas,
          taxHalalas: est.taxHalalas,
          discountHalalas: est.discountHalalas,
          totalHalalas: est.totalHalalas,
          notes: est.notes,
          validUntil: est.validUntil ? est.validUntil.toISOString() : null,
        },
        customer: {
          name: customer?.name ?? est.customerName,
          phone: customer?.phone ?? null,
        },
        vehicle: {
          label: vehicle?.makeModel ?? est.vehicleLabel,
          plate: vehicle?.plate ?? null,
        },
        advisor: { name: advisor?.name ?? 'Service advisor' },
        lines: linesWithTotals,
        hoursLeft,
        expiresAt: expiresAt.toISOString(),
      }
    })
  })

  /* ------------------------------------------------------- request OTP */

  app.post('/public/estimates/:token/request-otp', async (request, reply) => {
    const parsed = tokenParam.safeParse(request.params)
    if (!parsed.success) throw badRequest('Expected a token in the URL.')

    const found = await loadAndContext(deps.db, parsed.data.token)
    if (found.kind !== 'ok') return sendLinkError(reply, request.id, found.kind)

    try {
      /* The challenge is auth-plane material (`otp_challenges` is
       * platform-confined, 0166), so it is issued and committed on its own —
       * never through this token-scoped tenant transaction. Checks first, so
       * a refused link never issues a code; audit last, after the send. */
      const principal = publicPrincipal(found.orgId, found.link.branchId)
      const phone = await withTenant(deps.db, principal, (tx) => customerPhone(tx, found.link.estimateId))
      if (!phone) {
        throw badRequest(
          'This estimate has no customer phone on record to send a code to.',
          'customerId',
        )
      }
      /* Bound to this estimate on the `approval` row channel (DEF-004), so
       * it can neither be spent at `/auth/verify-otp` nor be satisfied by a
       * login code. Still delivered as an SMS. */
      /* Refuse before the row exists: a committed challenge starts the resend
       * cooldown, so an unconfigured transport must not leave one behind. */
      assertCanDeliver(app.auth.transport, 'sms')
      const challenge = await issueBoundChallengeOnAuthPlane(
        deps.db,
        { destination: phone, binding: { purpose: 'estimate_approval', subjectId: found.link.estimateId } },
        app.auth.config,
      )
      await app.auth.transport.send({ channel: 'sms', destination: phone, code: challenge.code, purpose: 'approval' })
      await withTenant(deps.db, principal, (tx) =>
        writeAudit(tx, {
          actor: principal,
          action: 'command',
          entity: 'approval_link',
          entityId: found.link.id,
          after: { command: 'request_otp', channel: 'sms', destination: lastThree(phone) },
          ...metaOf(request),
        }),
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

    const found = await loadAndContext(deps.db, parsed.data.token)
    if (found.kind !== 'ok') return sendLinkError(reply, request.id, found.kind)

    /* Checks under the token's scope, the bound challenge on the auth plane
     * (its own committed transaction, so a code that verified once stays
     * consumed whatever happens to the link write below), then the link write
     * back under the token's scope. */
    const principal = publicPrincipal(found.orgId, found.link.branchId)
    const phone = await withTenant(deps.db, principal, (tx) => customerPhone(tx, found.link.estimateId))
    if (!phone) throw badRequest('This estimate has no customer phone on record.', 'customerId')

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
    if (verdict.kind !== 'verified') {
      reply.code(verdict.kind === 'wrong_code' ? 401 : 410)
      return {
        verified: false,
        reason: verdict.kind,
        ...(verdict.kind === 'wrong_code' ? { attemptsLeft: verdict.attemptsLeft } : {}),
      }
    }
    /* Stash the verified challenge on the link so `/sign` can prove it ran
     * the OTP step. The challenge row is already marked `verified_at`. */
    return withTenant(deps.db, principal, async (tx) => {
      await tx
        .update(approvalLinks)
        .set({ signatureChallengeId: verdict.challengeId, updatedBy: null })
        .where(eq(approvalLinks.id, found.link.id))
      return { verified: true as const, challengeId: verdict.challengeId }
    })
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

    const found = await loadAndContext(deps.db, parsed.data.token)
    if (found.kind !== 'ok') return sendLinkError(reply, request.id, found.kind)

    const principal = publicPrincipal(found.orgId, found.link.branchId)

    return withTenant(deps.db, principal, async (tx) => {
      /* Refresh the link under the tenant context so the `consume` call sees
       * it through RLS. */
      const link = await loadByToken(tx, parsed.data.token)
      if (link.signatureChallengeId !== body.data.challengeId) {
        throw badRequest('The one-time code has not been verified for this link.', 'challengeId')
      }

      /* The estimate, locked, and its live lines — read before `consume` so a
       * bad line selection refuses without burning the link. (Everything is
       * one transaction either way; this just keeps the order honest.) */
      const [est] = await tx
        .select()
        .from(estimates)
        .where(eq(estimates.id, link.estimateId))
        .limit(1)
        .for('update')
      if (!est) throw notFound('Estimate')

      const lines = await tx
        .select()
        .from(estimateLines)
        .where(and(eq(estimateLines.estimateId, est.id), isNull(estimateLines.deletedAt)))
        .orderBy(estimateLines.sort)

      /* The accepted scope. Omitted = every line (the contract's "approve
       * all"). Given, it must name at least one line, and only lines of this
       * estimate: an id from another estimate — or another tenant — is a 400,
       * never silently ignored, because the evidence row would otherwise record
       * a selection that does not match what proceeds. */
      let acceptedLineIds: string[] | null = null
      let declinedLines: typeof lines = []
      if (body.data.action === 'approve') {
        /* Server-side freshness (F-029). An estimate the shop already approved
         * or that was rejected is past the customer's say. */
        if (est.status === 'approved') throw ruleViolated('This estimate is already approved.')
        if (est.status === 'rejected') throw ruleViolated('This estimate was rejected.')
        if (est.validUntil && est.validUntil.getTime() <= Date.now()) {
          throw ruleViolated('This estimate has expired and cannot be approved.')
        }
        if (body.data.acceptedLineIds !== undefined) {
          const wanted = [...new Set(body.data.acceptedLineIds)]
          if (wanted.length === 0) {
            throw badRequest('Select at least one line to approve, or decline the estimate.', 'acceptedLineIds')
          }
          const onEstimate = new Set(lines.map((line) => line.id))
          if (wanted.some((lineId) => !onEstimate.has(lineId))) {
            throw badRequest('One or more selected lines are not on this estimate.', 'acceptedLineIds')
          }
          acceptedLineIds = wanted
          const keep = new Set(wanted)
          declinedLines = lines.filter((line) => !keep.has(line.id))
        }
      }

      /* `consume` flips `used_at` and writes the evidence row in the same
       * transaction as the estimate mutation below — atomic by construction. */
      const consumed = await consume(tx, link, {
        action: body.data.action,
        signatureShape: body.data.signatureShape,
        signatureSvgPath: body.data.signatureShape === 'drawn' ? body.data.signatureSvgPath ?? null : null,
        fullName: body.data.signatureShape === 'typed' ? body.data.fullName ?? null : null,
        acceptedLineIds,
        reason: body.data.reason ?? null,
        ip: request.ip,
        userAgent: request.headers['user-agent'] ?? null,
        challengeId: body.data.challengeId,
        actorUserId: null,
      })

      const before = { status: est.status, totalHalalas: est.totalHalalas }
      let after: { status: string; totalHalalas: number; customerSignedAt?: string; declinedLineIds?: string[] } = {
        ...before,
      }

      if (body.data.action === 'approve') {
        /* Customer acceptance, not staff approval. `status`, `approvedBy` and
         * `approvedAt` are left alone: the internal approval stays the
         * separate `POST /estimates/:id/approve`, with its permission, SAR
         * ceiling and segregation-of-duties checks, and invoicing still waits
         * for it. The acceptance lands in the same signature columns the
         * signed-in OTP path writes (DF-007). */
        const signedAt = new Date()
        const patch: Partial<typeof estimates.$inferInsert> = {
          customerSignedAt: signedAt,
          customerSignatureChannel: 'sms',
          customerSignatureChallengeId: body.data.challengeId,
          /* The customer's own signature: nothing a staff member recorded on
           * their behalf survives it (0173's CHECK pairs these with
           * `staff_on_behalf` only). */
          customerSignedByUserId: null,
          customerSignatureNote: null,
          customerSignatureMethod: null,
          customerSignedByName: null,
          updatedBy: link.createdBy,
        }

        if (declinedLines.length > 0) {
          /* The deselected lines, recorded the way a staff per-line decline is
           * (`declined_jobs`), skipping any line already tracked as declined. */
          const declinedIds = declinedLines.map((line) => line.id)
          const tracked = await tx
            .select({ estimateLineId: declinedJobs.estimateLineId })
            .from(declinedJobs)
            .where(
              and(
                eq(declinedJobs.status, 'declined'),
                isNull(declinedJobs.deletedAt),
                inArray(declinedJobs.estimateLineId, declinedIds),
              ),
            )
          const alreadyTracked = new Set(tracked.map((row) => row.estimateLineId))
          for (const line of declinedLines) {
            if (alreadyTracked.has(line.id)) continue
            const declinedId = ulid()
            const row = {
              id: declinedId,
              orgId: est.orgId,
              branchId: est.branchId,
              estimateId: est.id,
              estimateLineId: line.id,
              jobCardId: est.jobCardId ?? null,
              customerId: est.customerId ?? null,
              customerName: est.customerName,
              vehicleId: est.vehicleId ?? null,
              vehicleLabel: est.vehicleLabel,
              advisorId: link.createdBy,
              description: line.description,
              reasonCategory: 'other',
              reasonNotes: 'Deselected by the customer on the approval link.',
              safetySeverity: 'monitor',
              valueHalalas: lineAmountHalalas({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas }),
              status: 'declined',
              createdBy: null,
              updatedBy: null,
            }
            await tx.insert(declinedJobs).values(row)
            await writeAudit(tx, {
              actor: principal,
              action: 'decline',
              entity: 'declined_job',
              entityId: declinedId,
              after: row,
              reason: 'customer_deselected_line',
              ...metaOf(request),
            })
          }

          /* Retire the declined lines from the estimate (soft delete — the row
           * stays for the record, and `declined_jobs` carries the follow-up)
           * and recompute the totals from what is left, by the same function
           * the estimate editor and the invoice use. The staff approval is
           * then judged against the accepted total, and the invoice's
           * lines-vs-total check agrees with it. */
          await tx
            .update(estimateLines)
            .set({ deletedAt: new Date(), updatedBy: link.createdBy })
            .where(and(eq(estimateLines.estimateId, est.id), inArray(estimateLines.id, declinedIds)))
          const kept = lines.filter((line) => !declinedIds.includes(line.id))
          Object.assign(
            patch,
            computeInvoiceTotals(
              kept.map((line) => ({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas })),
              est.discountHalalas,
            ),
          )
          after.declinedLineIds = declinedIds
        }

        const [updated] = await tx
          .update(estimates)
          .set(patch)
          .where(eq(estimates.id, est.id))
          .returning({ status: estimates.status, totalHalalas: estimates.totalHalalas })
        if (!updated) throw notFound('Estimate')
        after = { ...after, status: updated.status, totalHalalas: updated.totalHalalas, customerSignedAt: signedAt.toISOString() }
        /* No automatic move here: a link is only issued on an estimate the
         * shop has not approved yet, and the shop's approval moves the version
         * the link is bound to, so a link signature always comes first. The
         * move to repair happens on the shop's approval (`estimates.ts`). */
      } else if (body.data.action === 'reject') {
        const [updated] = await tx
          .update(estimates)
          .set({ status: 'rejected', updatedBy: link.createdBy })
          .where(eq(estimates.id, est.id))
          .returning({ status: estimates.status })
        if (!updated) throw notFound('Estimate')

        /* A whole-estimate rejection declines every live line, exactly like
         * `POST /estimates/:id/reject`: one `declined_jobs` row per line under
         * the customer's chosen reason code, skipping lines already tracked. */
        const lineIds = lines.map((line) => line.id)
        const tracked = await tx
          .select({ estimateLineId: declinedJobs.estimateLineId })
          .from(declinedJobs)
          .where(
            and(
              eq(declinedJobs.status, 'declined'),
              isNull(declinedJobs.deletedAt),
              inArray(declinedJobs.estimateLineId, lineIds),
            ),
          )
        const alreadyTracked = new Set(tracked.map((row) => row.estimateLineId))
        for (const line of lines) {
          if (alreadyTracked.has(line.id)) continue
          const declinedId = ulid()
          const row = {
            id: declinedId,
            orgId: est.orgId,
            branchId: est.branchId,
            estimateId: est.id,
            estimateLineId: line.id,
            jobCardId: est.jobCardId ?? null,
            customerId: est.customerId ?? null,
            customerName: est.customerName,
            vehicleId: est.vehicleId ?? null,
            vehicleLabel: est.vehicleLabel,
            advisorId: link.createdBy,
            description: line.description,
            reasonCategory: body.data.reasonCategory!,
            reasonNotes: body.data.reason!,
            safetySeverity: 'monitor',
            valueHalalas: lineAmountHalalas({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas }),
            status: 'declined',
            createdBy: null,
            updatedBy: null,
          }
          await tx.insert(declinedJobs).values(row)
          await writeAudit(tx, {
            actor: principal,
            action: 'decline',
            entity: 'declined_job',
            entityId: declinedId,
            after: row,
            reason: 'customer_rejected_estimate',
            ...metaOf(request),
          })
        }

        after = { status: updated.status, totalHalalas: est.totalHalalas }
      } else {
        /* `request_changes` keeps the estimate open (`sent`) so the advisor
         * can revise; the evidence row records what was requested. */
        after = before
      }

      /* GL-06: carry the customer's answer onto the inspection findings an
       * advisor released onto these lines. `inspection_findings` denies the
       * `external` scope outright (its `r_external`), and widening that for a
       * token holder would open the table to every external principal. So the
       * one UPDATE runs under a branch-scoped system context for the link's
       * own org and branch — the hand-off `notify/events.ts` uses — and the
       * context returns to the link principal straight after. The set it can
       * touch is fixed by the server: released findings on this estimate's
       * own lines, nothing the request names. */
      if (body.data.action !== 'request_changes') {
        const acceptedIds =
          body.data.action === 'approve'
            ? lines.filter((line) => !declinedLines.some((d) => d.id === line.id)).map((line) => line.id)
            : []
        const declinedIds = body.data.action === 'approve' ? declinedLines.map((line) => line.id) : lines.map((line) => line.id)
        await applyTenantContext(tx, {
          ...systemPrincipal(est.orgId, 'public-approval'),
          branchId: link.branchId,
          scope: 'branch',
        })
        await settleFindingsForLines(tx, {
          acceptedLineIds: acceptedIds,
          declinedLineIds: declinedIds,
          source: 'approval_link',
          actor: principal,
          decidedBy: null,
          request,
        })
        await applyTenantContext(tx, principal)
      }

      await writeAudit(tx, {
        actor: principal,
        action: body.data.action === 'approve' ? 'approve' : body.data.action === 'reject' ? 'reject' : 'command',
        entity: 'estimate',
        entityId: est.id,
        before,
        after,
        reason: body.data.reason ?? (body.data.action === 'approve' ? 'customer_link_signature' : null),
        ...metaOf(request),
      })

      return {
        action: body.data.action,
        /* Named so a client cannot mistake the customer's acceptance for the
         * shop's approval: on `approve` this is still `sent` (or whatever the
         * estimate was), never `approved`. */
        estimateStatus: after.status,
        /* The total of what the customer accepted, after any deselection. */
        totalHalalas: after.totalHalalas,
        evidenceId: consumed.evidenceId,
      }
    })
  })
}

async function customerPhone(tx: Tx, estimateId: string): Promise<string | null> {
  const [row] = await tx
    .select({ phone: customers.phone })
    .from(customers)
    .innerJoin(estimates, sql`${estimates.customerId} = ${customers.id}`)
    .where(sql`${estimates.id} = ${estimateId} and ${customers.deletedAt} is null`)
    .limit(1)
  return row?.phone ?? null
}
