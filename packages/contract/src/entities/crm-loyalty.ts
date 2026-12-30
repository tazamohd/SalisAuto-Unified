/** CRM / loyalty (BLK-013 wave 2, pack AG): the loyalty points ledger and its
 *  program settings, referrals, marketing-automation rules, appointment
 *  reminders and staff ↔ customer chat.
 *
 *  **Points are integers and money is integer halalas.** Nothing here takes a
 *  float: the earn rate is "halalas of paid spend per point", so the points an
 *  invoice earns are `floor(spend / rate)` — exact integer arithmetic on both
 *  sides of the wire, computed by the server and never accepted from a client.
 *
 *  The pure functions below are the domain rules both sides need: the earn
 *  computation, tier resolution, the template renderer an automation run
 *  uses, and the send time of an appointment reminder. They are unit-tested in
 *  `server/tests/crm-loyalty-rules.test.ts`.
 */
import { z } from 'zod'
import { isoDate, nonEmpty, ulid } from '../primitives'

/* ------------------------------------------------------------------ loyalty */

export const loyaltyEntryKind = z.enum(['earn', 'redeem', 'reversal', 'adjust'])
export type LoyaltyEntryKind = z.infer<typeof loyaltyEntryKind>

export const loyaltyEntrySource = z.enum(['invoice', 'referral', 'staff'])
export type LoyaltyEntrySource = z.infer<typeof loyaltyEntrySource>

/** A points count. Bounded well inside a Postgres `integer` so a sum over a
 *  long ledger cannot be pushed past what the column holds by one request. */
const points = z.number().int('points are whole numbers').min(1).max(10_000_000)

export const loyaltyTierInput = z.object({
  name: nonEmpty.max(64),
  minLifetimePoints: z.number().int().min(0).max(1_000_000_000),
})
export type LoyaltyTierInput = z.infer<typeof loyaltyTierInput>

/** `PUT /crm/loyalty/settings` — the whole program in one write: the earn rate
 *  and the complete tier list, which replaces the previous one. */
export const loyaltySettingsUpdate = z
  .object({
    /** Halalas of paid spend that earn one point. `100` = one point per SAR. */
    earnHalalasPerPoint: z.number().int().min(1).max(100_000_000),
    tiers: z.array(loyaltyTierInput).max(20),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<number>()
    value.tiers.forEach((tier, index) => {
      if (seen.has(tier.minLifetimePoints)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Two tiers cannot start at the same number of points.',
          path: ['tiers', index, 'minLifetimePoints'],
        })
      }
      seen.add(tier.minLifetimePoints)
    })
  })
export type LoyaltySettingsUpdate = z.infer<typeof loyaltySettingsUpdate>

/** `POST /crm/loyalty/customers/:id/entries`. Three of the four kinds; a
 *  reversal has its own route because it names an entry, not a customer.
 *
 *  An `earn` names a paid invoice and nothing else: the spend and the points
 *  are derived by the server from the invoice's cleared payments, so a client
 *  cannot mint points by typing a spend figure. A goodwill grant with no
 *  invoice behind it is an `adjust`, which needs the edit grant and a reason. */
export const loyaltyEntryCreate = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('earn'), invoiceId: ulid, note: z.string().max(500).optional() }),
  z.object({ kind: z.literal('redeem'), points, note: z.string().max(500).optional() }),
  z.object({
    kind: z.literal('adjust'),
    /** Signed: a positive adjustment grants, a negative one removes. */
    points: z
      .number()
      .int('points are whole numbers')
      .min(-10_000_000)
      .max(10_000_000)
      .refine((value) => value !== 0, 'An adjustment of zero points changes nothing.'),
    note: nonEmpty.max(500),
  }),
])
export type LoyaltyEntryCreate = z.infer<typeof loyaltyEntryCreate>

export const loyaltyReversalCreate = z.object({ note: z.string().max(500).optional() })
export type LoyaltyReversalCreate = z.infer<typeof loyaltyReversalCreate>

/** Points a paid spend earns at a rate: `floor(spend / rate)`. Integer in,
 *  integer out; a spend below one point's worth earns nothing. */
export function pointsForSpend(spendHalalas: number, earnHalalasPerPoint: number): number {
  if (!Number.isInteger(spendHalalas) || !Number.isInteger(earnHalalasPerPoint)) {
    throw new Error('spend and rate must be integers')
  }
  if (earnHalalasPerPoint <= 0) throw new Error('the earn rate must be positive')
  if (spendHalalas <= 0) return 0
  return Math.floor(spendHalalas / earnHalalasPerPoint)
}

export interface LoyaltyTier {
  name: string
  minLifetimePoints: number
}

/** The highest tier whose threshold `lifetimePoints` meets, or null when the
 *  program has no tiers or the customer meets none of them. Order-independent. */
export function tierFor<T extends LoyaltyTier>(lifetimePoints: number, tiers: readonly T[]): T | null {
  let best: T | null = null
  for (const tier of tiers) {
    if (lifetimePoints >= tier.minLifetimePoints && (!best || tier.minLifetimePoints > best.minLifetimePoints)) {
      best = tier
    }
  }
  return best
}

/* ---------------------------------------------------------------- referrals */

export const referralStatus = z.enum(['pending', 'rewarded', 'cancelled'])
export type ReferralStatus = z.infer<typeof referralStatus>

/** A referral is rewarded once, which puts points in the referrer's ledger, or
 *  cancelled before that. Neither is undone. */
export const REFERRAL_STATUS_TRANSITIONS: Readonly<Record<ReferralStatus, readonly ReferralStatus[]>> = {
  pending: ['rewarded', 'cancelled'],
  rewarded: [],
  cancelled: [],
}

export const referralCodeCreate = z.object({ customerId: ulid })
export type ReferralCodeCreate = z.infer<typeof referralCodeCreate>

export const referralCreate = z.object({
  code: z.string().trim().min(4).max(16),
  referredCustomerId: ulid,
})
export type ReferralCreate = z.infer<typeof referralCreate>

export const referralReward = z.object({ points, note: z.string().max(500).optional() })
export type ReferralReward = z.infer<typeof referralReward>

/** Crockford base32 without the ambiguous letters, so a code read aloud over
 *  the counter cannot be mistaken (no I/L/O/U, no 0/1 confusion). */
export const REFERRAL_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ'

/** Normalizes a typed code for lookup: trimmed, upper-cased, spaces and
 *  dashes removed. */
export function normalizeReferralCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[\s-]/g, '')
}

/* ------------------------------------------------------ marketing automation */

export const automationTrigger = z.enum(['service_due', 'after_visit', 'birthday', 'inactive_days'])
export type AutomationTrigger = z.infer<typeof automationTrigger>

export const crmMessageChannel = z.enum(['sms', 'whatsapp'])
export type CrmMessageChannel = z.infer<typeof crmMessageChannel>

export const automationRunStatus = z.enum([
  'sent_mock',
  'accepted',
  'refused_unconfigured',
  'failed',
  'no_audience',
  'unsupported_trigger',
])
export type AutomationRunStatus = z.infer<typeof automationRunStatus>

const template = z.string().trim().min(1).max(1000)
const triggerDays = z.number().int().min(1).max(3650)

export const marketingAutomationRuleCreate = z
  .object({
    name: nonEmpty.max(200),
    trigger: automationTrigger,
    triggerDays: triggerDays.nullable().optional(),
    channel: crmMessageChannel,
    template,
    enabled: z.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    const needsDays = value.trigger !== 'birthday'
    if (needsDays && value.triggerDays == null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'This trigger needs a number of days.',
        path: ['triggerDays'],
      })
    }
    if (!needsDays && value.triggerDays != null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'A birthday trigger takes no number of days.',
        path: ['triggerDays'],
      })
    }
  })
export type MarketingAutomationRuleCreate = z.infer<typeof marketingAutomationRuleCreate>

/** Edits never change a rule's trigger — a rule that fired for inactive
 *  customers and now fires for birthdays is a different rule, and its run log
 *  would stop meaning what it said. */
export const marketingAutomationRuleUpdate = z
  .object({
    name: nonEmpty.max(200).optional(),
    triggerDays: triggerDays.optional(),
    channel: crmMessageChannel.optional(),
    template: template.optional(),
    enabled: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Nothing to change.')
export type MarketingAutomationRuleUpdate = z.infer<typeof marketingAutomationRuleUpdate>

/** The placeholders a template may use, and nothing else. */
export const AUTOMATION_TEMPLATE_PLACEHOLDERS = ['name'] as const

/** `"Hi {name}"` → `"Hi Ahmed"`. Unknown placeholders are left as written
 *  rather than blanked, so a typo shows up in the message instead of quietly
 *  vanishing from it. */
export function renderAutomationTemplate(text: string, vars: Readonly<Record<string, string>>): string {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? (vars[key] ?? '') : whole,
  )
}

/* ---------------------------------------------------- appointment reminders */

export const reminderStatus = z.enum(['queued', 'sent_mock', 'accepted', 'refused_unconfigured', 'failed'])
export type ReminderStatus = z.infer<typeof reminderStatus>

export const reminderCreate = z.object({
  channel: crmMessageChannel,
  /** Minutes before the appointment starts: 5 minutes to 7 days. */
  offsetMinutes: z.number().int().min(5).max(10_080),
})
export type ReminderCreate = z.infer<typeof reminderCreate>

/** The workshop's clock. Appointments are stored as a local date plus minutes
 *  past midnight with no zone, and every deployment of this product is in
 *  Saudi Arabia, which keeps UTC+3 all year (no daylight saving). */
export const WORKSHOP_UTC_OFFSET_MINUTES = 180

/** The instant an appointment starts, from its stored local date and minute. */
export function appointmentStartsAt(scheduledDate: string, startMinute: number): Date {
  const parsed = isoDate.safeParse(scheduledDate)
  if (!parsed.success) throw new Error(`not a date: ${scheduledDate}`)
  const [y, m, d] = scheduledDate.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(y, m - 1, d) + (startMinute - WORKSHOP_UTC_OFFSET_MINUTES) * 60_000)
}

/** When a reminder `offsetMinutes` before the appointment falls due. */
export function reminderSendAt(scheduledDate: string, startMinute: number, offsetMinutes: number): Date {
  return new Date(appointmentStartsAt(scheduledDate, startMinute).getTime() - offsetMinutes * 60_000)
}

/* --------------------------------------------------------------------- chat */

export const chatThreadStatus = z.enum(['open', 'closed'])
export type ChatThreadStatus = z.infer<typeof chatThreadStatus>

const messageBody = z.string().trim().min(1, 'A message cannot be empty.').max(4000)

export const chatThreadCreate = z.object({
  customerId: ulid,
  subject: nonEmpty.max(200),
  body: messageBody,
})
export type ChatThreadCreate = z.infer<typeof chatThreadCreate>

export const chatMessageCreate = z.object({ body: messageBody })
export type ChatMessageCreate = z.infer<typeof chatMessageCreate>
