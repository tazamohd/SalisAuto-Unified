/** The campaigns page (BOARD-030).
 *
 *    GET  /crm/campaign-overview                        `crm:v`
 *    GET  /crm/campaign-audience?groups=&make=          `crm:v`
 *    POST /crm/campaign-sends                           `crm:e`
 *    POST /crm/campaign-sends/:id/cancel                `crm:e`
 *    PUT  /crm/campaign-automations/:kind { enabled }   `crm:e`, every branch
 *
 *  Nothing is sent from here: a campaign is saved with its time, and
 *  `jobs/campaign-sends.ts` sends it. The rules live in
 *  `modules/campaigns/campaigns.service.ts`.
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { campaignAudienceQuery, campaignAutomationSwitch, campaignSchedule } from '@salis/contract'
import { CAMPAIGN_AUTOMATIONS, type CampaignAutomation } from '@salis/contract/rules'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { notFound } from '../http/errors'
import { MessagingUnavailable } from '../integrations/messaging'
import * as campaigns from '../modules/campaigns/campaigns.service'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { messagingUnavailable, parseBody, requireStaff } from './crm-loyalty-common'

export interface CampaignRouteDeps extends RouteDeps {
  sender: campaigns.CampaignSender
}

/** Runs `work`, answering 503 with what is missing when no message can go out. */
async function orUnavailable<T>(request: FastifyRequest, reply: FastifyReply, work: () => Promise<T>) {
  try {
    return await work()
  } catch (error) {
    if (error instanceof MessagingUnavailable) return messagingUnavailable(reply, request, error)
    throw error
  }
}

export function registerCampaignRoutes(app: FastifyInstance, deps: CampaignRouteDeps): void {
  const reader = (request: FastifyRequest, action: 'v' | 'e') => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', action)
    requireStaff(principal)
    return principal
  }

  app.get('/crm/campaign-overview', async (request) => {
    const principal = reader(request, 'v')
    return withTenant(deps.db, principal, (tx) => campaigns.overview(tx, principal, deps.sender))
  })

  app.get('/crm/campaign-audience', async (request) => {
    const principal = reader(request, 'v')
    const audience = parseBody(campaignAudienceQuery, request.query, 'Choose who the campaign is for.')
    return withTenant(deps.db, principal, (tx) => campaigns.audienceCount(tx, principal, audience))
  })

  app.post('/crm/campaign-sends', async (request, reply) => {
    const principal = reader(request, 'e')
    const input = parseBody(campaignSchedule, request.body, 'Invalid campaign.')
    return orUnavailable(request, reply, async () => {
      const saved = await withTenant(deps.db, principal, (tx) =>
        campaigns.schedule(tx, principal, deps.sender, input, metaOf(request)),
      )
      reply.code(201)
      return saved
    })
  })

  app.post('/crm/campaign-sends/:id/cancel', async (request, reply) => {
    const principal = reader(request, 'e')
    const { id } = request.params as { id: string }
    await withTenant(deps.db, principal, (tx) => campaigns.cancel(tx, principal, id, metaOf(request)))
    return reply.code(204).send()
  })

  app.put('/crm/campaign-automations/:kind', async (request, reply) => {
    const principal = reader(request, 'e')
    const { kind } = request.params as { kind: string }
    if (!(CAMPAIGN_AUTOMATIONS as readonly string[]).includes(kind)) throw notFound('Campaign')
    const { enabled } = parseBody(campaignAutomationSwitch, request.body, 'Say whether it is on or off.')
    return orUnavailable(request, reply, async () => {
      await withTenant(deps.db, principal, (tx) =>
        campaigns.switchAutomation(tx, principal, deps.sender, kind as CampaignAutomation, enabled, metaOf(request)),
      )
      return { kind, enabled }
    })
  })
}
