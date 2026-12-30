/** CRM actions that are more than a plain collection write.
 *
 *  The writable CRM collections (leads, opportunities, campaigns, tasks,
 *  feedback) go through the generic router. What lives here are the actions
 *  that need more than a column update: converting a lead into an
 *  opportunity, and dispatching an sms/whatsapp campaign to its provider.
 *
 *  The rules live in `modules/crm/crm.service.ts` and the queries in
 *  `modules/crm/crm.repository.ts`; this file parses, checks the grants and
 *  presents.
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { CAMPAIGN_SEND_RECIPIENTS_MAX, leadConvertBody } from '@salis/contract'
import { z } from 'zod'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { MessagingUnavailable, type MessagingTransport } from '../integrations/messaging'
import * as crm from '../modules/crm/crm.service'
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
      const { created, opportunity } = await crm.convertLead(tx, principal, id, parsed.data, metaOf(request))
      return {
        status: created ? 201 : 200,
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
        const { updated, dispatch, segmentSend } = await crm.sendCampaign(
          tx,
          principal,
          deps.messaging,
          id,
          input,
          metaOf(request),
        )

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
