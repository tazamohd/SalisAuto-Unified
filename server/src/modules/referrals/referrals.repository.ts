/** Referrals: every query behind the referral program — the program summary,
 *  the code and referral lists, issuing a code, recording a referral, and
 *  moving a referral to `rewarded` or `cancelled`.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so RLS
 *  already narrows the caller to the rows they may see) and returns rows, or
 *  `undefined` when nothing matched. The reward's ledger entry is written by
 *  the loyalty module, not here.
 */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { customers, loyaltyEntries, referralCodes, referrals } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type ReferralRow = typeof referrals.$inferSelect
export type ReferralCodeRow = typeof referralCodes.$inferSelect

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ──────────────────────────────────────────────────────────── program */

export async function programSummary(tx: Tx): Promise<Record<string, string | number | null> | undefined> {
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
  return summary
}

export interface CodeListRow {
  id: string
  code: string
  customer_id: string
  customer_name: string | null
  referrals: number
  created_at: string | Date
}

export function listCodes(tx: Tx, limit: number): Promise<CodeListRow[]> {
  return rows<CodeListRow>(
    tx,
    sql`
      select rc.id, rc.code, rc.customer_id, c.name as customer_name, rc.created_at,
             (select count(*)::int from ${referrals} r where r.referral_code_id = rc.id and r.deleted_at is null) as referrals
        from ${referralCodes} rc
        left join ${customers} c on c.id = rc.customer_id
       where rc.deleted_at is null
       order by rc.created_at desc
       limit ${limit}
    `,
  )
}

export interface ReferralListRow {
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
}

export function listReferrals(tx: Tx, limit: number): Promise<ReferralListRow[]> {
  return rows<ReferralListRow>(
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
       limit ${limit}
    `,
  )
}

/* ─────────────────────────────────────────────────────────────── codes */

/** The customer's live code, if they have one. */
export async function findLiveCodeForCustomer(tx: Tx, customerId: string): Promise<{ id: string } | undefined> {
  const [existing] = await tx
    .select({ id: referralCodes.id })
    .from(referralCodes)
    .where(and(eq(referralCodes.customerId, customerId), isNull(referralCodes.deletedAt)))
    .limit(1)
  return existing
}

/** Inserts a code. The service runs this inside a savepoint, so a unique
 *  violation does not abort the surrounding transaction. */
export async function insertCode(tx: Tx, values: typeof referralCodes.$inferInsert): Promise<ReferralCodeRow | undefined> {
  const [inserted] = await tx.insert(referralCodes).values(values).returning()
  return inserted
}

export async function findLiveCodeByText(tx: Tx, code: string): Promise<ReferralCodeRow | undefined> {
  const [codeRow] = await tx
    .select()
    .from(referralCodes)
    .where(and(eq(referralCodes.code, code), isNull(referralCodes.deletedAt)))
    .limit(1)
  return codeRow
}

/* ─────────────────────────────────────────────────────────── referrals */

/** A live, not-cancelled referral of this customer, if any. */
export async function findActiveReferralOf(tx: Tx, referredCustomerId: string): Promise<{ id: string } | undefined> {
  const [already] = await tx
    .select({ id: referrals.id })
    .from(referrals)
    .where(
      and(
        eq(referrals.referredCustomerId, referredCustomerId),
        isNull(referrals.deletedAt),
        sql`${referrals.status} <> 'cancelled'`,
      ),
    )
    .limit(1)
  return already
}

export async function insertReferral(tx: Tx, values: typeof referrals.$inferInsert): Promise<ReferralRow | undefined> {
  const [row] = await tx.insert(referrals).values(values).returning()
  return row
}

export async function findReferral(
  tx: Tx,
  id: string,
  options: { forUpdate?: boolean } = {},
): Promise<ReferralRow | undefined> {
  const base = tx
    .select()
    .from(referrals)
    .where(and(eq(referrals.id, id), isNull(referrals.deletedAt)))
    .limit(1)
  const found = options.forUpdate ? await base.for('update') : await base
  return found[0]
}

export async function updateReferral(
  tx: Tx,
  id: string,
  values: Partial<typeof referrals.$inferInsert>,
): Promise<ReferralRow | undefined> {
  const [updated] = await tx.update(referrals).set(values).where(eq(referrals.id, id)).returning()
  return updated
}
