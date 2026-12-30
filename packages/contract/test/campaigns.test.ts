import { describe, expect, it } from 'vitest'
import { campaignAudienceQuery, campaignSchedule } from '../src/entities'
import { renderCampaignMessage, smsParts, unknownCampaignBlanks } from '../src/rules'

const campaign = {
  name: 'A/C offer',
  channel: 'sms',
  audience: { groups: ['service_due'] },
  message: 'Hello {{customer.name}}',
  when: { kind: 'sunday' },
}

describe('a campaign', () => {
  it('needs an audience, the make when the make is asked for, and words it can fill in', () => {
    expect(campaignSchedule.safeParse(campaign).success).toBe(true)
    expect(campaignSchedule.safeParse({ ...campaign, audience: { groups: [] } }).success).toBe(false)
    expect(campaignSchedule.safeParse({ ...campaign, audience: { groups: ['make'] } }).success).toBe(false)
    expect(campaignSchedule.safeParse({ ...campaign, message: 'Pay {{invoice.total}}' }).success).toBe(false)
    expect(campaignSchedule.safeParse({ ...campaign, when: { kind: 'at' } }).success).toBe(false)
    expect(campaignSchedule.safeParse({ ...campaign, message: 'x'.repeat(601) }).success).toBe(false)
  })

  it('reads its groups from a web address', () => {
    expect(campaignAudienceQuery.parse({ groups: 'service_due,make', make: 'Toyota' })).toMatchObject({
      groups: ['service_due', 'make'],
      make: 'Toyota',
    })
    expect(campaignAudienceQuery.safeParse({ groups: 'everyone' }).success).toBe(false)
  })

  it('fills in the two blanks it knows', () => {
    expect(unknownCampaignBlanks('{{ customer.name }} {{org.name}} {{plate}}')).toEqual(['plate'])
    expect(renderCampaignMessage('Hello {{customer.name}} from {{ org.name }}', { 'customer.name': 'Sara', 'org.name': 'Salis' })).toBe(
      'Hello Sara from Salis',
    )
  })
})

describe('smsParts', () => {
  it('counts 160 Latin characters to a message, or 70 in Arabic, and a little fewer when joined', () => {
    expect([smsParts(''), smsParts('a'.repeat(160)), smsParts('a'.repeat(161)), smsParts('a'.repeat(307))]).toEqual([1, 1, 2, 3])
    expect([smsParts('ا'.repeat(70)), smsParts('ا'.repeat(71)), smsParts('ا'.repeat(135))]).toEqual([1, 2, 3])
  })
})
