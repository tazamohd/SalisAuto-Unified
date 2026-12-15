import { describe, expect, it } from 'vitest'
import { formatPhone, normalizeLoginPhone, normalizePhone, phoneKey, plateKey, skuKey } from '../src'
import { PHONE_CASES, PLATE_CASES, SKU_CASES } from './identity-key-cases'

describe('identity keys (drizzle/0182)', () => {
  it.each(PHONE_CASES)('phone %j → %j (key %j)', (input, e164, key) => {
    expect(normalizePhone(input)).toBe(e164)
    expect(phoneKey(input)).toBe(key)
  })

  it('keeps the login normaliser identical to the stored one', () => {
    for (const [input] of PHONE_CASES) expect(normalizeLoginPhone(input)).toBe(normalizePhone(input))
  })

  it.each(PLATE_CASES)('plate %j → %j', (input, key) => {
    expect(plateKey(input)).toBe(key)
  })

  it.each(SKU_CASES)('sku %j → %j', (input, key) => {
    expect(skuKey(input)).toBe(key)
  })
  it('formats a stored Saudi mobile the way the design writes it, and leaves the rest', () => {
    expect(formatPhone('+966552104471')).toBe('+966 55 210 4471')
    expect(formatPhone('+12025550100')).toBe('+12025550100')
    expect(formatPhone('anon:01J')).toBe('anon:01J')
    for (const [, e164] of PHONE_CASES) if (e164) expect(normalizePhone(formatPhone(e164))).toBe(e164)
  })
})
