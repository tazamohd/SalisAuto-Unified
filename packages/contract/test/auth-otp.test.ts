import { describe, expect, it } from 'vitest'
import { authOtpRequest, authOtpVerification, normalizeLoginPhone } from '../src'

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
