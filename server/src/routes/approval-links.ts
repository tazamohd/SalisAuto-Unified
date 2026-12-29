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
 *
 *  The rules live in `modules/approval-links/approval-links.service.ts` and the
 *  queries in `approval-links.repository.ts`; this file is the HTTP layer.
 */
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { approvalLinkIssue, type ApprovalLinkDeliveryOutcome } from '@salis/contract'
import { canDeliverTo } from '../auth/otp'
import { withTenant } from '../db/tenant'
import type { MessagingTransport } from '../integrations/messaging'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as approvalLinks from '../modules/approval-links/approval-links.service'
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

    const result = await withTenant(deps.db, principal, (tx) =>
      approvalLinks.issueForEstimate(tx, principal, id, metaOf(request)),
    )
    const url = `${deps.publicUrlBase.replace(/\/$/, '')}?token=${encodeURIComponent(result.token)}`

    /* Sent after the commit, so a messaging fault never undoes the link. The
     * outcome is audited, because "we sent it" is a claim someone will ask
     * about. */
    let delivery: { channel: 'sms' | 'whatsapp'; outcome: ApprovalLinkDeliveryOutcome } | null = null
    if (body.data.deliver) {
      const channel = body.data.deliver.channel
      const outcome = await approvalLinks.deliverLink(deps, principal, { ...result, url }, channel, request.log)
      delivery = { channel, outcome }
      await withTenant(deps.db, principal, (tx) =>
        approvalLinks.recordDelivery(tx, principal, result.id, channel, outcome, metaOf(request)),
      )
    }

    reply.code(201)
    return {
      id: result.id,
      token: result.token,
      url,
      expiresAt: result.expiresAt.toISOString(),
      estimateVersion: result.estimateVersion,
      /* For this customer's own number: a provider that may not text it (a
       * test environment's list) or no number at all leaves the link readable
       * and unsignable, and staff are told so. */
      codeAvailable: canDeliverTo(app.auth.transport, 'sms', result.phone),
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

    return withTenant(deps.db, principal, (tx) =>
      approvalLinks.revokeForEstimate(tx, principal, id, parsed.data.reason, metaOf(request)),
    )
  })
}
