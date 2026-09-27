/** The loyalty ledger's derivations (BLK-013 wave 2, pack AG).
 *
 *  `loyalty_entries` is append-only (a trigger refuses UPDATE/DELETE); what a
 *  customer "has" is always a sum over it, computed here, never a stored
 *  column that could disagree with its history:
 *
 *   - balance           Σ points
 *   - lifetime earned   Σ points of earns and positive adjustments — what a
 *                       tier is reached by, so redeeming never demotes anyone
 *   - expirable         points earned before the expiry cutoff that later
 *                       debits have not already consumed, oldest first:
 *                       max(0, Σ credits older than the cutoff − Σ |debits|).
 *                       Never more than the balance, because the older credits
 *                       are a subset of all credits.
 *
 *  The configured values come from ORG_DECISIONS (D-140..D-143) and have no
 *  defaults: with the earn rate unset nothing is earned automatically, with
 *  the point value unset a balance has no money value and nothing can be
 *  redeemed for money, with no tiers there is no tier, with no expiry nothing
 *  expires.
 */
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { LoyaltyTier } from '@salis/contract'
import { loyaltyEntries } from './db/schema'
import type { Principal, Tx } from './db/tenant'
import { readOrgDecision } from './routes/org-decisions'

async function rows<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

export interface LoyaltyConfig {
  earnHalalasPerPoint: number | null
  pointValueHalalas: number | null
  tiers: LoyaltyTier[] | null
  expiryDays: number | null
}

export async function loyaltyConfig(tx: Tx, orgId: string): Promise<LoyaltyConfig> {
  const [earnHalalasPerPoint, pointValueHalalas, tiers, expiryDays] = await Promise.all([
    readOrgDecision(tx, orgId, 'portal.loyaltyEarnHalalasPerPoint'),
    readOrgDecision(tx, orgId, 'portal.loyaltyPointValueHalalas'),
    readOrgDecision(tx, orgId, 'portal.loyaltyTiers'),
    readOrgDecision(tx, orgId, 'portal.loyaltyPointsExpiryDays'),
  ])
  return {
    earnHalalasPerPoint: earnHalalasPerPoint as number | null,
    pointValueHalalas: pointValueHalalas as number | null,
    tiers: tiers ? [...(tiers as LoyaltyTier[])].sort((a, b) => a.minPoints - b.minPoints) : null,
    expiryDays: expiryDays as number | null,
  }
}

/** Which configured tier `lifetimeEarned` reaches, and the next one up. Null
 *  when no tiers are configured, or none is reached yet. */
export function tierFor(tiers: LoyaltyTier[] | null, lifetimeEarned: number) {
  if (!tiers) return { tier: null, next: null }
  let tier: LoyaltyTier | null = null
  let next: LoyaltyTier | null = null
  for (const candidate of tiers) {
    if (lifetimeEarned >= candidate.minPoints) tier = candidate
    else if (!next) next = candidate
  }
  return { tier, next }
}

export interface LoyaltyStanding {
  balance: number
  lifetimeEarned: number
  redeemed: number
  expired: number
  expirable: number | null
}

/** One customer's standing, summed from the ledger under the caller's RLS.
 *  `expiryDays` null → `expirable` null (nothing expires). */
export async function standingOf(tx: Tx, customerId: string, expiryDays: number | null): Promise<LoyaltyStanding> {
  const [row] = await rows<{
    balance: string | number
    lifetime_earned: string | number
    redeemed: string | number
    expired: string | number
    debits: string | number
    old_credits: string | number | null
  }>(
    tx,
    sql`select coalesce(sum(points), 0)::bigint as balance,
               coalesce(sum(points) filter (where points > 0), 0)::bigint as lifetime_earned,
               coalesce(-sum(points) filter (where kind = 'redeem'), 0)::bigint as redeemed,
               coalesce(-sum(points) filter (where kind = 'expire'), 0)::bigint as expired,
               coalesce(-sum(points) filter (where points < 0), 0)::bigint as debits,
               case when ${expiryDays}::int is null then null
                    else coalesce(sum(points) filter (
                      where points > 0 and created_at < now() - make_interval(days => ${expiryDays}::int)), 0)::bigint
               end as old_credits
          from ${loyaltyEntries}
         where customer_id = ${customerId}`,
  )
  const balance = num(row?.balance)
  const oldCredits = row?.old_credits == null ? null : num(row.old_credits)
  return {
    balance,
    lifetimeEarned: num(row?.lifetime_earned),
    redeemed: num(row?.redeemed),
    expired: num(row?.expired),
    expirable: oldCredits === null ? null : Math.max(0, Math.min(balance, oldCredits - num(row?.debits))),
  }
}

/** Serialises every balance-changing write for one customer. Two redemptions
 *  arriving together would otherwise both read the same balance and both
 *  pass; the second now waits for the first to commit, then re-reads. A
 *  transaction-scoped advisory lock rather than `SELECT … FOR UPDATE` on the
 *  customer row, so a role that may read a customer but not edit one can still
 *  be serialised. */
export async function lockLoyaltyAccount(tx: Tx, customerId: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`loyalty:${customerId}`}, 0))`)
}

/** Points an invoice total earns at the configured rate, floored — one
 *  division, at the boundary, on integers. */
export function pointsFor(totalHalalas: number, earnHalalasPerPoint: number): number {
  return Math.floor(totalHalalas / earnHalalasPerPoint)
}

/** Called by the payment route when an invoice becomes fully paid. Earns the
 *  invoice's points for its customer if — and only if — the organization has
 *  configured an earn rate (D-140). The unique index on (org, invoice) where
 *  kind = 'earn' makes a second award for the same invoice a no-op, whichever
 *  path (this, or a manual earn) got there first. Returns the points earned,
 *  or null when nothing was earned and why. */
export async function earnForPaidInvoice(
  tx: Tx,
  principal: Principal,
  invoice: { id: string; code: string; customerId: string | null; totalHalalas: number },
): Promise<{ points: number } | { skipped: 'no_customer' | 'not_configured' | 'zero_points' | 'already_earned' }> {
  if (!invoice.customerId) return { skipped: 'no_customer' }
  const rate = await readOrgDecision(tx, principal.orgId, 'portal.loyaltyEarnHalalasPerPoint')
  if (rate === null) return { skipped: 'not_configured' }
  const points = pointsFor(invoice.totalHalalas, rate as number)
  if (points <= 0) return { skipped: 'zero_points' }
  const inserted = await rows<{ id: string }>(
    tx,
    sql`insert into ${loyaltyEntries}
          (id, org_id, branch_id, customer_id, kind, points, invoice_id, reason, actor_name, created_by, updated_by)
        values (${ulid()}, ${principal.orgId}, null, ${invoice.customerId}, 'earn', ${points}, ${invoice.id},
                ${`Invoice ${invoice.code} paid`}, ${principal.name ?? principal.role}, ${principal.userId}, ${principal.userId})
        on conflict (org_id, invoice_id) where kind = 'earn' do nothing
        returning id`,
  )
  return inserted.length ? { points } : { skipped: 'already_earned' }
}
