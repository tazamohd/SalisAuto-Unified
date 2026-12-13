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
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  REFERRAL_CODE_ALPHABET,
  normalizeReferralCode,
  referralCodeCreate,
  referralCreate,
  referralReward,
} from '@salis/contract'
import { randomInt } from 'node:crypto'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { customers, loyaltyEntries, referralCodes, referrals } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { driverErrorOf, iso, num, parseBody, rows } from './crm-loyalty-common'
import { appendEntry, loadCustomer } from './loyalty'
import { assertTransition } from '../writers'

export interface ReferralDeps {
  db: Database
}

const LIST_LIMIT = 200
const CODE_LENGTH = 8

function newCode(): string {
  let code = ''
  for (let i = 0; i < CODE_LENGTH; i += 1) code += REFERRAL_CODE_ALPHABET[randomInt(REFERRAL_CODE_ALPHABET.length)]
  return code
}

type ReferralRow = typeof referrals.$inferSelect

async function loadReferral(tx: Tx, id: string, options: { forUpdate?: boolean } = {}): Promise<ReferralRow> {
  const base = tx
    .select()
    .from(referrals)
    .where(and(eq(referrals.id, id), isNull(referrals.deletedAt)))
    .limit(1)
  const found = options.forUpdate ? await base.for('update') : await base
  const row = found[0]
  if (!row) throw notFound('Referral')
  return row
}

function presentReferral(row: ReferralRow) {
  return {
    id: row.id,
    status: row.status,
    referrerCustomerId: row.referrerCustomerId,
    referredCustomerId: row.referredCustomerId,
    rewardEntryId: row.rewardEntryId ?? null,
    rewardedAt: iso(row.rewardedAt),
    createdAt: iso(row.createdAt) ?? '',
  }
}

export function registerReferralRoutes(app: FastifyInstance, deps: ReferralDeps): void {
  app.get('/crm/referrals', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      /* Whole-program counts (§A10) first, then the capped lists. */
      const [summary] = await rows<Record<string, string | number | null>>(
        tx,
        sql`
          select
            (select count(*)::int from ${referralCodes} where deleted_at is null)                 as codes,
            count(*)::int                                                                        as referrals,
            count(*) filter (where r.status = 'pending')::int                                    as pending,
            count(*) filter (where r.status = 'rewarded')::int                                   as rewarded,
            count(*) filter (where r.status = 'cancelled')::int                                  as cancelled,
            coalesce(sum(e.points) filter (where r.status = 'rewarded'), 0)::bigint              as reward_points,
            count(*) filter (where r.status = 'rewarded' and rv.id is not null)::int             as rewards_reversed
          from ${referrals} r
          left join ${loyaltyEntries} e on e.id = r.reward_entry_id
          left join ${loyaltyEntries} rv on rv.reverses_entry_id = r.reward_entry_id
          where r.deleted_at is null
        `,
      )

      const codes = await rows<{
        id: string
        code: string
        customer_id: string
        customer_name: string | null
        referrals: number
        created_at: string | Date
      }>(
        tx,
        sql`
          select rc.id, rc.code, rc.customer_id, c.name as customer_name, rc.created_at,
                 (select count(*)::int from ${referrals} r where r.referral_code_id = rc.id and r.deleted_at is null) as referrals
            from ${referralCodes} rc
            left join ${customers} c on c.id = rc.customer_id
           where rc.deleted_at is null
           order by rc.created_at desc
           limit ${LIST_LIMIT}
        `,
      )

      const list = await rows<{
        id: string
        status: string
        code: string
        referrer_id: string
        referrer_name: string | null
        referred_id: string
        referred_name: string | null
        reward_entry_id: string | null
        reward_points: number | null
        reward_reversed: boolean
        rewarded_at: string | Date | null
        created_at: string | Date
      }>(
        tx,
        sql`
          select r.id, r.status, rc.code,
                 r.referrer_customer_id as referrer_id, a.name as referrer_name,
                 r.referred_customer_id as referred_id, b.name as referred_name,
                 r.reward_entry_id, e.points as reward_points,
                 (rv.id is not null) as reward_reversed,
                 r.rewarded_at, r.created_at
            from ${referrals} r
            join ${referralCodes} rc on rc.id = r.referral_code_id
            left join ${customers} a on a.id = r.referrer_customer_id
            left join ${customers} b on b.id = r.referred_customer_id
            left join ${loyaltyEntries} e on e.id = r.reward_entry_id
            left join ${loyaltyEntries} rv on rv.reverses_entry_id = r.reward_entry_id
           where r.deleted_at is null
           order by r.created_at desc
           limit ${LIST_LIMIT}
        `,
      )

      return {
        summary: {
          codes: num(summary?.codes),
          referrals: num(summary?.referrals),
          pending: num(summary?.pending),
          rewarded: num(summary?.rewarded),
          cancelled: num(summary?.cancelled),
          rewardPoints: num(summary?.reward_points),
          rewardsReversed: num(summary?.rewards_reversed),
          /* Nothing records a conversion beyond the referral itself, and a
           * reward is points rather than money — named, not zeroed. */
          conversionTracked: false,
        },
        limit: LIST_LIMIT,
        codes: codes.map((row) => ({
          id: row.id,
          code: row.code,
          customerId: row.customer_id,
          customerName: row.customer_name,
          referrals: num(row.referrals),
          createdAt: iso(row.created_at) ?? '',
        })),
        referrals: list.map((row) => ({
          id: row.id,
          status: row.status,
          code: row.code,
          referrerCustomerId: row.referrer_id,
          referrerName: row.referrer_name,
          referredCustomerId: row.referred_id,
          referredName: row.referred_name,
          rewardEntryId: row.reward_entry_id,
          rewardPoints: row.reward_points == null ? null : num(row.reward_points),
          rewardReversed: Boolean(row.reward_reversed),
          rewardedAt: iso(row.rewarded_at),
          createdAt: iso(row.created_at) ?? '',
        })),
      }
    })
  })

  /* A code for a customer. One live code each; asking again is a 409. */
  app.post('/crm/referrals/codes', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'c')
    const input = parseBody(referralCodeCreate, request.body, 'Invalid referral code request.')

    const created = await withTenant(deps.db, principal, async (tx) => {
      const customer = await loadCustomer(tx, input.customerId)
      const [existing] = await tx
        .select({ id: referralCodes.id })
        .from(referralCodes)
        .where(and(eq(referralCodes.customerId, customer.id), isNull(referralCodes.deletedAt)))
        .limit(1)
      if (existing) throw conflict('That customer already has a referral code.')

      /* A collision on eight characters from a 30-letter alphabet is rare
       * enough that a clash is retried, not designed around. Each attempt
       * runs in a savepoint so a unique violation does not abort the
       * transaction the retry needs. */
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const code = newCode()
        try {
          const row = await tx.transaction(async (sp) => {
            const [inserted] = await sp
              .insert(referralCodes)
              .values({
                id: ulid(),
                orgId: principal.orgId,
                branchId: customer.branchId,
                customerId: customer.id,
                code,
                createdBy: principal.userId,
                updatedBy: principal.userId,
              })
              .returning()
            return inserted
          })
          if (!row) throw notFound('Referral code')
          await writeAudit(tx, {
            actor: principal,
            action: 'create',
            entity: 'referral_code',
            entityId: row.id,
            after: row,
            ...metaOf(request),
          })
          return { id: row.id, code: row.code, customerId: row.customerId, customerName: customer.name, referrals: 0, createdAt: iso(row.createdAt) ?? '' }
        } catch (error) {
          const driver = driverErrorOf(error)
          const name = driver?.constraint_name ?? driver?.constraint ?? ''
          if (driver?.code === '23505' && name === 'referral_codes_org_code_idx') continue
          if (driver?.code === '23505' && name === 'referral_codes_org_customer_idx') {
            throw conflict('That customer already has a referral code.')
          }
          throw error
        }
      }
      throw conflict('Could not issue a unique referral code; try again.')
    })

    reply.code(201)
    return created
  })

  /* A referral: the code a new customer came in with. */
  app.post('/crm/referrals', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'c')
    const input = parseBody(referralCreate, request.body, 'Invalid referral.')

    const created = await withTenant(deps.db, principal, async (tx) => {
      const code = normalizeReferralCode(input.code)
      const [codeRow] = await tx
        .select()
        .from(referralCodes)
        .where(and(eq(referralCodes.code, code), isNull(referralCodes.deletedAt)))
        .limit(1)
      if (!codeRow) throw notFound('Referral code')
      const referred = await loadCustomer(tx, input.referredCustomerId)
      if (referred.id === codeRow.customerId) {
        throw ruleViolated('A customer cannot refer themselves.', 'referredCustomerId')
      }
      const [already] = await tx
        .select({ id: referrals.id })
        .from(referrals)
        .where(
          and(
            eq(referrals.referredCustomerId, referred.id),
            isNull(referrals.deletedAt),
            sql`${referrals.status} <> 'cancelled'`,
          ),
        )
        .limit(1)
      if (already) throw conflict('That customer has already been referred.')

      const [row] = await tx
        .insert(referrals)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: referred.branchId,
          referralCodeId: codeRow.id,
          referrerCustomerId: codeRow.customerId,
          referredCustomerId: referred.id,
          status: 'pending',
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Referral')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'referral',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return presentReferral(row)
    })

    reply.code(201)
    return created
  })

  /* Reward a pending referral: points into the referrer's ledger. */
  app.post('/crm/referrals/:id/reward', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    const input = parseBody(referralReward, request.body, 'Invalid reward.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      /* Locked, so two reward clicks cannot both pass the pending check and
       * pay twice. */
      const referral = await loadReferral(tx, id, { forUpdate: true })
      if (referral.status !== 'pending') {
        throw conflict(`This referral is already ${referral.status}.`)
      }
      assertTransition('referral', referral.status, 'rewarded')
      const { entry, balance } = await appendEntry(tx, {
        principal,
        customerId: referral.referrerCustomerId,
        kind: 'earn',
        points: input.points,
        source: 'referral',
        note: input.note ?? `Referral reward ${referral.id}`,
        meta: metaOf(request),
      })
      const [updated] = await tx
        .update(referrals)
        .set({ status: 'rewarded', rewardEntryId: entry.id, rewardedAt: new Date(), updatedBy: principal.userId })
        .where(eq(referrals.id, referral.id))
        .returning()
      if (!updated) throw notFound('Referral')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'referral',
        entityId: referral.id,
        before: { status: referral.status },
        after: { status: 'rewarded', rewardEntryId: entry.id, points: input.points },
        ...metaOf(request),
      })
      return { referral: presentReferral(updated), rewardEntryId: entry.id, referrerBalance: balance }
    })
  })

  app.post('/crm/referrals/:id/cancel', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const referral = await loadReferral(tx, id, { forUpdate: true })
      if (referral.status !== 'pending') {
        throw conflict(`Only a pending referral can be cancelled; this one is ${referral.status}.`)
      }
      assertTransition('referral', referral.status, 'cancelled')
      const [updated] = await tx
        .update(referrals)
        .set({ status: 'cancelled', updatedBy: principal.userId })
        .where(eq(referrals.id, referral.id))
        .returning()
      if (!updated) throw notFound('Referral')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'referral',
        entityId: referral.id,
        before: { status: referral.status },
        after: { status: 'cancelled' },
        ...metaOf(request),
      })
      return presentReferral(updated)
    })
  })
}
