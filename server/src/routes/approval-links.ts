/** Approval-link staff routes.
 *
 *  Two endpoints, both gated on `estimates:e` (advisor, manager, owner), so a
 *  customer-facing role never receives a link they can mint themselves:
 *
 *  - `POST /estimates/:id/issue-approval-link` — mints a fresh single-use link
 *    bound to the current estimate version. The plaintext token is returned
 *    **once** in the response body. Any prior active link for the same
 *    estimate is invalidated (`used_at` set, `consumed_by_action = 'superseded'`)
 *    so an advisor reissuing does not leave a stale URL live.
 *  - `POST /estimates/:id/revoke-approval-link` — kills the active link without
 *    changing the estimate. Used when the estimate is being withdrawn or the
 *    customer was the wrong recipient.
 *
 *  The public customer-side endpoints (load by token, request OTP, sign) live
 *  in `routes/public.ts` and are unauthenticated.
 */
import type { FastifyInstance } from 'fastify'
import { and, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { writeAudit } from '../audit/audit'
import { approvalLinkIssue, type ApprovalLinkDeliveryOutcome } from '@salis/contract'
import { customers, estimates } from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import { MessagingUnavailable, type MessagingTransport } from '../integrations/messaging'
import { mayContact } from '../notify/customer-preferences'
import { badRequest, conflict, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { issueLink, revokeLink } from '../services/approval-link-service'
import type { RouteDeps } from './collections'

const revokeBody = z.object({ reason: z.string().min(1).max(2_000) })

export interface ApprovalLinkRouteDeps extends RouteDeps {
  /** The URL the customer lands on, minus the token. The route appends
   *  `?token=…` so a deployment behind a different origin (or a feature-flagged
   *  rewrite) does not have to recompile. */
  publicUrlBase: string
  /** Workshop flow phase 3: the boundary a link is sent to the customer
   *  through. Absent, or unconfigured, a delivery reports `unavailable`. */
  messaging?: MessagingTransport
}

/** Sends one issued link to the customer's phone, after the link is committed.
 *  Never throws: the link exists either way, and the advisor can still copy
 *  it. Only an acceptance by the provider is ever reported, never a delivery. */
async function deliverLink(
  deps: ApprovalLinkRouteDeps,
  principal: Principal,
  link: { id: string; url: string; code: string; customerId: string | null; phone: string | null },
  channel: 'sms' | 'whatsapp',
): Promise<ApprovalLinkDeliveryOutcome> {
  if (!link.customerId || !link.phone) return 'no_phone'
  const decision = await mayContact(deps.db, principal, { customerId: link.customerId, channel, event: 'estimate' })
  if (!decision.allowed) return 'opted_out'
  if (!deps.messaging) return 'unavailable'
  try {
    const result = await deps.messaging.dispatch({
      kind: 'message',
      channel,
      to: link.phone,
      body:
        `عرض السعر ${link.code} جاهز للمراجعة والتوقيع: ${link.url}\n` +
        `Your estimate ${link.code} is ready to review and sign: ${link.url}`,
      reference: { entity: 'approval_link', id: link.id },
    })
    return result.mock ? 'sent_mock' : 'accepted'
  } catch (error) {
    return error instanceof MessagingUnavailable ? 'unavailable' : 'failed'
  }
}

export function registerApprovalLinkRoutes(
  app: FastifyInstance,
  deps: ApprovalLinkRouteDeps,
): void {
  app.post('/estimates/:id/issue-approval-link', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'e')
    const { id } = request.params as { id: string }
    const body = approvalLinkIssue.safeParse(request.body ?? {})
    if (!body.success) throw badRequest(body.error.issues[0]?.message ?? 'Invalid request.', 'deliver')

    const result = await withTenant(deps.db, principal, async (tx) => {
      /* Guard rails before minting:
       *  - The estimate must exist and be in `sent` (or `draft` for an
       *    advisor who's issuing before sending) — never approved/rejected.
       *  - The advisor must be in the same tenant — enforced by RLS, but a
       *    `notFound` is friendlier than a constraint violation. */
      const [estimate] = await tx
        .select({
          id: estimates.id,
          code: estimates.code,
          version: estimates.version,
          status: estimates.status,
          customerId: estimates.customerId,
        })
        .from(estimates)
        .where(and(eq(estimates.id, id), isNull(estimates.deletedAt)))
        .limit(1)
      if (!estimate) throw notFound('Estimate')
      if (estimate.status === 'approved' || estimate.status === 'rejected') {
        throw badRequest(
          `An ${estimate.status} estimate cannot have a fresh approval link issued.`,
          'status',
        )
      }

      /* Issuing the link is what puts the quote to the customer, so a draft
       * becomes `sent` here (SAL-11: only a sent estimate may be approved).
       * Moved before the link is minted, in the same transaction, so the link
       * records the version the customer is actually shown. */
      if (estimate.status === 'draft') {
        const [sent] = await tx
          .update(estimates)
          .set({ status: 'sent', updatedBy: principal.userId })
          .where(and(eq(estimates.id, estimate.id), eq(estimates.version, estimate.version)))
          .returning({ id: estimates.id })
        if (!sent) throw conflict('This estimate changed since you loaded it.')
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'estimate',
          entityId: estimate.id,
          before: { status: 'draft' },
          after: { status: 'sent' },
          ...metaOf(request),
        })
      }

      const issued = await issueLink(tx, principal, estimate.id)

      await writeAudit(tx, {
        actor: principal,
        action: 'issue',
        entity: 'approval_link',
        entityId: issued.id,
        after: {
          estimateId: estimate.id,
          estimateVersion: issued.estimateVersion,
          expiresAt: issued.expiresAt.toISOString(),
        },
        ...metaOf(request),
      })

      const [customer] = estimate.customerId
        ? await tx
            .select({ phone: customers.phone })
            .from(customers)
            .where(and(eq(customers.id, estimate.customerId), isNull(customers.deletedAt)))
            .limit(1)
        : []
      return { ...issued, code: estimate.code, customerId: estimate.customerId, phone: customer?.phone ?? null }
    })
    const url = `${deps.publicUrlBase.replace(/\/$/, '')}?token=${encodeURIComponent(result.token)}`

    /* Sent after the commit, so a messaging fault never undoes the link. The
     * outcome is audited, because "we sent it" is a claim someone will ask
     * about. */
    let delivery: { channel: 'sms' | 'whatsapp'; outcome: ApprovalLinkDeliveryOutcome } | null = null
    if (body.data.deliver) {
      const channel = body.data.deliver.channel
      const outcome = await deliverLink(deps, principal, { ...result, url }, channel)
      delivery = { channel, outcome }
      await withTenant(deps.db, principal, (tx) =>
        writeAudit(tx, {
          actor: principal,
          action: 'command',
          entity: 'approval_link',
          entityId: result.id,
          after: { command: 'deliver', channel, outcome },
          ...metaOf(request),
        }),
      )
    }

    reply.code(201)
    return {
      id: result.id,
      token: result.token,
      url,
      expiresAt: result.expiresAt.toISOString(),
      estimateVersion: result.estimateVersion,
      delivery,
    }
  })

  app.post('/estimates/:id/revoke-approval-link', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'e')
    const { id } = request.params as { id: string }
    const parsed = revokeBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid body.', issue?.path.join('.'))
    }

    return withTenant(deps.db, principal, async (tx) => {
      const [estimate] = await tx
        .select({ id: estimates.id })
        .from(estimates)
        .where(and(eq(estimates.id, id), isNull(estimates.deletedAt)))
        .limit(1)
      if (!estimate) throw notFound('Estimate')

      const revoked = await revokeLink(tx, principal, estimate.id, parsed.data.reason)
      if (!revoked) {
        /* No active link to revoke is not a 404 — the customer's record is
         * still here. Returning the existing state avoids surfacing an
         * "error" to a screen that was actually looking up-to-date. */
        return { id: null, revoked: false }
      }

      await writeAudit(tx, {
        actor: principal,
        action: 'command',
        entity: 'approval_link',
        entityId: revoked.id,
        reason: parsed.data.reason,
        after: { estimateId: estimate.id, action: 'revoked' },
        ...metaOf(request),
      })

      return { id: revoked.id, revoked: true }
    })
  })
}
