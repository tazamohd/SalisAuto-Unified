/** Promotions the restaurant applies because of who the guest is.
 *
 *  The guest's own data - their date of birth, their anniversary, their
 *  loyalty points - travels with the order. A rule on the branch reads it and
 *  the matching discount is applied to that guest, on that day, and the reason
 *  travels with the order so the ticket and the receipt can print it.
 *
 *  A rule that runs once a year runs once a year: the redemptions the guest
 *  already has are read before a rule is applied, so a second visit on the
 *  same birthday does not pay out twice.
 *
 *  **The reason is a translation key.** The reason the platform sends is the
 *  English phrase the app hands to its translator, exactly as every other
 *  string in this repository does - the ticket is printed in the language the
 *  branch serves, not in the language the server happens to speak.
 */
import type {
  RestaurantAppliedPromotion,
  RestaurantCustomerContext,
  RestaurantPromotionRule,
} from '@salis/contract'

/** The phrase printed for each kind of promotion. */
const PROMOTION_REASON: Record<RestaurantPromotionRule['kind'], string> = {
  birthday: 'Birthday discount',
  anniversary: 'Anniversary discount',
  loyalty: 'Loyalty reward',
}

/** What the rule engine needs to decide. */
export interface PromotionEvaluation {
  rules: readonly RestaurantPromotionRule[]
  customer: RestaurantCustomerContext
  /** The order's subtotal in cents - a percentage is a share of it. */
  subtotalCents: number
  now: Date
  /** Whether a manager has approved a rule that needs one. */
  managerApproved?: boolean
}

/** Whether the guest has already used this rule in this period. */
function alreadyRedeemed(
  customer: RestaurantCustomerContext,
  ruleId: string,
  period: string,
): boolean {
  return customer.redemptions.some(
    (redemption) => redemption.ruleId === ruleId && redemption.period === period,
  )
}

/** Whether an ISO date falls on the same day of the year as today. */
function isSameDay(isoDate: string | null, now: Date): boolean {
  if (!isoDate) return false
  const parsed = new Date(`${isoDate}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime())) return false
  return (
    parsed.getUTCMonth() === now.getUTCMonth() && parsed.getUTCDate() === now.getUTCDate()
  )
}

/**
 * The promotions that apply to this guest on this order.
 *
 * A discount is never more than the order is worth, and a rule that is not
 * stackable ends the run - a birthday discount is not added on top of an
 * anniversary discount unless the branch says both may stack.
 */
export function evaluatePromotions(input: PromotionEvaluation): RestaurantAppliedPromotion[] {
  const period = String(input.now.getUTCFullYear())
  const applied: RestaurantAppliedPromotion[] = []

  for (const rule of input.rules) {
    if (!rule.active) continue

    const eligible = ruleTriggered(rule, input.customer, input.now)
    if (!eligible) continue
    if (rule.requiresManagerOverride && !input.managerApproved) continue
    if (rule.frequency === 'per_year' && alreadyRedeemed(input.customer, rule.id, period)) continue

    const amountCents =
      rule.effect.type === 'percent'
        ? Math.floor((input.subtotalCents * rule.effect.value) / 100)
        : Math.min(rule.effect.valueCents, input.subtotalCents)
    if (amountCents <= 0) continue

    applied.push({
      ruleId: rule.id,
      kind: rule.kind,
      reason: PROMOTION_REASON[rule.kind],
      amountCents,
    })

    if (!rule.stackable) break
  }

  return applied
}

/** Whether the guest's own data triggers this rule today. */
function ruleTriggered(
  rule: RestaurantPromotionRule,
  customer: RestaurantCustomerContext,
  now: Date,
): boolean {
  switch (rule.kind) {
    case 'birthday':
      return isSameDay(customer.birthDate, now)
    case 'anniversary':
      return isSameDay(customer.anniversaryDate, now)
    case 'loyalty':
      return customer.loyaltyPoints >= (rule.minPoints ?? 0)
  }
}
