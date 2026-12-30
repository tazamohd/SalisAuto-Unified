/** Approval links (staff side): issuing a link for an estimate, sending it to
 *  the customer, and revoking it.
 *
 *  Minting, hashing and revoking the link rows is `services/approval-link-service.ts`;
 *  this file holds the guard rails around it, the draft-to-sent step and the
 *  audit trail. Queries live in `approval-links.repository.ts`; the
 *  `estimates:e` grant is checked by the route.
 */
import type { ApprovalLinkDeliveryOutcome } from '@salis/contract'
import { checkEstimateFresh } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import type { FastifyBaseLogger } from 'fastify'
import type { Database } from '../../db/client'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound, ruleViolated } from '../../http/errors'
import { MessagingUnavailable, type MessagingTransport } from '../../integrations/messaging'
import { renderEstimateReadySms, renderEstimateReadyWhatsapp, unregisteredApprovalBase } from '../../integrations/templates'
import { RecipientNotAllowed } from '../../integrations/test-recipients'
import { mayContact } from '../../notifications/customer-preferences'
import { issueLink, revokeLink, type IssuedLink } from '../../services/approval-link-service'
import { ESTIMATE_ALREADY_SIGNED, ESTIMATE_LAPSED } from '../estimates/refusals'
import * as repo from './approval-links.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

export type DeliveryChannel = 'sms' | 'whatsapp'

export type IssuedForEstimate = IssuedLink & { code: string; customerId: string | null; phone: string | null }

/* ──────────────────────────────────────────────────────────────── issue */

export async function issueForEstimate(
  tx: Tx,
  principal: Principal,
  id: string,
  meta: AuditMeta = {},
): Promise<IssuedForEstimate> {
  /* Guard rails before minting:
   *  - The estimate must exist and be in `sent` (or `draft` for an
   *    advisor who's issuing before sending) — never approved/rejected.
   *  - The advisor must be in the same tenant — enforced by RLS, but a
   *    `notFound` is friendlier than a constraint violation. */
  const estimate = await repo.findEstimateForLink(tx, id)
  if (!estimate) throw notFound('Estimate')
  if (estimate.status === 'approved' || estimate.status === 'rejected') {
    throw badRequest(
      `An ${estimate.status} estimate cannot have a fresh approval link issued.`,
      'status',
    )
  }

  /* A link to a lapsed quote opens on a page that refuses the signature. */
  if (estimate.status === 'expired' || checkEstimateFresh({ validUntil: estimate.validUntil?.toISOString() ?? null })) {
    throw ruleViolated(ESTIMATE_LAPSED.en, 'validUntil', ESTIMATE_LAPSED)
  }
  if (estimate.customerSignedAt) throw conflict(ESTIMATE_ALREADY_SIGNED.en, ESTIMATE_ALREADY_SIGNED)

  /* Issuing the link is what puts the quote to the customer, so a draft
   * becomes `sent` here (SAL-11: only a sent estimate may be approved).
   * Moved before the link is minted, in the same transaction, so the link
   * records the version the customer is actually shown. */
  if (estimate.status === 'draft') {
    const sent = await repo.markEstimateSent(tx, estimate.id, estimate.version, principal.userId)
    if (!sent) throw conflict('This estimate changed since you loaded it.')
    await writeAudit(tx, {
      actor: principal,
      action: 'update',
      entity: 'estimate',
      entityId: estimate.id,
      before: { status: 'draft' },
      after: { status: 'sent' },
      ...meta,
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
    ...meta,
  })

  const customer = estimate.customerId ? await repo.findCustomerPhone(tx, estimate.customerId) : undefined
  return { ...issued, code: estimate.code, customerId: estimate.customerId, phone: customer?.phone ?? null }
}

/* ───────────────────────────────────────────────────────────── delivery */

/** Sends one issued link to the customer's phone, after the link is committed.
 *  Never throws: the link exists either way, and the advisor can still copy
 *  it. Only an acceptance by the provider is ever reported, never a delivery. */
export async function deliverLink(
  deps: { db: Database; messaging?: MessagingTransport; publicUrlBase: string },
  principal: Principal,
  link: { id: string; token: string; url: string; code: string; customerId: string | null; phone: string | null },
  channel: DeliveryChannel,
  log?: FastifyBaseLogger,
): Promise<ApprovalLinkDeliveryOutcome> {
  if (!link.customerId || !link.phone) return 'no_phone'
  const decision = await mayContact(deps.db, principal, { customerId: link.customerId, channel, event: 'estimate' })
  if (!decision.allowed) return 'opted_out'
  if (!deps.messaging) return 'unavailable'
  const unregistered = channel === 'sms' ? unregisteredApprovalBase(deps.publicUrlBase) : null
  if (unregistered) log?.warn({ linkId: link.id }, unregistered)
  try {
    const result = await deps.messaging.dispatch({
      kind: 'message',
      channel,
      to: link.phone,
      body:
        channel === 'sms'
          ? renderEstimateReadySms({ estimate: link.code, base: deps.publicUrlBase, token: link.token })
          : renderEstimateReadyWhatsapp({ estimate: link.code, url: link.url }),
      reference: { entity: 'approval_link', id: link.id },
    })
    return result.mock ? 'sent_mock' : 'accepted'
  } catch (error) {
    if (error instanceof RecipientNotAllowed) return 'test_blocked'
    /* A configured transport that refuses this way refused the channel. */
    if (error instanceof MessagingUnavailable) return deps.messaging.configured ? 'channel_unavailable' : 'unavailable'
    /* The reason only, never the text: it carries the link. */
    log?.warn({ linkId: link.id, reason: error instanceof Error ? error.message : String(error) }, 'approval link not sent')
    return 'failed'
  }
}

/** The outcome of a delivery is audited, because "we sent it" is a claim
 *  someone will ask about. */
export async function recordDelivery(
  tx: Tx,
  principal: Principal,
  linkId: string,
  channel: DeliveryChannel,
  outcome: ApprovalLinkDeliveryOutcome,
  meta: AuditMeta = {},
): Promise<void> {
  await writeAudit(tx, {
    actor: principal,
    action: 'command',
    entity: 'approval_link',
    entityId: linkId,
    after: { command: 'deliver', channel, outcome },
    ...meta,
  })
}

/* ─────────────────────────────────────────────────────────────── revoke */

export async function revokeForEstimate(
  tx: Tx,
  principal: Principal,
  id: string,
  reason: string,
  meta: AuditMeta = {},
): Promise<{ id: string | null; revoked: boolean }> {
  const estimate = await repo.findEstimateId(tx, id)
  if (!estimate) throw notFound('Estimate')

  const revoked = await revokeLink(tx, principal, estimate.id, reason)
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
    reason,
    after: { estimateId: estimate.id, action: 'revoked' },
    ...meta,
  })

  return { id: revoked.id, revoked: true }
}
