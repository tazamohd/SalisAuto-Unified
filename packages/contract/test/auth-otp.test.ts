import { describe, expect, it } from 'vitest'
import { authOtpRequest, authOtpVerification, normalizeLoginPhone, phoneSignInChoice, phoneSignInSelection } from '../src'

describe('mobile OTP sign-in contract', () => {
  it('normalizes Saudi local and international mobile numbers', () => {
    expect(normalizeLoginPhone('055 123 4567')).toBe('+966551234567')
    expect(normalizeLoginPhone('(05) 5123-4567')).toBe('+966551234567')
    expect(normalizeLoginPhone('551234567')).toBe('+966551234567')
    expect(normalizeLoginPhone('00966 55 123 4567')).toBe('+966551234567')
    expect(normalizeLoginPhone('+1 202 555 0100')).toBe('+12025550100')
  })

  it('refuses malformed or non-international numbers', () => {
    expect(normalizeLoginPhone('1234')).toBeNull()
    expect(normalizeLoginPhone('+0123456789')).toBeNull()
    expect(normalizeLoginPhone('owner@example.sa')).toBeNull()
  })

  it('requires an explicit login purpose for a session exchange', () => {
    const request = authOtpRequest.parse({
      channel: 'sms',
      destination: '+966551234567',
      locale: 'ar',
      purpose: 'login',
    })
    const verification = authOtpVerification.parse({
      destination: request.destination,
      otp: '482910',
      purpose: request.purpose,
    })
    expect(verification.purpose).toBe('login')
    expect(authOtpVerification.safeParse({ destination: request.destination, otp: '12ab56' }).success).toBe(false)
    expect(authOtpRequest.safeParse({ ...request, purpose: 'registration' }).success).toBe(false)
  })
})

describe('a phone number with several accounts', () => {
  const choiceToken = 'a-ticket-of-a-plausible-length'
  const option = (orgId: string) => ({ orgId, name: 'Workshop', nameAr: null, role: 'customer' })

  it('is a choice only when there are two or more to choose from', () => {
    const choice = (organizations: unknown[]) =>
      phoneSignInChoice.safeParse({ orgChoiceRequired: true, choiceToken, organizations }).success
    expect(choice([option('a'), option('b')])).toBe(true)
    expect(choice([option('a')])).toBe(false)
  })

  it('carries nothing about an organization beyond its name and the role held there', () => {
    const organizations = [option('a'), { ...option('b'), plan: 'growth' }]
    expect(phoneSignInChoice.safeParse({ orgChoiceRequired: true, choiceToken, organizations }).success).toBe(false)
  })

  it('is answered with the ticket and one organization, and nothing else', () => {
    expect(phoneSignInSelection.safeParse({ choiceToken, orgId: 'a' }).success).toBe(true)
    expect(phoneSignInSelection.safeParse({ choiceToken, orgId: 'a', role: 'owner' }).success).toBe(false)
  })
})
