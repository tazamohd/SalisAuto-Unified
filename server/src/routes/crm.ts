/** CRM actions that are more than a plain collection write.
 *
 *  The writable CRM collections (leads, opportunities, campaigns, tasks,
 *  feedback) go through the generic router. What lives here are the actions
 *  that need more than a column update: converting a lead into an
 *  opportunity, and dispatching an sms/whatsapp campaign to its provider.
 */
import { and, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import { CAMPAIGN_SEND_RECIPIENTS_MAX, leadConvertBody, segmentCriteria, type CampaignSegmentSend } from '@salis/contract'
import { z } from 'zod'
import { writeAudit } from '../audit/audit'
import { audience } from '../crm/segments'
import { campaigns, leads, opportunities, segments } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { MessagingUnavailable, type MessagingChannel, type MessagingTransport } from '../integrations/messaging'
import { presentRow, type RouteDeps } from './collections'

export interface CrmRouteDeps extends RouteDeps {
  messaging: MessagingTransport
}

function opportunityDef() {
  const def = collectionByKey('opportunities')
  if (!def) throw new Error('collection "opportunities" is not registered')
  return def
}

function campaignDef() {
  const def = collectionByKey('campaigns')
  if (!def) throw new Error('collection "campaigns" is not registered')
  return def
}

const SENDABLE_CHANNELS: readonly MessagingChannel[] = ['sms', 'whatsapp']

/** What a live dispatch needs that the campaign row does not carry: who to
 *  send to and what to say. Optional because the mock needs neither; the live
 *  transport refuses without them. Capped per request — a send is a sequence
 *  of provider calls inside the request, and a list of thousands belongs in a
 *  queued job this build does not have.
 *
 *  `segmentId` is the other way to name the recipients: a saved customer
 *  segment (V5-SEG), whose consent-filtered audience for the campaign's
 *  channel is resolved fresh inside this request by `crm/segments.ts` — the
 *  one place the consent rule lives. Addresses never pass through the client. */
const campaignSendBody = z
  .object({
    recipients: z
      .array(z.string().trim().min(3).max(40))
      .max(CAMPAIGN_SEND_RECIPIENTS_MAX, `At most ${CAMPAIGN_SEND_RECIPIENTS_MAX} recipients per send.`)
      .optional(),
    segmentId: z.string().trim().min(1).max(40).optional(),
    message: z.string().trim().min(1).max(600).optional(),
    locale: z.enum(['ar', 'en']).optional(),
  })
  .strict()
  .refine((body) => !(body.recipients && body.segmentId), {
    message: 'Name recipients or a segment, not both.',
    path: ['segmentId'],
  })

/** 503 with the messaging dependency named, matching the OTP/OBD envelopes. */
function unavailable(reply: FastifyReply, request: FastifyRequest, error: MessagingUnavailable) {
  request.log.warn({ path: request.url }, error.message)
  return reply.code(503).send({
    error: {
      code: 'external_dependency_unavailable',
      message: `${error.message} ${error.detail}`,
      requestId: request.id,
    },
  })
}

export function registerCrmRoutes(app: FastifyInstance, deps: CrmRouteDeps): void {
  /* --------------------------------------------- lead → opportunity convert */
  app.post('/crm/leads/:id/convert', async (request, reply) => {
    const principal = principalOf(request)
    /* Conversion creates an opportunity and edits the lead, so it needs both
     * grants — checked before the body is read, so an under-privileged caller
     * learns nothing about the shape. */
    requirePermission(principal, 'crm', 'c')
    requirePermission(principal, 'crm', 'e')

    const parsed = leadConvertBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid conversion.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    const result = await withTenant(deps.db, principal, async (tx) => {
      /* Lock the lead for the length of the transaction so two concurrent
       * conversions cannot both pass the "not yet converted" check. */
      const lead = await loadLead(tx, id, { forUpdate: true })

      /* Idempotent: a lead already converted returns its existing opportunity
       * rather than creating a second one — a replay is a no-op, not a 409. */
      if (lead.convertedOpportunityId) {
        const [existing] = await tx
          .select()
          .from(opportunities)
          .where(and(eq(opportunities.id, lead.convertedOpportunityId), isNull(opportunities.deletedAt)))
          .limit(1)
        if (existing) {
          return {
            status: 200,
            body: presentRow(opportunityDef(), principal, existing as Record<string, unknown>),
          }
        }
      }

      const opportunityId = ulid()
      const [opportunity] = await tx
        .insert(opportunities)
        .values({
          id: opportunityId,
          orgId: principal.orgId,
          branchId: principal.branchId,
          name: lead.name,
          company: lead.company,
          valueHalalas: lead.valueHalalas,
          stage: parsed.data.stage ?? 'Discovery',
          probabilityPct: parsed.data.probabilityPct ?? lead.score ?? null,
          closeDate: parsed.data.closeDate ?? null,
          ownerName: parsed.data.ownerName ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!opportunity) throw notFound('Opportunity')

      const [updatedLead] = await tx
        .update(leads)
        .set({
          stage: 'converted',
          convertedOpportunityId: opportunityId,
          updatedBy: principal.userId,
        })
        .where(and(eq(leads.id, lead.id), eq(leads.version, lead.version)))
        .returning()

      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'lead',
        entityId: lead.id,
        before: { stage: lead.stage, convertedOpportunityId: lead.convertedOpportunityId },
        after: { stage: updatedLead?.stage ?? 'converted', convertedOpportunityId: opportunityId },
        reason: 'converted to opportunity',
        ...metaOf(request),
      })

      return {
        status: 201,
        body: presentRow(opportunityDef(), principal, opportunity as Record<string, unknown>),
      }
    })

    reply.code(result.status)
    return result.body
  })

  /* -------------------------------------------------------- campaign send */
  /* Dispatch is a campaign action distinct from editing its fields, so it is
   * gated the same as the fields it changes: `crm:e`. */
  app.post('/crm/campaigns/:id/send', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    const { id } = request.params as { id: string }
    const parsed = campaignSendBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid send request.', issue?.path.join('.'))
    }
    const input = parsed.data

    try {
      const result = await withTenant(deps.db, principal, async (tx) => {
        const campaign = await loadCampaign(tx, id, { forUpdate: true })
        if (!SENDABLE_CHANNELS.includes(campaign.type as MessagingChannel)) {
          throw badRequest(
            `Only ${SENDABLE_CHANNELS.join('/')} campaigns can be sent from here — an "${campaign.type}" campaign has no provider to dispatch to.`,
            'type',
          )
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
          const [segment] = await tx
            .select()
            .from(segments)
            .where(and(eq(segments.id, input.segmentId), eq(segments.orgId, principal.orgId), isNull(segments.deletedAt)))
            .limit(1)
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
        const dispatch = await deps.messaging.dispatch({
          campaignId: campaign.id,
          campaignName: campaign.name,
          channel: campaign.type as MessagingChannel,
          recipients,
          message: input.message,
          locale: input.locale,
        })

        const [updated] = await tx
          .update(campaigns)
          .set({
            status: campaign.status === 'draft' || campaign.status === 'scheduled' ? 'running' : campaign.status,
            lastDispatchedAt: new Date(dispatch.dispatchedAt),
            lastDispatchMock: dispatch.mock,
            updatedBy: principal.userId,
          })
          .where(eq(campaigns.id, campaign.id))
          .returning()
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
          ...metaOf(request),
        })

        const row = presentRow(campaignDef(), principal, updated as Record<string, unknown>)
        /* Accepted by the provider, not delivered: delivery reports land in
         * `message_deliveries` via the Unifonic webhook, and `reach` is left
         * alone rather than filled with a number nobody measured. */
        const withDispatch =
          dispatch.accepted === undefined
            ? (row as Record<string, unknown>)
            : { ...(row as Record<string, unknown>), dispatch: { accepted: dispatch.accepted, refused: dispatch.refused ?? 0, mock: dispatch.mock } }
        return segmentSend ? { ...withDispatch, segment: segmentSend } : withDispatch
      })
      return result
    } catch (error) {
      if (error instanceof MessagingUnavailable) return unavailable(reply, request, error)
      throw error
    }
  })
}

type LeadRow = typeof leads.$inferSelect

async function loadLead(tx: Tx, id: string, options: { forUpdate?: boolean } = {}): Promise<LeadRow> {
  const base = tx
    .select()
    .from(leads)
    .where(and(eq(leads.id, id), isNull(leads.deletedAt)))
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Lead')
  return row
}

type CampaignRow = typeof campaigns.$inferSelect

async function loadCampaign(tx: Tx, id: string, options: { forUpdate?: boolean } = {}): Promise<CampaignRow> {
  const base = tx
    .select()
    .from(campaigns)
    .where(and(eq(campaigns.id, id), isNull(campaigns.deletedAt)))
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Campaign')
  return row
}
