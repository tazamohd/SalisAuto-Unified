/** CRM actions that are more than a plain collection write: converting a lead
 *  into an opportunity, and dispatching an sms/whatsapp campaign (to a list of
 *  recipients or to a saved segment's consented audience).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns rows; the route presents them. Queries live in
 *  `crm.repository.ts`. The `crm` grants are checked by the route,
 *  `routes/crm.ts`, before any of this runs.
 */
import { ulid } from 'ulid'
import { CAMPAIGN_SEND_RECIPIENTS_MAX, segmentCriteria, type CampaignSegmentSend, type LeadConvertBody } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { audience } from '../../crm/segments'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound, ruleViolated } from '../../http/errors'
import type { MessagingChannel, MessagingResult, MessagingTransport } from '../../integrations/messaging'
import * as repo from './crm.repository'
import type { CampaignRow, LeadRow, OpportunityRow } from './crm.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const SENDABLE_CHANNELS: readonly MessagingChannel[] = ['sms', 'whatsapp']

/** What a campaign send may carry; the route validates it. */
export interface CampaignSendInput {
  recipients?: string[]
  segmentId?: string
  message?: string
  locale?: 'ar' | 'en'
}

async function lockLead(tx: Tx, id: string): Promise<LeadRow> {
  const row = await repo.lockLead(tx, id)
  if (!row) throw notFound('Lead')
  return row
}

async function lockCampaign(tx: Tx, id: string): Promise<CampaignRow> {
  const row = await repo.lockCampaign(tx, id)
  if (!row) throw notFound('Campaign')
  return row
}

/* ─────────────────────────────────────────── lead → opportunity convert */

/** Converts a lead into an opportunity. `created` is false when the lead was
 *  already converted and its existing opportunity is returned instead. */
export async function convertLead(
  tx: Tx,
  principal: Principal,
  id: string,
  input: LeadConvertBody,
  meta: AuditMeta = {},
): Promise<{ created: boolean; opportunity: OpportunityRow }> {
  /* Lock the lead for the length of the transaction so two concurrent
   * conversions cannot both pass the "not yet converted" check. */
  const lead = await lockLead(tx, id)

  /* Idempotent: a lead already converted returns its existing opportunity
   * rather than creating a second one — a replay is a no-op, not a 409. */
  if (lead.convertedOpportunityId) {
    const existing = await repo.findOpportunity(tx, lead.convertedOpportunityId)
    if (existing) return { created: false, opportunity: existing }
  }

  const opportunityId = ulid()
  const opportunity = await repo.insertOpportunity(tx, {
    id: opportunityId,
    orgId: principal.orgId,
    branchId: principal.branchId,
    name: lead.name,
    company: lead.company,
    valueHalalas: lead.valueHalalas,
    stage: input.stage ?? 'Discovery',
    probabilityPct: input.probabilityPct ?? lead.score ?? null,
    closeDate: input.closeDate ?? null,
    ownerName: input.ownerName ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!opportunity) throw notFound('Opportunity')

  const updatedLead = await repo.markLeadConverted(tx, lead.id, lead.version, {
    stage: 'converted',
    convertedOpportunityId: opportunityId,
    updatedBy: principal.userId,
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'lead',
    entityId: lead.id,
    before: { stage: lead.stage, convertedOpportunityId: lead.convertedOpportunityId },
    after: { stage: updatedLead?.stage ?? 'converted', convertedOpportunityId: opportunityId },
    reason: 'converted to opportunity',
    ...meta,
  })

  return { created: true, opportunity }
}

/* ──────────────────────────────────────────────────────── campaign send */

/** Dispatches a campaign to its provider and records the dispatch on it.
 *  A `MessagingUnavailable` from the transport propagates to the route. */
export async function sendCampaign(
  tx: Tx,
  principal: Principal,
  messaging: MessagingTransport,
  id: string,
  input: CampaignSendInput,
  meta: AuditMeta = {},
): Promise<{ updated: CampaignRow; dispatch: MessagingResult; segmentSend: CampaignSegmentSend | undefined }> {
  const campaign = await lockCampaign(tx, id)
  if (!SENDABLE_CHANNELS.includes(campaign.type as MessagingChannel)) {
    throw badRequest(
      `Only ${SENDABLE_CHANNELS.join('/')} campaigns can be sent from here — an "${campaign.type}" campaign has no provider to dispatch to.`,
      'type',
    )
  }
  /* The job has its audience, its consent check and its count of who was
   * written to; a second send from here would reach the same people twice. */
  if (campaign.scheduledAt) {
    throw conflict('This campaign is sent by its own schedule and cannot also be sent by hand.', {
      en: 'This campaign is sent by its own schedule and cannot also be sent by hand.',
      ar: 'تُرسل هذه الحملة في موعدها المجدول، ولا يمكن إرسالها يدوياً أيضاً.',
    })
  }
  if (campaign.status === 'completed') {
    throw badRequest('This campaign is already completed.', 'status')
  }

  /* A segment names the recipients: resolve its consent-filtered
   * audience for the campaign's channel now, inside this transaction,
   * so a consent withdrawn a minute ago is already out. Only the counts
   * leave this block — addresses go to the provider, never to the
   * response, the audit row or a log. */
  let recipients = input.recipients
  let segmentSend: CampaignSegmentSend | undefined
  if (input.segmentId) {
    const segment = await repo.findSegment(tx, input.segmentId, principal.orgId)
    if (!segment) throw notFound('Segment')
    const stored = segmentCriteria.safeParse(segment.criteria)
    if (!stored.success) {
      throw ruleViolated('This segment has typed-in rules but no criteria, so no audience can be computed. Edit it and choose criteria.', 'segmentId')
    }
    const channel = campaign.type as MessagingChannel
    const resolved = await audience(tx, principal.orgId, stored.data, channel)
    if (resolved.consented === 0) {
      throw ruleViolated('No customer in this segment may be marketed to on this channel — nothing to send.', 'segmentId')
    }
    if (resolved.consented > CAMPAIGN_SEND_RECIPIENTS_MAX) {
      throw ruleViolated(
        `This audience has ${resolved.consented} consented recipients and a send carries at most ${CAMPAIGN_SEND_RECIPIENTS_MAX}. Narrow the segment — sending in batches needs a queued job this build does not have.`,
        'segmentId',
      )
    }
    recipients = resolved.recipients.map((r) => r.address)
    segmentSend = {
      segmentId: segment.id,
      channel,
      matched: resolved.matched,
      consented: resolved.consented,
      dispatched: recipients.length,
    }
  }

  /* A single dispatch request, not one per recipient: the provider is
   * asked to send the campaign, and `reach`/`opens`/`clicks`/
   * `conversions` are left exactly as they were — nothing here invents
   * a count. */
  const dispatch = await messaging.dispatch({
    campaignId: campaign.id,
    campaignName: campaign.name,
    channel: campaign.type as MessagingChannel,
    recipients,
    message: input.message,
    locale: input.locale,
  })

  const updated = await repo.updateCampaign(tx, campaign.id, {
    status: campaign.status === 'draft' || campaign.status === 'scheduled' ? 'running' : campaign.status,
    lastDispatchedAt: new Date(dispatch.dispatchedAt),
    lastDispatchMock: dispatch.mock,
    updatedBy: principal.userId,
  })
  if (!updated) throw notFound('Campaign')

  await writeAudit(tx, {
    actor: principal,
    action: 'command',
    entity: 'campaign',
    entityId: campaign.id,
    after: {
      command: 'send',
      channel: campaign.type,
      mock: dispatch.mock,
      accepted: dispatch.accepted ?? null,
      refused: dispatch.refused ?? null,
      /* The consent arithmetic of a segment send — counts only, never
       * an address: the same discipline as the audience export audit. */
      ...(segmentSend
        ? { segmentId: segmentSend.segmentId, matched: segmentSend.matched, consented: segmentSend.consented, dispatched: segmentSend.dispatched }
        : {}),
    },
    ...meta,
  })

  return { updated, dispatch, segmentSend }
}
