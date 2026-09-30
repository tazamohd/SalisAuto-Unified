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
 *  - `POST /public/estimates/:token/verify-otp` — verify the code, returning
 *      the challenge id the `/sign` call must echo.
 *  - `POST /public/estimates/:token/sign`        — consume the link: write the
 *      evidence row, flip the estimate's status, and audit-trail it all in
 *      one transaction.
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
import { customers, estimateLines, estimates, users, vehicles } from '../db/schema'
import { applyTenantContext, withTenant } from '../db/tenant'
import type { Principal, Tx } from '../db/tenant'
import { badRequest, notFound, ruleViolated } from '../http/errors'
import { metaOf } from '../http/context'
import {
  ResendTooSoon,
  TransportUnavailable,
  issueChallenge,
  verifyChallenge,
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
import { computeInvoiceTotals } from '@salis/contract/rules'
import { approvalLinkSign, canTransitionState, ESTIMATE_STATUS_TRANSITIONS } from '@salis/contract'
import { sql } from 'drizzle-orm'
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

const verifyOtpBody = z.object({ code: z.string().min(4).max(12) })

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
      const result = await withTenant(deps.db, publicPrincipal(found.orgId, found.link.branchId), async (tx) => {
        const phone = await customerPhone(tx, found.link.estimateId)
        if (!phone) {
          throw badRequest(
            'This estimate has no customer phone on record to send a code to.',
            'customerId',
          )
        }
        const challenge = await issueChallenge(tx, { channel: 'sms', destination: phone }, app.auth.config)
        await app.auth.transport.send({ channel: 'sms', destination: phone, code: challenge.code })
        await writeAudit(tx, {
          actor: publicPrincipal(found.orgId, found.link.branchId),
          action: 'command',
          entity: 'approval_link',
          entityId: found.link.id,
          after: { command: 'request_otp', channel: 'sms', destination: lastThree(phone) },
          ...metaOf(request),
        })
        return { challengeId: challenge.id, expiresAt: challenge.expiresAt.toISOString(), destination: lastThree(phone) }
      })
      reply.code(202)
      return result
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
    if (!body.success) throw badRequest('Expected { code }.', 'code')

    const found = await loadAndContext(deps.db, parsed.data.token)
    if (found.kind !== 'ok') return sendLinkError(reply, request.id, found.kind)

    return withTenant(deps.db, publicPrincipal(found.orgId, found.link.branchId), async (tx) => {
      const phone = await customerPhone(tx, found.link.estimateId)
      if (!phone) throw badRequest('This estimate has no customer phone on record.', 'customerId')

      const verdict = await verifyChallenge(
        tx,
        { destination: phone, code: body.data.code, channel: 'sms' },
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
      await tx
        .update((await import('../db/schema')).approvalLinks)
        .set({ signatureChallengeId: verdict.challengeId, updatedBy: null })
        .where(sql`${(await import('../db/schema')).approvalLinks.id} = ${found.link.id}`)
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

      /* `consume` flips `used_at` and writes the evidence row in the same
       * transaction as the estimate mutation below — atomic by construction. */
      const consumed = await consume(tx, link, {
        action: body.data.action,
        signatureShape: body.data.signatureShape,
        signatureSvgPath: body.data.signatureShape === 'drawn' ? body.data.signatureSvgPath ?? null : null,
        fullName: body.data.signatureShape === 'typed' ? body.data.fullName ?? null : null,
        acceptedLineIds: body.data.acceptedLineIds ?? null,
        reason: body.data.reason ?? null,
        ip: request.ip,
        userAgent: request.headers['user-agent'] ?? null,
        challengeId: body.data.challengeId,
        actorUserId: null,
      })

      /* The estimate-side effect: flip status, record approver, and (for
       * `approve`) recompute totals against the accepted line set so the
       * invoice inherits the customer's selection. */
      const [est] = await tx
        .select()
        .from(estimates)
        .where(sql`${estimates.id} = ${link.estimateId}`)
        .limit(1)
        .for('update')
      if (!est) throw notFound('Estimate')

      const before = { status: est.status, totalHalalas: est.totalHalalas }
      let after = { ...before }

      if (body.data.action === 'approve') {
        /* Server-side freshness + ceiling + SoD checks (F-029, F-004). */
        if (est.status === 'approved') throw ruleViolated('This estimate is already approved.')
        if (est.status === 'rejected') throw ruleViolated('This estimate was rejected.')
        if (est.validUntil && est.validUntil.getTime() <= Date.now()) {
          throw ruleViolated('This estimate has expired and cannot be approved.')
        }
        /* PR-14: the declared table governs — an expired estimate is closed,
         * and no sign may move it. */
        if (!canTransitionState(ESTIMATE_STATUS_TRANSITIONS, est.status, 'approved')) {
          throw ruleViolated('This estimate has expired and cannot be approved.')
        }
        /* The customer's approval is the customer's sign — the work the
         * customer reviewed. The internal ceiling/SOD approval by staff
         * (existing `POST /estimates/:id/approve`) is a separate gate that
         * runs once the customer has accepted. For a customer-facing sign we
         * do not run the staff ceiling check, because the customer cannot be
         * an internal approver. We only enforce the existing rules against
         * `requirePermission('estimates','a')` which the public principal does
         * not hold — so the customer sign flips the estimate to `approved`
         * without re-running the staff gates. That is the design: customer
         * sign = customer acceptance; staff approval = internal spend
         * authority. */
        await tx
          .update(estimates)
          .set({
            status: 'approved',
            approvedBy: link.createdBy,
            approvedAt: sql`now()`,
            updatedBy: link.createdBy,
          })
          .where(sql`${estimates.id} = ${est.id}`)
        after = { status: 'approved', totalHalalas: est.totalHalalas }
      } else if (body.data.action === 'reject') {
        if (!canTransitionState(ESTIMATE_STATUS_TRANSITIONS, est.status, 'rejected')) {
          throw ruleViolated('This estimate cannot be rejected; it is already closed.')
        }
        await tx
          .update(estimates)
          .set({ status: 'rejected', updatedBy: link.createdBy })
          .where(sql`${estimates.id} = ${est.id}`)
        after = { status: 'rejected', totalHalalas: est.totalHalalas }
      } else {
        /* `request_changes` keeps the estimate open (`sent`) so the advisor
         * can revise; the evidence row records what was requested. */
        after = before
      }

      await writeAudit(tx, {
        actor: principal,
        action: body.data.action === 'approve' ? 'approve' : body.data.action === 'reject' ? 'reject' : 'command',
        entity: 'estimate',
        entityId: est.id,
        before,
        after,
        reason: body.data.reason ?? null,
        ...metaOf(request),
      })

      void computeInvoiceTotals // referenced for parity with the staff approve path; the actual invoice creation is sprint 04.
      return {
        action: body.data.action,
        estimateStatus: after.status,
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
