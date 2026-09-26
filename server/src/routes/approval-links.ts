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
import { estimates } from '../db/schema'
import { withTenant } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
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
}

export function registerApprovalLinkRoutes(
  app: FastifyInstance,
  deps: ApprovalLinkRouteDeps,
): void {
  app.post('/estimates/:id/issue-approval-link', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'e')
    const { id } = request.params as { id: string }

    const result = await withTenant(deps.db, principal, async (tx) => {
      /* Guard rails before minting:
       *  - The estimate must exist and be in `sent` (or `draft` for an
       *    advisor who's issuing before sending) — never approved/rejected.
       *  - The advisor must be in the same tenant — enforced by RLS, but a
       *    `notFound` is friendlier than a constraint violation. */
      const [estimate] = await tx
        .select({ id: estimates.id, version: estimates.version, status: estimates.status })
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

      return issued
    })

    reply.code(201)
    return {
      id: result.id,
      token: result.token,
      url: `${deps.publicUrlBase.replace(/\/$/, '')}?token=${encodeURIComponent(result.token)}`,
      expiresAt: result.expiresAt.toISOString(),
      estimateVersion: result.estimateVersion,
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
