/** The referral program: a code per customer, the referrals made with it, and
 *  the reward — paid into the loyalty ledger (BLK-013 wave 2, pack AG).
 *
 *  `Referral-Program` was a declarative feature page whose four tiles were
 *  literal zeros ("Converted", "Pending Reward", "Rewards Paid SAR 0.00") over
 *  nothing. Two tables now back it (`drizzle/0044_crm_loyalty.sql`):
 *
 *    referral_codes   one live code per customer, unique per org
 *    referrals        who referred whom, through which code, and — once
 *                     rewarded — the loyalty ledger entry that paid for it
 *
 *  **A reward is a ledger entry, not a number on the referral.** Rewarding
 *  appends an `earn` entry with `source = 'referral'` for the referrer through
 *  the same locked path every ledger write takes (`appendEntry`), and records
 *  its id on the referral. `rewarded` and a reward entry imply each other (a
 *  CHECK). If the reward is later reversed in the ledger, the referral stays
 *  `rewarded` — it was — and the response says the reward was reversed,
 *  because that is the ledger's fact to report, not the referral's to hide.
 *
 *  What is deliberately absent: a conversion rate, and a money value for
 *  rewards. Nothing records that a referred customer "converted" beyond being
 *  referred — they are already a customer row when they are referred — and a
 *  reward is points, not SAR. The summary counts referrals by status and sums
 *  reward points; it invents neither figure.
 *
 *  RBAC: `crm` — view `v`, issue a code or record a referral `c`, reward or
 *  cancel `e` (it moves points).
 *
 *  The rules live in `modules/referrals/referrals.service.ts`; the queries in
 *  `modules/referrals/referrals.repository.ts`.
 */
import type { FastifyInstance } from 'fastify'
import { referralCodeCreate, referralCreate, referralReward } from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { parseBody } from './crm-loyalty-common'
import * as referrals from '../modules/referrals/referrals.service'

export interface ReferralDeps {
  db: Database
}

export function registerReferralRoutes(app: FastifyInstance, deps: ReferralDeps): void {
  app.get('/crm/referrals', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    return withTenant(deps.db, principal, (tx) => referrals.overview(tx))
  })

  /* A code for a customer. One live code each; asking again is a 409. */
  app.post('/crm/referrals/codes', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'c')
    const input = parseBody(referralCodeCreate, request.body, 'Invalid referral code request.')

    const created = await withTenant(deps.db, principal, (tx) =>
      referrals.issueCode(tx, principal, input, metaOf(request)),
    )

    reply.code(201)
    return created
  })

  /* A referral: the code a new customer came in with. */
  app.post('/crm/referrals', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'c')
    const input = parseBody(referralCreate, request.body, 'Invalid referral.')

    const created = await withTenant(deps.db, principal, (tx) =>
      referrals.recordReferral(tx, principal, input, metaOf(request)),
    )

    reply.code(201)
    return created
  })

  /* Reward a pending referral: points into the referrer's ledger. */
  app.post('/crm/referrals/:id/reward', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    const input = parseBody(referralReward, request.body, 'Invalid reward.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, (tx) => referrals.rewardReferral(tx, principal, id, input, metaOf(request)))
  })

  app.post('/crm/referrals/:id/cancel', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => referrals.cancelReferral(tx, principal, id, metaOf(request)))
  })
}
