/** The pure CRM / loyalty rules in `@salis/contract` (BLK-013 wave 2, pack AG):
 *  the earn computation, tier resolution, template rendering, referral code
 *  normalization and a reminder's send time. No database. */
import { describe, expect, it } from 'vitest'
import {
  appointmentStartsAt,
  marketingAutomationRuleCreate,
  loyaltyEntryCreate,
  loyaltySettingsUpdate,
  normalizeReferralCode,
  pointsForSpend,
  reminderSendAt,
  renderAutomationTemplate,
  tierFor,
} from '@salis/contract'

describe('pointsForSpend', () => {
  it('floors to whole points and never rounds up', () => {
    expect(pointsForSpend(25_050, 100)).toBe(250)
    expect(pointsForSpend(99, 100)).toBe(0)
    expect(pointsForSpend(0, 100)).toBe(0)
    expect(pointsForSpend(1_000, 1)).toBe(1_000)
  })

  it('refuses non-integer money and a non-positive rate rather than guessing', () => {
    expect(() => pointsForSpend(10.5, 100)).toThrow()
    expect(() => pointsForSpend(100, 0)).toThrow()
    expect(() => pointsForSpend(100, 1.5)).toThrow()
  })
})

describe('tierFor', () => {
  const tiers = [
    { name: 'Gold', minLifetimePoints: 1000 },
    { name: 'Silver', minLifetimePoints: 0 },
    { name: 'Platinum', minLifetimePoints: 5000 },
  ]
  it('picks the highest threshold met, whatever order the tiers come in', () => {
    expect(tierFor(0, tiers)?.name).toBe('Silver')
    expect(tierFor(999, tiers)?.name).toBe('Silver')
    expect(tierFor(1000, tiers)?.name).toBe('Gold')
    expect(tierFor(10_000, tiers)?.name).toBe('Platinum')
  })
  it('is null with no tiers, or none met', () => {
    expect(tierFor(100, [])).toBeNull()
    expect(tierFor(10, [{ name: 'Gold', minLifetimePoints: 1000 }])).toBeNull()
  })
})

describe('renderAutomationTemplate', () => {
  it('fills known placeholders and leaves unknown ones visible', () => {
    expect(renderAutomationTemplate('Hi {name}!', { name: 'Ahmed' })).toBe('Hi Ahmed!')
    expect(renderAutomationTemplate('Hi {nmae}', { name: 'Ahmed' })).toBe('Hi {nmae}')
  })
})

describe('normalizeReferralCode', () => {
  it('ignores case, spaces and dashes', () => {
    expect(normalizeReferralCode(' ab2c-d3ef ')).toBe('AB2CD3EF')
  })
})

describe('reminder send time', () => {
  it('reads an appointment on the workshop’s UTC+3 clock', () => {
    /* 10:00 in Riyadh is 07:00 UTC. */
    expect(appointmentStartsAt('2026-10-01', 600).toISOString()).toBe('2026-10-01T07:00:00.000Z')
    expect(reminderSendAt('2026-10-01', 600, 1440).toISOString()).toBe('2026-09-30T07:00:00.000Z')
    /* An early-morning slot crosses midnight UTC. */
    expect(appointmentStartsAt('2026-10-01', 60).toISOString()).toBe('2026-09-30T22:00:00.000Z')
  })
  it('refuses a malformed date', () => {
    expect(() => appointmentStartsAt('01/10/2026', 600)).toThrow()
  })
})

describe('request schemas', () => {
  it('takes no points from the client on an earn, and refuses a zero adjustment', () => {
    const earn = loyaltyEntryCreate.parse({ kind: 'earn', invoiceId: '01JAAAAAAAAAAAAAAAAAAAAAA1', points: 5 })
    expect('points' in earn).toBe(false)
    expect(loyaltyEntryCreate.safeParse({ kind: 'adjust', points: 0, note: 'x' }).success).toBe(false)
    expect(loyaltyEntryCreate.safeParse({ kind: 'redeem', points: -5 }).success).toBe(false)
  })
  it('refuses duplicate tier thresholds', () => {
    const duplicate = loyaltySettingsUpdate.safeParse({
      earnHalalasPerPoint: 100,
      tiers: [
        { name: 'A', minLifetimePoints: 1 },
        { name: 'B', minLifetimePoints: 1 },
      ],
    })
    expect(duplicate.success).toBe(false)
  })
  it('requires days on every trigger but birthday', () => {
    const base = { name: 'r', channel: 'sms', template: 't' }
    expect(marketingAutomationRuleCreate.safeParse({ ...base, trigger: 'inactive_days' }).success).toBe(false)
    expect(marketingAutomationRuleCreate.safeParse({ ...base, trigger: 'inactive_days', triggerDays: 30 }).success).toBe(true)
    expect(marketingAutomationRuleCreate.safeParse({ ...base, trigger: 'birthday' }).success).toBe(true)
  })
})
