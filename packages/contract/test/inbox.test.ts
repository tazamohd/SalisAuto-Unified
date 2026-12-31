import { describe, expect, it } from 'vitest'
import { INBOX_QUICK_REPLY_MAX_LENGTH, inboxQuickReplyWrite, inspectionPhotosMessage, payLinkMessage } from '../src'

describe('inboxQuickReplyWrite', () => {
  it('needs both languages, trimmed and within the limit', () => {
    expect(inboxQuickReplyWrite.parse({ textAr: ' سيارتك جاهزة ', textEn: 'Ready ' })).toEqual({ textAr: 'سيارتك جاهزة', textEn: 'Ready' })
    expect(inboxQuickReplyWrite.safeParse({ textAr: '  ', textEn: 'Ready' }).success).toBe(false)
    expect(inboxQuickReplyWrite.safeParse({ textAr: 'x', textEn: 'x'.repeat(INBOX_QUICK_REPLY_MAX_LENGTH + 1) }).success).toBe(false)
  })
})

describe('what the customer reads', () => {
  it('names the invoice when there is one, and counts them when there are more', () => {
    const one = payLinkMessage('en', { invoiceCode: 'INV-26-00042', invoices: 1, totalHalalas: 70_000 })
    expect(one.body).toContain('INV-26-00042')
    expect(one.body).toContain('700 SAR')
    const three = payLinkMessage('en', { invoiceCode: null, invoices: 3, totalHalalas: 154_675 })
    expect(three.body).toContain('3')
    expect(three.body).toContain('1,546.75')
  })

  it('writes both messages in Arabic too', () => {
    for (const message of [
      payLinkMessage('ar', { invoiceCode: 'INV-26-00042', invoices: 1, totalHalalas: 70_000 }),
      payLinkMessage('ar', { invoiceCode: null, invoices: 3, totalHalalas: 70_000 }),
      inspectionPhotosMessage('ar', { jobCode: 'JC-26-04185', photos: 4 }),
    ]) {
      expect(message.title).toMatch(/[\u0600-\u06FF]/)
      expect(message.body).toMatch(/[\u0600-\u06FF]/)
      expect(message.body).not.toMatch(/undefined|null/)
    }
  })
})
