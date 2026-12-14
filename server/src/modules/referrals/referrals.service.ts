/** Referrals (BLK-013 wave 2, pack AG): a code per customer, the referrals
 *  made with it, and the reward — paid into the loyalty ledger.
 *
 *  A reward is a ledger entry, not a number on the referral: rewarding appends
 *  an `earn` entry through the loyalty module's `appendEntry` (the same locked
 *  path every ledger write takes) and records its id on the referral. Queries
 *  live in `referrals.repository.ts`; the `crm` grants are checked by the route.
 */
import { randomInt } from 'node:crypto'
import { ulid } from 'ulid'
import {
  REFERRAL_CODE_ALPHABET,
  normalizeReferralCode,
  type ReferralCodeCreate,
  type ReferralCreate,
  type ReferralReward,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { driverErrorOf } from '../../db/driver-error'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { appendEntry, loadCustomer } from '../loyalty/loyalty.service'
import { assertTransition } from '../../writers/writers'
import * as repo from './referrals.repository'
import type { ReferralRow } from './referrals.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const LIST_LIMIT = 200
const CODE_LENGTH = 8

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null
  return new Date(value).toISOString()
}

function newCode(): string {
  let code = ''
  for (let i = 0; i < CODE_LENGTH; i += 1) code += REFERRAL_CODE_ALPHABET[randomInt(REFERRAL_CODE_ALPHABET.length)]
  return code
}

async function loadReferral(tx: Tx, id: string, options: { forUpdate?: boolean } = {}): Promise<ReferralRow> {
  const row = await repo.findReferral(tx, id, options)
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

/* ──────────────────────────────────────────────────────────── program */

/** The program page: whole-program counts (§A10) first, then the capped lists. */
export async function overview(tx: Tx) {
  const summary = await repo.programSummary(tx)
  const codes = await repo.listCodes(tx, LIST_LIMIT)
  const list = await repo.listReferrals(tx, LIST_LIMIT)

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
}

/* ─────────────────────────────────────────────────────────────── codes */

/** A code for a customer. One live code each; asking again is a 409. */
export async function issueCode(tx: Tx, principal: Principal, input: ReferralCodeCreate, meta: AuditMeta = {}) {
  const customer = await loadCustomer(tx, input.customerId)
  const existing = await repo.findLiveCodeForCustomer(tx, customer.id)
  if (existing) throw conflict('That customer already has a referral code.')

  /* A collision on eight characters from a 30-letter alphabet is rare
   * enough that a clash is retried, not designed around. Each attempt
   * runs in a savepoint so a unique violation does not abort the
   * transaction the retry needs. */
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = newCode()
    try {
      const row = await tx.transaction((sp) =>
        repo.insertCode(sp, {
          id: ulid(),
          orgId: principal.orgId,
          branchId: customer.branchId,
          customerId: customer.id,
          code,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        }),
      )
      if (!row) throw notFound('Referral code')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'referral_code',
        entityId: row.id,
        after: row,
        ...meta,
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
}

/* ─────────────────────────────────────────────────────────── referrals */

/** A referral: the code a new customer came in with. */
export async function recordReferral(tx: Tx, principal: Principal, input: ReferralCreate, meta: AuditMeta = {}) {
  const code = normalizeReferralCode(input.code)
  const codeRow = await repo.findLiveCodeByText(tx, code)
  if (!codeRow) throw notFound('Referral code')
  const referred = await loadCustomer(tx, input.referredCustomerId)
  if (referred.id === codeRow.customerId) {
    throw ruleViolated('A customer cannot refer themselves.', 'referredCustomerId')
  }
  const already = await repo.findActiveReferralOf(tx, referred.id)
  if (already) throw conflict('That customer has already been referred.')

  const row = await repo.insertReferral(tx, {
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
  if (!row) throw notFound('Referral')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'referral',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return presentReferral(row)
}

/** Reward a pending referral: points into the referrer's ledger. */
export async function rewardReferral(
  tx: Tx,
  principal: Principal,
  id: string,
  input: ReferralReward,
  meta: AuditMeta = {},
) {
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
    meta,
  })
  const updated = await repo.updateReferral(tx, referral.id, {
    status: 'rewarded',
    rewardEntryId: entry.id,
    rewardedAt: new Date(),
    updatedBy: principal.userId,
  })
  if (!updated) throw notFound('Referral')
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'referral',
    entityId: referral.id,
    before: { status: referral.status },
    after: { status: 'rewarded', rewardEntryId: entry.id, points: input.points },
    ...meta,
  })
  return { referral: presentReferral(updated), rewardEntryId: entry.id, referrerBalance: balance }
}

export async function cancelReferral(tx: Tx, principal: Principal, id: string, meta: AuditMeta = {}) {
  const referral = await loadReferral(tx, id, { forUpdate: true })
  if (referral.status !== 'pending') {
    throw conflict(`Only a pending referral can be cancelled; this one is ${referral.status}.`)
  }
  assertTransition('referral', referral.status, 'cancelled')
  const updated = await repo.updateReferral(tx, referral.id, { status: 'cancelled', updatedBy: principal.userId })
  if (!updated) throw notFound('Referral')
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'referral',
    entityId: referral.id,
    before: { status: referral.status },
    after: { status: 'cancelled' },
    ...meta,
  })
  return presentReferral(updated)
}
