import { describe, expect, it } from 'vitest'
import { DAILY_CLOSE_BUCKET, dailyCloseBody, dailyCloseBucketOf, paymentMethod } from '../src/entities'

describe('dailyCloseBucketOf', () => {
  it('puts every contract tender in exactly one drawer', () => {
    for (const method of paymentMethod.options) {
      expect(DAILY_CLOSE_BUCKET[method]).toBeDefined()
    }
    expect(dailyCloseBucketOf('Cash')).toBe('cash')
    expect(dailyCloseBucketOf('Mada')).toBe('card')
    expect(dailyCloseBucketOf('Visa')).toBe('card')
    expect(dailyCloseBucketOf('Bank transfer')).toBe('transfer')
    expect(dailyCloseBucketOf('Bank Transfer')).toBe('transfer')
    expect(dailyCloseBucketOf('Cheque')).toBe('other')
  })

  it('keeps store credit out of the cash drawer and out of the cheques', () => {
    expect(dailyCloseBucketOf('Store credit')).toBe('storeCredit')
  })

  it('never guesses an unknown stored tender into the cash drawer', () => {
    expect(dailyCloseBucketOf('cash')).toBe('other')
    expect(dailyCloseBucketOf('Apple Pay')).toBe('other')
  })
})

describe('dailyCloseBody', () => {
  it('requires a count to close the day', () => {
    expect(dailyCloseBody.safeParse({ action: 'close', businessDate: '2026-11-07' }).success).toBe(false)
    expect(
      dailyCloseBody.safeParse({ action: 'close', businessDate: '2026-11-07', countedCashHalalas: 184000 }).success,
    ).toBe(true)
  })

  it('opens a day without a count, and refuses a fractional or negative count', () => {
    expect(dailyCloseBody.safeParse({ action: 'open', businessDate: '2026-11-07' }).success).toBe(true)
    expect(
      dailyCloseBody.safeParse({ action: 'open', businessDate: '2026-11-07', countedCashHalalas: 18.4 }).success,
    ).toBe(false)
    expect(
      dailyCloseBody.safeParse({ action: 'close', businessDate: '2026-11-07', countedCashHalalas: -1 }).success,
    ).toBe(false)
  })

  it('refuses a date that is not YYYY-MM-DD', () => {
    expect(dailyCloseBody.safeParse({ action: 'open', businessDate: '07/11/2026' }).success).toBe(false)
  })
})
