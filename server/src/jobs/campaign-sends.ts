/** Sends campaigns when their time comes, and the ones that send themselves
 *  (BOARD-030). The rules are in `modules/campaigns/campaigns.service.ts`.
 *
 *  **Discovery is cross-tenant and runs under one narrow, named grant**, the
 *  arrangement `drizzle/0119` made for the expiry sweep. The
 *  `campaign-send-job` principal may read `campaign_settings` and nothing else:
 *  an organization id, three switches and two times, and nothing about any
 *  customer. It can write nothing. The work then runs under each
 *  organization's own tenant context. The user id is not a ULID, so no
 *  signed-in request can carry it, and no tenant has the placeholder org id.
 *
 *  Every minute, under a lease, so one API replica sends at a time. An
 *  organization sends at most `PER_TICK` messages a tick and the rest wait for
 *  the next, so a long campaign does not hold up another workshop's.
 */
import type { FastifyBaseLogger } from 'fastify'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { findDueOrgs } from '../modules/campaigns/campaigns.repository'
import { prepareOrg, sendWaiting, settleOrg, type CampaignSender } from '../modules/campaigns/campaigns.service'
import { withJobLease } from './lease'

export const CAMPAIGN_TICK_MS = 60 * 1000
const BATCH = 50
const PER_TICK = 200

export interface CampaignJobDeps {
  db: Database
  log: FastifyBaseLogger
  sender: CampaignSender
}

export const campaignDiscoveryPrincipal: Principal = {
  userId: 'campaign-send-job',
  orgId: '00000000000000000000000000',
  branchId: null,
  role: 'customer',
  scope: 'external',
  name: 'campaign discovery',
}

export interface CampaignTick {
  orgs: number
  sent: number
  refused: number
  skipped: number
  failed: number
}

/** One tick. A workshop that fails does not stop the others. */
export async function runCampaignTick(deps: CampaignJobDeps, now: Date = new Date()): Promise<CampaignTick> {
  const total: CampaignTick = { orgs: 0, sent: 0, refused: 0, skipped: 0, failed: 0 }
  await withJobLease(deps.db, 'campaign-sends', async () => {
    /* No organization's day is later than the one after the UTC day; each one's
     * own calendar decides in `prepareOrg`. */
    const latestDay = new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10)
    const due = await withTenant(deps.db, campaignDiscoveryPrincipal, (tx) => findDueOrgs(tx, now, latestDay))
    for (const orgId of due) {
      total.orgs += 1
      try {
        await prepareOrg(deps.db, orgId, deps.sender, now)
        const count = { sent: 0, refused: 0, skipped: 0 }
        for (let taken = 0; taken < PER_TICK; taken += BATCH) {
          const batch = await sendWaiting(deps.db, orgId, deps.sender, BATCH, now)
          count.sent += batch.sent
          count.refused += batch.refused
          count.skipped += batch.skipped
          if (batch.sent + batch.refused + batch.skipped === 0) break
        }
        await settleOrg(deps.db, orgId, now)
        total.sent += count.sent
        total.refused += count.refused
        total.skipped += count.skipped
        if (count.sent + count.refused + count.skipped > 0) deps.log.info({ orgId, ...count }, 'campaign messages handled')
      } catch (error) {
        total.failed += 1
        deps.log.error({ err: error, orgId }, 'campaign sending failed')
      }
    }
  })
  return total
}

export interface CampaignScheduler {
  stop(): void
}

export function startCampaignScheduler(deps: CampaignJobDeps): CampaignScheduler {
  const handle = setInterval(() => {
    void runCampaignTick(deps).catch((error) => {
      deps.log.error({ err: error }, 'campaign tick crashed')
    })
  }, CAMPAIGN_TICK_MS)
  handle.unref?.()
  return {
    stop() {
      clearInterval(handle)
    },
  }
}
