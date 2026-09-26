/** CRM, loyalty and customer channels (BLK-013 wave 2, pack AG,
 *  `drizzle/0036_crm_loyalty_channels.sql`).
 *
 *  Every lifecycle here is an explicit transition table, enforced by the
 *  server (`server/src/routes/crm-channels.ts`, `routes/refunds.ts`), not by
 *  which buttons a screen happens to show. Every timestamp and actor a
 *  transition stamps is derived by the server and never accepted as input, and
 *  so is every figure a ledger can answer: a loyalty balance, a redemption's
 *  value, a refund's remainder, the customer a refund belongs to. */
import { z } from 'zod'
import { halalas, isoDateTime, nonEmpty, ulid } from '../primitives'

/* ----------------------------------------------------------------- loyalty */

export const loyaltyEntryKind = z.enum(['earn', 'redeem', 'adjust', 'expire'])
export type LoyaltyEntryKind = z.infer<typeof loyaltyEntryKind>

/** One tier of the programme: reached once a customer's *lifetime earned*
 *  points reach `minPoints`. The org's own names; nothing here invents one. */
export const loyaltyTier = z
  .object({
    name: z.string().trim().min(1).max(40),
    minPoints: z.number().int().min(0).max(100_000_000),
  })
  .strict()
export type LoyaltyTier = z.infer<typeof loyaltyTier>

export const loyaltyTiers = z
  .array(loyaltyTier)
  .min(1)
  .max(10)
  .refine((tiers) => new Set(tiers.map((t) => t.minPoints)).size === tiers.length, 'two tiers share a threshold')
  .refine((tiers) => new Set(tiers.map((t) => t.name.toLowerCase())).size === tiers.length, 'two tiers share a name')

/** `POST /crm/loyalty/entries`. The server derives the points of an `earn`
 *  from the paid invoice and the configured rate, and the value of a `redeem`
 *  from the configured point value — neither is accepted from the client.
 *  `points` is the number of points to redeem (positive), or the signed
 *  adjustment. */
export const loyaltyEntryCreate = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('earn'), customerId: ulid, invoiceId: ulid }).strict(),
  z
    .object({
      kind: z.literal('redeem'),
      customerId: ulid,
      points: z.number().int().min(1).max(10_000_000),
      invoiceId: ulid.optional(),
      reason: z.string().trim().max(500).optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal('adjust'),
      customerId: ulid,
      points: z
        .number()
        .int()
        .min(-10_000_000)
        .max(10_000_000)
        .refine((v) => v !== 0, 'an adjustment of zero points changes nothing'),
      reason: z.string().trim().min(1, 'an adjustment must say why').max(500),
    })
    .strict(),
])
export type LoyaltyEntryCreate = z.infer<typeof loyaltyEntryCreate>

/* --------------------------------------------------------------- referrals */

export const referralStatus = z.enum(['invited', 'converted', 'rewarded', 'cancelled'])
export type ReferralStatus = z.infer<typeof referralStatus>

export const REFERRAL_TRANSITIONS: Readonly<Record<ReferralStatus, readonly ReferralStatus[]>> = {
  invited: ['converted', 'cancelled'],
  converted: ['rewarded', 'cancelled'],
  rewarded: [],
  cancelled: [],
}

export function canReferralTransition(from: ReferralStatus, to: ReferralStatus): boolean {
  return REFERRAL_TRANSITIONS[from].includes(to)
}

export const referralCreate = z
  .object({
    referrerCustomerId: ulid,
    /** An existing customer who was referred — or a name (and phone) for a
     *  person who is not a customer yet. */
    referredCustomerId: ulid.optional(),
    referredName: z.string().trim().min(1).max(200).optional(),
    referredPhone: z.string().trim().min(6).max(32).optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict()
  .refine((b) => b.referredCustomerId !== undefined || b.referredName !== undefined, {
    message: 'Name the person who was referred, or pick them as a customer.',
    path: ['referredName'],
  })
export type ReferralCreate = z.infer<typeof referralCreate>

export const referralTransition = z
  .object({
    to: referralStatus,
    /** Converting names the customer record the referred person became, if
     *  the referral was recorded before they had one. */
    referredCustomerId: ulid.optional(),
  })
  .strict()
export type ReferralTransition = z.infer<typeof referralTransition>

/* ------------------------------------------------------ marketing automation */

/** What a rule reacts to. Only events this system records: a vehicle's
 *  service falling due (its last recorded service plus the configured
 *  interval, D-050) and a customer lapsing (no invoice for the configured
 *  number of days, D-017). A birthday trigger is not offered — no customer
 *  birth date is recorded. */
export const marketingAutomationTrigger = z.enum(['service_due', 'lapsed'])
export type MarketingAutomationTrigger = z.infer<typeof marketingAutomationTrigger>

export const marketingAutomationChannel = z.enum(['in_app', 'sms', 'whatsapp'])
export type MarketingAutomationChannel = z.infer<typeof marketingAutomationChannel>

export const marketingAutomationRuleStatus = z.enum(['draft', 'active', 'paused', 'archived'])
export type MarketingAutomationRuleStatus = z.infer<typeof marketingAutomationRuleStatus>

export const MARKETING_AUTOMATION_RULE_TRANSITIONS: Readonly<Record<MarketingAutomationRuleStatus, readonly MarketingAutomationRuleStatus[]>> = {
  draft: ['active', 'archived'],
  active: ['paused', 'archived'],
  paused: ['active', 'archived'],
  archived: [],
}

export function canMarketingAutomationRuleTransition(from: MarketingAutomationRuleStatus, to: MarketingAutomationRuleStatus): boolean {
  return MARKETING_AUTOMATION_RULE_TRANSITIONS[from].includes(to)
}

export const marketingAutomationRuleCreate = z
  .object({
    name: nonEmpty.max(200),
    trigger: marketingAutomationTrigger,
    channel: marketingAutomationChannel,
    campaignId: ulid.optional(),
    message: z.string().trim().min(1).max(1000),
  })
  .strict()
export type MarketingAutomationRuleCreate = z.infer<typeof marketingAutomationRuleCreate>

export const marketingAutomationRuleTransition = z.object({ to: marketingAutomationRuleStatus }).strict()

/* ------------------------------------------------------------- call centre */

export const callDirection = z.enum(['inbound', 'outbound'])
export type CallDirection = z.infer<typeof callDirection>

export const callOutcome = z.enum(['resolved', 'follow_up', 'booked', 'no_answer', 'voicemail', 'wrong_number'])
export type CallOutcome = z.infer<typeof callOutcome>

/** `POST /callcenter/calls`. Everything here is what the agent recorded:
 *  there is no telephony integration, so no field is captured automatically.
 *  The agent is the principal; `calledAt` defaults to now. A follow-up date
 *  opens a CRM task in the same transaction. */
export const callLogCreate = z
  .object({
    customerId: ulid.optional(),
    callerName: z.string().trim().min(1).max(200).optional(),
    phone: z.string().trim().min(3).max(32).optional(),
    direction: callDirection,
    outcome: callOutcome,
    subject: nonEmpty.max(200),
    notes: z.string().trim().max(4000).optional(),
    calledAt: isoDateTime.optional(),
    durationSeconds: z.number().int().min(0).max(24 * 3600).optional(),
    followUpDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD').optional(),
    supportTicketId: ulid.optional(),
  })
  .strict()
  .refine((b) => b.customerId !== undefined || b.callerName !== undefined, {
    message: 'Name the caller, or pick them as a customer.',
    path: ['callerName'],
  })
export type CallLogCreate = z.infer<typeof callLogCreate>

/* ----------------------------------------------------------------- refunds */

export const refundStatus = z.enum(['requested', 'approved', 'paid', 'rejected'])
export type RefundStatus = z.infer<typeof refundStatus>

/** requested → approved → paid, or → rejected from requested or approved. */
export const REFUND_TRANSITIONS: Readonly<Record<RefundStatus, readonly RefundStatus[]>> = {
  requested: ['approved', 'rejected'],
  approved: ['paid', 'rejected'],
  paid: [],
  rejected: [],
}

export function canRefundTransition(from: RefundStatus, to: RefundStatus): boolean {
  return REFUND_TRANSITIONS[from].includes(to)
}

export const refundMethod = z.enum(['cash', 'card', 'bank_transfer'])
export type RefundMethod = z.infer<typeof refundMethod>

export const refundCreate = z
  .object({
    paymentId: ulid,
    amountHalalas: halalas.refine((v) => v > 0, 'a refund must be greater than zero'),
    method: refundMethod,
    reason: z.string().trim().min(1, 'a refund must say why').max(1000),
  })
  .strict()
export type RefundCreate = z.infer<typeof refundCreate>

export const refundTransition = z
  .object({
    to: refundStatus,
    /** Required when a refund is rejected. */
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .strict()
export type RefundTransition = z.infer<typeof refundTransition>
