/** The promotions the restaurant applies because of who the guest is.
 */
import { describe, expect, it } from 'vitest'
import { evaluatePromotions } from '../src/modules/restaurants/restaurant-promotions.service'

const RULE_ID = '01JOB000000000000000000030'

const customer = {
  customerId: 'cust-1',
  birthDate: '1990-07-04',
  anniversaryDate: '2019-07-04',
  loyaltyPoints: 120,
  tier: 'gold',
  redemptions: [],
}

const now = new Date('2026-07-04T12:00:00Z')

const birthdayRule = {
  id: RULE_ID,
  kind: 'birthday' as const,
  effect: { type: 'percent' as const, value: 10 },
  scope: 'order' as const,
  frequency: 'per_year' as const,
  stackable: true,
  requiresManagerOverride: false,
  active: true,
  minPoints: null,
}

describe('the birthday', () => {
  it('takes ten percent off when it is the guest birthday', () => {
    const applied = evaluatePromotions({
      rules: [birthdayRule],
      customer,
      subtotalCents: 2350,
      now,
    })
    expect(applied).toHaveLength(1)
    expect(applied[0].amountCents).toBe(235)
    expect(applied[0].reason).toBe('Birthday discount')
  })

  it('does not pay out twice in the same year', () => {
    const applied = evaluatePromotions({
      rules: [birthdayRule],
      customer: {
        ...customer,
        redemptions: [{ ruleId: RULE_ID, period: '2026' }],
      },
      subtotalCents: 2350,
      now,
    })
    expect(applied).toHaveLength(0)
  })

  it('pays out again the next year', () => {
    const applied = evaluatePromotions({
      rules: [birthdayRule],
      customer: {
        ...customer,
        redemptions: [{ ruleId: RULE_ID, period: '2025' }],
      },
      subtotalCents: 2350,
      now,
    })
    expect(applied).toHaveLength(1)
  })

  it('says nothing on a day that is not the birthday', () => {
    const applied = evaluatePromotions({
      rules: [birthdayRule],
      customer,
      subtotalCents: 2350,
      now: new Date('2026-07-05T12:00:00Z'),
    })
    expect(applied).toHaveLength(0)
  })
})

describe('the anniversary', () => {
  const anniversaryRule = {
    ...birthdayRule,
    id: '01JOB000000000000000000031',
    kind: 'anniversary' as const,
    effect: { type: 'fixed_amount' as const, valueCents: 500 },
  }

  it('takes the flat amount off', () => {
    const applied = evaluatePromotions({
      rules: [anniversaryRule],
      customer,
      subtotalCents: 2350,
      now,
    })
    expect(applied[0].amountCents).toBe(500)
    expect(applied[0].reason).toBe('Anniversary discount')
  })

  it('never takes more than the order is worth', () => {
    const applied = evaluatePromotions({
      rules: [anniversaryRule],
      customer,
      subtotalCents: 300,
      now,
    })
    expect(applied[0].amountCents).toBe(300)
  })
})

describe('loyalty', () => {
  const loyaltyRule = {
    ...birthdayRule,
    id: '01JOB000000000000000000032',
    kind: 'loyalty' as const,
    effect: { type: 'percent' as const, value: 5 },
    scope: 'item' as const,
    frequency: 'per_visit' as const,
    minPoints: 100,
  }

  it('pays out when the guest has the points', () => {
    const applied = evaluatePromotions({
      rules: [loyaltyRule],
      customer,
      subtotalCents: 2350,
      now,
    })
    expect(applied[0].amountCents).toBe(117)
  })

  it('does not pay out when the guest does not', () => {
    const applied = evaluatePromotions({
      rules: [loyaltyRule],
      customer: { ...customer, loyaltyPoints: 40 },
      subtotalCents: 2350,
      now,
    })
    expect(applied).toHaveLength(0)
  })
})

describe('the rules between themselves', () => {
  it('stops at a rule that does not stack', () => {
    const applied = evaluatePromotions({
      rules: [
        { ...birthdayRule, stackable: false },
        {
          ...birthdayRule,
          id: '01JOB000000000000000000033',
          kind: 'anniversary',
          effect: { type: 'fixed_amount', valueCents: 500 },
        },
      ],
      customer,
      subtotalCents: 2350,
      now,
    })
    expect(applied).toHaveLength(1)
    expect(applied[0].kind).toBe('birthday')
  })

  it('waits for a manager when the rule says so', () => {
    const applied = evaluatePromotions({
      rules: [{ ...birthdayRule, requiresManagerOverride: true }],
      customer,
      subtotalCents: 2350,
      now,
    })
    expect(applied).toHaveLength(0)
  })

  it('applies it once a manager has approved it', () => {
    const applied = evaluatePromotions({
      rules: [{ ...birthdayRule, requiresManagerOverride: true }],
      customer,
      subtotalCents: 2350,
      now,
      managerApproved: true,
    })
    expect(applied).toHaveLength(1)
  })

  it('ignores a rule that is switched off', () => {
    const applied = evaluatePromotions({
      rules: [{ ...birthdayRule, active: false }],
      customer,
      subtotalCents: 2350,
      now,
    })
    expect(applied).toHaveLength(0)
  })
});
